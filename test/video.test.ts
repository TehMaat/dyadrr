import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { loadCalibration } from '../src/calibration.js';
import { readInput, type InputFile } from '../src/inputs.js';
import {
  edgeVerdict,
  extendWithVideo,
  matchCuts,
  parseSceneCuts,
  readSceneCuts,
  stretchWindowPositions,
  uncoveredStretchIndexes,
  uncoveredStretches,
  videoGap,
  videoResult,
  videoStretches,
  type VideoStretch,
  type VideoWindow,
} from '../src/video.js';
import { run, settle, tempDir } from './helpers/mkv.js';

// Spostamento del video dai tagli di scena (studio §4.10): l'accoppiamento e
// l'esito con elenchi sintetici, la lettura su un MKV vero con tagli noti.

const cal = loadCalibration();
const FPS = 24000 / 1001;
const FRAME = 1000 / FPS;

/** Tagli a intervalli irregolari (da 1 a 6 s), su fotogrammi interi, a partire da `fromMs`. */
const cuts = (fromMs: number, n: number) => {
  let frame = 0;
  return Array.from({ length: n }, (_, i) => {
    frame += Math.round((1 + 5 * Math.abs(Math.sin(i * 12.9898) * 43758.5453 % 1)) * FPS);
    return Math.round(fromMs + frame * FRAME);
  });
};

test('parseSceneCuts: timestamp dalla base dei tempi di showinfo, non da pts_time', () => {
  const stderr = [
    '[Parsed_showinfo_3 @ 0x1] config in time_base: 1/1000, frame_rate: 24000/1001',
    '[Parsed_showinfo_3 @ 0x1] n:   0 pts:3600123 pts_time:3600.12 duration: 41',
    '[Parsed_showinfo_3 @ 0x1] color_range:tv color_space:unknown',
    '[Parsed_showinfo_3 @ 0x1] n:   1 pts:3602000 pts_time:3602    duration: 41',
  ].join('\n');
  assert.deepEqual(parseSceneCuts(stderr), [3_600_123, 3_602_000]);
  assert.deepEqual(parseSceneCuts('nothing selected'), []);
});

test('matchCuts: lo spostamento è quello su cui concordano più tagli, entro mezzo fotogramma', () => {
  const ref = cuts(600_000, 20);
  const S = 78 * FRAME;
  // Il donatore ha gli stessi tagli a S, al millisecondo, più due tagli suoi e uno in meno.
  const donor = [...ref.slice(1).map((r) => Math.round(r - S)), 590_000, 620_517];
  // L'ancora sbaglia di 117 ms: la ricerca ±1 s trova comunque il video.
  const m = matchCuts(ref, donor, S + 117, FRAME);
  assert.equal(m.matched, 19);
  assert.ok(Math.abs(m.offsetMs! - S) <= 1, `offset ${m.offsetMs}`);
  // Lontano dallo spostamento vero qualche taglio coincide per caso, ma meno di videoMinCuts.
  assert.ok(matchCuts(ref, donor, S + 5000, FRAME).matched < cal.values.videoMinCuts);
  assert.deepEqual(matchCuts([], donor, S, FRAME), { offsetMs: null, matched: 0 });
});

