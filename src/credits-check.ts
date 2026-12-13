import { assertUnchanged } from './audio.js';
import type { Calibration } from './calibration.js';
import { DyadrrError } from './codes.js';
import type { InputFile } from './inputs.js';
import type { Match } from './decision.js';
import { DEFAULT_TOOLS, runToolPiped, type ToolPaths } from './tools.js';

// Verifica dei titoli di coda (studio §4.6, dalla 0.45, TehMaat/dyadrr#87).
// Quando il materiale in comune si ferma vicino ai titoli di coda, il tratto
// tra il confine e la fine del film si confronta ancora con il donatore, allo
// spostamento S: prima con la **musica** (le tracce della lingua di misura su
// L+R, dove nei titoli c'è la colonna sonora) e, solo se la musica non è
// conclusiva, con le **immagini** (la scritta dei titoli sta nello stesso
// punto dello schermo allo stesso istante). Se il tratto è confermato il
// materiale in comune arriva fino alla fine del film.
//
// Sui titoli su nero i tagli di scena non ci sono, quindi il controllo del
// video (§4.10) non ha appigli; la musica sì, e le immagini anche: si guardano
// i fotogrammi, mai si ricodifica (P1).

// Costanti del metodo, non parametri di taratura (§4.6, §9.2).

/** Una prova della musica ogni tanto, nel tratto da verificare. */
export const CREDITS_CHECK_AUDIO_STEP_MS = 60_000;

/** Prove della musica al massimo. */
export const CREDITS_CHECK_AUDIO_MAX = 15;

/** Prove in comune almeno, perché il tratto sia confermato (meno se le prove sono meno). */
export const CREDITS_CHECK_MIN_COMMON = 2;

/** Una prova delle immagini ogni tanto, nel tratto ancora da verificare. */
export const CREDITS_IMAGE_STEP_MS = 120_000;

/** Prove delle immagini al massimo: decodificare il 4K costa. */
export const CREDITS_IMAGE_MAX = 6;

/** Fotogrammi del riferimento confrontati in una prova delle immagini, in ms. */
export const CREDITS_IMAGE_PROBE_MS = 3000;

/** Il donatore si legge da tanto prima a tanto dopo, intorno a S. */
export const CREDITS_IMAGE_SEARCH_MS = 2500;

/** Il quadro ridotto su cui si confrontano i fotogrammi, in grigi. */
export const CREDITS_IMAGE_WIDTH = 256;
export const CREDITS_IMAGE_HEIGHT = 144;

/** Fotogrammi uniformi (nero, un colore pieno): deviazione standard dei grigi sotto questa. */
export const CREDITS_IMAGE_BLANK_STD = 3;

/** Il picco deve staccarsi da quello che c'è ad almeno tanto: le immagini si muovono. */
export const CREDITS_IMAGE_DISTINCT_MS = 1000;

/** Il picco è l'insieme degli spostamenti a non più di tanto dal massimo della somiglianza. */
export const CREDITS_IMAGE_PLATEAU = 0.02;

// ---------------------------------------------------------------- tipi

/**
 * L'esito di una prova: `common` allo spostamento S, `elsewhere` a un altro
 * spostamento, `inconclusive` senza un picco sicuro, `silent` (musica) o
 * `blank` (immagini) se lì non c'è niente da confrontare.
 */
export type CreditsProbeResult = 'common' | 'elsewhere' | 'inconclusive' | 'silent' | 'blank';

/** Una prova della musica, sulle tracce della lingua di misura (§4.6). */
export interface CreditsAudioProbe {
  positionMs: number;
  durationMs: number;
  /** Energia del donatore nella finestra corrispondente, in dBFS. */
  energyDbfs: number;
  match: Match | null;
  result: CreditsProbeResult;
}

