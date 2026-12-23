import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, rmSync, truncateSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildMerge, commitBuild, type Build } from '../src/build.js';
import { loadCalibration, parseCalibration } from '../src/calibration.js';
import { DyadrrError } from '../src/codes.js';
import { DEFAULT_TOOLS } from '../src/tools.js';
import { readInput, type InputFile } from '../src/inputs.js';
import { planMerge, startCuts, type Plan } from '../src/plan.js';
import { PACKET_TOLERANCE_MS, VerifyFailedError, packetToleranceMs, probeFile, sameVideoField, verifyBuild } from '../src/verify.js';
import { addHdr10Plus } from './helpers/hdr10plus.js';
import { run, runAsync, settle, tempDir, writtenByFfmpeg } from './helpers/mkv.js';
import { writeSup } from './helpers/pgs.js';

// Verifiche dopo il merge su MKV veri, generati al volo (studio §9.5; §15, 1a
// e 1e). Il "film" sono 30 s di rumore rosa in 5.1, un rumore diverso per
// canale: l'italiano ha gli stessi canali dell'inglese tranne il centrale,
// come un doppiaggio, quindi nel file finale italiano e inglese correlano sui
// canali non centrali. Il riferimento ha un video HEVC HDR10+ 320x180, l'audio
// inglese, un PGS inglese forced e due capitoli; il donatore un video H.264 160x90, l'audio
// italiano e quello inglese, che cominciano 1,5 s dopo nel film: S = +1500 ms.

const SECONDS = 30;
const S = 1500;
const ENGLISH = [1, 2, 3, 4, 5, 6];
const ITALIAN = [1, 2, 7, 4, 5, 6];

// Finestre del trasferimento più corte: il file dura 30 s.
const base = loadCalibration();
const cal = parseCalibration({ version: base.version, provisional: base.provisional, values: { ...base.values, checkpointWindowMs: 3000 } });

const CHAPTERS = 'CHAPTER01=00:00:00.000\nCHAPTER01NAME=Uno\nCHAPTER02=00:00:15.000\nCHAPTER02NAME=Due\n';

let dir: string;
const p = (name: string) => join(dir, name);
let reference: InputFile;
let bareReference: InputFile;
let donor: InputFile;

/** 5.1 di rumori rosa (FL, FR, FC, LFE, BL, BR), uno per seed, in AC3. */
const surround = (name: string, seeds: readonly number[]) => runAsync('ffmpeg', [
  '-v', 'error', '-y', '-filter_complex',
  [
    ...seeds.map((s, i) => `anoisesrc=d=${SECONDS}:c=pink:r=48000:a=0.2:s=${s}[c${i}]`),
    `${seeds.map((_, i) => `[c${i}]`).join('')}join=inputs=6:channel_layout=5.1:map=0.0-FL|1.0-FR|2.0-FC|3.0-LFE|4.0-BL|5.0-BR[o]`,
  ].join(';'),
  '-map', '[o]', '-c:a', 'ac3', p(name),
]);

