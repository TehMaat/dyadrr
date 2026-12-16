import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadCalibration } from '../src/calibration.js';
import { DyadrrError } from '../src/codes.js';
import {
  applyEndingCheck,
  checkStructure,
  checkpointPeak,
  decide,
  needsSecondTry,
  type AlternateMeasure,
  type AnchorMeasure,
  type CheckpointMeasure,
  type DecisionInput,
  type DecisionReport,
  type FileFacts,
  type Match,
} from '../src/decision.js';
import { videoResult, type VideoMeasure, type VideoWindow } from '../src/video.js';

// Serie sintetiche (studio §15, test 1e): nessun file, solo numeri. La coppia
// di base è un UHD inglese come riferimento e un BD italiano come donatore,
// con S = 1234,4 ms, 30 punti di conferma e un rumore di misura di ±1,5 ms.

const cal = loadCalibration();
const FPS = 24000 / 1001;
const DURATION = 7_200_000;
const S = 1234.4;
const START = 2000;
const END = DURATION - 10_000;

const reference = (): FileFacts => ({
  audio: [{ language: 'eng' }],
  video: { width: 3840, height: 2160, hdr: 'HDR10', codec: 'hevc', bitrate: 60e6, fps: FPS, durationMs: DURATION },
  truncated: false,
});
const donor = (): FileFacts => ({
  audio: [{ language: 'ita' }, { language: 'eng' }],
  video: { width: 1920, height: 1080, hdr: 'SDR', codec: 'h264', bitrate: 30e6, fps: 23.976, durationMs: DURATION + 20_000 },
  truncated: false,
});

const noise = (i: number) => 1.5 * Math.sin(i * 12.9898);
const match = (offsetMs: number, ncc = 0.9, ratio = 3): Match => ({ offsetMs, ncc, ratio });
const anchor = (fraction: number, offsetMs = S, ncc = 0.9, ratio = 3): AnchorMeasure => ({
  positionMs: Math.round(DURATION * fraction),
  ...match(offsetMs, ncc, ratio),
});

/** Posizioni distribuite in modo uniforme nel materiale in comune. */
const positions = (n = 30, start = START, end = END) =>
  Array.from({ length: n }, (_, i) => Math.round(start + ((i + 0.5) / n) * (end - start)));

/** Un punto con contenuto e un picco sicuro allo spostamento dato. */
const point = (positionMs: number, offsetMs: number): CheckpointMeasure => ({
  positionMs,
  energyDbfs: -22,
  local: match(offsetMs),
  wide: null,
  added: false,
});

/** Una serie di punti con lo spostamento dato in funzione della posizione. */
const series = (offsetAt: (positionMs: number) => number, pos = positions()) =>
  pos.map((p, i) => point(p, offsetAt(p) + noise(i)));

const base = (overrides: Partial<DecisionInput> = {}): DecisionInput => ({
  files: [reference(), donor()],
  originalLanguage: null,
  anchors: [anchor(0.15), anchor(0.25)],
  speedRatio: null,
  checkpoints: series(() => S),
  commonMaterial: { startMs: START, endMs: END, probes: [] },
  transfer: [0.15, 0.4, 0.6, 0.85].map((f) => ({ positionMs: DURATION * f, match: match(0.3, 0.7, 2) })),
  ...overrides,
});

const reasons = (r: DecisionReport) => r.reasons.map((x) => x.code);
const warnings = (r: DecisionReport) => r.warnings.map((x) => x.code);
const result = (r: DecisionReport, name: string) => r.checks.find((c) => c.name === name)?.result;

test('coppia idonea: spostamento costante, nessun avviso', () => {
  const r = decide(base(), cal);
  assert.equal(r.decision, 'eligible');
  assert.deepEqual(reasons(r), []);
  assert.deepEqual(warnings(r), []);
  assert.ok(r.checks.every((c) => c.result === 'pass'), JSON.stringify(r.checks));
  assert.deepEqual(r.roles, { reference: 0, donor: 1 });
  assert.equal(r.measureLanguage?.language, 'eng');
  assert.ok(r.checkpoints.every((p) => p.outcome === 'consistent'));
  assert.equal(r.calibration.version, cal.version);
});

test('S definitivo: mediana dei punti coerenti, intero solo alla fine', () => {
  const r = decide(base(), cal);
  assert.ok(r.offset);
  assert.ok(Math.abs(r.offset.medianMs - S) <= 1.5, String(r.offset.medianMs));
  assert.equal(r.offset.offsetMs, 1234);
  assert.ok(r.offset.dispersionMs <= 1.5);

  const negative = -2500.6;
  const n = decide(base({
    anchors: [anchor(0.15, negative)],
    checkpoints: positions().map((p) => point(p, negative)),
  }), cal);
  assert.equal(n.decision, 'eligible');
  assert.equal(n.offset?.offsetMs, -2501);
});

test('ruoli: il donatore è l\'unico file con audio italiano, in qualunque ordine', () => {
  const r = decide(base({ files: [donor(), reference()] }), cal);
  assert.equal(r.decision, 'eligible');
  assert.deepEqual(r.roles, { reference: 1, donor: 0 });
});

test('NO_ITALIAN_AUDIO: nessuno dei due file ha audio italiano; i controlli seguenti sono saltati', () => {
  // Un file con soli sottotitoli italiani non è un donatore: contano le tracce audio.
  const r = decide(base({ files: [reference(), { ...donor(), audio: [{ language: 'eng' }] }] }), cal);
  assert.equal(r.decision, 'refused');
  assert.deepEqual(reasons(r), ['NO_ITALIAN_AUDIO']);
  assert.equal(result(r, 'roles'), 'fail');
  assert.ok(r.checks.slice(1).every((c) => c.result === 'skipped'));
  assert.equal(r.roles, null);
});

test('BOTH_ITALIAN_AUDIO: entrambi i file hanno audio italiano', () => {
  const r = decide(base({ files: [{ ...reference(), audio: [{ language: 'it' }] }, donor()] }), cal);
  assert.deepEqual(reasons(r), ['BOTH_ITALIAN_AUDIO']);
});

test('NO_COMMON_LANGUAGE: nessuna lingua di misura in comune', () => {
  const r = decide(base({ files: [{ ...reference(), audio: [{ language: 'jpn' }] }, donor()] }), cal);
  assert.equal(r.decision, 'refused');
  assert.deepEqual(reasons(r), ['NO_COMMON_LANGUAGE']);
});

test('ORIGINAL_LANGUAGE_NOT_COMMON: la lingua originale non è in entrambi i file', () => {
  const r = decide(base({ originalLanguage: 'jpn' }), cal);
  assert.equal(r.decision, 'eligible');
  assert.deepEqual(warnings(r), ['ORIGINAL_LANGUAGE_NOT_COMMON']);
  assert.equal(r.measureLanguage?.language, 'eng');
  assert.equal(r.measureLanguage?.originalLanguage, 'jpn');
});

test('DONOR_BETTER_VIDEO: risoluzione più alta, o HDR più alto a parità di risoluzione', () => {
  const sharper = donor();
  sharper.video = { ...sharper.video, width: 3840, height: 2160, hdr: 'SDR' };
  const r1 = decide(base({ files: [{ ...reference(), video: { ...reference().video, width: 1920, height: 1080 } }, sharper] }), cal);
  assert.deepEqual(reasons(r1), ['DONOR_BETTER_VIDEO']);

  const dv = donor();
  dv.video = { ...dv.video, width: 3840, height: 2160, hdr: 'DV' };
  const r2 = decide(base({ files: [reference(), dv] }), cal);
  assert.deepEqual(reasons(r2), ['DONOR_BETTER_VIDEO']);

  // La risoluzione viene prima dell'HDR: un donatore 1080p DV non è migliore di un 2160p SDR.
  const sdr = reference();
  sdr.video = { ...sdr.video, hdr: 'SDR' };
  const dv1080 = donor();
  dv1080.video = { ...dv1080.video, hdr: 'DV' };
  assert.equal(decide(base({ files: [sdr, dv1080] }), cal).decision, 'eligible');
});