test('videoStretches: un tratto per gradino dell\'audio, i punti senza corrispondenza a parte (#66)', () => {
  // Come Sciame di Vetro: −2017, poi l'ancora a −2050, un punto solo a −2083, poi −2070.
  const pt = (min: number, offsetMs: number | null) => ({ positionMs: min * 60_000, offsetMs });
  const stretches = videoStretches([
    pt(5, -2017), pt(8, -2016), pt(11, -2018),
    pt(18, -2050), pt(23, -2049), pt(28, -2051),
    pt(32, -2083),
    pt(35, -2070), pt(42, -2071),
    pt(55, null), pt(60, null),
    pt(70, -1976), pt(75, -1986),
  ], 10);
  assert.deepEqual(stretches.map((s) => [s.startMs / 60_000, s.endMs / 60_000, s.audioOffsetMs, s.points.length]), [
    [5, 11, -2017, 3], [18, 28, -2050, 3], [32, 32, -2083, 1], [35, 42, -2070.5, 2], [55, 60, null, 2], [70, 75, -1981, 2],
  ]);
  // Un tratto blocca se blocca uno dei suoi punti; senza l'indicazione blocca (#93).
  const flagged = videoStretches([
    { ...pt(5, -2017), blocking: false }, { ...pt(8, -2016), blocking: false },
    { ...pt(18, -2050), blocking: false }, { ...pt(23, -2049), blocking: true },
    pt(55, null),
  ], 10);
  assert.deepEqual(flagged.map((s) => s.blocking), [false, true, true]);
  // In ordine di posizione, qualunque sia l'ordine dato; nessun punto, nessun tratto.
  assert.deepEqual(videoStretches([pt(20, -5), pt(10, 0)], 10).map((s) => s.points), [[600_000, 1_200_000]]);
  assert.deepEqual(videoStretches([], 10), []);
});

test('stretchWindowPositions: sul punto più vicino al centro del tratto, poi sul successivo (#66)', () => {
  const len = cal.values.videoWindowMs;
  const common = { startMs: 0, endMs: 7_200_000 };
  const stretch = (points: number[]): VideoStretch =>
    ({ startMs: points[0]!, endMs: points[points.length - 1]!, audioOffsetMs: 0, points });
  // Centro del tratto a 1_505_000: il punto a 1_500_000, poi quello a 1_200_000.
  assert.deepEqual(stretchWindowPositions(stretch([600_000, 1_200_000, 1_500_000, 2_400_000]), 10_000, common, cal),
    [1_505_000 - len / 2, 1_205_000 - len / 2]);
  // Un punto solo: la riprova una finestra più in là, o più in qua alla fine.
  assert.deepEqual(stretchWindowPositions(stretch([1_920_000]), 10_000, common, cal), [1_895_000, 1_895_000 + len]);
  assert.deepEqual(stretchWindowPositions(stretch([7_190_000]), 10_000, common, cal), [7_200_000 - len, 7_200_000 - 2 * len]);
  // Sempre nel materiale in comune; due punti nella stessa finestra: la riprova una finestra più in là.
  assert.deepEqual(stretchWindowPositions(stretch([0, 1000]), 10_000, common, cal), [0, len]);
});