before(async () => {
  dir = tempDir();
  await Promise.all([
    runAsync('ffmpeg', [
      '-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=24000/1001', '-t', String(SECONDS),
      '-c:v', 'libx265', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p10le',
      '-color_primaries', 'bt2020', '-color_trc', 'smpte2084', '-colorspace', 'bt2020nc',
      '-x265-params', 'hdr10=1:max-cll=1000,400:log-level=error', p('hdr10-video.mkv'),
    ]),
    runAsync('ffmpeg', [
      '-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=24000/1001', '-t', String(SECONDS),
      '-c:v', 'libx264', '-preset', 'ultrafast', '-g', '24', p('donor-video.mkv'),
    ]),
    surround('eng.mka', ENGLISH),
    surround('ita.mka', ITALIAN),
  ]);
  await addHdr10Plus(p('hdr10-video.mkv'), p('ref-video.mkv'));
  writeSup(p('eng.sup'), [[3, 5], [12, 14]]);
  writeFileSync(p('chapters.txt'), CHAPTERS);
  const referenceArgs = [
    '--chapters', p('chapters.txt'),
    p('ref-video.mkv'),
    '--language', '0:eng', p('eng.mka'),
    '--language', '0:eng', '--forced-display-flag', '0:1', '--compression', '0:none', p('eng.sup'),
  ];
  await Promise.all([
    runAsync('mkvmerge', ['-q', '-o', p('reference.mkv'), '--title', 'Reference', ...referenceArgs]),
    // Lo stesso riferimento senza tag statistici: i pacchetti si contano.
    runAsync('mkvmerge', ['-q', '-o', p('bare.mkv'), '--disable-track-statistics-tags', ...referenceArgs]),
    // Il donatore perde i primi 1,5 s del film.
    runAsync('mkvmerge', [
      '-q', '-o', p('donor.mkv'), p('donor-video.mkv'),
      '--language', '0:ita', '--track-name', '0:Italiano', '--sync', `0:-${S}`, p('ita.mka'),
      '--language', '0:eng', '--sync', `0:-${S}`, p('eng.mka'),
    ]),
  ]);
  reference = await readInput(settle(p('reference.mkv')), { calibration: cal });
  bareReference = await readInput(settle(p('bare.mkv')), { calibration: cal });
  donor = await readInput(settle(p('donor.mkv')), { calibration: cal });
});

after(() => rmSync(dir, { recursive: true, force: true }));

// ---------------------------------------------------------------- aiuti

/** Il piano con lo S dato; nessuna scelta serve: una sola traccia italiana, niente coda in più. */
function plan(offsetMs: number, ref = reference): Plan {
  const input = { reference: ref, donor, offsetMs, commonMaterial: { startMs: S, endMs: SECONDS * 1000 } };
  const cutLevels = startCuts(input).flatMap((c) => c.trackIds.map((trackId) => ({ atMs: c.atMs, trackId, levelDbfs: -90 })));
  const pl = planMerge({ ...input, choices: {}, cutLevels }, cal);
  assert.deepEqual(pl.pending, []);
  return pl;
}

let outputs = 0;
async function build(pl: Plan, ref = reference): Promise<Build> {
  const d = p(`out-${++outputs}`);
  mkdirSync(d);
  return buildMerge({ reference: ref, donor, plan: pl, output: join(d, 'Film.mkv') });
}

/** La traccia della lingua di misura nel riferimento: l'inglese. */
const MEASURE = 1;

const failed = (expected: string[]) => (e: unknown) => {
  assert.ok(e instanceof VerifyFailedError, String(e));
  assert.equal(e.code, 'VERIFY_FAILED');
  assert.deepEqual(e.verification.checks.filter((c) => c.result === 'fail').map((c) => c.name), expected, e.message);
  return true;
};

// ---------------------------------------------------------------- test

test('tolleranze "entro un pacchetto" per codec', () => {
  const t = (codec: string, codecId: string | null) => packetToleranceMs({ codec, codecId });
  assert.equal(t('AC-3', 'A_AC3'), PACKET_TOLERANCE_MS.ac3);
  assert.equal(t('E-AC-3', 'A_EAC3'), PACKET_TOLERANCE_MS.ac3);
  assert.equal(t('DTS-HD Master Audio', 'A_DTS'), PACKET_TOLERANCE_MS.dts);
  assert.equal(t('TrueHD Atmos', 'A_TRUEHD'), PACKET_TOLERANCE_MS.trueHd);
  assert.equal(t('FLAC', 'A_FLAC'), PACKET_TOLERANCE_MS.flac);
  assert.equal(t('AAC', 'A_AAC'), PACKET_TOLERANCE_MS.other);
});

