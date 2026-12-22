import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildMerge, commitBuild, type Build } from '../src/build.js';
import { loadCalibration } from '../src/calibration.js';
import type { GivenChoices } from '../src/choices.js';
import { DyadrrError } from '../src/codes.js';
import { readInput, type InputFile } from '../src/inputs.js';
import { planMerge, startCuts, type Plan } from '../src/plan.js';
import { comparePlan, type ExpectedReport } from '../src/report.js';
import { checkSelection, droppedReference, parseTrackList, type TrackSelection } from '../src/selection.js';
import { verifyBuild } from '../src/verify.js';
import { runAsync, settle, tempDir } from './helpers/mkv.js';
import { writeSup } from './helpers/pgs.js';

// Tracce scelte una per una (studio §8.1) su MKV veri, generati al volo: gli
// elenchi, il piano, la costruzione e le verifiche. Il film dura 30 s. Il
// riferimento ha audio inglese e francese, un PGS inglese forced e uno
// italiano. Il donatore ha video, italiano che finisce a 20 s, un commento
// italiano di 34 s, inglese in AC3 e in FLAC di 34 s, giapponese da 3 a
// 15 s, un PGS italiano, uno inglese e un testo inglese.

const SECONDS = 30;
const LONG = 34;
const cal = loadCalibration();

let dir: string;
const p = (name: string) => join(dir, name);
let reference: InputFile;
let donor: InputFile;

/** Le tracce del donatore, per ID di mkvmerge. */
const D = { video: 0, ita: 1, comment: 2, eng: 3, engFlac: 4, jpn: 5, itaPgs: 6, engPgs: 7, engText: 8 };
const R = { video: 0, eng: 1, fre: 2, engPgs: 3, itaPgs: 4 };

before(async () => {
  dir = tempDir();
  const video = (name: string, size: string) => runAsync('ffmpeg', [
    '-v', 'error', '-y', '-f', 'lavfi', '-i', `testsrc2=size=${size}:rate=24000/1001`, '-t', String(SECONDS),
    '-c:v', 'libx264', '-preset', 'ultrafast', '-g', '24', p(name),
  ]);
  const tone = (name: string, frequency: number, codec: string, seconds: number) => runAsync('ffmpeg', [
    '-v', 'error', '-y', '-f', 'lavfi', '-i', `sine=f=${frequency}:sample_rate=48000:duration=${seconds}`, '-ac', '2', '-c:a', codec, p(name),
  ]);
  await Promise.all([
    video('ref-video.mkv', '320x180'),
    video('donor-video.mkv', '160x90'),
    tone('eng.mka', 300, 'ac3', SECONDS),
    tone('fre.mka', 350, 'ac3', SECONDS),
    tone('ita.mka', 440, 'ac3', 20),
    tone('comment.mka', 500, 'ac3', LONG),
    tone('donor-eng.mka', 300, 'ac3', LONG),
    tone('donor-eng-flac.mka', 300, 'flac', LONG),
    tone('jpn.mka', 600, 'ac3', 12),
  ]);
  const text = (cues: [number, number][]) => cues.map(([a, b], i) => `${i + 1}\n00:00:${String(a).padStart(2, '0')},000 --> 00:00:${String(b).padStart(2, '0')},000\nLine ${i + 1}\n`).join('\n');
  writeSup(p('ref-eng.sup'), [[3, 5]]);
  writeSup(p('ref-ita.sup'), [[8, 9]]);
  writeSup(p('ita.sup'), [[2, 4], [15, 17]]);
  // Il secondo è a schermo a 25 s, il confine del materiale in comune.
  writeSup(p('eng.sup'), [[2, 4], [24, 26], [28, 29]]);
  writeFileSync(p('eng.srt'), text([[2, 4], [24, 27], [28, 29]]));
  await Promise.all([
    runAsync('mkvmerge', [
      '-q', '-o', p('reference.mkv'), p('ref-video.mkv'),
      '--language', '0:eng', p('eng.mka'),
      '--language', '0:fre', p('fre.mka'),
      '--language', '0:eng', '--forced-display-flag', '0:1', p('ref-eng.sup'),
      '--language', '0:ita', p('ref-ita.sup'),
    ]),
    runAsync('mkvmerge', [
      '-q', '-o', p('donor.mkv'), p('donor-video.mkv'),
      '--language', '0:ita', '--track-name', '0:Italiano', p('ita.mka'),
      '--language', '0:ita', '--track-name', '0:Commento', p('comment.mka'),
      '--language', '0:eng', '--track-name', '0:Originale', p('donor-eng.mka'),
      '--language', '0:eng', p('donor-eng-flac.mka'),
      '--language', '0:jpn', '--sync', '0:3000', p('jpn.mka'),
      '--language', '0:ita', p('ita.sup'),
      '--language', '0:eng', '--forced-display-flag', '0:1', p('eng.sup'),
      '--language', '0:eng', p('eng.srt'),
    ]),
  ]);
  reference = await readInput(settle(p('reference.mkv')), { calibration: cal });
  donor = await readInput(settle(p('donor.mkv')), { calibration: cal });
});

