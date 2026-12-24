import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { runCli } from '../src/cli.js';
import {
  DoviRefusedError,
  barsDiffer,
  checkDoviInputs,
  compareLight,
  decideOffset,
  largestPicture,
  matchCuts,
  tracksOnlyInSource,
  windowStarts,
  type DoviWindow,
} from '../src/dovi.js';
import { remuxArguments } from '../src/dovi-build.js';
import { loadCalibration } from '../src/calibration.js';
import type { InputFile, InputTrack } from '../src/inputs.js';
import type { Report } from '../src/report.js';
import { DEFAULT_TOOLS, checkDoviTools, parseDoviToolVersion, type ToolPaths } from '../src/tools.js';
import { FPS, doviFile, frameCount, hasDoviTool, hdr10File, shortCalibration, shots } from './helpers/dovi.js';
import { run, tempDir, writtenByFfmpeg } from './helpers/mkv.js';

const dir = tempDir();
after(() => rmSync(dir, { recursive: true, force: true }));
const cal = loadCalibration();
const onFiles = { skip: hasDoviTool ? false : 'dovi_tool is not installed' };

const refused = (code: string, text?: RegExp) => (e: unknown) => {
  assert.ok(e instanceof DoviRefusedError, String(e));
  assert.equal(e.code, code, e.message);
  if (text) assert.match(e.message, text);
  return true;
};

// ---------------------------------------------------------------- parti pure

const track = (t: Partial<InputTrack>): InputTrack => ({
  id: 0, type: 'audio', codec: 'E-AC-3', codecId: 'A_EAC3', profile: null, language: 'eng', languageIetf: null, channels: 6,
  channelLayout: null, streamIndex: 0, name: null, default: false, forced: false, commentary: false, visualImpaired: false,
  compression: null, startMs: 0, endMs: null, statistics: null, ...t,
});

function input(video: Partial<InputFile['video']>, tracks: InputTrack[] = []): InputFile {
  return {
    path: 'file.mkv',
    video: { trackId: 0, width: 3840, height: 2160, hdr: 'HDR10', dvProfile: null, codec: 'V_MPEGH/ISO/HEVC', bitrate: null, fps: FPS, durationMs: 1_000_000, ...video },
    tracks: [track({ type: 'video', codec: 'HEVC/H.265/MPEG-H' }), ...tracks],
  } as unknown as InputFile;
}

test('i due file: il primo HDR10 o HDR10+, il secondo Dolby Vision 5 o 8, stessa risoluzione', () => {
  const dv = input({ hdr: 'DV', dvProfile: 5 });
  checkDoviInputs({ video: input({}), source: dv });
  checkDoviInputs({ video: input({ hdr: 'HDR10+' }), source: input({ hdr: 'DV', dvProfile: 8 }) });
  for (const video of [input({ hdr: 'SDR' }), input({ hdr: 'HLG' }), dv, input({ codec: 'V_AV1' })]) {
    assert.throws(() => checkDoviInputs({ video, source: dv }), refused('DOVI_BASE_NOT_HDR10'));
  }
  for (const source of [input({}), input({ hdr: 'DV', dvProfile: 7 }), input({ hdr: 'DV', dvProfile: 10, codec: 'V_AV1' })]) {
    assert.throws(() => checkDoviInputs({ video: input({}), source }), refused('DOVI_MISSING'));
  }
  assert.throws(
    () => checkDoviInputs({ video: input({}), source: input({ hdr: 'DV', dvProfile: 5, width: 1920, height: 1080 }) }),
    refused('DOVI_FRAMING_DIFFERS', /3840x2160 and 1920x1080/),
  );
});

test('le tracce che ha solo il secondo file', () => {
  const eng = track({ id: 1 });
  const video = input({}, [eng, track({ id: 2, type: 'subtitles', codec: 'SubRip/SRT', channels: null })]);
  const source = input({}, [
    track({ id: 1 }),
    track({ id: 2, language: 'ita' }),
    track({ id: 3 }),
    track({ id: 4, type: 'subtitles', codec: 'HDMV PGS', channels: null }),
    track({ id: 5, type: 'subtitles', codec: 'SubRip/SRT', channels: null, forced: true }),
  ]);
  // Le due inglesi uguali valgono due; un sottotitolo in un altro formato è lo stesso.
  assert.deepEqual(tracksOnlyInSource({ video, source }).map((t) => t.id), [2, 3, 5]);
});