/** Una prova delle immagini (§4.6). */
export interface CreditsImageProbe {
  positionMs: number;
  durationMs: number;
  /** Fotogrammi letti dal riferimento e dal donatore. */
  referenceFrames: number;
  donorFrames: number;
  /** Lo spostamento con i fotogrammi più somiglianti, e la loro somiglianza (NCC); `null` se non si confronta. */
  offsetMs: number | null;
  ncc: number | null;
  /** La somiglianza più alta ad almeno `CREDITS_IMAGE_DISTINCT_MS` dal picco. */
  nccAway: number | null;
  /** Gli spostamenti del picco (somiglianza entro `CREDITS_IMAGE_PLATEAU` dal massimo). */
  peakFromMs: number | null;
  peakToMs: number | null;
  result: CreditsProbeResult;
}

/** Il verdetto di un insieme di prove. */
export type CreditsCheckVerdict = 'confirmed' | 'contradicted' | 'inconclusive';

/** La verifica dei titoli di coda nel report (`measurement.creditsCheck`). */
export interface CreditsCheck {
  /** Il tratto da verificare: dal confine del materiale in comune alla fine del film in comune. */
  fromMs: number;
  toMs: number;
  /** Lo spostamento usato e la fascia entro cui una prova è a S. */
  offsetMs: number;
  bandMs: number;
  audio: { verdict: CreditsCheckVerdict; reachedMs: number | null; probes: CreditsAudioProbe[] };
  /** Solo se la musica non è conclusiva; `null` altrimenti. */
  image: { verdict: CreditsCheckVerdict; reachedMs: number | null; probes: CreditsImageProbe[] } | null;
  verdict: CreditsCheckVerdict;
  /** Fin dove il materiale in comune arriva con la verifica; `null` se non si sposta. */
  endMs: number | null;
}

// ---------------------------------------------------------------- regole

const round1 = (x: number) => Math.round(x * 10) / 10;
const round3 = (x: number) => Math.round(x * 1000) / 1000;
const round4 = (x: number) => Math.round(x * 10_000) / 10_000;

/**
 * Gli inizi di `count` finestre lunghe `len` da `fromMs` a `toMs`: la prima
 * accanto al confine, l'ultima che finisce a `toMs`, le altre in mezzo,
 * distanti circa `stepMs`. Niente se il tratto è più corto di `minMs`; una
 * finestra più corta se il tratto è più corto di `len`.
 */
export function checkPositions(
  fromMs: number,
  toMs: number,
  len: number,
  stepMs: number,
  max: number,
  minMs = 0,
): { positionMs: number; durationMs: number }[] {
  const span = toMs - fromMs;
  if (!(span > 0) || span < minMs) return [];
  if (span <= len) return [{ positionMs: round3(fromMs), durationMs: round3(span) }];
  const count = Math.min(max, Math.max(2, Math.ceil((span - len) / stepMs) + 1));
  const spacing = (span - len) / (count - 1);
  return Array.from({ length: count }, (_, i) => ({ positionMs: round3(fromMs + i * spacing), durationMs: len }));
}

/** Una prova della musica: in comune se il picco sicuro è entro la fascia da S. */
export function audioProbeResult(
  match: Match | null,
  energyDbfs: number,
  S: number,
  bandMs: number,
  cal: Calibration,
  isConfident: (m: Match | null | undefined, cal: Calibration) => boolean,
): CreditsProbeResult {
  if (isConfident(match, cal)) return Math.abs(match!.offsetMs - S) <= bandMs ? 'common' : 'elsewhere';
  return energyDbfs < cal.values.silenceDbfs ? 'silent' : 'inconclusive';
}

/**
 * Le prove in ordine, dal confine verso la fine (§4.6): ogni prova in comune
 * sposta la fine verificata alla fine della sua finestra; quelle mute o
 * uniformi non dicono niente e si saltano; la prima a un altro spostamento
 * (`contradicted`) o senza un picco sicuro (`inconclusive`) ferma il cammino.
 * Arrivati in fondo il tratto è `confirmed` se le prove in comune sono almeno
 * `CREDITS_CHECK_MIN_COMMON` (o tutte, se sono meno), altrimenti `inconclusive`.
 */