test('verifiche dopo il merge: tracce, video HDR10+, pacchetti, inizio e fine dell\'italiano, durata; trasferimento a zero', async () => {
  const pl = plan(S);
  const b = await build(pl);
  const v = await verifyBuild({ reference, plan: pl, measureTrackId: MEASURE }, b, cal);
  assert.equal(v.result, 'pass');
  assert.deepEqual(v.checks.map((c) => [c.name, c.result]), [
    ['layout', 'pass'], ['video', 'pass'], ['reference-tracks', 'pass'], ['italian-tracks', 'pass'], ['duration', 'pass'], ['transfer', 'pass'],
  ]);
  assert.deepEqual(v.warnings, []);
  assert.equal(reference.video.hdr, 'HDR10+');
  // L'AC3 italiano comincia sul primo pacchetto dopo lo zero del donatore (4 ms), spostato di S.
  assert.deepEqual(v.italian.map((x) => [x.trackId, x.startMs, x.expectedStartMs, x.toleranceMs]), [[1, S + 4, S + 4, 33]]);
  assert.ok(Math.abs(v.italian[0]!.endMs! - v.italian[0]!.expectedEndMs) <= 1);
  // Il file finisce con l'italiano, oltre la fine del riferimento.
  assert.ok(v.duration!.endMs! >= v.duration!.minMs && v.duration!.endMs! <= v.duration!.maxMs, JSON.stringify(v.duration));
  // Nel file finale italiano e inglese correlano a spostamento zero.
  assert.equal(v.transfer!.confident, 5);
  assert.ok(Math.abs(v.transfer!.offsetMs!) <= 1, String(v.transfer!.offsetMs));
  assert.deepEqual([v.transfer!.measureTrackId, v.transfer!.italianTrackId], [2, 1]);
  await commitBuild(b);
  assert.ok(existsSync(b.output));
});

test('metadati del primo fotogramma: letti con i valori, HDR10+ compreso (#104)', async () => {
  const probe = async (name: string, targetNits: number) => {
    await addHdr10Plus(p('hdr10-video.mkv'), p(name), targetNits);
    const file = await readInput(settle(p(name)), { calibration: cal });
    const { video } = await probeFile(file, file.tracks[0]!, { tools: DEFAULT_TOOLS }, (why) => new Error(why));
    return video.first_frame_side_data_list as Record<string, unknown>[];
  };
  const [first, same, other] = [await probe('nits-a.mkv', 400), await probe('nits-b.mkv', 400), await probe('nits-c.mkv', 1000)];
  const dynamic = first.find((d) => /SMPTE ?2094-40/.test(String(d.side_data_type)));
  assert.equal(dynamic?.targeted_system_display_maximum_luminance, '400/1', JSON.stringify(first));
  assert.equal(first.find((d) => /Content light/.test(String(d.side_data_type)))?.max_content, 1000);
  // Elementi vuoti sarebbero sempre uguali: un valore diverso si deve vedere.
  assert.deepEqual(same, first);
  assert.notDeepEqual(other, first);
});

test('sameVideoField: un valore riscritto in precisione singola è lo stesso, uno diverso no (#107)', () => {
  const list = (red: string, extra: object = {}) => [{ side_data_type: 'Mastering display metadata', red_x: red, ...extra }];
  assert.ok(sameVideoField(list('11408507/16777216'), list('17/25')));
  assert.ok(sameVideoField(list('0/1'), list('0/5')));
  assert.ok(!sameVideoField(list('6801/10000'), list('17/25')));
  assert.ok(!sameVideoField(list('17/25', { red_y: '8/25' }), list('17/25')));
  assert.ok(!sameVideoField([], list('17/25')) && !sameVideoField(null, list('17/25')));
  // Fuori dalle side data niente tolleranza: 24000/1001 non è 23976/1000.
  assert.ok(!sameVideoField('48000/2002', '24000/1001'));
  assert.ok(!sameVideoField(null, 'progressive'));
});