test('lo spostamento di una finestra dai suoi tagli', () => {
  const scenes = new Set([0, 40, 95, 130, 188, 260, 300]);
  const cuts = [47, 102, 137, 195];
  assert.deepEqual(matchCuts(cuts, scenes, 100, cal), { matched: 4, secondBest: 1, offsetFrames: 7, valid: true });
  assert.deepEqual(matchCuts([], scenes, 100, cal), { matched: 0, secondBest: 0, offsetFrames: 0, valid: false });
  // Tagli a passo fisso: ogni spostamento multiplo va quasi altrettanto bene.
  const even = new Set([0, 10, 20, 30, 40, 50, 60]);
  assert.equal(matchCuts([10, 20, 30, 40], even, 60, cal).valid, false);
});

const window = (offsetFrames: number, valid = true): DoviWindow =>
  ({ startMs: 0, endMs: 0, cuts: 9, matched: 9, secondBest: 1, offsetFrames, valid, bars: null });

test('lo spostamento del film: DOVI_NOT_ALIGNED e DOVI_FRAMES_DIFFER', () => {
  const same = Array.from({ length: 8 }, () => window(5));
  assert.deepEqual(decideOffset(same, 1010, 1000, FPS, cal), { offsetFrames: 5, added: { start: 5, end: 5 }, removed: { start: 0, end: 0 } });
  const before = Array.from({ length: 8 }, () => window(-5));
  assert.deepEqual(decideOffset(before, 990, 1000, FPS, cal), { offsetFrames: -5, added: { start: 0, end: 0 }, removed: { start: 5, end: 5 } });

  const few = [...same.slice(0, 3), ...Array.from({ length: 5 }, () => window(90, false))];
  assert.throws(() => decideOffset(few, 1010, 1000, FPS, cal), refused('DOVI_NOT_ALIGNED', /3 of 8/));
  assert.throws(() => decideOffset([...same.slice(0, 7), window(6)], 1010, 1000, FPS, cal), refused('DOVI_FRAMES_DIFFER', /changes along/));
  // Un minuto in più alla fine può essere un altro montaggio.
  assert.throws(() => decideOffset(same, 1005 + 60 * 24, 1000, FPS, cal), refused('DOVI_FRAMES_DIFFER', /at the end/));
});

test('le bande: immagine più grande e tolleranza', () => {
  const bars = { left: 0, right: 0, top: 276, bottom: 276 };
  const size = { width: 3840, height: 2160 };
  assert.deepEqual(largestPicture([bars, { ...bars, top: 280, bottom: 0 }]), { ...bars, bottom: 0 });
  assert.equal(largestPicture([]), null);
  assert.equal(barsDiffer(bars, { ...bars, top: 280 }, size, cal), false);
  assert.equal(barsDiffer(bars, { ...bars, top: 0 }, size, cal), true);
});

test('le finestre stanno dentro il video, anche se è più corto', () => {
  const starts = windowStarts(1_000_000, 60_000, 8);
  assert.equal(starts.length, 8);
  assert.ok(starts[0]! > 0 && starts[7]! + 60_000 < 1_000_000);
  assert.deepEqual(windowStarts(30_000, 60_000, 3), [0, 0, 0]);
});

test('la luminosità dichiarata contro quella misurata', () => {
  const scenes = (shift: number) => Array.from({ length: 20 }, (_, i) => ({
    declaredMean: 900 + i * 50, measuredMean: 900 + i * 50 + shift + (i % 2) * 10, declaredMax: 2000, measuredMax: 1950,
  }));
  const near = compareLight(scenes(10), cal);
  assert.equal(near.far, false);
  assert.equal(near.luminance?.scenes, 20);
  assert.equal(near.luminance?.maxDifference, -50);
  assert.equal(compareLight(scenes(-400), cal).far, true);
  // Nessun legame tra le due, anche con la stessa media.
  const unrelated = scenes(0).map((s, i) => ({ ...s, measuredMean: 1400 + (i % 2 ? 60 : -60) }));
  assert.equal(compareLight(unrelated, cal).far, true);
  assert.deepEqual(compareLight(scenes(0).slice(0, 4), cal), { luminance: null, far: false });
});