export function walkProbes(
  probes: readonly { positionMs: number; durationMs: number; result: CreditsProbeResult }[],
): { verdict: CreditsCheckVerdict; reachedMs: number | null } {
  let reachedMs: number | null = null;
  let common = 0;
  for (const p of probes) {
    if (p.result === 'silent' || p.result === 'blank') continue;
    if (p.result === 'elsewhere') return { verdict: 'contradicted', reachedMs };
    if (p.result === 'inconclusive') return { verdict: 'inconclusive', reachedMs };
    common++;
    reachedMs = round3(p.positionMs + p.durationMs);
  }
  return { verdict: common >= Math.min(CREDITS_CHECK_MIN_COMMON, probes.length) && common > 0 ? 'confirmed' : 'inconclusive', reachedMs };
}

// ---------------------------------------------------------------- immagini

/** Fotogrammi in grigi, uno dopo l'altro, con il loro istante in ms. */
export interface GrayFrames {
  width: number;
  height: number;
  timesMs: number[];
  pixels: Uint8Array;
}

/**
 * Somiglianza dei fotogrammi (§4.6): per ogni allineamento dei fotogrammi del
 * riferimento con quelli del donatore, la correlazione normalizzata (NCC) di
 * tutti i fotogrammi insieme, e lo spostamento di quell'allineamento (media di
 * riferimento − donatore, come S). Prova `common` se S cade nel picco (gli
 * allineamenti a non più di `CREDITS_IMAGE_PLATEAU` dal massimo, più un
 * fotogramma per parte), la somiglianza arriva a `creditsImageNccMin` e ad
 * almeno `CREDITS_IMAGE_DISTINCT_MS` dal picco cala di `creditsImageMargin`:
 * immagini che si muovono, come una scritta che scorre. `elsewhere` se il
 * picco è netto ma lontano da S. Fotogrammi uniformi (nero) sono `blank`;
 * immagini ferme o diverse, `inconclusive`.
 */
export function compareFrames(
  reference: GrayFrames,
  donor: GrayFrames,
  S: number,
  frameMs: number,
  cal: Calibration,
): Omit<CreditsImageProbe, 'positionMs' | 'durationMs'> {
  const n = reference.timesMs.length;
  const m = donor.timesMs.length;
  const size = reference.width * reference.height;
  const empty = { referenceFrames: n, donorFrames: m, offsetMs: null, ncc: null, nccAway: null, peakFromMs: null, peakToMs: null };
  if (n === 0 || m < n || donor.width * donor.height !== size) return { ...empty, result: 'inconclusive' };
  const all = n * size;
  // Il riferimento centrato una volta sola; uniforme se varia pochissimo.
  let sum = 0;
  for (let i = 0; i < all; i++) sum += reference.pixels[i]!;
  const mean = sum / all;
  const ref = new Float64Array(all);
  let refSq = 0;
  for (let i = 0; i < all; i++) {
    const d = reference.pixels[i]! - mean;
    ref[i] = d;
    refSq += d * d;
  }
  if (Math.sqrt(refSq / all) < CREDITS_IMAGE_BLANK_STD) return { ...empty, result: 'blank' };
  const shifts: { offsetMs: number; ncc: number }[] = [];
  for (let k = 0; k + n <= m; k++) {
    const base = k * size;
    let s = 0;
    for (let i = 0; i < all; i++) s += donor.pixels[base + i]!;
    const dMean = s / all;
    let dot = 0;
    let dSq = 0;
    for (let i = 0; i < all; i++) {
      const d = donor.pixels[base + i]! - dMean;
      dot += ref[i]! * d;
      dSq += d * d;
    }
    let offset = 0;
    for (let i = 0; i < n; i++) offset += reference.timesMs[i]! - donor.timesMs[k + i]!;
    shifts.push({ offsetMs: offset / n, ncc: dSq === 0 ? 0 : dot / Math.sqrt(refSq * dSq) });
  }
  let best = 0;
  for (let k = 1; k < shifts.length; k++) if (shifts[k]!.ncc > shifts[best]!.ncc) best = k;
  const top = shifts[best]!;
  let lo = best;
  let hi = best;
  while (lo > 0 && shifts[lo - 1]!.ncc >= top.ncc - CREDITS_IMAGE_PLATEAU) lo--;
  while (hi < shifts.length - 1 && shifts[hi + 1]!.ncc >= top.ncc - CREDITS_IMAGE_PLATEAU) hi++;
  const [fromMs, toMs] = [shifts[lo]!.offsetMs, shifts[hi]!.offsetMs].sort((a, b) => a - b) as [number, number];
  const away = shifts.filter((x) => Math.abs(x.offsetMs - top.offsetMs) >= CREDITS_IMAGE_DISTINCT_MS);
  const nccAway = away.length === 0 ? null : Math.max(...away.map((x) => x.ncc));
  const measured = {
    referenceFrames: n,
    donorFrames: m,
    offsetMs: round1(top.offsetMs),
    ncc: round4(top.ncc),
    nccAway: nccAway === null ? null : round4(nccAway),
    peakFromMs: round1(fromMs),
    peakToMs: round1(toMs),
  };
  const v = cal.values;
  const sure = top.ncc >= v.creditsImageNccMin && nccAway !== null && top.ncc - nccAway >= v.creditsImageMargin;
  if (!sure) return { ...measured, result: 'inconclusive' };
  return { ...measured, result: S >= fromMs - frameMs && S <= toMs + frameMs ? 'common' : 'elsewhere' };
}

