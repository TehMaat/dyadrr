import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { loadCalibration } from '../src/calibration.js';
import { readInput, type InputFile } from '../src/inputs.js';
import {
  matchCuts,
  parseSceneCuts,
  readSceneCuts,
  videoResult,
  videoWindowPositions,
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

test('videoResult: costante, che cambia, o tagli insufficienti', () => {
  const common = { startMs: 0, endMs: 7_200_000 };
  const at = (offsetAt: (i: number) => number | null, matched = 10): VideoWindow[] =>
    videoWindowPositions(common.startMs, common.endMs, cal).map((positionMs, i) => ({
      positionMs, durationMs: cal.values.videoWindowMs, referenceCuts: 12, donorCuts: 12, matched, offsetMs: offsetAt(i),
    }));

  const constant = videoResult('merge', at(() => 3253.2), common, FPS, cal);
  assert.equal(constant.result, 'constant');
  assert.equal(constant.offsetMs, 3253);
  assert.equal(constant.frames, 78);

  // Un fotogramma in più dopo metà film: il video cambia.
  assert.equal(videoResult('merge', at((i) => (i < 6 ? 3253 : 3253 + FRAME)), common, FPS, cal).result, 'changes');
  // Sotto mezzo fotogramma è lo stesso spostamento.
  assert.equal(videoResult('merge', at((i) => (i < 6 ? 3253 : 3254)), common, FPS, cal).result, 'constant');
  // Finestre con meno di videoMinCuts tagli accoppiati non valgono.
  const few = videoResult('diagnose', at(() => 3253, cal.values.videoMinCuts - 1), common, FPS, cal);
  assert.equal(few.result, 'insufficient');
  assert.equal(few.offsetMs, null);
  assert.ok(few.windows.every((w) => w.offsetMs === null));
  // Abbastanza finestre, ma tutte nella prima metà: un buco oltre 30 min.
  assert.equal(videoResult('merge', at((i) => (i < 7 ? 3253 : null)), common, FPS, cal).result, 'insufficient');
  // Una finestra valida sola non cambia niente, ma non basta.
  assert.equal(videoResult('merge', at((i) => (i === 0 ? 3253 : null)), common, FPS, cal).result, 'insufficient');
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