test('il remux rimette lingua, nome, flag e colori del contenitore, e l\'ordine delle tracce', () => {
  const video = input({ trackId: 1 });
  video.tracks = [
    track({ id: 0 }),
    track({ id: 1, type: 'video', codec: 'HEVC/H.265/MPEG-H', languageIetf: 'en-US', default: true }),
    track({ id: 2, type: 'subtitles', codec: 'HDMV PGS', codecId: 'S_HDMV/PGS' }),
  ];
  const args = remuxArguments(video, { track_name: 'Nome', color_range: 1, max_luminance: 1000, pixel_dimensions: '3840x2160', display_dimensions: '3840x2160' }, 'v.hevc', 't.txt', 'o.mkv');
  const after = (option: string) => args[args.indexOf(option) + 1];
  assert.equal(after('--language'), '0:en-US');
  assert.equal(after('--track-name'), '0:Nome');
  assert.equal(after('--default-track-flag'), '0:1');
  assert.equal(after('--colour-range'), '0:1');
  assert.equal(after('--max-luminance'), '0:1000');
  assert.equal(after('--track-order'), '1:0,0:0,1:2');
  assert.equal(after('--compression'), '2:none');
  assert.ok(!args.includes('--display-dimensions') && args.includes('--no-video'));
});

test('dovi_tool: versione, TOOL_MISSING e TOOL_TOO_OLD', async () => {
  assert.deepEqual(parseDoviToolVersion('dovi_tool 2.3.4\n'), [2, 3, 4]);
  assert.equal(parseDoviToolVersion('altro 2.3.4'), null);
  const fake = (name: string, text: string) => {
    const path = join(dir, name);
    writeFileSync(path, `#!/bin/sh\necho '${text}'\n`);
    chmodSync(path, 0o755);
    return path;
  };
  const code = (wanted: string) => (e: unknown) => (e as { code?: string }).code === wanted;
  await assert.rejects(checkDoviTools({ ...DEFAULT_TOOLS, dovi_tool: join(dir, 'missing') }), code('TOOL_MISSING'));
  await assert.rejects(checkDoviTools({ ...DEFAULT_TOOLS, dovi_tool: fake('impostor', 'ciao') }), code('TOOL_MISSING'));
  await assert.rejects(checkDoviTools({ ...DEFAULT_TOOLS, dovi_tool: fake('old', 'dovi_tool 2.2.9') }), code('TOOL_TOO_OLD'));
  assert.equal(await checkDoviTools({ ...DEFAULT_TOOLS, dovi_tool: fake('new', 'dovi_tool 2.4.0') }), '2.4.0');
});

test('in CI dovi_tool c\'è: le prove su file non si saltano', { skip: process.env.CI ? false : 'only in CI' }, () => {
  assert.ok(hasDoviTool, 'dovi_tool is missing: run scripts/install-dovi-tool.sh');
});

// ---------------------------------------------------------------- riga di comando

async function dovi(name: string, files: readonly string[], extra: readonly string[] = [], tools?: ToolPaths, signal?: AbortSignal) {
  const report = join(dir, `${name}.json`);
  const output = join(dir, `${name}-out.mkv`);
  const stderr: string[] = [];
  const code = await runCli(['dovi', ...files, '--output', output, '--report', report, ...extra], {
    env: { DYADRR_ITALIAN: 'non-valido' }, cwd: dir, stdout: () => undefined, stderr: (t) => stderr.push(t),
    calibration: shortCalibration(), ...(tools ? { tools } : {}), ...(signal ? { signal } : {}),
  });
  return { code, output, stderr: stderr.join(''), report: JSON.parse(readFileSync(report, 'utf8')) as Report };
}

const warnings = (r: Report) => r.warnings.map((w) => w.code);