after(() => rmSync(dir, { recursive: true, force: true }));

// ---------------------------------------------------------------- aiuti

const choices = (values: Record<string, string>): GivenChoices =>
  Object.fromEntries(Object.entries(values).map(([k, v]) => [k, { value: v, origin: 'option' }])) as GivenChoices;

const FULL_FILM = { startMs: 0, endMs: SECONDS * 1000 };

/** Il piano con S, scelte ed elenchi dati; il livello nei punti di taglio non conta qui. */
function plan(selection: Partial<TrackSelection>, options: { offsetMs?: number; values?: Record<string, string>; common?: Plan['commonMaterial'] } = {}): Plan {
  const input = {
    reference, donor, offsetMs: options.offsetMs ?? 0, commonMaterial: options.common ?? FULL_FILM,
    selection: { donor: null, reference: null, ...selection },
  };
  const cutLevels = startCuts(input).flatMap((c) => c.trackIds.map((trackId) => ({ atMs: c.atMs, trackId, levelDbfs: -90 })));
  return planMerge({ ...input, choices: choices(options.values ?? {}), cutLevels }, cal);
}

let outputs = 0;
async function merged(pl: Plan): Promise<Build> {
  const d = p(`out-${++outputs}`);
  mkdirSync(d);
  return buildMerge({ reference, donor, plan: pl, output: join(d, 'Film.mkv') });
}

const layout = (b: Build) => b.tracks.map((t) => `${t.source === 'reference' ? 'r' : 'd'}${t.sourceTrackId}`);
const codes = (pl: Plan) => pl.warnings.map((w) => w.code);
const badArguments = (message: RegExp) => (e: unknown) =>
  e instanceof DyadrrError && e.code === 'BAD_ARGUMENTS' && message.test(e.message);

// ---------------------------------------------------------------- elenchi

test('elenchi: ID separati da virgole; vuoti, sbagliati o ripetuti sono BAD_ARGUMENTS; none solo per il riferimento', () => {
  assert.deepEqual(parseTrackList('--donor-tracks', '1,2, 12'), [1, 2, 12]);
  assert.deepEqual(parseTrackList('--reference-tracks', 'none', true), []);
  for (const value of ['', '1,', ',1', 'a', '-1', '1.5', '1;2', 'none']) {
    assert.throws(() => parseTrackList('--donor-tracks', value), badArguments(/--donor-tracks ".*" is not valid \(expected track IDs separated by commas\)/), value);
  }
  assert.throws(() => parseTrackList('--reference-tracks', 'none,1', true), badArguments(/, or none\)/));
  assert.throws(() => parseTrackList('--donor-tracks', '1,2,1'), badArguments(/track 1 is given more than once/));
});

test('elenchi contro i file: ID che non c\'è, video, sottotitolo né PGS né di testo, nessun audio italiano', () => {
  const check = (selection: Partial<TrackSelection>, from = donor) => checkSelection({ donor: null, reference: null, ...selection }, reference, from);
  check({ donor: [D.ita, D.eng, D.engText], reference: [] });
  check({ reference: [R.eng, R.itaPgs] });
  assert.throws(() => check({ donor: [D.ita, 99] }), badArguments(/--donor-tracks: the donor .*donor\.mkv has no track 99/));
  assert.throws(() => check({ donor: [D.video, D.ita] }), badArguments(/track 0 of the donor is video/));
  assert.throws(() => check({ donor: [D.eng, D.itaPgs] }), badArguments(/at least one Italian audio track is needed/));
  assert.throws(() => check({ reference: [R.video, R.eng] }), badArguments(/track 0 of the reference is video/));
  assert.throws(() => check({ reference: [7] }), badArguments(/--reference-tracks: the reference .* has no track 7/));
  const vobsub = { ...donor, tracks: donor.tracks.map((t) => (t.id === D.engPgs ? { ...t, codec: 'VobSub', codecId: 'S_VOBSUB' } : t)) };
  assert.throws(() => check({ donor: [D.ita, D.engPgs] }, vobsub), badArguments(/subtitle track 7 of the donor is neither PGS nor text \(VobSub\)/));
});