test('riferimento scritto da ffmpeg: il merge passa, e il video resta dichiarato progressivo (#107)', async () => {
  const path = await writtenByFfmpeg(p('ref-video.mkv'), [p('eng.mka')], p('ffmpeg-reference.mkv'));
  const ref = await readInput(path, { calibration: cal });
  const declared = (file: string) => run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_streams', '-of', 'json', file]);
  assert.match(declared(path), /"field_order": "progressive"[\s\S]*"red_x": "17\/25"/);
  const pl = plan(S, ref);
  const b = await build(pl, ref);
  assert.deepEqual(b.commands.at(-1)!.args, [b.file, '--edit', 'track:v1', '--set', 'interlaced=2']);
  const v = await verifyBuild({ reference: ref, plan: pl, measureTrackId: MEASURE }, b, cal);
  assert.equal(v.result, 'pass');
  assert.match(declared(b.file), /"field_order": "progressive"/);
  await commitBuild(b);

  // Un valore cambiato davvero si vede ancora.
  const other = await build(pl, ref);
  run('mkvpropedit', ['-q', other.file, '--edit', 'track:v1', '--set', 'max-luminance=4000']);
  await assert.rejects(verifyBuild({ reference: ref, plan: pl, measureTrackId: MEASURE }, other, cal), failed(['video']));
});

test('durata: con il TrueHD tenuto e l\'AC-3 scartato due arrotondamenti opposti non fanno VERIFY_FAILED (#109)', async () => {
  // Le stesse frazioni di millisecondo del film della #109: 336 fotogrammi
  // finiscono a 14014 ms esatti, ma l'inizio dell'ultimo, scritto al
  // millisecondo, dà 14013,708; il TrueHD finisce 1/6 di ms dopo il video, e
  // mkvmerge dichiara 14015. L'AC-3 finisce a 14048 ms, e tenuto lo nascondeva.
  // L'italiano finisce molto prima: la sua tolleranza non deve allargare i limiti.
  const tone = (samples: number, name: string, codec: readonly string[]) => runAsync('ffmpeg', [
    '-v', 'error', '-y', '-f', 'lavfi', '-i', `anoisesrc=c=pink:r=48000:a=0.2:s=1,atrim=end_sample=${samples}`, ...codec, p(name),
  ]);
  await Promise.all([
    runAsync('ffmpeg', [
      '-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=160x90:rate=24000/1001', '-frames:v', '336',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-bf', '0', p('rounding.h264'),
    ]),
    tone(16817 * 40, 'rounding.thd', ['-c:a', 'truehd', '-strict', '-2']),
    tone(439 * 1536, 'rounding.ac3', ['-c:a', 'ac3']),
    tone(13_000 * 48, 'rounding.flac', ['-c:a', 'flac']),
  ]);
  const video = ['--default-duration', '0:24000/1001p', p('rounding.h264')];
  await Promise.all([
    runAsync('mkvmerge', ['-q', '-o', p('rounding-ref.mkv'), ...video, '--language', '0:eng', p('rounding.thd'), '--language', '0:eng', p('rounding.ac3')]),
    runAsync('mkvmerge', ['-q', '-o', p('rounding-donor.mkv'), ...video, '--language', '0:ita', p('rounding.flac')]),
  ]);
  const ref = await readInput(settle(p('rounding-ref.mkv')), { calibration: cal });
  const ita = await readInput(settle(p('rounding-donor.mkv')), { calibration: cal });
  const verify = async (tracks: number[]) => {
    const pl = planMerge({
      reference: ref, donor: ita, offsetMs: 0, commonMaterial: { startMs: 0, endMs: 13_000 }, choices: {}, cutLevels: [],
      selection: { donor: [1], reference: tracks },
    }, cal);
    assert.deepEqual(pl.pending, []);
    const d = p(`out-${++outputs}`);
    mkdirSync(d);
    const b = await buildMerge({ reference: ref, donor: ita, plan: pl, output: join(d, 'Film.mkv') });
    const v = await verifyBuild({ reference: ref, plan: pl, measureTrackId: 1 }, b, cal);
    await commitBuild(b);
    return v;
  };

  const v = await verify([1]);
  assert.equal(v.result, 'pass');
  const { referenceEndMs, endMs, declaredMs, minMs, maxMs } = v.duration!;
  assert.deepEqual([referenceEndMs, endMs, declaredMs], [14013.708, 14014, 14015]);
  // Il margine è un fotogramma e l'arrotondamento, non di più.
  assert.deepEqual([minMs, maxMs], [13971, 14056.416]);
  assert.equal((await verify([1, 2])).duration!.declaredMs, 14048);
});

