import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { loadCalibration } from '../src/calibration.js';
import {
  CREDITS_IMAGE_SEARCH_MS,
  checkCredits,
  checkPositions,
  compareFrames,
  parseFrameTimes,
  readGrayFrames,
  walkProbes,
  type CreditsImageProbe,
  type GrayFrames,
} from '../src/credits-check.js';
import { readInput } from '../src/inputs.js';
import { mkvmerge, run, settle, tempDir } from './helpers/mkv.js';

// Verifica dei titoli di coda (studio §4.6, TehMaat/dyadrr#87): posizioni delle
// prove, cammino dal confine, confronto dei fotogrammi su quadri finti e su un
// MKV con una scritta che scorre.

const cal = loadCalibration();
const FRAME = 1000 / (24000 / 1001);

let dir: string;
before(() => {
  dir = tempDir();
});
after(() => rmSync(dir, { recursive: true, force: true }));

test('posizioni delle prove: la prima al confine, l\'ultima che finisce alla fine, una ogni tanto', () => {
  assert.deepEqual(checkPositions(0, 5000, 10_000, 60_000, 15), [{ positionMs: 0, durationMs: 5000 }]);
  assert.deepEqual(checkPositions(0, 1000, 10_000, 60_000, 15, 2000), []);
  const p = checkPositions(100_000, 700_000, 10_000, 60_000, 15);
  assert.equal(p.length, 11);
  assert.equal(p[0]!.positionMs, 100_000);
  assert.equal(p.at(-1)!.positionMs + p.at(-1)!.durationMs, 700_000);
  // Al massimo `max` prove; almeno due se il tratto è più lungo di una finestra.
  assert.equal(checkPositions(0, 3_000_000, 10_000, 60_000, 15).length, 15);
  assert.equal(checkPositions(0, 15_000, 10_000, 60_000, 15).length, 2);
});

test('cammino delle prove: le mute si saltano, la prima diversa o non conclusiva si ferma', () => {
  const probe = (positionMs: number, result: CreditsImageProbe['result']) => ({ positionMs, durationMs: 10_000, result });
  assert.deepEqual(walkProbes([probe(0, 'common'), probe(60_000, 'silent'), probe(120_000, 'common')]), { verdict: 'confirmed', reachedMs: 130_000 });
  assert.deepEqual(walkProbes([probe(0, 'common'), probe(60_000, 'inconclusive'), probe(120_000, 'common')]), { verdict: 'inconclusive', reachedMs: 10_000 });
  assert.deepEqual(walkProbes([probe(0, 'common'), probe(60_000, 'elsewhere')]), { verdict: 'contradicted', reachedMs: 10_000 });
  assert.deepEqual(walkProbes([probe(0, 'silent'), probe(60_000, 'blank')]), { verdict: 'inconclusive', reachedMs: null });
  // Una prova sola in comune basta solo se è l'unica.
  assert.deepEqual(walkProbes([probe(0, 'common')]), { verdict: 'confirmed', reachedMs: 10_000 });
  assert.deepEqual(walkProbes([probe(0, 'common'), probe(60_000, 'silent')]), { verdict: 'inconclusive', reachedMs: 10_000 });
});

/** Una texture alta, con una riga ogni tanto, che scorre di `speed` righe a fotogramma. */
function scrolling(start: number, count: number, speed: number, firstTimeMs: number, w = 64, h = 36): GrayFrames {
  const pixels = new Uint8Array(count * w * h);
  const texture = (x: number, y: number) => ((x * 7 + y * 13 + ((x * y) % 17)) % 23 < 3 ? 235 : 16);
  for (let f = 0; f < count; f++) {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) pixels[(f * h + y) * w + x] = texture(x, y + Math.round((start + f) * speed));
    }
  }
  return { width: w, height: h, timesMs: Array.from({ length: count }, (_, f) => firstTimeMs + f * FRAME), pixels };
}

test('fotogrammi a confronto: in comune a S, altrove se il picco è lontano, uniformi e fermi', () => {
  // Il riferimento da 10 s, il donatore 2,5 s prima e 2,5 s dopo, 1,5 s più avanti (S = −1500).
  const n = 72;
  const search = Math.round(CREDITS_IMAGE_SEARCH_MS / FRAME);
  const S = -1500;
  const shift = Math.round(-S / FRAME);
  const ref = scrolling(240, n, 1, 10_000);
  const donor = scrolling(240 - search, n + 2 * search, 1, 10_000 - S - search * FRAME);
  const common = compareFrames(ref, donor, S, FRAME, cal);
  assert.equal(common.result, 'common', JSON.stringify(common));
  assert.ok(Math.abs(common.offsetMs! - S) < FRAME, String(common.offsetMs));
  assert.ok(common.ncc! > 0.99);
  assert.ok(common.nccAway! < common.ncc! - cal.values.creditsImageMargin);
  assert.ok(shift > 0);
  // Lo stesso confronto con uno spostamento atteso lontano dal picco: un altro spostamento.
  assert.equal(compareFrames(ref, donor, S + 800, FRAME, cal).result, 'elsewhere');
  // Nero: niente da confrontare.
  const black = { ...ref, pixels: new Uint8Array(ref.pixels.length).fill(16) };
  assert.equal(compareFrames(black, donor, S, FRAME, cal).result, 'blank');
  // Una scritta ferma: ogni spostamento somiglia uguale, non si sa dove.
  const still = scrolling(0, n, 0, 10_000);
  const stillDonor = scrolling(0, n + 2 * search, 0, 10_000 - S - search * FRAME);
  assert.equal(compareFrames(still, stillDonor, S, FRAME, cal).result, 'inconclusive');
  // Immagini diverse: niente picco sicuro.
  const other = scrolling(5000, n + 2 * search, 3, 10_000 - S - search * FRAME);
  assert.equal(compareFrames(ref, other, S, FRAME, cal).result, 'inconclusive');
});