test('VIDEO_QUALITY_UNCERTAIN: stessa risoluzione, HDR e codec, bitrate del donatore oltre il margine', () => {
  const bd = (bitrate: number | null): FileFacts['video'] =>
    ({ width: 1920, height: 1080, hdr: 'SDR', codec: 'h264', bitrate, fps: FPS, durationMs: DURATION });

  const r = decide(base({ files: [{ ...reference(), video: bd(20e6) }, { ...donor(), video: bd(30e6) }] }), cal);
  assert.equal(r.decision, 'eligible');
  assert.deepEqual(warnings(r), ['VIDEO_QUALITY_UNCERTAIN']);
  assert.equal(r.warnings[0]?.value, 0.5);

  // Dentro il margine: niente avviso.
  const within = decide(base({ files: [{ ...reference(), video: bd(20e6) }, { ...donor(), video: bd(23e6) }] }), cal);
  assert.deepEqual(warnings(within), []);

  // Bitrate sconosciuto: il criterio si salta e il report lo dice.
  const unknown = decide(base({ files: [{ ...reference(), video: bd(null) }, { ...donor(), video: bd(30e6) }] }), cal);
  assert.deepEqual(warnings(unknown), []);
  assert.match(unknown.checks.find((c) => c.name === 'video')?.detail ?? '', /bitrate unknown/);
});

test('FPS_MISMATCH: framerate diversi nei metadati; 23,976 scritto in modi diversi è uguale', () => {
  const pal = donor();
  pal.video = { ...pal.video, fps: 24 };
  const r = decide(base({ files: [reference(), pal] }), cal);
  assert.equal(r.decision, 'refused');
  assert.deepEqual(reasons(r), ['FPS_MISMATCH']);
  assert.equal(result(r, 'framerate'), 'fail');
  // La riga 'donor' di base ha 23.976, il riferimento 24000/1001.
  assert.equal(result(decide(base(), cal), 'framerate'), 'pass');
});

test('FPS_MISMATCH: la diagnosi di velocità trova un rapporto 1,001', () => {
  const r = decide(base({ anchors: [anchor(0.15, S, 0.1), anchor(0.25, S, 0.12)], speedRatio: 1.001 }), cal);
  assert.deepEqual(reasons(r), ['FPS_MISMATCH']);
  assert.equal(result(r, 'anchor-match'), 'fail');
});

test('PAL_SPEEDUP: la diagnosi di velocità trova un rapporto PAL, in un verso o nell\'altro', () => {
  for (const ratio of [25 / 24, 24 / 25, 23.976 / 25]) {
    const r = decide(base({ anchors: [anchor(0.15, S, 0.1)], speedRatio: ratio }), cal);
    assert.deepEqual(reasons(r), ['PAL_SPEEDUP'], String(ratio));
  }
});

test('INPUT_TRUNCATED: un ingresso troncato è un errore, non un rifiuto', () => {
  const r = decide(base({ files: [reference(), { ...donor(), truncated: true }] }), cal);
  assert.equal(r.decision, 'error');
  assert.deepEqual(reasons(r), ['INPUT_TRUNCATED']);
  assert.equal(result(r, 'anchor-match'), 'skipped');
});

test('NO_MATCH: nessuna ancora abbastanza somigliante', () => {
  const r = decide(base({ anchors: [0.15, 0.25, 0.35, 0.5].map((f) => anchor(f, S, 0.3)) }), cal);
  assert.equal(r.decision, 'refused');
  assert.deepEqual(reasons(r), ['NO_MATCH']);
  assert.ok(r.anchors.every((a) => a.outcome === 'no-match'));
});

test('AMBIGUOUS_MATCH: ancore somiglianti ma non uniche', () => {
  const r = decide(base({ anchors: [0.15, 0.25, 0.35, 0.5].map((f) => anchor(f, S, 0.9, 1.1)) }), cal);
  assert.deepEqual(reasons(r), ['AMBIGUOUS_MATCH']);
  assert.ok(r.anchors.every((a) => a.outcome === 'ambiguous'));
});

test('OFFSET_TOO_LARGE: picco sicuro oltre lo spostamento massimo', () => {
  const r = decide(base({ anchors: [anchor(0.15, -200_000)] }), cal);
  assert.deepEqual(reasons(r), ['OFFSET_TOO_LARGE']);
  assert.equal(r.checks.find((c) => c.name === 'offset-range')?.threshold, cal.values.maxOffsetMs);
});

test('CHECKPOINT_CONTRADICTION: due ancore sicure con spostamenti diversi', () => {
  const r = decide(base({ anchors: [anchor(0.15), anchor(0.25, S + 500)] }), cal);
  assert.deepEqual(reasons(r), ['CHECKPOINT_CONTRADICTION']);
  assert.equal(result(r, 'anchor-agreement'), 'fail');
  assert.deepEqual(r.anchors.map((a) => a.outcome), ['accepted', 'disagrees']);
  assert.equal(r.contradiction?.kind, 'single-jump');
  // Un'ancora non sicura non conta, e una sola ancora sicura basta: confermano i punti.
  const single = decide(base({ anchors: [anchor(0.15, S, 0.3), anchor(0.25)] }), cal);
  assert.equal(single.decision, 'eligible');
  assert.deepEqual(single.anchors.map((a) => a.outcome), ['no-match', 'accepted']);
});

test('MEASURE_MIX_DIFFERS: somiglianza nella fascia bassa ma sufficiente', () => {
  const ncc = cal.values.nccMin + cal.values.measureMixDiffersBand / 2;
  const r = decide(base({ anchors: [anchor(0.15, S, ncc), anchor(0.25, S, ncc)] }), cal);
  assert.equal(r.decision, 'eligible');
  assert.deepEqual(warnings(r), ['MEASURE_MIX_DIFFERS']);
});

test('MAIN_TRACKS_DISAGREE: le tracce principali danno un altro S', () => {
  // Come Gina contro tutti: misura su due commenti identici (S), il film a S + 27 ms.
  const main = (offsetMs: number, ncc = 0.78, ratio = 4) => ({ referenceTrackId: 1, donorTrackId: 1, match: match(offsetMs, ncc, ratio) });
  const r = decide(base({ mainPair: main(S + 27) }), cal);
  assert.equal(r.decision, 'eligible');
  assert.deepEqual(warnings(r), ['MAIN_TRACKS_DISAGREE']);
  assert.ok(Math.abs(r.warnings[0]!.value! - 27) < 2, String(r.warnings[0]!.value));
  // Entro la tolleranza, o senza un picco sicuro, nessun avviso.
  assert.deepEqual(warnings(decide(base({ mainPair: main(S + 5) }), cal)), []);
  assert.deepEqual(warnings(decide(base({ mainPair: main(S + 80, 0.3, 1.1) }), cal)), []);
  assert.deepEqual(warnings(decide(base({ mainPair: null }), cal)), []);
});

test('DRIFT: lo spostamento cresce nel tempo, e risulta deriva e non contraddizione', () => {
  // 30 ms su tutto il film: molti punti sono fuori tolleranza dallo S delle ancore.
  const drifting = (p: number) => S + (30 * p) / DURATION;
  const r = decide(base({ anchors: [anchor(0.15, drifting(DURATION * 0.15))], checkpoints: series(drifting) }), cal);
  assert.equal(r.decision, 'refused');
  assert.deepEqual(reasons(r), ['DRIFT']);
  assert.ok(r.checkpoints.some((p) => p.outcome === 'shifted'));
  assert.equal(result(r, 'contradiction'), 'skipped');
  assert.ok(r.drift && Math.abs(r.drift.msPerHour - 15) < 1, JSON.stringify(r.drift));
  assert.ok(r.drift.totalMs > cal.values.toleranceMs);

  // Anche se tutti i punti restano entro la tolleranza, conta la deriva totale.
  const centered = (p: number) => S + (16 * (p - DURATION / 2)) / DURATION;
  const r2 = decide(base({ checkpoints: series(centered) }), cal);
  assert.ok(r2.checkpoints.every((p) => p.outcome === 'consistent'));
  assert.deepEqual(reasons(r2), ['DRIFT']);

  // Una deriva totale sotto la tolleranza passa.
  const slight = (p: number) => S + (5 * p) / DURATION;
  assert.equal(decide(base({ checkpoints: series(slight) }), cal).decision, 'eligible');
});