test('italiano che parte dopo 10 s: mkvmerge -J non ne dà l\'inizio, lo si legge dal primo pacchetto', async () => {
  // Tasso Volante 2: l'UHD ha 24,7 s di logo che il BD italiano non ha, e il
  // merge finiva in VERIFY_FAILED (track 1 starts at none ms). Qui l'italiano
  // parte a 10 s del file finale; la coda in più si toglie.
  const offsetMs = 10_000;
  const input = { reference, donor, offsetMs, commonMaterial: { startMs: offsetMs, endMs: SECONDS * 1000 } };
  const cutLevels = startCuts(input).flatMap((c) => c.trackIds.map((trackId) => ({ atMs: c.atMs, trackId, levelDbfs: -90 })));
  const pl = planMerge({ ...input, choices: { tail: { value: 'trim', origin: 'option' } }, cutLevels }, cal);
  assert.deepEqual(pl.pending, []);
  const b = await build(pl);
  const out = await readInput(b.file, { calibration: cal, ownOutput: true });
  assert.equal(out.tracks[1]!.startMs, null, 'mkvmerge -J does not see the start of the late track');

  // Finestre del trasferimento più corte, perché stiano nei 20 s di italiano.
  const short = parseCalibration({ version: base.version, provisional: base.provisional, values: { ...base.values, checkpointWindowMs: 2000 } });
  const v = await verifyBuild({ reference, plan: pl, measureTrackId: MEASURE }, b, short);
  assert.equal(v.checks.find((c) => c.name === 'italian-tracks')!.result, 'pass');
  // ffprobe toglie dai timestamp il ritardo del codec, che l'encoder AC-3 di
  // ffmpeg scrive nei file di prova (256 campioni): si rimette, e torna il
  // timestamp del contenitore, al millisecondo.
  const [x] = v.italian;
  assert.deepEqual([v.italian.length, x!.trackId, x!.expectedStartMs], [1, 1, offsetMs + 4]);
  assert.ok(x!.startMs !== null && Math.abs(x!.startMs - x!.expectedStartMs) <= 1, JSON.stringify(x));
  assert.ok(Math.abs(x!.endMs! - x!.expectedEndMs) <= x!.toleranceMs, JSON.stringify(x));
});

test('OUTPUT_TRANSFER_OFFSET: con uno S sbagliato di 40 ms le verifiche bloccanti passano, il trasferimento lo trova', async () => {
  // Il file è costruito come previsto da un piano sbagliato: solo il
  // trasferimento sul file finale, una misura indipendente, se ne accorge.
  const pl = plan(S + 40);
  const b = await build(pl);
  const v = await verifyBuild({ reference, plan: pl, measureTrackId: MEASURE }, b, cal);
  assert.equal(v.result, 'pass');
  assert.deepEqual(v.warnings.map((w) => w.code), ['OUTPUT_TRANSFER_OFFSET']);
  // L'italiano arriva 40 ms dopo l'inglese: posizione nell'inglese − posizione nell'italiano.
  assert.ok(Math.abs(v.warnings[0]!.value! + 40) <= 1, String(v.warnings[0]!.value));
  assert.deepEqual(v.checks.find((c) => c.name === 'transfer')!.code, 'OUTPUT_TRANSFER_OFFSET');
  await commitBuild(b);
});