test('gli argomenti di dovi', async () => {
  const bad = async (argv: string[], text: RegExp) => {
    const report = join(dir, 'args.json');
    const code = await runCli([...argv, '--report', report], { env: {}, cwd: dir, stdout: () => undefined, stderr: () => undefined });
    const r = JSON.parse(readFileSync(report, 'utf8')) as Report;
    assert.equal(code, 30);
    assert.equal(r.mode, 'dovi');
    assert.equal(r.reasons[0]?.code, 'BAD_ARGUMENTS');
    assert.match(r.reasons[0]!.message, text);
  };
  await bad(['dovi', 'a.mkv', 'b.mkv'], /dovi needs --output/);
  await bad(['dovi', 'a.mkv', '--output', 'c.mkv'], /takes two MKV files, 1 given/);
  await bad(['dovi', 'a.mkv', 'b.mkv', '--output', 'c.mkv', '--italian', 'all'], /--italian is not for dovi/);
  await bad(['dovi', 'a.mkv', 'b.mkv', '--output', 'c.mkv', '--inputs', 'delete'], /--inputs is not for dovi/);
});

// Le coppie si preparano una volta sola, insieme.
const film = shots(7);
const logo = [{ frames: 24, light: 0.4 }];
const tail = [{ frames: 12, light: 0.3 }];
const cache = new Map<string, Promise<string>>();
const once = (name: string, make: () => Promise<string>) => cache.get(name) ?? cache.set(name, make()).get(name)!;
const video = () => once('video', () => hdr10File(dir, 'video', film));
const p5 = () => once('p5', () => doviFile(dir, 'p5', film, { trims: true }));

test('P5 e HDR10 dello stesso film: un file 8.1 con tutto quello del primo', onFiles, async () => {
  const [a, b] = await Promise.all([video(), p5()]);
  const { code, output, report, stderr } = await dovi('same', [a, b], ['--progress', 'json']);
  assert.equal(code, 0, JSON.stringify(report.reasons));
  assert.equal(report.mode, 'dovi');
  assert.equal(report.decision, 'eligible');
  assert.equal(report.summary?.kind, 'dolby-vision');
  assert.ok(report.tools?.dovi_tool);
  assert.deepEqual(report.dovi?.checks.map((c) => [c.name, c.result]), ['layout', 'video', 'rpu', 'other-tracks', 'duration'].map((n) => [n, 'pass']));
  assert.equal(report.dovi?.source?.profile, 5);
  assert.equal(report.dovi?.offsetFrames, 0);
  assert.deepEqual(report.dovi?.added, { start: 0, end: 0 });
  assert.equal(report.dovi?.videoFrames, frameCount(film));
  assert.ok(Math.abs(report.dovi!.luminance!.meanDifference) < 60, JSON.stringify(report.dovi?.luminance));
  assert.equal(report.output?.delivered, true);
  // L'audio italiano è solo nel secondo: resta fuori, e si dice.
  assert.deepEqual(warnings(report), ['DOVI_TRACKS_LEFT_OUT']);
  assert.deepEqual(report.dovi?.tracksLeftOut.map((t) => t.language), ['ita']);

  const phases = stderr.split('\n').filter((l) => l).map((l) => JSON.parse(l) as { event: string; phase?: string }).filter((e) => e.event === 'phase').map((e) => e.phase);
  assert.deepEqual(phases, ['read', 'rpu', 'align', 'extract', 'inject', 'merge', 'verify']);
  // Nella lettura del Dolby Vision l'avanzamento sale fino in fondo, un file dopo l'altro (#111).
  const read = stderr.split('\n').filter((l) => l).map((l) => JSON.parse(l) as { event: string; phase?: string; percent?: number | null }).filter((e) => e.event === 'progress' && e.phase === 'rpu').map((e) => e.percent);
  assert.equal(read[0], null);
  assert.equal(read.at(-1), 100);
  const known = read.slice(1) as number[];
  assert.deepEqual(known, [...new Set(known)].sort((x, y) => x - y));

  const id = JSON.parse(run('mkvmerge', ['-J', output])) as { container: { properties: { title?: string } }; tracks: { type: string; properties: Record<string, unknown> }[]; chapters: unknown[] };
  assert.equal(id.container.properties.title, 'Episodio di prova');
  assert.equal(id.chapters.length, 1);
  assert.deepEqual(id.tracks.map((t) => [t.type, t.properties.language, t.properties.forced_track]), [['video', 'und', false], ['audio', 'eng', false], ['subtitles', 'eng', true]]);
  assert.equal(id.tracks[0]!.properties.track_name, 'Video di prova');
  assert.match(run('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_streams', output]), /dv_profile=8[\s\S]*dv_bl_signal_compatibility_id=1/);
  // Niente avanzi.
  assert.ok(!existsSync(join(dir, '.dyadrr')));
});