// ---------------------------------------------------------------- piano

test('piano: è quello dell\'italiano scelto; le scelte che gli elenchi decidono si ignorano, le esclusioni non danno avvisi', () => {
  const without = plan({}, { values: { italian: 'main', referenceItalianSubs: 'drop' } });
  assert.equal(without.selection, null);
  assert.deepEqual(codes(without), ['ITALIAN_TRACKS_SKIPPED', 'REFERENCE_HAS_ITALIAN_SUBS', 'NO_FORCED_ITALIAN_SUBS']);

  const pl = plan({ donor: [D.eng, D.ita, D.engText], reference: [R.fre] }, { values: { italian: 'all', referenceItalianSubs: 'keep' } });
  assert.deepEqual(pl.pending, []);
  const status = (name: string) => pl.choices.find((c) => c.name === name)!.status;
  assert.deepEqual([status('italian'), status('referenceItalianSubs')], ['ignored', 'ignored']);
  assert.deepEqual(pl.audio.map((a) => [a.id, a.taken]), [[D.ita, true], [D.comment, false]]);
  assert.deepEqual(pl.subtitles.map((s) => [s.id, s.taken]), [[D.itaPgs, false]]);
  assert.deepEqual(pl.referenceItalianSubtitles.map((s) => [s.id, s.kept]), [[R.itaPgs, false]]);
  // Il forced inglese del riferimento non c'è più: niente da segnalare.
  assert.deepEqual(codes(pl), []);
  assert.deepEqual([pl.start, pl.end, pl.italian], [without.start, without.end, without.italian]);
  assert.deepEqual(pl.selection!.referenceDropped, [R.eng, R.engPgs, R.itaPgs]);
  assert.deepEqual(droppedReference(pl), [R.eng, R.engPgs, R.itaPgs]);
  assert.deepEqual(droppedReference(without), [R.itaPgs]);
  // L'inglese va oltre la fine del video: si taglia lì senza chiedere niente.
  const [eng] = pl.selection!.audio;
  assert.deepEqual([eng!.id, eng!.name, eng!.cutStartMs, eng!.cutEndMs, eng!.endMs], [D.eng, 'Originale', null, pl.film.endMs, pl.film.endMs]);
  assert.ok(Math.abs(eng!.sourceEndMs - LONG * 1000) < 40, String(eng!.sourceEndMs));

  // Solo il commento: è l'unico italiano, quindi il principale, e porta le sue scelte.
  const comment = plan({ donor: [D.comment] });
  assert.equal(comment.audio.find((a) => a.id === D.comment)!.role, 'main');
  assert.deepEqual(comment.pending, ['tail', 'referenceItalianSubs']);
});