test('riferimento senza tag statistici: i pacchetti delle sue tracce si contano con ffprobe', async () => {
  // ffmpeg scrive solo la durata: mancano i pacchetti (NUMBER_OF_FRAMES).
  assert.ok(bareReference.tracks.every((t) => t.statistics?.frames == null));
  const pl = plan(S, bareReference);
  const b = await build(pl, bareReference);
  const v = await verifyBuild({ reference: bareReference, plan: pl, measureTrackId: MEASURE }, b, cal);
  assert.deepEqual(v.checks.filter((c) => c.blocking).map((c) => c.result), ['pass', 'pass', 'pass', 'pass', 'pass']);
  await commitBuild(b);
});

test('VERIFY_FAILED: un risultato della costruzione alterato, o il file cambiato dopo; la cartella di lavoro si elimina', async () => {
  const pl = plan(S);
  const request = { reference, plan: pl, measureTrackId: MEASURE };

  // Un flag default diverso da quello previsto.
  const flag = await build(pl);
  flag.tracks = flag.tracks.map((t, i) => (i === 1 ? { ...t, default: false } : t));
  await assert.rejects(verifyBuild(request, flag, cal), failed(['layout']));
  assert.ok(!existsSync(flag.jobDir), 'the job folder is removed');

  // L'italiano previsto mezzo secondo dopo: inizio, fine e durata non tornano.
  const late = await build(pl);
  late.tracks = late.tracks.map((t) => (t.expectedStartMs === null ? t : { ...t, expectedStartMs: t.expectedStartMs + 500, expectedEndMs: t.expectedEndMs! + 500 }));
  await assert.rejects(verifyBuild(request, late, cal), (e: unknown) => {
    failed(['italian-tracks', 'duration'])(e);
    assert.match((e as Error).message, /starts at 1504 ms, expected 2004 ms/);
    return true;
  });

  // Il file costruito cambiato dopo: una lingua e il titolo.
  const edited = await build(pl);
  run('mkvpropedit', ['-q', edited.file, '--edit', 'track:2', '--set', 'language=eng', '--edit', 'info', '--set', 'title=Other']);
  await assert.rejects(verifyBuild(request, edited, cal), (e: unknown) => {
    failed(['layout'])(e);
    assert.match((e as Error).message, /language "eng", expected "ita"/);
    assert.match((e as Error).message, /title "Other", expected "Reference"/);
    return true;
  });
  assert.ok(!existsSync(edited.jobDir));

  // Un file finale che non si legge.
  const broken = await build(pl);
  truncateSync(broken.file, 1000);
  await assert.rejects(verifyBuild(request, broken, cal), (e: unknown) => {
    assert.ok(e instanceof DyadrrError && e.code === 'VERIFY_FAILED', String(e));
    return true;
  });
  assert.ok(!existsSync(broken.jobDir));
});

test('capitoli: gli UID possono cambiare, inizi e titoli no', async () => {
  // mkvpropedit con capitoli in formato semplice genera UID nuovi, come ha
  // fatto mkvmerge nel merge di un file di MakeMKV.
  const pl = plan(S);
  const request = { reference, plan: pl, measureTrackId: MEASURE };
  // Gli UID come testo: sono interi a 64 bit.
  const uids = (file: string) => run('ffprobe', ['-v', 'error', '-show_chapters', '-of', 'json', file]).match(/"id": -?\d+/g);

  const renumbered = await build(pl);
  run('mkvpropedit', ['-q', renumbered.file, '--chapters', p('chapters.txt')]);
  assert.notDeepEqual(uids(renumbered.file), uids(reference.path));
  const v = await verifyBuild(request, renumbered, cal);
  assert.equal(v.checks.find((c) => c.name === 'layout')!.result, 'pass');
  await commitBuild(renumbered);

  writeFileSync(p('renamed.txt'), CHAPTERS.replace('Due', 'Tre'));
  const renamed = await build(pl);
  run('mkvpropedit', ['-q', renamed.file, '--chapters', p('renamed.txt')]);
  await assert.rejects(verifyBuild(request, renamed, cal), (e: unknown) => {
    failed(['layout'])(e);
    assert.match((e as Error).message, /chapters .*"title":"Tre".*expected those of the reference .*"title":"Due"/);
    return true;
  });
});