/**
 * I blocchi di showinfo: numero del fotogramma e timestamp, con la base dei
 * tempi che il filtro dichiara (come `parseSceneCuts`).
 */
export function parseFrameTimes(stderr: string): number[] {
  const base = /\[Parsed_showinfo_\d+ @ [^\]]*\] config in time_base: (\d+)\/(\d+)/.exec(stderr);
  const frames = [...stderr.matchAll(/^\[Parsed_showinfo_\d+ @ [^\]]*\] n:\s*\d+ pts:\s*(-?\d+) /gm)];
  if (frames.length === 0) return [];
  if (!base || Number(base[2]) === 0) throw new DyadrrError('INTERNAL', 'ffmpeg showinfo: no time base');
  const [num, den] = [Number(base[1]), Number(base[2])];
  return frames.map((f) => round3(((Number(f[1]) * num) / den) * 1000));
}

const seconds = (ms: number) => (ms / 1000).toFixed(6);

/** Pre-roll prima del tratto: la decodifica parte dal fotogramma chiave prima. */
const IMAGE_PREROLL_MS = 2000;

/**
 * Tutti i fotogrammi del video di `file` tra `startMs` e `startMs + durationMs`,
 * ridotti a `CREDITS_IMAGE_WIDTH`×`CREDITS_IMAGE_HEIGHT` in grigi, con il loro
 * istante sulla linea del tempo delle tracce (§4.1), e i byte letti. Una
 * lettura, mai una ricodifica (P1): i fotogrammi decodificati restano in memoria.
 *
 * Errori: `INPUT_UNREADABLE` se ffmpeg fallisce; `INPUT_BUSY` se il file è
 * cambiato da quando è stato letto; `INTERNAL` se il video non ha un flusso.
 */
export async function readGrayFrames(
  file: InputFile,
  request: { startMs: number; durationMs: number },
  options: { tools?: ToolPaths; signal?: AbortSignal } = {},
): Promise<GrayFrames & { bytesRead: number | null }> {
  const track = file.tracks.find((t) => t.id === file.video.trackId);
  if (track?.streamIndex == null) throw new DyadrrError('INTERNAL', `${file.path}: the video track has no ffmpeg stream`);
  await assertUnchanged(file);
  const endMs = request.startMs + request.durationMs;
  const seekMs = Math.max(0, request.startMs - IMAGE_PREROLL_MS);
  const [width, height] = [CREDITS_IMAGE_WIDTH, CREDITS_IMAGE_HEIGHT];
  const filter = `trim=start=${seconds(request.startMs)}:end=${seconds(endMs)},` +
    `scale=${width}:${height}:flags=area,format=gray,showinfo`;
  const args = [
    '-hide_banner', '-nostdin', '-nostats', '-v', 'verbose',
    // Come per i tagli di scena (§4.10): timestamp non ribasati, taglio sui timestamp decodificati.
    '-copyts', '-seek_timestamp', '1', '-noaccurate_seek',
    ...(seekMs > 0 ? ['-ss', seconds(seekMs)] : []),
    '-i', file.path,
    '-map', `0:${track.streamIndex}`, '-an', '-sn', '-dn',
    '-vf', filter,
    '-fps_mode', 'passthrough',
    '-f', 'rawvideo', '-pix_fmt', 'gray', 'pipe:3',
  ];
  const result = await runToolPiped(options.tools ?? DEFAULT_TOOLS, 'ffmpeg', args, 1, { signal: options.signal });
  if (result.exitCode !== 0) {
    const last = result.stderr.trim().split('\n').slice(-3).join(' / ');
    throw new DyadrrError(
      'INPUT_UNREADABLE',
      `${file.path}: ffmpeg could not decode the video ${request.startMs}–${endMs} ms (exit code ${result.exitCode}): ${last}`,
    );
  }
  const timesMs = parseFrameTimes(result.stderr);
  const pixels = new Uint8Array(result.outputs[0]!);
  if (pixels.length !== timesMs.length * width * height) {
    throw new DyadrrError(
      'INTERNAL',
      `${file.path}: ffmpeg reported ${timesMs.length} frames, ${pixels.length} bytes received (${width}x${height} each)`,
    );
  }
  const bytes = [...result.stderr.matchAll(/Statistics: (\d+) bytes read/g)].map((m) => Number(m[1]));
  return { width, height, timesMs, pixels, bytesRead: bytes.length > 0 ? bytes.reduce((a, b) => a + b, 0) : null };
}