test('tagli delle tracce in più: quelli dell\'italiano, altrimenti il valore prudente; keep le lascia', () => {
  const cutsOf = (pl: Plan, id: number) => {
    const t = [...pl.selection!.audio, ...pl.selection!.subtitles].find((x) => x.id === id)!;
    return [t.cutStartMs, t.cutEndMs];
  };
  const donorTracks = [D.ita, D.eng, D.jpn, D.engText];
  const reference = [R.eng];
  const narrow = { startMs: 5000, endMs: 25_000 };

  // Intro diversa: l'italiano chiede --edge-mismatch, e la fine è solo dell'inglese.
  const pending = plan({ donor: donorTracks, reference }, { common: narrow });
  assert.deepEqual(pending.pending, ['edgeMismatch']);
  assert.equal(pending.selection!.audio[0]!.startMs, null);
  const drop = plan({ donor: donorTracks, reference }, { common: narrow, values: { edgeMismatch: 'drop' } });
  assert.deepEqual([drop.start.cutMs, drop.end.cutMs], [5000, null]);
  assert.deepEqual(cutsOf(drop, D.eng), [5000, 25_000]);
  assert.deepEqual(cutsOf(drop, D.jpn), [5000, null]);
  assert.deepEqual(cutsOf(drop, D.engText), [5000, 25_000]);
  const keep = plan({ donor: donorTracks, reference }, { common: narrow, values: { edgeMismatch: 'keep' } });
  assert.deepEqual(cutsOf(keep, D.eng), [null, keep.film.endMs]);
  const keepAll = plan({ donor: donorTracks, reference }, { common: narrow, values: { edgeMismatch: 'keep', tail: 'keep' } });
  assert.deepEqual(cutsOf(keepAll, D.eng), [null, null]);
  assert.equal(keepAll.choices.find((c) => c.name === 'tail')!.status, 'ignored');

  // S negativo: prima dell'inizio del film si taglia sempre.
  const negative = plan({ donor: donorTracks, reference }, { offsetMs: -2000 });
  assert.deepEqual([negative.start.cutMs, cutsOf(negative, D.eng)], [0, [0, negative.film.endMs]]);
});

test('--expect: con gli elenchi non si confronta quello che dipende dalle tracce, il resto sì', () => {
  const analysis = plan({}, { values: { italian: 'main' } });
  const confirmed = (pl: Plan) => JSON.parse(JSON.stringify({ plan: pl, choices: pl.choices })) as ExpectedReport;
  const values = { italian: 'main', referenceItalianSubs: 'keep' };
  // Il commento porta --tail, che l'analisi con --italian main non chiedeva.
  assert.deepEqual(comparePlan(confirmed(analysis), plan({ donor: [D.ita, D.comment, D.eng] }, { values: { ...values, tail: 'trim' } })), []);
  assert.deepEqual(comparePlan(confirmed(analysis), plan({ donor: [D.ita], reference: [] }, { values })), []);

  // Senza l'elenco del donatore l'italiano si confronta ancora, e così S e confini.
  const all = comparePlan(confirmed(analysis), plan({ reference: [] }, { values: { italian: 'all', tail: 'trim' } }));
  assert.ok(all.includes('choice italian: "all", confirmed "main"'), all.join('\n'));
  assert.deepEqual(comparePlan(confirmed(analysis), plan({ donor: [D.ita], reference: [] }, { offsetMs: 40, common: { startMs: 100, endMs: 30_000 } })), [
    'plan offset: 40, confirmed 0',
    'plan common material: {"startMs":100,"endMs":30000}, confirmed {"startMs":0,"endMs":30000}',
  ]);

  // Il report di un merge con un elenco vuole lo stesso elenco, in qualsiasi ordine.
  const chosen = confirmed(plan({ donor: [D.ita, D.eng], reference: [] }));
  assert.deepEqual(comparePlan(chosen, plan({ donor: [D.eng, D.ita], reference: [] })), []);
  assert.deepEqual(comparePlan(chosen, plan({ donor: [D.ita], reference: [] })), [`plan donor tracks: [${D.ita}], confirmed [${D.ita},${D.eng}]`]);
});

// ---------------------------------------------------------------- merge