test('istanti dei fotogrammi da showinfo, con la base dei tempi del filtro', () => {
  const stderr = [
    '[Parsed_showinfo_3 @ 0x1] config in time_base: 1/1000, frame_rate: 24000/1001',
    '[Parsed_showinfo_3 @ 0x1] n:   0 pts:  10010 pts_time:10.01 duration: 42',
    '[Parsed_showinfo_3 @ 0x1] n:   1 pts:  10052 pts_time:10.052 duration: 41',
  ].join('\n');
  assert.deepEqual(parseFrameTimes(stderr), [10_010, 10_052]);
  assert.deepEqual(parseFrameTimes('nothing'), []);
});

test('verifica dei titoli: la musica basta; se non è conclusiva, le immagini dal punto in cui si è fermata', async () => {
  // L'esito di ogni prova della musica, per numero d'ordine.
  const audio = (results: Record<number, 'common' | 'inconclusive' | 'elsewhere' | 'silent'>) => {
    let i = 0;
    return async (x: number, len: number) => ({
      positionMs: x, durationMs: len, energyDbfs: -20, match: null, result: results[i++] ?? 'common',
    });
  };
  const images: number[] = [];
  const image = (result: CreditsImageProbe['result']) => async (x: number, len: number): Promise<CreditsImageProbe> => {
    images.push(x);
    return { positionMs: x, durationMs: len, referenceFrames: 72, donorFrames: 192, offsetMs: -2044, ncc: 0.9, nccAway: 0.5, peakFromMs: -2050, peakToMs: -2040, result };
  };
  const base = { fromMs: 100_000, toMs: 400_000, S: -2044, bandMs: 200, audioWindowMs: 10_000 };
  const music = await checkCredits({ ...base, audio: audio({}), image: image('common') });
  assert.deepEqual([music.verdict, music.endMs, music.image], ['confirmed', 400_000, null]);
  assert.equal(images.length, 0);
  // La musica si ferma alla seconda prova: le immagini dalla fine della prima.
  const mixed = await checkCredits({ ...base, audio: audio({ 1: 'inconclusive' }), image: image('common') });
  assert.equal(mixed.audio.verdict, 'inconclusive');
  assert.equal(mixed.audio.reachedMs, 110_000);
  assert.equal(images[0], 110_000);
  assert.deepEqual([mixed.verdict, mixed.endMs], ['confirmed', 400_000]);
  // Immagini non conclusive: il confine resta dove è arrivata la musica.
  const stuck = await checkCredits({ ...base, audio: audio({ 1: 'inconclusive' }), image: image('inconclusive') });
  assert.deepEqual([stuck.verdict, stuck.endMs], ['inconclusive', 110_000]);
  // La musica a un altro spostamento: le immagini non si guardano.
  images.length = 0;
  const other = await checkCredits({ ...base, audio: audio({ 0: 'elsewhere' }), image: image('common') });
  assert.deepEqual([other.verdict, other.endMs, other.image, images.length], ['contradicted', null, null, 0]);
});

test('fotogrammi da un MKV: una scritta che scorre, a due risoluzioni, si ritrova a S', async () => {
  // Una texture alta 4000 righe, una volta sola; poi scorre di 60 righe al
  // secondo. Il donatore, più piccolo, comincia a scorrere 1,5 s dopo: S = −1500.
  const texture = join(dir, 'texture.png');
  run('ffmpeg', [
    '-v', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=black:size=640x4000:duration=1',
    '-vf', "geq=lum='if(lt(mod(X*7+Y*13+mod(X*Y\\,17)\\,23)\\,3)\\,235\\,16)':cb=128:cr=128", '-frames:v', '1', texture,
  ]);
  const make = (name: string, size: string, delay: number) => {
    const raw = join(dir, `${name}-raw.mkv`);
    run('ffmpeg', [
      '-v', 'error', '-y', '-loop', '1', '-framerate', '24000/1001', '-i', texture, '-t', '30',
      '-vf', `crop=640:360:0:'max(0\\,(t-${delay})*60)',scale=${size}`,
      '-c:v', 'libx264', '-preset', 'ultrafast', '-g', '24', '-pix_fmt', 'yuv420p', raw,
    ]);
    return settle(mkvmerge(join(dir, `${name}.mkv`), [raw]));
  };
  const [refPath, donorPath] = [make('scroll-ref', '640x360', 0), make('scroll-donor', '320x180', 1.5)];
  const [ref, donor] = await Promise.all([readInput(refPath, { calibration: cal }), readInput(donorPath, { calibration: cal })]);
  const S = -1500;
  const x = 10_000;
  const r = await readGrayFrames(ref, { startMs: x, durationMs: 3000 });
  const from = x - S - CREDITS_IMAGE_SEARCH_MS;
  const d = await readGrayFrames(donor, { startMs: from, durationMs: 3000 + 2 * CREDITS_IMAGE_SEARCH_MS });
  assert.ok(Math.abs(r.timesMs.length - 72) <= 1, String(r.timesMs.length));
  assert.ok(r.timesMs[0]! >= x && r.timesMs[0]! < x + FRAME, String(r.timesMs[0]));
  assert.ok(r.bytesRead === null || r.bytesRead > 0);
  const result = compareFrames(r, d, S, FRAME, cal);
  assert.equal(result.result, 'common', JSON.stringify({ ...result }));
  assert.ok(Math.abs(result.offsetMs! - S) <= 2 * FRAME, String(result.offsetMs));
  // Con un altro spostamento atteso, 1 s più in là: il picco non è lì.
  assert.equal(compareFrames(r, d, S + 1000, FRAME, cal).result, 'elsewhere');
});