test('primo file scritto da ffmpeg: passa le verifiche, e il video resta dichiarato progressivo (#107)', onFiles, async () => {
  const [a, b] = await Promise.all([video(), p5()]);
  const first = await writtenByFfmpeg(a, [join(dir, 'video-eng.mka')], join(dir, 'ffmpeg.mkv'));
  const { code, output, report } = await dovi('ffmpeg-pair', [first, b]);
  assert.equal(code, 0, JSON.stringify(report.reasons));
  assert.ok(report.dovi?.checks.length === 5 && report.dovi.checks.every((c) => c.result === 'pass'));
  assert.match(run('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_streams', output]), /field_order=progressive/);
});

test('fotogrammi in più nel video, bande e valori statici: la RPU si adatta al primo file', onFiles, async () => {
  const mastering = { max: 40_000_000, min: 50, cll: 1500, fall: 300 };
  const [a, b] = await Promise.all([
    hdr10File(dir, 'long', [...logo, ...film, ...tail], { bars: 22, mastering }),
    doviFile(dir, 'barred', film, { bars: 22, level5: 22 }),
  ]);
  const { code, output, report } = await dovi('long-pair', [a, b]);
  assert.equal(code, 0, JSON.stringify(report.reasons));
  assert.equal(report.dovi?.offsetFrames, 24);
  assert.deepEqual(report.dovi?.added, { start: 24, end: 12 });
  assert.deepEqual(report.dovi?.bars?.source, { left: 0, right: 0, top: 22, bottom: 22 });
  assert.equal(report.dovi?.bars?.sourceFrom, 'level5');
  // Misurate, entro il bordo che la codifica sfuma.
  for (const side of ['top', 'bottom'] as const) assert.ok(Math.abs(report.dovi!.bars!.video[side] - 22) <= 1, side);
  assert.ok(warnings(report).includes('DOVI_POOR_RPU'));

  run('mkvextract', ['-q', output, 'tracks', `0:${join(dir, 'long-out.hevc')}`]);
  run('dovi_tool', ['extract-rpu', join(dir, 'long-out.hevc'), '-o', join(dir, 'long-out.rpu')]);
  const info = run('dovi_tool', ['info', '-s', join(dir, 'long-out.rpu')]);
  assert.match(info, new RegExp(`Frames: ${frameCount(film) + 36}`));
  assert.match(info, /Profile: 8/);
  assert.match(info, /top=22, bottom=22/);
  assert.match(info, /L6 metadata: Mastering display: 0\.0050\/4000 nits\. MaxCLL: 1500 nits, MaxFALL: 300 nits/);
});

test('fotogrammi in più nel file Dolby Vision: le RPU senza fotogramma si tolgono', onFiles, async () => {
  const [a, b] = await Promise.all([video(), doviFile(dir, 'dv-long', [...logo, ...film, ...tail])]);
  const { code, report } = await dovi('dv-long-pair', [a, b]);
  assert.equal(code, 0, JSON.stringify(report.reasons));
  assert.equal(report.dovi?.offsetFrames, -24);
  assert.deepEqual(report.dovi?.removed, { start: 24, end: 12 });
});

test('un fotogramma perso a metà: DOVI_FRAMES_DIFFER', onFiles, async () => {
  const cut = film.map((x, i) => (i === 16 ? { ...x, frames: x.frames - 1 } : x));
  const [a, b] = await Promise.all([hdr10File(dir, 'cut', cut), p5()]);
  const { code, output, report } = await dovi('cut-pair', [a, b]);
  assert.equal(code, 20);
  assert.equal(report.decision, 'refused');
  assert.equal(report.reasons[0]?.code, 'DOVI_FRAMES_DIFFER');
  assert.equal(report.reasons[0]?.explanation?.kind, 'dovi-frames-differ');
  assert.equal(report.output, null);
  assert.ok(!existsSync(output));
});