test('merge: tracce in più in coda al loro tipo, mai predefinite, ognuna con i suoi tagli; quelle tolte non ci sono', async () => {
  // Il materiale in comune finisce a 25 s; l'italiano finisce a 20 s: solo le tracce in più si tagliano, tranne il giapponese.
  const pl = plan(
    { donor: [D.ita, D.eng, D.engFlac, D.jpn, D.itaPgs, D.engPgs, D.engText], reference: [R.eng, R.engPgs] },
    { offsetMs: 500, common: { startMs: 500, endMs: 25_000 } },
  );
  assert.deepEqual(pl.pending, []);
  assert.equal(pl.end.cutMs, null);
  const b = await merged(pl);
  assert.deepEqual(layout(b), ['r0', 'd1', 'r1', 'd3', 'd4', 'd5', 'd6', 'r3', 'd7', 'd8']);
  assert.deepEqual(b.tracks.map((t) => [t.default, t.forced]).slice(1), [
    [true, false], [false, false], [false, false], [false, false], [false, false], // audio
    [false, false], [false, true], [false, true], [false, false], // sottotitoli
  ]);
  // Il PGS a schermo a 25 s si perde tutto; il testo tiene la sua durata.
  assert.deepEqual(b.droppedSubtitles, [{ trackId: D.engPgs, edge: 'end', cutMs: 25_000, subtitleStartMs: 24_500 }]);

  const v = await verifyBuild({ reference, plan: pl, measureTrackId: R.eng }, b, cal);
  assert.equal(v.result, 'pass');
  assert.deepEqual(v.italian.map((x) => [x.sourceTrackId, x.expectedStartMs, Math.round(x.expectedEndMs / 100) / 10]), [
    [D.ita, 500, 20.5], [D.eng, 500, 25], [D.engFlac, 500, 25], [D.jpn, 3500, 15.5],
  ]);
  await commitBuild(b);
  const out = await readInput(settle(b.output), { calibration: cal });
  assert.deepEqual(out.tracks.map((t) => [t.type, t.language, t.name]), [
    ['video', 'und', null],
    ['audio', 'ita', 'Italiano'], ['audio', 'eng', null], ['audio', 'eng', 'Originale'], ['audio', 'eng', null], ['audio', 'jpn', null],
    ['subtitles', 'ita', null], ['subtitles', 'eng', null], ['subtitles', 'eng', null], ['subtitles', 'eng', null],
  ]);
});

test('merge: taglio iniziale diverso per traccia, e un riferimento senza audio né sottotitoli', async () => {
  // S = −1500: tutto si taglia all'inizio del film, tranne il giapponese, che comincia dopo. In coda si taglia solo quello che va oltre il video.
  const pl = plan({ donor: [D.comment, D.engFlac, D.jpn, D.engText], reference: [] }, { offsetMs: -1500, values: { tail: 'trim' } });
  assert.deepEqual(pl.pending, []);
  const b = await merged(pl);
  assert.deepEqual(layout(b), ['r0', 'd2', 'd4', 'd5', 'd8']);
  const final = b.commands.at(-1)!.args;
  assert.ok(final.includes('--no-audio') && final.includes('--no-subtitles'), final.join(' '));
  const v = await verifyBuild({ reference, plan: pl, measureTrackId: R.eng }, b, cal);
  assert.equal(v.result, 'pass');
  assert.deepEqual(pl.selection!.audio.map((t) => [t.id, t.cutStartMs, t.cutEndMs]), [[D.engFlac, 0, pl.film.endMs], [D.jpn, null, null]]);
  assert.deepEqual(v.italian.map((x) => [x.sourceTrackId, x.expectedStartMs]), [[D.comment, 0], [D.engFlac, 0], [D.jpn, 1500]]);
  // Senza la lingua di misura il trasferimento non si può fare: si salta, senza bloccare.
  const transfer = v.checks.find((c) => c.name === 'transfer')!;
  assert.deepEqual([transfer.result, transfer.blocking], ['skipped', false]);
  assert.match(transfer.details[0]!, /no measure language \(reference track 1\)/);
  assert.deepEqual(v.warnings, []);
  await commitBuild(b);
});

test('merge: --reference-tracks da solo toglie le tracce non elencate e lascia l\'italiano com\'è', async () => {
  const pl = plan({ reference: [R.fre, R.itaPgs] }, { values: { italian: 'main' } });
  assert.deepEqual(pl.pending, []);
  const b = await merged(pl);
  assert.deepEqual(layout(b), ['r0', 'd1', 'r2', 'd6', 'r4']);
  const final = b.commands.at(-1)!.args;
  assert.equal(final[final.indexOf('--audio-tracks') + 1], '!1');
  assert.equal(final[final.indexOf('--subtitle-tracks') + 1], '!3');
  const v = await verifyBuild({ reference, plan: pl, measureTrackId: R.eng }, b, cal);
  assert.equal(v.result, 'pass');
  await commitBuild(b);

  // Le verifiche vogliono proprio le tracce dell'elenco.
  const wrong = await merged(pl);
  const other = plan({ reference: [R.eng, R.itaPgs] }, { values: { italian: 'main' } });
  await assert.rejects(verifyBuild({ reference, plan: other, measureTrackId: R.eng }, wrong, cal), /reference tracks \[0,2,4\] in the final file, expected \[0,1,4\]/);
});