test('CHECKPOINT_CONTRADICTION: un salto di due fotogrammi a metà film', () => {
  const jump = 2000 / FPS;
  const r = decide(base({ checkpoints: series((p) => (p < DURATION / 2 ? S : S + jump)) }), cal);
  assert.equal(r.decision, 'refused');
  assert.deepEqual(reasons(r), ['CHECKPOINT_CONTRADICTION']);
  assert.equal(result(r, 'drift'), 'pass');
  assert.equal(r.contradiction?.kind, 'single-jump');
  const j = r.contradiction.jumps[0]!;
  assert.equal(j.frames, 2);
  assert.ok(j.afterMs < DURATION / 2 && j.beforeMs > DURATION / 2);
});

test('CHECKPOINT_CONTRADICTION: più salti, oppure rumore', () => {
  const steps = decide(base({
    checkpoints: series((p) => S + 42 * Math.floor((3 * p) / DURATION)),
  }), cal);
  assert.deepEqual(reasons(steps), ['CHECKPOINT_CONTRADICTION']);
  assert.equal(steps.contradiction?.kind, 'multiple-jumps');
  assert.equal(steps.contradiction.jumps.length, 2);

  const pos = positions();
  const outlier = decide(base({ checkpoints: series((p) => (p === pos[12] ? S + 300 : S), pos) }), cal);
  assert.deepEqual(reasons(outlier), ['CHECKPOINT_CONTRADICTION']);
  assert.equal(outlier.contradiction?.kind, 'noise');

  // Come Martello di Vetro (UHD e BD), un punto solo a ciascun bordo, -27 ms
  // all'inizio e un fotogramma nei titoli di coda: due salti, non rumore. Il
  // salto di -27 ms da solo sarebbe un avviso; quello di un fotogramma no.
  const frame = 1000 / FPS;
  const edges = decide(base({
    checkpoints: series((p) => (p === pos[0] ? S - 27 : p === pos[29] ? S + frame + 2 : S), pos),
  }), cal);
  assert.deepEqual(reasons(edges), ['CHECKPOINT_CONTRADICTION']);
  assert.equal(edges.contradiction?.kind, 'multiple-jumps');
  assert.deepEqual(edges.contradiction.jumps.map((j) => Math.round(Math.abs(j.frames))), [1, 1]);
  assert.deepEqual(edges.checkpoints.map((p) => p.outcome).filter((o) => o !== 'consistent'), ['shifted', 'contradictory']);
});

test('SUBFRAME_JUMPS: salti sotto il fotogramma a metà film, solo un avviso', () => {
  // Come Ora Zero e Trenta (UHD e BD): +11 ms tra 3 e 13 min, -18 ms tra 97 e
  // 117 min. Il video non salta di meno di un fotogramma: sono le tracce audio.
  const min = 60_000;
  const zdt = (p: number) => (p >= 3 * min && p <= 13 * min ? S + 11 : p >= 97 * min && p <= 117 * min ? S - 18 : S);
  const r = decide(base({ checkpoints: series(zdt) }), cal);
  assert.equal(r.decision, 'eligible', JSON.stringify(r.reasons));
  assert.deepEqual(warnings(r), ['SUBFRAME_JUMPS']);
  assert.ok(Math.abs(r.warnings[0]!.value! + 18) < 2.5, String(r.warnings[0]!.value));
  assert.equal(result(r, 'contradiction'), 'pass');
  assert.equal(r.contradiction?.kind, 'multiple-jumps');
  const shifted = r.checkpoints.filter((p) => p.outcome === 'shifted');
  assert.ok(shifted.length >= 5, String(shifted.length));
  // S definitivo dai soli punti coerenti.
  assert.ok(Math.abs(r.offset!.medianMs - S) <= 1.5, String(r.offset?.medianMs));
  // I punti spostati contano per la distribuzione: senza, tra 97 e 117 min
  // ci sarebbe un buco di 20 min tra punti coerenti.
  assert.equal(result(r, 'checkpoint-distribution'), 'pass');
  assert.ok(r.commonMaterial && r.commonMaterial.verifiedEndMs! > 110 * min);

  // Come Casa Volante: un frame DTS (10,67 ms), appena oltre la tolleranza, a tratti.
  const up = decide(base({ checkpoints: series((p) => S + (Math.floor(p / (10 * min)) % 2) * 10.67) }), cal);
  assert.equal(up.decision, 'eligible', JSON.stringify(up.reasons));

  // Ancore e prove oltre i confini seguono la stessa regola.
  const anchors = decide(base({ anchors: [anchor(0.15), anchor(0.25, S + 20)] }), cal);
  assert.equal(anchors.decision, 'eligible');
  assert.deepEqual(anchors.anchors.map((a) => a.outcome), ['accepted', 'shifted']);
  assert.deepEqual(warnings(anchors), ['SUBFRAME_JUMPS']);
  const probe = { side: 'end' as const, positionMs: END + 5000, match: match(S + 25) };
  const edge = decide(base({ commonMaterial: { startMs: START, endMs: END, probes: [probe] } }), cal);
  assert.equal(edge.decision, 'eligible');
  assert.equal(result(edge, 'edges'), 'pass');
  assert.deepEqual(warnings(edge), ['SUBFRAME_JUMPS']);
});

test('CHECKPOINT_CONTRADICTION: da un fotogramma in su, anche dallo S definitivo', () => {
  const frame = 1000 / FPS;
  // Un fotogramma intero a metà film: rifiuto, come prima.
  const one = decide(base({ checkpoints: positions().map((p) => point(p, p < DURATION / 2 ? S : S + frame)) }), cal);
  assert.deepEqual(reasons(one), ['CHECKPOINT_CONTRADICTION']);
  // Senza il video letto, il consiglio è di provarlo (#94).
  assert.equal(one.reasons[0]!.explanation?.advice?.code, 'try-video-check-merge');
  // Appena sotto un fotogramma dallo S delle ancore ma non da quello definitivo:
  // l'italiano lì sarebbe a un fotogramma o più, quindi è contraddittorio.
  const pos = positions();
  const late = decide(base({
    anchors: [anchor(0.15, S + 5), anchor(0.25, S + 5)],
    checkpoints: pos.map((p, i) => point(p, i === 15 ? S + 5 + frame - 1 : S - 4)),
  }), cal);
  assert.deepEqual(reasons(late), ['CHECKPOINT_CONTRADICTION']);
  assert.equal(late.checkpoints[15]!.outcome, 'contradictory');
  // Un'ancora a un fotogramma o più: rifiuto.
  const anchors = decide(base({ anchors: [anchor(0.15), anchor(0.25, S + frame + 1)] }), cal);
  assert.deepEqual(anchors.anchors.map((a) => a.outcome), ['accepted', 'disagrees']);
  assert.deepEqual(reasons(anchors), ['CHECKPOINT_CONTRADICTION']);
  // Per le ancore il video non si legge: nessun consiglio su --video-check (#94).
  assert.equal(anchors.reasons[0]!.explanation?.kind, 'small-shift');
  assert.equal(anchors.reasons[0]!.explanation?.advice, null);
});

test('CHECKPOINT_CONTRADICTION: il film continua a un altro spostamento oltre il confine, lontano dal bordo', () => {
  // Il materiale in comune finisce 15 min prima della fine del film: oltre i
  // 10 min di longGapWithoutItalianMs è una modifica vera, e si rifiuta.
  const end = DURATION - 15 * 60_000;
  const probe = { side: 'end' as const, positionMs: end + 5000, match: match(S + 4000) };
  const r = decide(base({ checkpoints: series(() => S, positions(30, START, end)), commonMaterial: { startMs: START, endMs: end, probes: [probe] } }), cal);
  assert.deepEqual(reasons(r), ['CHECKPOINT_CONTRADICTION']);
  assert.equal(result(r, 'edges'), 'fail');
  assert.equal(r.contradiction?.kind, 'single-jump');
  assert.match(r.reasons[0]!.message, /15 min from the end of the film/);

  // Una coda davvero diversa: nessuna corrispondenza oltre il confine.
  const different = decide(base({
    commonMaterial: { startMs: START, endMs: END, probes: [{ ...probe, match: match(S + 4000, 0.2) }] },
  }), cal);
  assert.equal(different.decision, 'eligible');
});