test('videoResult: costante, che cambia, o tagli insufficienti; una finestra valida per tratto (#66)', () => {
  const common = { startMs: 0, endMs: 7_200_000 };
  const len = cal.values.videoWindowMs;
  // Tre tratti dell'audio (a 15, 40 e 90 min) e la loro finestra; più una finestra del buco massimo a 65 min.
  const stretches: VideoStretch[] = [900_000, 2_400_000, 5_400_000].map((x) =>
    ({ startMs: x - 300_000, endMs: x + 300_000, audioOffsetMs: 3253, points: [x] }));
  const window = (positionMs: number, stretch: number | null, offsetMs: number | null, matched = 10): VideoWindow =>
    ({ positionMs, durationMs: len, referenceCuts: 12, donorCuts: 12, matched, offsetMs, stretch });
  const at = (offsets: (number | null)[], matched = 10) => [
    window(900_000, 0, offsets[0]!, matched), window(2_400_000, 1, offsets[1]!, matched),
    window(3_900_000, null, offsets[2]!, matched), window(5_400_000, 2, offsets[3]!, matched),
  ];

  const constant = videoResult('merge', at([3253.2, 3253.2, 3253.2, 3253.2]), stretches, common, FPS, cal);
  assert.equal(constant.result, 'constant');
  assert.equal(constant.offsetMs, 3253);
  assert.equal(constant.frames, 78);
  assert.equal(constant.stretches.length, 3);

  // Un fotogramma in più nell'ultimo tratto: il video cambia.
  assert.equal(videoResult('merge', at([3253, 3253, 3253, 3253 + FRAME]), stretches, common, FPS, cal).result, 'changes');
  // Sotto mezzo fotogramma è lo stesso spostamento.
  assert.equal(videoResult('merge', at([3253, 3254, 3253, 3253]), stretches, common, FPS, cal).result, 'constant');
  // Finestre con meno di videoMinCuts tagli accoppiati non valgono.
  const few = videoResult('diagnose', at([3253, 3253, 3253, 3253], cal.values.videoMinCuts - 1), stretches, common, FPS, cal);
  assert.equal(few.result, 'insufficient');
  assert.equal(few.offsetMs, null);
  assert.ok(few.windows.every((w) => w.offsetMs === null));
  assert.equal(uncoveredStretches(few), 3);
  // Un tratto senza finestra valida: non si sa se lì il video cambia.
  const missing = videoResult('merge', at([3253, null, 3253, 3253]), stretches, common, FPS, cal);
  assert.deepEqual([missing.result, uncoveredStretches(missing)], ['insufficient', 1]);
  // Ogni tratto ha la sua finestra, ma senza quella del buco massimo restano più di 30 min scoperti.
  assert.equal(videoResult('merge', at([3253, 3253, null, 3253]), stretches, common, FPS, cal).result, 'insufficient');

  // Un tratto che non blocca (punti coerenti o spostati sotto il fotogramma)
  // non ha bisogno di una finestra valida: i titoli di coda senza tagli (#93).
  // Un film di 95 min: dopo la finestra del buco massimo restano 29 min, sotto i 30.
  const credits = stretches.map((s, i) => ({ ...s, blocking: i !== 2 }));
  const film = { startMs: 0, endMs: 5_700_000 };
  const quiet = videoResult('merge', at([3253, 3253, 3253, null]), credits, film, FPS, cal);
  assert.deepEqual([quiet.result, quiet.offsetMs, uncoveredStretches(quiet)], ['constant', 3253, 0]);
  // Lo stesso con il tratto che blocca: il video lì non si conosce.
  assert.equal(videoResult('merge', at([3253, 3253, 3253, null]), stretches, film, FPS, cal).result, 'insufficient');
  assert.deepEqual(uncoveredStretchIndexes(videoResult('merge', at([3253, null, 3253, null]), credits, film, FPS, cal)), [1]);
});

test('videoGap: il tratto più lungo senza una finestra valida, se supera il buco massimo (#66)', () => {
  const len = cal.values.videoWindowMs;
  const common = { startMs: 0, endMs: 7_200_000 };
  const window = (positionMs: number, offsetMs: number | null = 0): VideoWindow =>
    ({ positionMs, durationMs: len, referenceCuts: 9, donorCuts: 9, matched: offsetMs === null ? 0 : 9, offsetMs, stretch: 0 });
  // Un salto solo, a 25 e a 85 min di 110: scoperti 0→25, 26→85 (più di 30 min) e 86→110.
  const short = { startMs: 0, endMs: 6_600_000 };
  assert.deepEqual(videoGap([window(1_500_000), window(5_100_000)], short, cal), { fromMs: 1_500_000 + len, toMs: 5_100_000 });
  // Con una finestra valida a metà, nessun buco supera 30 min.
  assert.equal(videoGap([window(1_500_000), window(3_300_000), window(5_100_000)], short, cal), null);
  // Una finestra non valida non copre niente; senza finestre valide il buco è tutto il materiale in comune.
  assert.deepEqual(videoGap([window(3_570_000, null)], common, cal), { fromMs: 0, toMs: 7_200_000 });
});

let dir: string;
let file: InputFile;
before(async () => {
  dir = tempDir();
  // 20 s di video: un colore diverso ogni 2,5 s (tagli a 2,5, 5, 7,5… s),.
  const path = join(dir, 'cuts.mkv');
  run('ffmpeg', [
    '-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=24000/1001:duration=20',
    '-vf', "geq=r='mod(floor(T/2.5)*70,256)':g='mod(floor(T/2.5)*130+40,256)':b='mod(floor(T/2.5)*190+90,256)'",
    '-c:v', 'libx264', '-preset', 'ultrafast', '-g', '24', path,
  ]);
  settle(path);
  file = await readInput(path, { calibration: cal });
});
after(() => rmSync(dir, { recursive: true, force: true }));