test('un altro episodio: DOVI_NOT_ALIGNED', onFiles, async () => {
  const [a, b] = await Promise.all([hdr10File(dir, 'other', shots(4321)), p5()]);
  const { code, report } = await dovi('other-pair', [a, b]);
  assert.equal(code, 20);
  assert.equal(report.reasons[0]?.code, 'DOVI_NOT_ALIGNED');
});

test('bande diverse nei due file, misurate nell\'immagine: DOVI_FRAMING_DIFFERS', onFiles, async () => {
  const [a, b] = await Promise.all([hdr10File(dir, 'scope', film, { bars: 22 }), p5()]);
  const { code, report } = await dovi('scope-pair', [a, b]);
  assert.equal(code, 20);
  assert.equal(report.reasons[0]?.code, 'DOVI_FRAMING_DIFFERS');
  assert.equal(report.dovi?.bars?.sourceFrom, 'picture');
});

test('luminosità lontana e bande che cambiano: DOVI_MASTER_DIFFERS e DOVI_BARS_VARY, ma il file esce', onFiles, async () => {
  const [a, b] = await Promise.all([video(), doviFile(dir, 'bright', film, { brighter: 500 })]);
  const { code, report } = await dovi('bright-pair', [a, b]);
  assert.equal(code, 0, JSON.stringify(report.reasons));
  assert.ok(warnings(report).includes('DOVI_MASTER_DIFFERS'), warnings(report).join());
  assert.ok(!warnings(report).includes('DOVI_BARS_VARY'));

  // Metà del film con le bande, l'altra senza, nei due file; il secondo non lo dichiara.
  const half = film.map((x, i) => (i < film.length / 2 ? { ...x, bars: 22 } : x));
  const [c, d] = await Promise.all([hdr10File(dir, 'half', half), doviFile(dir, 'half-dv', half)]);
  const varied = await dovi('half-pair', [c, d]);
  assert.equal(varied.code, 0, JSON.stringify(varied.report.reasons));
  assert.ok(warnings(varied.report).includes('DOVI_BARS_VARY'), warnings(varied.report).join());
  assert.equal(varied.report.dovi?.bars?.video.top, 0);
});

test('se il file finale non è quello previsto: VERIFY_FAILED, e nessun file', onFiles, async () => {
  // Un mkvmerge che cambia il titolo quando scrive.
  const wrapper = join(dir, 'mkvmerge-title');
  writeFileSync(wrapper, '#!/bin/sh\ncase "$1" in\n  -J|--version) exec mkvmerge "$@";;\n  *) exec mkvmerge --title Altro "$@";;\nesac\n');
  chmodSync(wrapper, 0o755);
  const [a, b] = await Promise.all([video(), p5()]);
  const { code, output, report } = await dovi('broken', [a, b], [], { ...DEFAULT_TOOLS, mkvmerge: wrapper });
  assert.equal(code, 40);
  assert.equal(report.reasons[0]?.code, 'VERIFY_FAILED');
  assert.equal(report.dovi?.checks.find((c) => c.name === 'layout')?.result, 'fail');
  assert.equal(report.output, null);
  assert.ok(!existsSync(output));
  assert.ok(!readdirSync(dir).includes('.dyadrr'));
});

test('annullato durante la lettura del Dolby Vision: CANCELLED, niente avanzi', onFiles, async () => {
  const [a, b] = await Promise.all([video(), p5()]);
  const controller = new AbortController();
  const slow = join(dir, 'dovi-slow');
  writeFileSync(slow, '#!/bin/sh\ncase "$1" in\n  --version) exec dovi_tool "$@";;\n  *) exec sleep 30;;\nesac\n');
  chmodSync(slow, 0o755);
  setTimeout(() => controller.abort(new Error('basta')), 1500);
  const { code, output, report } = await dovi('stopped', [a, b], [], { ...DEFAULT_TOOLS, dovi_tool: slow }, controller.signal);
  assert.equal(code, 50);
  assert.equal(report.decision, 'cancelled');
  assert.ok(!existsSync(output));
  assert.ok(!readdirSync(dir).includes('.dyadrr'));
});