test('confini spostati dalle prove a S: il report li segna, la distribuzione resta sul materiale della ricerca (#27)', () => {
  // La ricerca si è fermata 20 min dopo l'inizio; le prove a S hanno portato il confine a START.
  const searched = { startMs: START + 1_200_000, endMs: END };
  const pts = series(() => S, positions(30, searched.startMs, END));
  const commonMaterial = { startMs: START, endMs: END, probes: [], searched, silentBeyond: { start: true, end: false } };
  const r = decide(base({ checkpoints: pts, commonMaterial }), cal);
  assert.equal(r.decision, 'eligible', JSON.stringify(r.reasons));
  assert.deepEqual(r.commonMaterial?.extended, { start: true, end: false });
  assert.deepEqual(r.commonMaterial?.silentBeyond, { start: true, end: false });
  assert.equal(r.commonMaterial?.coverage, Math.round(((END - START) / DURATION) * 1e4) / 1e4);
  // Sul materiale spostato, nel primo 10% non ci sarebbe un punto coerente.
  const { searched: _, ...unsearched } = commonMaterial;
  assert.deepEqual(reasons(decide(base({ checkpoints: pts, commonMaterial: unsearched }), cal)), ['TOO_FEW_CHECKPOINTS']);
  // Un report senza i campi nuovi: niente spostato, niente muto.
  const plain = decide(base(), cal);
  assert.deepEqual([plain.commonMaterial?.extended, plain.commonMaterial?.silentBeyond], [{ start: false, end: false }, { start: false, end: false }]);
});

test('EDGE_CONTINUES_ELSEWHERE: un altro spostamento oltre il confine vicino al bordo, solo un avviso', () => {
  // Come Casa Volante: gli outro Disney e Pixar 30 s più avanti nel BD italiano, che ha
  // i crediti italiani prima degli outro, a 10 s dalla fine del film.
  const probe = { side: 'end' as const, positionMs: DURATION - 10_000, match: match(S - 30_020) };
  const r = decide(base({ commonMaterial: { startMs: START, endMs: END, probes: [probe] } }), cal);
  assert.equal(r.decision, 'eligible', JSON.stringify(r.reasons));
  assert.equal(result(r, 'edges'), 'pass');
  assert.deepEqual(warnings(r), ['EDGE_CONTINUES_ELSEWHERE']);
  assert.equal(r.warnings[0]!.value, DURATION - END);
  assert.deepEqual(r.commonMaterial?.continuesElsewhere, { start: false, end: true });
  assert.equal(r.contradiction?.kind, 'single-jump');
  // Lo stesso prima del confine iniziale.
  const start = decide(base({
    commonMaterial: { startMs: START, endMs: END, probes: [{ side: 'start' as const, positionMs: 0, match: match(S + 1816) }] },
  }), cal);
  assert.equal(start.decision, 'eligible');
  assert.deepEqual(start.commonMaterial?.continuesElsewhere, { start: true, end: false });
  // Esattamente 10 min dal bordo passa ancora; oltre no.
  const limit = DURATION - cal.values.longGapWithoutItalianMs;
  const atLimit = decide(base({ commonMaterial: { startMs: START, endMs: limit, probes: [{ ...probe, positionMs: limit + 5000 }] } }), cal);
  assert.equal(result(atLimit, 'edges'), 'pass');
  const past = decide(base({ commonMaterial: { startMs: START, endMs: limit - 1, probes: [{ ...probe, positionMs: limit + 5000 }] } }), cal);
  assert.equal(result(past, 'edges'), 'fail');
});

test('confini dati a mano (#85, #87): oltre il confine il film non conta; uno fuori allarga, se niente in mezzo dice altro', () => {
  // Il materiale in comune finisce 11 min prima della fine, e oltre il film
  // continua a un altro spostamento: lontano dal bordo, si rifiuta.
  const end = DURATION - 11 * 60_000;
  const probe = { side: 'end' as const, positionMs: end + 5000, match: match(S + 4000) };
  const pts = series(() => S, positions(30, START, end));
  const measured = decide(base({ checkpoints: pts, commonMaterial: { startMs: START, endMs: end, probes: [probe] } }), cal);
  assert.deepEqual(reasons(measured), ['CHECKPOINT_CONTRADICTION']);

  // Con il confine dato lì il tratto oltre è diverso per chi lo ha indicato: passa, senza avvisi.
  const given = { startMs: null, endMs: end };
  const manual = decide(base({
    checkpoints: pts,
    commonMaterial: { startMs: START, endMs: end, probes: [probe], given, manual: { start: false, end: true }, measured: { startMs: START, endMs: END } },
  }), cal);
  assert.equal(manual.decision, 'eligible', JSON.stringify(manual.reasons));
  assert.deepEqual(warnings(manual), []);
  assert.deepEqual(manual.commonMaterial?.continuesElsewhere, { start: false, end: false });
  assert.deepEqual(manual.commonMaterial?.manual, { start: false, end: true });
  assert.deepEqual(manual.commonMaterial?.given, given);
  assert.deepEqual([manual.commonMaterial?.measuredStartMs, manual.commonMaterial?.measuredEndMs], [START, END]);
  // La copertura resta: un confine dato troppo lontano dalla fine rifiuta.
  const short = DURATION - 20 * 60_000;
  const low = decide(base({
    checkpoints: series(() => S, positions(30, START, short)),
    commonMaterial: { startMs: START, endMs: short, probes: [], given: { startMs: null, endMs: short }, manual: { start: false, end: true } },
  }), cal);
  assert.deepEqual(reasons(low), ['LOW_COVERAGE']);

  // Un confine dato prima di quello iniziale misurato non vale: resta il misurato, con l'avviso.
  const ignored = decide(base({
    commonMaterial: { startMs: START, endMs: END, probes: [], given: { startMs: 500, endMs: null } },
  }), cal);
  assert.equal(ignored.decision, 'eligible');
  assert.deepEqual(warnings(ignored), ['COMMON_BOUNDARY_IGNORED']);
  assert.equal(ignored.warnings[0]!.value, 500 - START);
  assert.match(ignored.warnings[0]!.message, /--common-start 500 ms is outside the measured common material/);
  // Un confine dato oltre quello misurato che vale (#87): l'avviso dice quanto si prende sulla fiducia.
  const extended = decide(base({
    commonMaterial: {
      startMs: START, endMs: END, probes: [], given: { startMs: null, endMs: END },
      manual: { start: false, end: true }, measured: { startMs: START, endMs: END - 15_000 },
      beyondGiven: { start: null, end: { outcome: 'extended', atMs: END } },
    },
  }), cal);
  assert.equal(extended.decision, 'eligible', JSON.stringify(extended.reasons));
  assert.deepEqual(warnings(extended), ['COMMON_BOUNDARY_EXTENDED']);
  assert.equal(extended.warnings[0]!.value, 15_000);
  assert.deepEqual(extended.commonMaterial?.extendedByHand, { start: false, end: true });
  // Uno che una prova a un altro spostamento contraddice: resta il misurato, e l'avviso dice perché.
  const contradicted = decide(base({
    commonMaterial: {
      startMs: START, endMs: END - 15_000, probes: [], given: { startMs: null, endMs: END },
      beyondGiven: { start: null, end: { outcome: 'contradicted', atMs: END - 5000, offsetMs: S + 4000, what: 'the film' } },
    },
  }), cal);
  assert.deepEqual(warnings(contradicted), ['COMMON_BOUNDARY_IGNORED']);
  assert.match(contradicted.warnings[0]!.message, /and the film continues at another offset .* before it: the measured end stays/);
  // Un report senza i campi nuovi: niente dato.
  const plain = decide(base(), cal);
  assert.deepEqual([plain.commonMaterial?.given, plain.commonMaterial?.manual], [{ startMs: null, endMs: null }, { start: false, end: false }]);
});

test('CHECKPOINT_UNMATCHED: un tratto con contenuto non trova corrispondenza da nessuna parte', () => {
  // Una scena in più nel donatore verso la fine: contenuto, ma nessun picco sicuro.
  const pts = series(() => S).map((p, i) => (i >= 26 ? { ...p, local: match(S, 0.2, 1.1), wide: match(S + 9000, 0.25) } : p));
  const r = decide(base({ checkpoints: pts }), cal);
  assert.equal(r.decision, 'refused');
  assert.deepEqual(reasons(r), ['CHECKPOINT_UNMATCHED']);
  assert.equal(r.checkpoints.filter((p) => p.outcome === 'unmatched').length, 4);
});