test('readSceneCuts: i tagli di una finestra, sulla linea del tempo delle tracce', async () => {
  const { cuts: found } = await readSceneCuts(file, { startMs: 4000, durationMs: 10_000 }, cal.values.videoSceneThreshold);
  // I tagli a 5, 7,5, 10 e 12,5 s, sul primo fotogramma della scena nuova.
  assert.equal(found.length, 4, `cuts ${found}`);
  found.forEach((ms, i) => assert.ok(Math.abs(ms - (5000 + i * 2500)) < FRAME, `cut ${ms}`));
});

test('extendWithVideo: il confine si sposta con il video fin dove le finestre sono allo spostamento del video (#67)', async () => {
  // Come Sciame di Vetro: confine dell'audio a 101,6 min su 129,5; il film
  // allo spostamento del video fino a 119 min, poi titoli con pochi tagli.
  const S = -2044;
  const len = 60_000;
  const window = (x: number, offsetMs: number | null, matched = 12): VideoWindow =>
    ({ positionMs: x, durationMs: len, referenceCuts: matched, donorCuts: matched, matched, offsetMs, stretch: null });
  const film = (credits: number, at = (_x: number): number | null => S) => async (x: number) =>
    (x + len <= credits ? window(x, at(x)) : window(x, null, 1));
  const end = await extendWithVideo('end', 6_097_565, 7_768_760, len, film(7_140_000), S, FRAME, cal);
  // Preciso a una finestra: finisce al più una finestra prima dei titoli.
  assert.ok(end.boundaryMs <= 7_140_000 && end.boundaryMs > 7_140_000 - len, String(end.boundaryMs));
  assert.ok(end.windows.every((w) => w.side === 'end'));
  // La prima prova è al bordo, con le riprove verso il confine.
  assert.equal(end.windows[0]!.positionMs, 7_768_760 - len);
  assert.equal(end.windows[0]!.verdict, 'insufficient');
  assert.ok(end.windows.length <= 30, String(end.windows.length));

  // Tutto in comune: basta la prova al bordo.
  const all = await extendWithVideo('end', 6_097_565, 7_768_760, len, film(Infinity), S, FRAME, cal);
  assert.deepEqual([all.boundaryMs, all.windows.length], [7_768_760, 1]);

  // Il video a un altro spostamento da 110 min: il confine resta prima, e la finestra lo dice.
  const cut = await extendWithVideo('end', 6_097_565, 7_768_760, len, film(Infinity, (x) => (x >= 6_600_000 ? S + 4 * FRAME : S)), S, FRAME, cal);
  // (Qui una finestra vale per il suo inizio: quella a cavallo del cambio è ancora in comune.)
  assert.ok(cut.boundaryMs <= 6_600_000 + len && cut.boundaryMs > 6_600_000 - len, String(cut.boundaryMs));
  assert.ok(cut.windows.some((w) => w.verdict === 'elsewhere'));

  // L'inizio: dal bordo verso il confine.
  const start = await extendWithVideo('start', 300_000, 0, len, film(Infinity), S, FRAME, cal);
  assert.deepEqual([start.boundaryMs, start.windows[0]!.positionMs], [0, 0]);
  // Meno di una finestra oltre il confine: niente da leggere.
  const none = await extendWithVideo('end', 7_740_000, 7_768_760, len, film(Infinity), S, FRAME, cal);
  assert.deepEqual([none.boundaryMs, none.windows.length], [7_740_000, 0]);

  // L'esito di una finestra: entro mezzo fotogramma, oltre, o pochi tagli.
  assert.equal(edgeVerdict(window(0, S + FRAME / 3), S, FRAME, cal), 'common');
  assert.equal(edgeVerdict(window(0, S + FRAME), S, FRAME, cal), 'elsewhere');
  assert.equal(edgeVerdict(window(0, S, cal.values.videoMinCuts - 1), S, FRAME, cal), 'insufficient');
});