// ---------------------------------------------------------------- verifica

export interface CreditsCheckInput {
  fromMs: number;
  toMs: number;
  /** Lo spostamento (del video, se c'è) e la fascia entro cui una prova è a S. */
  S: number;
  bandMs: number;
  /** Lunghezza delle finestre della musica (quella dei punti di conferma). */
  audioWindowMs: number;
  /** Una prova della musica e una delle immagini sul tratto [x, x + len] del riferimento. */
  audio: (x: number, len: number) => Promise<CreditsAudioProbe | null>;
  image: (x: number, len: number) => Promise<CreditsImageProbe>;
  /** Ogni prova fatta, per l'avanzamento. */
  onProbe?: () => void;
}

/**
 * La verifica dei titoli (§4.6): prima la musica; se la musica non è
 * conclusiva, le immagini, sul tratto che la musica non ha confermato. Il
 * materiale in comune arriva alla fine del tratto (`toMs`) se una delle due
 * lo conferma fino in fondo, altrimenti fin dove sono arrivate le prove in
 * comune; con la musica a un altro spostamento le immagini non si guardano.
 */
export async function checkCredits(input: CreditsCheckInput): Promise<CreditsCheck> {
  const { fromMs, toMs } = input;
  const audioProbes: CreditsAudioProbe[] = [];
  for (const w of checkPositions(fromMs, toMs, input.audioWindowMs, CREDITS_CHECK_AUDIO_STEP_MS, CREDITS_CHECK_AUDIO_MAX)) {
    const probe = await input.audio(w.positionMs, w.durationMs);
    input.onProbe?.();
    if (probe) audioProbes.push(probe);
  }
  const audio = { ...walkProbes(audioProbes), probes: audioProbes };
  const base = { fromMs: round3(fromMs), toMs: round3(toMs), offsetMs: input.S, bandMs: input.bandMs, audio };
  if (audio.verdict !== 'inconclusive') {
    return { ...base, image: null, verdict: audio.verdict, endMs: audio.verdict === 'confirmed' ? base.toMs : audio.reachedMs };
  }
  // Le immagini dal punto in cui la musica si è fermata.
  const imageFrom = audio.reachedMs ?? fromMs;
  const imageProbes: CreditsImageProbe[] = [];
  for (const w of checkPositions(imageFrom, toMs, CREDITS_IMAGE_PROBE_MS, CREDITS_IMAGE_STEP_MS, CREDITS_IMAGE_MAX)) {
    imageProbes.push(await input.image(w.positionMs, w.durationMs));
    input.onProbe?.();
  }
  const image = { ...walkProbes(imageProbes), probes: imageProbes };
  const endMs = image.verdict === 'confirmed' ? base.toMs : image.reachedMs ?? audio.reachedMs;
  return { ...base, image, verdict: image.verdict, endMs };
}