test('punti: un picco a S somigliante ma non unico è non conclusivo, non senza corrispondenza', () => {
  // Come Paese Muto: picchi proprio a S con NCC 1 ma poco netti (rapporto
  // 1,05–1,42) su sottofondi continui. Ora non conclusivi: la coppia passa.
  const pts = series(() => S).map((p, i) => (i % 7 === 3 ? { ...p, local: match(S + 0.5, 1, 1.2) } : p));
  const r = decide(base({ checkpoints: pts }), cal);
  assert.equal(r.decision, 'eligible', JSON.stringify(r.reasons));
  assert.equal(r.checkpoints.filter((p) => p.outcome === 'inconclusive').length, 4);
  assert.equal(result(r, 'unmatched'), 'pass');
  assert.deepEqual(warnings(r), ['MANY_INCONCLUSIVE']);

  // Somigliante a meno di un fotogramma da S (Casa Volante: 657 o 667 con S 656,5): non conclusivo.
  const at = (i: number, local: Match, wide: Match | null = null) =>
    series(() => S).map((p, j) => (j === i ? { ...p, local, wide } : p));
  const up = decide(base({ checkpoints: at(10, match(S + 11, 1, 1.3)) }), cal);
  assert.equal(up.checkpoints[10]!.outcome, 'inconclusive');
  // Lontano da S, o poco somigliante e poco netto (Acchiappaspettri, NCC 0,42 e rapporto 0,92), resta senza corrispondenza.
  assert.deepEqual(reasons(decide(base({ checkpoints: at(10, match(S + 50, 1, 1.3)) }), cal)), ['CHECKPOINT_UNMATCHED']);
  assert.deepEqual(reasons(decide(base({ checkpoints: at(10, match(S - 2, 0.42, 0.92)) }), cal)), ['CHECKPOINT_UNMATCHED']);
  // Un picco sicuro altrove nella ricerca ampia resta una contraddizione.
  assert.deepEqual(reasons(decide(base({ checkpoints: at(10, match(S, 1, 1.2), match(S + 9000)) }), cal)), ['CHECKPOINT_CONTRADICTION']);
  // Non confermano S: se sono troppi, manca la distribuzione dei punti.
  const most = decide(base({ checkpoints: series(() => S).map((p, i) => (i % 3 !== 0 ? { ...p, local: match(S, 1, 1.2) } : p)) }), cal);
  assert.deepEqual(reasons(most), ['TOO_FEW_CHECKPOINTS']);
});

test('punti: la seconda prova su un\'altra coppia di tracce conferma, contraddice o lascia senza corrispondenza', () => {
  // Come Acchiappaspettri: la coppia di misura non ha picchi al punto 10 (un altro
  // mix), le AC-3 stereo identiche hanno sull'ancora 0 ms invece di S.
  const stereo = { referenceTrackId: 3, donorTrackId: 4, mix: 'leftRight' as const, anchorOffsetMs: S + 29 };
  const center = { referenceTrackId: 1, donorTrackId: 3, mix: 'center' as const, anchorOffsetMs: S + 8 };
  const at = (alternates: AlternateMeasure[]) =>
    series(() => S).map((p, j) => (j === 10 ? { ...p, local: match(S - 2, 0.42, 0.92), wide: match(S - 2, 0.43, 0.93), alternates } : p));

  const ok = decide(base({ checkpoints: at([{ ...center, match: match(S + 8, 0.45, 2) }, { ...stereo, match: match(S + 29 + 3, 1, 30) }]) }), cal);
  assert.equal(ok.decision, 'eligible', JSON.stringify(ok.reasons));
  const p = ok.checkpoints[10]!;
  // Lo scarto della coppia dal suo spostamento, riportato su S.
  assert.deepEqual([p.outcome, p.deviationMs, p.ncc], ['consistent', 3, 1]);
  assert.ok(Math.abs(p.offsetMs! - (S + 3)) < 1e-9);
  assert.deepEqual(p.alternatePair, { referenceTrackId: 3, donorTrackId: 4, mix: 'leftRight' });
  assert.ok(ok.checkpoints.filter((c, j) => j !== 10).every((c) => c.alternatePair === null));
  assert.equal(result(ok, 'unmatched'), 'pass');

  // A meno di un fotogramma dal suo spostamento: spostato; da un fotogramma in su: contraddizione.
  const shifted = decide(base({ checkpoints: at([{ ...stereo, match: match(S + 29 + 25, 1, 30) }]) }), cal);
  assert.equal(shifted.checkpoints[10]!.outcome, 'shifted');
  const beyond = decide(base({ checkpoints: at([{ ...stereo, match: match(S + 29 + 60, 1, 30) }]) }), cal);
  assert.deepEqual(reasons(beyond), ['CHECKPOINT_CONTRADICTION']);
  // Nessun picco sicuro neanche lì (MvC): senza corrispondenza.
  for (const alternates of [[], [{ ...stereo, match: match(S + 29, 0.2, 1.1) }, { ...center, match: null }]]) {
    assert.deepEqual(reasons(decide(base({ checkpoints: at(alternates) }), cal)), ['CHECKPOINT_UNMATCHED']);
  }
  // Muto o con un picco poco netto a S, la seconda prova non conta.
  const quiet = at([{ ...stereo, match: match(S + 29, 1, 30) }]);
  quiet[10] = { ...quiet[10]!, energyDbfs: -70 };
  assert.equal(decide(base({ checkpoints: quiet }), cal).checkpoints[10]!.outcome, 'inconclusive');
  assert.equal(checkpointPeak({ ...at([])[10]!, local: match(S, 1, 1.2) }, S, 1000 / 24, cal), 'inconclusive');
});

test('punti: un picco netto proprio a S ma poco somigliante è non conclusivo, dopo la seconda prova (#32)', () => {
  // Come Cometa di Latta: picchi a 0,4 e 0,9 ms da S, rapporto 5,3 e 8,1, NCC
  // 0,30; in quei tratti il mix inglese dei due dischi è fatto diversamente.
  const pts = series(() => S).map((p, j) =>
    j === 8 ? { ...p, local: match(S + 0.4, 0.3038, 5.28), wide: match(S + 0.1, 0.3039, 4.65) }
    : j === 16 ? { ...p, local: match(S + 0.9, 0.2969, 8.12), wide: match(S + 0.9, 0.2969, 4.81) }
    : p);
  const r = decide(base({ checkpoints: pts }), cal);
  assert.equal(r.decision, 'eligible', JSON.stringify(r.reasons));
  assert.deepEqual([r.checkpoints[8]!.outcome, r.checkpoints[16]!.outcome], ['inconclusive', 'inconclusive']);
  assert.equal(result(r, 'unmatched'), 'pass');

  const at = (local: Match, wide: Match | null = null, alternates: AlternateMeasure[] = []) =>
    series(() => S).map((p, j) => (j === 10 ? { ...p, local, wide, alternates } : p));
  const outcome = (pts: CheckpointMeasure[]) => decide(base({ checkpoints: pts }), cal).checkpoints[10]!.outcome;
  // Esattamente sul minimo, sul rapporto e sulla tolleranza: non conclusivo.
  assert.equal(outcome(at(match(S + 10, cal.values.weakPeakNccMin, cal.values.peakRatioMin))), 'inconclusive');
  // Sotto il minimo, oltre la tolleranza (anche se sotto il fotogramma) o poco netto: senza corrispondenza.
  assert.equal(outcome(at(match(S, 0.19, 5))), 'unmatched');
  assert.equal(outcome(at(match(S + 11, 0.3, 5))), 'unmatched');
  assert.equal(outcome(at(match(S, 0.3, 1.4))), 'unmatched');
  // Un picco sicuro altrove nella ricerca ampia resta una contraddizione.
  assert.deepEqual(reasons(decide(base({ checkpoints: at(match(S, 0.3, 5), match(S + 9000)) }), cal)), ['CHECKPOINT_CONTRADICTION']);

  // La seconda prova viene prima: il punto si riprova sulle altre coppie, e un picco sicuro lì decide.
  const weak = at(match(S, 0.3, 5))[10]!;
  assert.equal(needsSecondTry(weak, S, 1000 / FPS, cal), true);
  const stereo = { referenceTrackId: 3, donorTrackId: 4, mix: 'leftRight' as const, anchorOffsetMs: S + 29 };
  const confirmed = decide(base({ checkpoints: at(match(S, 0.3, 5), null, [{ ...stereo, match: match(S + 29 + 3, 1, 30) }]) }), cal);
  assert.deepEqual([confirmed.checkpoints[10]!.outcome, confirmed.checkpoints[10]!.alternatePair?.mix], ['consistent', 'leftRight']);
  // Senza un picco sicuro neanche lì, decide il picco della coppia di misura.
  assert.equal(outcome(at(match(S, 0.3, 5), null, [{ ...stereo, match: match(S + 29, 0.2, 1.1) }])), 'inconclusive');
  // Muto, sicuro o poco netto a S: la seconda prova non serve.
  assert.equal(needsSecondTry({ ...weak, energyDbfs: -70 }, S, 1000 / FPS, cal), false);
  assert.equal(needsSecondTry({ ...weak, local: match(S) }, S, 1000 / FPS, cal), false);
  assert.equal(needsSecondTry({ ...weak, local: match(S, 1, 1.2) }, S, 1000 / FPS, cal), false);
});

test('punti: il non conclusivo si decide dall\'energia; la ricerca ampia può dare contraddizione', () => {
  const pos = positions();
  const pts = series(() => S, pos);
  pts[3] = { ...pts[3]!, energyDbfs: -70, local: null };             // muto: non conclusivo
  pts[4] = { ...pts[4]!, energyDbfs: -70 };                          // muto anche con un picco
  pts[5] = { ...pts[5]!, local: null, wide: match(S + 0.5) };        // ritrovato allo stesso S
  const r = decide(base({ checkpoints: pts }), cal);
  assert.deepEqual(r.checkpoints.slice(3, 6).map((p) => p.outcome), ['inconclusive', 'inconclusive', 'consistent']);
  assert.equal(r.decision, 'eligible');

  pts[6] = { ...pts[6]!, local: null, wide: match(S + 3000) };       // ritrovato altrove
  const c = decide(base({ checkpoints: pts }), cal);
  assert.equal(c.checkpoints[6]?.outcome, 'contradictory');
  assert.deepEqual(reasons(c), ['CHECKPOINT_CONTRADICTION']);
});

test('TOO_FEW_CHECKPOINTS: meno di 20 punti coerenti', () => {
  const r = decide(base({ checkpoints: series(() => S, positions(15)) }), cal);
  assert.equal(r.decision, 'refused');
  assert.deepEqual(reasons(r), ['TOO_FEW_CHECKPOINTS']);
  assert.match(r.reasons[0]!.message, /15 consistent checkpoints/);
  // Il video non si leggerebbe: nessun consiglio (#94).
  assert.equal(r.reasons[0]!.explanation?.kind, 'too-few-checkpoints');
  assert.equal(r.reasons[0]!.explanation?.advice, null);
});

test('TOO_FEW_CHECKPOINTS: un buco oltre 15 minuti tra punti coerenti', () => {
  const pos = positions(40).filter((p) => p < DURATION * 0.3 || p > DURATION * 0.6);
  const r = decide(base({ checkpoints: series(() => S, pos) }), cal);
  assert.deepEqual(reasons(r), ['TOO_FEW_CHECKPOINTS']);
  assert.match(r.reasons[0]!.message, /gap of/);
});

test('TOO_FEW_CHECKPOINTS: nessun punto coerente nell\'ultimo 10% del materiale in comune', () => {
  const pos = positions(30).filter((p) => p < START + (END - START) * 0.88);
  const r = decide(base({ checkpoints: series(() => S, pos) }), cal);
  assert.deepEqual(reasons(r), ['TOO_FEW_CHECKPOINTS']);
  assert.match(r.reasons[0]!.message, /last 10%/);
});

test('LOW_COVERAGE: il materiale in comune copre troppo poco del video di riferimento', () => {
  const [start, end] = [600_000, 6_600_000];
  const r = decide(base({
    checkpoints: series(() => S, positions(30, start, end)),
    commonMaterial: { startMs: start, endMs: end, probes: [] },
  }), cal);
  assert.equal(r.decision, 'refused');
  assert.deepEqual(reasons(r), ['LOW_COVERAGE']);
  assert.equal(r.commonMaterial?.coverage, 0.8333);
});

test('MANY_INCONCLUSIVE: più del 10% di punti non conclusivi, copertura comunque sufficiente', () => {
  const pts = series(() => S).map((p, i) => (i % 6 === 3 ? { ...p, energyDbfs: -65, local: null } : p));
  const r = decide(base({ checkpoints: pts }), cal);
  assert.equal(r.decision, 'eligible');
  assert.deepEqual(warnings(r), ['MANY_INCONCLUSIVE']);
  assert.equal(r.warnings[0]?.value, 0.1667);
});

test('ITALIAN_TRANSFER_OFFSET: nel donatore l\'italiano è sfasato rispetto alla lingua di misura', () => {
  const r = decide(base({ transfer: [0.2, 0.5, 0.8].map((f) => ({ positionMs: DURATION * f, match: match(41.7, 0.7, 2) })) }), cal);
  assert.equal(r.decision, 'eligible');
  assert.deepEqual(warnings(r), ['ITALIAN_TRANSFER_OFFSET']);
  assert.equal(r.warnings[0]?.value, 41.7);
  assert.equal(result(r, 'transfer'), 'fail');
});

test('ITALIAN_TRANSFER_OFFSET: tra formati diversi la tolleranza è più larga (decisione 3)', () => {
  // Come Tasso Volante 2: italiano AC-3 contro inglese TrueHD a 27,2 ms.
  const at = (ms: number, sameFormat: boolean) => decide(base({
    transfer: [0.2, 0.5, 0.8].map((f) => ({ positionMs: DURATION * f, match: match(ms, 0.7, 2) })),
    transferSameFormat: sameFormat,
  }), cal);
  assert.deepEqual(warnings(at(27.2, false)), []);
  assert.equal(result(at(27.2, false), 'transfer'), 'pass');
  assert.deepEqual(warnings(at(27.2, true)), ['ITALIAN_TRANSFER_OFFSET']);
  const far = at(61.3, false);
  assert.deepEqual(warnings(far), ['ITALIAN_TRANSFER_OFFSET']);
  assert.equal(far.checks.find((c) => c.name === 'transfer')?.threshold, cal.values.transferCrossFormatToleranceMs);
});

test('ITALIAN_UNVERIFIED: l\'italiano non correla con la lingua di misura', () => {
  const r = decide(base({ transfer: [0.2, 0.5, 0.8].map((f) => ({ positionMs: DURATION * f, match: null })) }), cal);
  assert.equal(r.decision, 'eligible');
  assert.deepEqual(warnings(r), ['ITALIAN_UNVERIFIED']);
});

test('INTERNAL: mancano le misure di una fase che serve', () => {
  const { checkpoints: _, ...withoutCheckpoints } = base();
  assert.throws(
    () => decide(withoutCheckpoints, cal),
    (e) => e instanceof DyadrrError && e.code === 'INTERNAL',
  );
  // Dopo un rifiuto strutturale le misure non servono.
  const { anchors: __, ...withoutAnchors } = base({ files: [reference(), reference()] });
  assert.deepEqual(reasons(decide(withoutAnchors, cal)), ['NO_ITALIAN_AUDIO']);
});

test('solo i controlli strutturali: dicono se vale la pena misurare', () => {
  const ok = checkStructure({ files: [reference(), donor()], originalLanguage: null }, cal);
  assert.equal(ok.decision, 'eligible');
  assert.deepEqual(ok.roles, { reference: 0, donor: 1 });
  assert.equal(ok.measureLanguage?.language, 'eng');
  for (const name of ['roles', 'measure-language', 'video', 'framerate', 'integrity']) assert.equal(result(ok, name), 'pass');
  assert.ok(ok.checks.slice(5).every((c) => c.result === 'skipped'));

  // Un rifiuto strutturale è già il report definitivo, uguale a quello di decide.
  const better = { ...donor(), video: { ...reference().video, width: 7680, height: 4320 } };
  const refused = checkStructure({ files: [reference(), better], originalLanguage: null }, cal);
  assert.deepEqual(refused, decide({ files: [reference(), better], originalLanguage: null }, cal));
  assert.deepEqual(reasons(refused), ['DONOR_BETTER_VIDEO']);
});

// Spostamento del video (studio §4.10, §9.6). Come Lanterna Grigia: il video
// è costante a VS, le tracce di misura se ne scostano rullo per rullo, e
// l'ancora cade nel rullo a +117 ms.
const VS = Math.round(S - 117);
const REELS = [33, 117, 50, 12, 40, -15, 50];
const reels = (p: number) => VS + REELS[Math.min(REELS.length - 1, Math.floor((p / DURATION) * REELS.length))]!;
const reelAnchors = [anchor(0.15, reels(DURATION * 0.15)), anchor(0.25, reels(DURATION * 0.25))];
/** Finestre del video al centro di 12 intervalli, con lo spostamento dato (`null`: tagli troppo pochi). */
const windowsAt = (offsetAt: (p: number) => number | null): VideoWindow[] =>
  positions(12).map((p) => {
    const offsetMs = offsetAt(p);
    return { positionMs: p - 30_000, durationMs: 60_000, referenceCuts: 20, donorCuts: 21, matched: offsetMs === null ? 1 : 18, offsetMs, stretch: null };
  });
const videoOf = (mode: VideoMeasure['mode'], offsetAt: (p: number) => number | null = () => VS) =>
  videoResult(mode, windowsAt(offsetAt), [], { startMs: START, endMs: END }, FPS, cal);

test('VIDEO_OFFSET: con --video-check merge e il video costante, S viene dal video', () => {
  // Due punti senza corrispondenza: con il video costante si tollerano.
  const pts = series(reels).map((p, i) => (i === 3 || i === 17 ? { ...p, local: match(S, 0.3, 1.1), wide: null } : p));
  const r = decide(base({ anchors: reelAnchors, checkpoints: pts, video: videoOf('merge') }), cal);
  assert.equal(r.decision, 'eligible');
  assert.deepEqual(warnings(r), ['VIDEO_OFFSET']);
  assert.equal(r.offset?.source, 'video');
  assert.equal(r.offset?.offsetMs, VS);
  assert.equal(r.checkpoints.filter((p) => p.outcome === 'unmatched').length, 2);
  const w = r.warnings[0]!;
  assert.match(w.message, new RegExp(`the offset comes from the video, ${VS} ms \\(27 frames\\)`));
  assert.match(w.message, /2 checkpoint\(s\) match nowhere/);
  assert.ok(Math.abs(w.value! - 117) < 3, `largest deviation ${w.value}`);
  assert.equal(result(r, 'contradiction'), 'pass');
  assert.equal(result(r, 'unmatched'), 'pass');
  assert.match(r.checks.find((c) => c.name === 'checkpoint-distribution')!.detail!, /replaced by the video: 12 valid windows/);
  // Le prove oltre i confini allo spostamento delle tracce di misura sono dentro la fascia.
  const probes = decide(base({
    anchors: reelAnchors,
    checkpoints: series(reels),
    video: videoOf('merge'),
    commonMaterial: { startMs: 1_200_000, endMs: END, probes: [{ side: 'start', positionMs: 600_000, match: match(VS + 60) }] },
  }), { ...cal, values: { ...cal.values, minCoverage: 0.5 } });
  assert.equal(result(probes, 'edges'), 'pass');
});

test('confini con il video (#67): le finestre in comune contano per il tratto verificato, una a un altro spostamento è «continua altrove»', () => {
  const edge = (side: 'start' | 'end', positionMs: number, offsetMs: number, verdict: 'common' | 'elsewhere') =>
    ({ side, positionMs, durationMs: 60_000, referenceCuts: 18, donorCuts: 18, matched: 18, offsetMs, stretch: null, verdict });
  const withEdges = (edges: ReturnType<typeof edge>[]) => ({ ...videoOf('merge'), edges });
  const input = (video: VideoMeasure, endMs = END) => base({
    anchors: reelAnchors,
    checkpoints: series(reels),
    video,
    commonMaterial: { startMs: START, endMs, probes: [], searched: { startMs: START, endMs: END - 600_000 } },
  });
  // Il video ha spostato il confine finale: il tratto verificato arriva alla finestra in comune.
  const common = decide(input(withEdges([edge('end', END - 60_000, VS, 'common')])), cal);
  assert.equal(common.decision, 'eligible', JSON.stringify(common.reasons));
  assert.equal(common.commonMaterial!.verifiedEndMs, END);
  assert.deepEqual(common.commonMaterial!.extended, { start: false, end: true });

  // Una finestra valida a un altro spostamento lontano dal bordo: il film continua altrove.
  const far = decide(input(withEdges([edge('end', END - 1_500_000, VS + 2000, 'elsewhere')]), END - 2_000_000), { ...cal, values: { ...cal.values, minCoverage: 0.5 } });
  assert.deepEqual(reasons(far), ['CHECKPOINT_CONTRADICTION']);
  assert.match(far.reasons[0]!.message, /^the video continues at another offset/);
  // Vicino al bordo: solo un avviso, e l'italiano si taglia al confine.
  const near = decide(input(withEdges([edge('end', END - 60_000, VS + 2000, 'elsewhere')]), END - 120_000), cal);
  assert.equal(near.decision, 'eligible', JSON.stringify(near.reasons));
  assert.ok(warnings(near).includes('EDGE_CONTINUES_ELSEWHERE'));
  assert.deepEqual(near.commonMaterial!.continuesElsewhere, { start: false, end: true });
});

test('CHECKPOINT_CONTRADICTION: con il video il rifiuto resta in diagnose, se il video cambia o ha pochi tagli, e oltre la fascia', () => {
  const input = (video: VideoMeasure, offsetAt = reels) => base({ anchors: reelAnchors, checkpoints: series(offsetAt), video });

  const advice = (r: ReturnType<typeof decide>) => r.reasons[0]!.explanation?.advice?.code ?? null;
  const diagnose = decide(input(videoOf('diagnose')), cal);
  assert.deepEqual(reasons(diagnose), ['CHECKPOINT_CONTRADICTION']);
  // Costante entro la fascia in diagnose: con merge passerebbe (#94).
  assert.equal(advice(diagnose), 'try-video-check-merge');
  assert.match(diagnose.reasons[0]!.message, new RegExp(`the video is at a constant ${VS} ms \\(27 frames\\) in 12 windows: the measure tracks are between -1[0-9.]+ and \\+11[0-9.]+ ms from it$`));

  const changes = decide(input(videoOf('merge', (p) => (p < DURATION / 2 ? VS : VS + 2000 / FPS))), cal);
  assert.deepEqual(reasons(changes), ['CHECKPOINT_CONTRADICTION']);
  assert.match(changes.reasons[0]!.message, /the video changes too \(\d+ ms, then \d+(\.\d)? ms from \d+(\.\d)? min\)$/);
  assert.equal(advice(changes), 'look-for-other-edition');

  const few = decide(input(videoOf('merge', (p) => (p < DURATION / 3 ? VS : null))), cal);
  assert.deepEqual(reasons(few), ['CHECKPOINT_CONTRADICTION']);
  assert.match(few.reasons[0]!.message, /too few scene cuts to measure the video \(4 valid windows of 12\)$/);
  // Merge è già attivo e i tagli mancano a metà film: niente da provare (#94).
  assert.equal(advice(few), null);
  // Un tratto dell'audio senza una finestra valida (#66): il video lì non si conosce.
  const stretch = (startMs: number, endMs: number) => ({ startMs, endMs, audioOffsetMs: VS, points: [startMs, endMs] });
  const windows = windowsAt(() => VS).map((w, i) => (i === 0 ? { ...w, stretch: 0 } : w));
  const uncovered = videoResult('merge', windows, [stretch(START, END / 2), stretch(END / 2, END)], { startMs: START, endMs: END }, FPS, cal);
  assert.equal(uncovered.result, 'insufficient');
  const missing = decide(input(uncovered), cal);
  assert.match(missing.reasons[0]!.message, /\(12 valid windows of 12, 1 of 2 stretches of the audio without one\)$/);
  // Senza tagli nell'ultimo tratto: forse i titoli di coda (#94).
  assert.equal(advice(missing), 'common-end-before-credits');
  // Lo stesso tratto senza punti che bloccano non conta: il video è costante (#93).
  const quiet = videoResult('merge', windows, [stretch(START, END / 2), { ...stretch(END / 2, END), blocking: false }], { startMs: START, endMs: END }, FPS, cal);
  assert.equal(quiet.result, 'constant');

  // Un rullo a 300 ms dal video: oltre la fascia di ±200 ms.
  const far = decide(input(videoOf('merge'), (p) => (p > DURATION * 0.9 ? VS + 300 : reels(p))), cal);
  assert.deepEqual(reasons(far), ['CHECKPOINT_CONTRADICTION']);
  assert.match(far.reasons[0]!.message, /beyond the ±200 ms band$/);
  assert.equal(advice(far), 'look-for-other-edition');
  assert.equal(far.offset?.source, 'audio');
});

test('CHECKPOINT_UNMATCHED: con il video in diagnose il messaggio dice il video', () => {
  const pts = series(() => S).map((p, i) => (i >= 26 ? { ...p, local: match(S, 0.2, 1.1), wide: null } : p));
  const r = decide(base({ checkpoints: pts, video: videoResult('diagnose', windowsAt(() => Math.round(S)), [], { startMs: START, endMs: END }, FPS, cal) }), cal);
  assert.deepEqual(reasons(r), ['CHECKPOINT_UNMATCHED']);
  assert.match(r.reasons[0]!.message, /first at \d+ ms; the video is at a constant 1234 ms \(30 frames\) in 12 windows: the measure tracks are between/);
  // Senza punti che bloccano il video non conta: la coppia è idonea come sempre.
  const ok = decide(base({ video: videoOf('merge') }), cal);
  assert.equal(ok.decision, 'eligible');
  assert.equal(ok.offset?.source, 'audio');
});


// ---------------------------------------------------------------- titoli di coda e finale (§4.11, §9.7)

test('copertura sul film senza i titoli di coda: i titoli non contano come film non verificato', () => {
  // Materiale in comune fino a 105 min su 120: 87,5% del video, rifiutato.
  const end = 6_300_000;
  const input = base({ checkpoints: series(() => S, positions(30, START, end)), commonMaterial: { startMs: START, endMs: end, probes: [] } });
  const without = decide(input, cal);
  assert.deepEqual(reasons(without), ['LOW_COVERAGE']);
  assert.equal(without.commonMaterial!.creditsExcluded, false);
  // Titoli riconosciuti da 110 min: la copertura è sul film fino a 110 min, 95,4%.
  const r = decide({ ...input, credits: { startMs: 6_600_000, filmStartMs: 0 } }, cal);
  assert.equal(r.decision, 'eligible', JSON.stringify(r.reasons));
  assert.equal(r.commonMaterial!.coverage, Math.round(((end - START) / 6_600_000) * 1e4) / 1e4);
  assert.equal(r.commonMaterial!.creditsExcluded, true);
  assert.equal(r.checks.find((c) => c.name === 'coverage')!.detail, 'without the end credits');
  // Il controllo del finale aspetta il piano.
  assert.equal(result(r, 'ending'), 'skipped');
  // Il materiale in comune oltre l'inizio dei titoli non conta.
  const past = decide({ ...base(), credits: { startMs: 6_600_000, filmStartMs: 0 } }, cal);
  assert.equal(past.commonMaterial!.coverage, Math.round(((6_600_000 - START) / 6_600_000) * 1e4) / 1e4);
});

test('CREDITS_START_DIFFERS: l\'inizio dei titoli dato a mano lontano da quello dei segnali (#83)', () => {
  const warned = (credits: NonNullable<Parameters<typeof decide>[0]['credits']>) =>
    decide({ ...base(), credits }, cal).warnings.filter((w) => w.code === 'CREDITS_START_DIFFERS');
  // 2 minuti dopo quello riconosciuto: avviso, con la differenza in ms.
  const far = warned({ startMs: 7_230_000, filmStartMs: 0, origin: 'option', measuredStartMs: 7_110_000 });
  assert.equal(far.length, 1);
  assert.equal(far[0]!.value, 120_000);
  assert.match(far[0]!.message, /--credits-start 7230000 ms is 120 s from the end credits start the signals agree on \(7110000 ms\)/);
  // Entro creditsAgreementMs (60 s), senza un inizio riconosciuto, o misurato: niente avviso.
  assert.equal(warned({ startMs: 7_140_000, filmStartMs: 0, origin: 'option', measuredStartMs: 7_110_000 }).length, 0);
  assert.equal(warned({ startMs: 7_230_000, filmStartMs: 0, origin: 'option', measuredStartMs: null }).length, 0);
  assert.equal(warned({ startMs: 7_110_000, filmStartMs: 0, origin: 'measured', measuredStartMs: 7_110_000 }).length, 0);
});

test('ENDING_WITHOUT_ITALIAN: l\'italiano si ferma prima dei titoli di coda oltre la tolleranza', () => {
  const credits = { startMs: 7_110_000, filmStartMs: 0 };
  // L'italiano fino a 1:41:38, i titoli da 1:58:30: 16,9 min di film senza italiano.
  const refused = decide({ ...base(), credits }, cal);
  const ending = applyEndingCheck(refused, { creditsStartMs: credits.startMs, italianEndMs: 6_098_000 }, cal)!;
  assert.equal(refused.decision, 'refused');
  assert.deepEqual(reasons(refused), ['ENDING_WITHOUT_ITALIAN']);
  assert.match(refused.reasons[0]!.message, /16\.9 min before the end credits start/);
  assert.deepEqual([ending.result, ending.missingMs], ['fail', 1_012_000]);
  assert.equal(refused.checks.at(-1)!.name, 'ending');
  // Entro la tolleranza (60 s) passa.
  const ok = decide({ ...base(), credits }, cal);
  const within = applyEndingCheck(ok, { creditsStartMs: credits.startMs, italianEndMs: credits.startMs - 45_000 }, cal)!;
  assert.deepEqual([ok.decision, within.result, within.missingMs], ['eligible', 'pass', 45_000]);
  // Rifatto con un altro piano, il controllo si riscrive: il rifiuto sparisce.
  applyEndingCheck(refused, { creditsStartMs: credits.startMs, italianEndMs: 7_190_000 }, cal);
  assert.deepEqual([refused.decision, reasons(refused), result(refused, 'ending')], ['eligible', [], 'pass']);
  // Senza titoli riconosciuti non c'è controllo.
  const none = decide(base(), cal);
  assert.equal(result(none, 'ending'), 'pass');
  assert.equal(applyEndingCheck(none, { creditsStartMs: null, italianEndMs: 100 }, cal)!.result, 'not-recognized');
  assert.equal(none.decision, 'eligible');
});

test('controllo del finale con la fine in sospeso: rifiuto solo se ogni valore lascia il finale senza italiano', () => {
  const credits = { startMs: 7_110_000, filmStartMs: 0 };
  const keepOrDrop = (dropEnd: number, keepEnd: number | null) => ({
    creditsStartMs: credits.startMs,
    italianEndMs: null,
    alternatives: [
      { choice: '--edge-mismatch', value: 'keep', italianEndMs: keepEnd },
      { choice: '--edge-mismatch', value: 'drop', italianEndMs: dropEnd },
    ],
  });
  // drop taglia l'italiano 17 min prima dei titoli, keep arriva in fondo: passa, e drop sarà rifiutato al merge.
  const r = decide({ ...base(), credits }, cal);
  const pending = applyEndingCheck(r, keepOrDrop(6_098_000, 7_190_000), cal)!;
  assert.equal(r.decision, 'eligible');
  assert.equal(pending.result, 'pending');
  assert.deepEqual(pending.refusedValues, [{ choice: '--edge-mismatch', value: 'drop', missingMs: 1_012_000 }]);
  assert.match(r.checks.find((c) => c.name === 'ending')!.detail!, /with --edge-mismatch drop/);
  // Tutti e due i valori lasciano il finale senza italiano: rifiuto subito.
  const both = decide({ ...base(), credits }, cal);
  assert.equal(applyEndingCheck(both, keepOrDrop(6_098_000, 6_500_000), cal)!.result, 'fail');
  assert.deepEqual(reasons(both), ['ENDING_WITHOUT_ITALIAN']);
  // Senza una fine nota per nessun valore, si controlla al merge.
  const later = decide({ ...base(), credits }, cal);
  assert.equal(applyEndingCheck(later, { creditsStartMs: credits.startMs, italianEndMs: null, alternatives: [] }, cal)!.result, 'pending');
  assert.equal(later.decision, 'eligible');
});
