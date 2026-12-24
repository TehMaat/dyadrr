import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ExecutedCommand, SpaceRequirement } from './build.js';
import type { Calibration } from './calibration.js';
import { DyadrrError, type RefusalCode } from './codes.js';
import type { Warning } from './decision.js';
import * as explain from './explain.js';
import type { Explanation } from './explain.js';
import type { InputFile, InputTrack } from './inputs.js';
import { trackLanguage } from './languages.js';
import { guiPercent, runTool, runToolChunks, runToolOnTrack, runToolStreaming, withoutGuiLines, type RunOptions, type ToolName, type ToolPaths } from './tools.js';

// `dyadrr dovi` (docs/STUDIO-DOLBY-VISION.md, §4–§5 e §8): il Dolby Vision di
// un WEB-DL, convertito in 8.1, nel video HDR10 o HDR10+ di un altro WEB-DL
// dello stesso servizio, senza ricodificare. Qui i controlli dei due file, la
// lettura dei metadati (la RPU, una per fotogramma) e la misura:
//
// 1. Allineamento: in alcune finestre del video i tagli di scena si cercano tra
//    i cambi di scena scritti nella RPU, provando ogni spostamento. Lo
//    spostamento, in fotogrammi, deve essere lo stesso in tutte le finestre
//    sicure: un fotogramma perso a metà si rifiuta.
// 2. Inquadratura: bande nere misurate nel video e dichiarate (L5), o misurate,
//    nell'altro.
// 3. Luminosità: quella dichiarata per ogni scena (L1) contro quella misurata.
//    Solo un avviso: con una sola coppia vera non si può fissare una soglia.
//
// Costruzione e verifiche in `dovi-build.ts`.

// ---------------------------------------------------------------- tipi

/** Bande nere, in pixel. */
export interface Bars {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Una finestra del video: i suoi tagli sui cambi di scena della RPU. */
export interface DoviWindow {
  startMs: number;
  endMs: number;
  /** Tagli nel video. */
  cuts: number;
  /** Tagli che cadono su un cambio di scena, allo spostamento migliore e al secondo. */
  matched: number;
  secondBest: number;
  /** Fotogrammi del video prima del primo della RPU, allo spostamento migliore. */
  offsetFrames: number;
  valid: boolean;
  bars: Bars | null;
}

/** I fotogrammi del video senza RPU, e le RPU senza fotogramma, all'inizio e alla fine. */
export interface DoviEdges {
  start: number;
  end: number;
}

export type DoviCheckName = 'layout' | 'video' | 'rpu' | 'other-tracks' | 'duration';

/** Una verifica del file finale: tutte bloccanti. */
export interface DoviCheck {
  name: DoviCheckName;
  result: 'pass' | 'fail';
  details: string[];
}

/** Il campo `dovi` del report. Si riempie man mano: `null` è quello a cui non si è arrivati. */
export interface DoviSection {
  /** Il Dolby Vision del secondo file. */
  source: { profile: number | null; frames: number; cmVersion: '2.9' | '4.0'; levels: number[] } | null;
  /** Fotogrammi del video da tenere. */
  videoFrames: number | null;
  /** Lo spostamento, uguale in tutte le finestre valide. */
  offsetFrames: number | null;
  windows: DoviWindow[];
  /** Fotogrammi del video a cui si è fatta una RPU, e RPU del secondo file tolte. */
  added: DoviEdges | null;
  removed: DoviEdges | null;
  /** Bande del video misurate, e del secondo file: da L5, che allora resta com'è, o misurate anche lì. */
  bars: { video: Bars; source: Bars | null; sourceFrom: 'level5' | 'picture' | null; vary: boolean } | null;
  /** Luminosità misurata meno quella dichiarata, per scena, in unità PQ su 4095. */
  luminance: { scenes: number; meanDifference: number; spread: number; correlation: number | null; maxDifference: number } | null;
  /** Tracce che ha solo il secondo file: non si prendono. */
  tracksLeftOut: Pick<InputTrack, 'id' | 'type' | 'codec' | 'language' | 'name'>[];
  space: (Omit<SpaceRequirement, 'italianBytes' | 'italianEstimated'> & { availableBytes: number }) | null;
  commands: ExecutedCommand[];
  checks: DoviCheck[];
  warnings: Warning[];
}

export const emptyDoviSection = (): DoviSection => ({
  source: null,
  videoFrames: null,
  offsetFrames: null,
  windows: [],
  added: null,
  removed: null,
  bars: null,
  luminance: null,
  tracksLeftOut: [],
  space: null,
  commands: [],
  checks: [],
  warnings: [],
});

/** Un rifiuto: i due file non si possono unire (uscita 20). */
export class DoviRefusedError extends Error {
  constructor(readonly code: RefusalCode, message: string, readonly explanation: Explanation) {
    super(message);
    this.name = 'DoviRefusedError';
  }
}

export type DoviPhase = 'rpu' | 'align' | 'extract' | 'inject' | 'merge' | 'verify';

export interface DoviOptions extends RunOptions {
  tools: ToolPaths;
  calibration: Calibration;
  onProgress?: (progress: { phase: DoviPhase; done?: number; total?: number; percent?: number | null }) => void;
}

/** I due ingressi: il video da tenere e il file con il Dolby Vision. */
export interface DoviInputs {
  video: InputFile;
  source: InputFile;
}

/** I valori statici HDR10, nella forma di L6 di dovi_tool. */
export interface Level6 {
  max_display_mastering_luminance: number;
  min_display_mastering_luminance: number;
  max_content_light_level: number;
  max_frame_average_light_level: number;
}

/** Quello che serve per costruire il file, dalla misura. */
export interface DoviMeasurement {
  /** La RPU del secondo file, già in 8.1. */
  rpu: string;
  rpuFrames: number;
  cmVersion: '2.9' | '4.0';
  /** I tempi dei fotogrammi del video, in ms, e il file che mkvmerge rilegge. */
  timesMs: number[];
  timesFile: string;
  offsetFrames: number;
  bars: Bars;
  /** L5 del secondo file descrive già l'immagine del video: resta com'è, scena per scena. */
  keepLevel5: boolean;
  added: DoviEdges;
  removed: DoviEdges;
}

// ---------------------------------------------------------------- controlli

const isHevc = (codec: string) => /HEVC/i.test(codec);

/** I due file, prima di leggere gigabyte: HDR10 il primo, Dolby Vision il secondo, stessa risoluzione. */
export function checkDoviInputs({ video, source }: DoviInputs): void {
  const v = video.video;
  const s = source.video;
  const kind = isHevc(v.codec) ? v.hdr : v.codec;
  if (kind !== 'HDR10' && kind !== 'HDR10+') {
    throw new DoviRefusedError('DOVI_BASE_NOT_HDR10', `the video to keep is ${kind}${v.dvProfile === null ? '' : ` (profile ${v.dvProfile})`}, not HEVC in HDR10 or HDR10+`, explain.doviBaseNotHdr10(kind));
  }
  if (s.hdr !== 'DV' || !isHevc(s.codec) || (s.dvProfile !== 5 && s.dvProfile !== 8)) {
    throw new DoviRefusedError(
      'DOVI_MISSING',
      s.hdr === 'DV' ? `the second file has Dolby Vision profile ${s.dvProfile} (${s.codec}): only 5 and 8 in HEVC` : `the second file has no Dolby Vision (${s.hdr})`,
      explain.doviMissing(s.hdr === 'DV' ? s.dvProfile : null),
    );
  }
  if (v.width !== s.width || v.height !== s.height) {
    const [a, b] = [v, s].map((x) => `${x.width}x${x.height}`) as [string, string];
    throw new DoviRefusedError('DOVI_FRAMING_DIFFERS', `the two videos have different resolutions: ${a} and ${b}`, explain.doviFramingDiffers('resolution', a, b));
  }
}

/**
 * Audio e sottotitoli che ha solo il secondo file. Una traccia è la stessa se
 * lo sono lingua, flag e, per l'audio, codec e canali; due uguali valgono due.
 */
export function tracksOnlyInSource({ video, source }: DoviInputs): InputTrack[] {
  const key = (t: InputTrack) => JSON.stringify([
    t.type, trackLanguage(t), t.forced, t.commentary, t.visualImpaired, ...(t.type === 'audio' ? [t.codec, t.channels] : []),
  ]);
  const left = new Map<string, number>();
  for (const t of video.tracks) left.set(key(t), (left.get(key(t)) ?? 0) + 1);
  return source.tracks.filter((t) => {
    if (t.type === 'video') return false;
    const n = left.get(key(t)) ?? 0;
    left.set(key(t), n - 1);
    return n <= 0;
  });
}

// ---------------------------------------------------------------- programmi

/** Lancia un programma che deve riuscire; altrimenti l'errore che dà `fail`. */
export async function runOk(o: DoviOptions, tool: ToolName, args: readonly string[], fail: (why: string) => Error): Promise<string> {
  const r = await runTool(o.tools, tool, args, o);
  if (r.exitCode !== 0) throw fail(`${tool} failed (exit code ${r.exitCode}): ${(r.stderr.trim() || r.stdout.trim()).slice(-500)}`);
  return r.stdout;
}

const rpuFailed = (why: string) => new DyadrrError('MERGE_FAILED', why);
const unreadable = (file: InputFile) => (why: string) => new DyadrrError('INPUT_UNREADABLE', `${file.path}: ${why}`);

/** La RPU di un file, una per fotogramma, letta senza scrivere il video. `mode` 3 converte da P5, 2 da P8. */
export async function extractRpu(o: DoviOptions, path: string, trackId: number, output: string, mode: 2 | 3 | null, fail: (why: string) => Error, onPercent?: (percent: number) => void): Promise<void> {
  const r = await runToolOnTrack(o.tools, path, trackId, 'dovi_tool', [...(mode === null ? [] : ['-m', String(mode)]), 'extract-rpu', '-', '-o', output], { signal: o.signal, onPercent });
  // Il codice di mkvextract è quello che conta se dovi_tool si è fermato per primo, e viceversa: si dicono tutti e due.
  if (r.extract.exitCode !== 0 || r.tool.exitCode !== 0) {
    throw fail(`the Dolby Vision metadata cannot be read (mkvextract ${r.extract.exitCode}, dovi_tool ${r.tool.exitCode}): ${(r.tool.stderr.trim() || r.extract.stderr.trim()).slice(-500)}`);
  }
}

/** Fotogrammi, versione e livelli di una RPU, da `dovi_tool info -s`. */
export async function rpuSummary(o: DoviOptions, rpu: string): Promise<{ frames: number; cmVersion: '2.9' | '4.0'; levels: number[] }> {
  const text = await runOk(o, 'dovi_tool', ['info', '-s', rpu], rpuFailed);
  const frames = Number(/^ *Frames: (\d+)/m.exec(text)?.[1]);
  if (!Number.isInteger(frames) || frames === 0) throw rpuFailed(`dovi_tool info gave no frame count: ${text.trim().slice(-300)}`);
  const levels = new Set([1]);
  for (const line of text.split('\n')) for (const [, n] of line.split(':')[0]!.matchAll(/\bL(\d+)\b/g)) levels.add(Number(n));
  return { frames, cmVersion: /CM v4\.0/.test(text) ? '4.0' : '2.9', levels: [...levels].sort((a, b) => a - b) };
}

/** I tempi dei fotogrammi in ordine di visione, dal contenitore. L'ultima riga di mkvextract è la fine dell'ultimo. */
async function frameTimes(o: DoviOptions, file: InputFile, output: string, onPercent: (percent: number) => void): Promise<number[]> {
  const r = await runToolStreaming(o.tools, 'mkvextract', ['--gui-mode', file.path, 'timestamps_v2', `${file.video.trackId}:${output}`], {
    signal: o.signal,
    onLine: (line) => {
      const percent = guiPercent(line);
      if (percent !== null) onPercent(percent);
    },
  });
  if (r.exitCode !== 0) throw unreadable(file)(`mkvextract failed (exit code ${r.exitCode}): ${(r.stderr.trim() || withoutGuiLines(r.stdout).trim()).slice(-500)}`);
  return (await readFile(output, 'utf8')).split('\n').slice(1).filter((l) => l !== '').map(Number).slice(0, -1);
}

/** Una tabella CSV di `dovi_tool export`: una riga per fotogramma. */
async function readCsv(path: string): Promise<{ column: (name: string) => number[] }> {
  const [head, ...rows] = (await readFile(path, 'utf8').catch(() => '')).trim().split('\n').map((l) => l.split(','));
  return {
    column: (name) => {
      const i = (head ?? []).findIndex((h) => h.trim() === name);
      return i === -1 ? [] : rows.map((r) => Number(r[i]));
    },
  };
}

// ---------------------------------------------------------------- finestre

/** Dimensione dei fotogrammi ridotti su cui si misura la luminosità. */
const LUMA = { width: 320, height: 180 } as const;
const LUMA_BYTES = LUMA.width * LUMA.height * 3 * 2;

/** Un fotogramma di una finestra. */
interface WindowFrame {
  timeMs: number;
  scene: number;
  /** Il massimo tra R, G e B di ogni punto, com'è fatto L1 (0–1023): la media di ogni riga e il più alto. */
  rows: Float32Array;
  peak: number;
}

/** Un livello di nero oltre cui cropdetect vede l'immagine (codice a 10 bit). */
const BLACK = { video: 80, source: 100 } as const;
const cropdetect = (limit: number) => `cropdetect=limit=${limit / 1023}:round=2:reset=0:skip=0`;

/** Legge i metadati che ffmpeg stampa per ogni fotogramma (`metadata=print`), a pezzi. */
function metadataReader(onTime: (ms: number) => void, onValue: (key: string, value: number) => void) {
  let pending = '';
  return (chunk: Buffer) => {
    const lines = (pending + chunk.toString('latin1')).split('\n');
    pending = lines.pop()!;
    for (const line of lines) {
      const time = /pts_time:(\S+)/.exec(line);
      if (time) onTime(Number(time[1]) * 1000);
      const value = /^lavfi\.(\S+?)=(\S+)/.exec(line);
      if (value) onValue(value[1]!, Number(value[2]));
    }
  };
}

/** Le bande dagli ultimi valori di cropdetect; `null` se il tratto è tutto nero. */
function barsFrom(crop: Record<string, number>, file: InputFile): Bars | null {
  const { x1, x2, y1, y2 } = crop;
  if (x1 === undefined || x2 === undefined || y1 === undefined || y2 === undefined || x2 <= x1 || y2 <= y1) return null;
  return { left: x1, right: file.video.width - 1 - x2, top: y1, bottom: file.video.height - 1 - y2 };
}

/** Un tratto del video: tagli di scena, luminosità di ogni fotogramma, bande nere. */
export async function readWindow(o: DoviOptions, file: InputFile, startMs: number, durationMs: number): Promise<{ frames: WindowFrame[]; bars: Bars | null }> {
  const filter =
    `[0:${file.tracks.find((t) => t.id === file.video.trackId)?.streamIndex ?? 'v:0'}]${cropdetect(BLACK.video)},split[a][b];` +
    `[a]scale=320:-2,select='gte(scene\\,0)',metadata=print:file='pipe\\:3'[m];` +
    `[b]scale=${LUMA.width}:${LUMA.height}:flags=area:in_color_matrix=bt2020:in_range=tv:out_range=pc,format=gbrp10le[l]`;
  const heads: { timeMs: number; scene: number }[] = [];
  const crop: Record<string, number> = {};
  const lights: Pick<WindowFrame, 'rows' | 'peak'>[] = [];
  const frame = Buffer.alloc(LUMA_BYTES);
  const points = new Uint16Array(frame.buffer, frame.byteOffset, LUMA_BYTES / 2);
  let filled = 0;
  const onPixels = (chunk: Buffer) => {
    for (let at = 0; at < chunk.length;) {
      const n = chunk.copy(frame, filled, at);
      filled += n;
      at += n;
      if (filled < LUMA_BYTES) return;
      filled = 0;
      lights.push(measureLight(points));
    }
  };
  const r = await runToolChunks(o.tools, 'ffmpeg', [
    '-v', 'error', '-nostdin', '-ss', String(startMs / 1000), '-copyts', '-t', String(durationMs / 1000), '-i', file.path,
    '-filter_complex', filter, '-map', '[m]', '-f', 'null', '-', '-map', '[l]', '-f', 'rawvideo', 'pipe:4',
  ], [
    metadataReader((timeMs) => heads.push({ timeMs, scene: 0 }), (key, value) => {
      if (key === 'scene_score') heads.at(-1)!.scene = value;
      else if (key.startsWith('cropdetect.')) crop[key.slice('cropdetect.'.length)] = value;
    }),
    onPixels,
  ], o);
  if (r.exitCode !== 0) throw unreadable(file)(`ffmpeg failed (exit code ${r.exitCode}): ${r.stderr.trim().slice(-500)}`);
  return { frames: heads.slice(0, lights.length).map((h, i) => ({ ...h, ...lights[i]! })), bars: barsFrom(crop, file) };
}

function measureLight(points: Uint16Array): Pick<WindowFrame, 'rows' | 'peak'> {
  const { width, height } = LUMA;
  const plane = width * height;
  const rows = new Float32Array(height);
  let peak = 0;
  for (let y = 0; y < height; y++) {
    let sum = 0;
    for (let i = y * width; i < (y + 1) * width; i++) {
      const m = Math.max(points[i]!, points[plane + i]!, points[2 * plane + i]!);
      sum += m;
      if (m > peak) peak = m;
    }
    rows[y] = sum / width;
  }
  return { rows, peak };
}

/** La media di un fotogramma dentro l'immagine, senza le bande, in unità PQ su 4095. */
export function meanLight(frame: Pick<WindowFrame, 'rows'>, bars: Bars, file: InputFile): number {
  const from = Math.ceil((bars.top / file.video.height) * LUMA.height);
  const to = LUMA.height - Math.ceil((bars.bottom / file.video.height) * LUMA.height);
  let sum = 0;
  for (let y = from; y < to; y++) sum += frame.rows[y]!;
  const wide = 1 - (bars.left + bars.right) / file.video.width;
  return (sum / Math.max(1, to - from) / wide / 1023) * 4095;
}

/** Le bande del secondo file, misurate sui fotogrammi chiave degli stessi tratti. */
async function sourceBars(o: DoviOptions, file: InputFile, windows: readonly { startMs: number; endMs: number }[]): Promise<Bars | null> {
  const found: Bars[] = [];
  for (const w of windows) {
    const crop: Record<string, number> = {};
    const r = await runToolChunks(o.tools, 'ffmpeg', [
      '-v', 'error', '-nostdin', '-skip_frame', 'nokey', '-ss', String(Math.max(0, w.startMs) / 1000), '-t', String((w.endMs - w.startMs) / 1000), '-i', file.path,
      '-map', '0:v:0', '-vf', `${cropdetect(BLACK.source)},metadata=print:file='pipe\\:3'`, '-f', 'null', '-',
    ], [metadataReader(() => undefined, (key, value) => {
      if (key.startsWith('cropdetect.')) crop[key.slice('cropdetect.'.length)] = value;
    })], o);
    if (r.exitCode !== 0) throw unreadable(file)(`ffmpeg failed (exit code ${r.exitCode}): ${r.stderr.trim().slice(-500)}`);
    const bars = barsFrom(crop, file);
    if (bars) found.push(bars);
  }
  return largestPicture(found);
}

// ---------------------------------------------------------------- allineamento

const SIDES = ['left', 'right', 'top', 'bottom'] as const;

/** L'immagine più grande tra quelle misurate: su ogni lato la banda più sottile. */
export function largestPicture(list: readonly Bars[]): Bars | null {
  if (list.length === 0) return null;
  return Object.fromEntries(SIDES.map((s) => [s, Math.min(...list.map((b) => b[s]))])) as unknown as Bars;
}

/** Due misure delle bande differiscono di più della tolleranza (`doviBarsFraction`, almeno 4 pixel). */
export function barsDiffer(a: Bars, b: Bars, size: { width: number; height: number }, cal: Calibration): boolean {
  return SIDES.some((s) => {
    const side = s === 'left' || s === 'right' ? size.width : size.height;
    return Math.abs(a[s] - b[s]) > Math.max(4, side * cal.values.doviBarsFraction);
  });
}

/**
 * Lo spostamento migliore di una finestra (§5.1): per ogni spostamento entro
 * `maxShift` fotogrammi, quanti tagli del video cadono su un cambio di scena
 * della RPU. È sicuro con almeno `videoMinCuts` tagli accoppiati e
 * `doviMatchRatioMin` volte quelli del secondo migliore.
 */
export function matchCuts(
  cuts: readonly number[],
  scenes: ReadonlySet<number>,
  maxShift: number,
  cal: Calibration,
): Pick<DoviWindow, 'matched' | 'secondBest' | 'offsetFrames' | 'valid'> {
  let best = { offset: 0, matched: -1 };
  let secondBest = -1;
  // Da zero in fuori: a parità vince lo spostamento più piccolo.
  for (let k = 0; k <= 2 * maxShift; k++) {
    const offset = k % 2 === 0 ? k / 2 : -(k + 1) / 2;
    let matched = 0;
    for (const c of cuts) if (scenes.has(c - offset)) matched++;
    if (matched > best.matched) {
      secondBest = best.matched;
      best = { offset, matched };
    } else if (matched > secondBest) secondBest = matched;
  }
  secondBest = Math.max(0, secondBest);
  const valid = best.matched >= cal.values.videoMinCuts && best.matched >= cal.values.doviMatchRatioMin * secondBest;
  return { matched: best.matched, secondBest, offsetFrames: best.offset, valid };
}

/**
 * Lo spostamento del film dalle sue finestre: quello comune a tutte le
 * finestre valide, che devono essere almeno `doviMinWindows`, con una
 * differenza all'inizio e alla fine entro `doviMaxEdgeMs`. Altrimenti il rifiuto.
 */
export function decideOffset(
  windows: readonly DoviWindow[],
  videoFrames: number,
  rpuFrames: number,
  fps: number,
  cal: Calibration,
): { offsetFrames: number; added: DoviEdges; removed: DoviEdges } {
  const valid = windows.filter((w) => w.valid);
  if (valid.length < Math.min(cal.values.doviMinWindows, windows.length)) {
    throw new DoviRefusedError(
      'DOVI_NOT_ALIGNED',
      `the scene cuts match in ${valid.length} of ${windows.length} windows, at least ${cal.values.doviMinWindows} needed`,
      explain.doviNotAligned(valid.length, windows.length),
    );
  }
  const offsets = valid.map((w) => w.offsetFrames);
  const spread = Math.max(...offsets) - Math.min(...offsets);
  const ms = (frames: number) => Math.round((frames / fps) * 1000);
  if (spread > 0) {
    throw new DoviRefusedError(
      'DOVI_FRAMES_DIFFER',
      `the offset changes along the video: ${offsets.join(', ')} frames`,
      explain.doviFramesDiffer('middle', spread, ms(spread)),
    );
  }
  const offsetFrames = offsets[0]!;
  // Quanti fotogrammi ha in più il video alla fine; negativo se li ha la RPU.
  const tail = videoFrames - offsetFrames - rpuFrames;
  for (const [where, frames] of [['start', offsetFrames], ['end', tail]] as const) {
    if (ms(Math.abs(frames)) > cal.values.doviMaxEdgeMs) {
      throw new DoviRefusedError(
        'DOVI_FRAMES_DIFFER',
        `the two videos differ by ${Math.abs(frames)} frames at the ${where}, more than ${cal.values.doviMaxEdgeMs} ms`,
        explain.doviFramesDiffer(where, Math.abs(frames), ms(Math.abs(frames))),
      );
    }
  }
  return {
    offsetFrames,
    added: { start: Math.max(0, offsetFrames), end: Math.max(0, tail) },
    removed: { start: Math.max(0, -offsetFrames), end: Math.max(0, -tail) },
  };
}

// ---------------------------------------------------------------- luminosità

const median = (list: readonly number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)]!;
const round1 = (x: number) => Math.round(x * 10) / 10;

function correlation(a: readonly number[], b: readonly number[]): number | null {
  const mean = (l: readonly number[]) => l.reduce((s, x) => s + x, 0) / l.length;
  const [ma, mb] = [mean(a), mean(b)];
  let [ab, aa, bb] = [0, 0, 0];
  a.forEach((x, i) => {
    ab += (x - ma) * (b[i]! - mb);
    aa += (x - ma) ** 2;
    bb += (b[i]! - mb) ** 2;
  });
  return aa === 0 || bb === 0 ? null : Math.round((ab / Math.sqrt(aa * bb)) * 1000) / 1000;
}

export interface SceneLight {
  declaredMean: number;
  measuredMean: number;
  declaredMax: number;
  measuredMax: number;
}

/** Meno scene di così non dicono niente sulla luminosità. */
const MIN_LIGHT_SCENES = 5;

/** Il confronto tra L1 e l'immagine (§5.3), e se è lontano da quello atteso. */
export function compareLight(scenes: readonly SceneLight[], cal: Calibration): { luminance: DoviSection['luminance']; far: boolean } {
  if (scenes.length < MIN_LIGHT_SCENES) return { luminance: null, far: false };
  const differences = scenes.map((s) => s.measuredMean - s.declaredMean);
  const center = median(differences);
  const luminance = {
    scenes: scenes.length,
    meanDifference: round1(center),
    spread: round1(median(differences.map((d) => Math.abs(d - center)))),
    correlation: correlation(scenes.map((s) => s.declaredMean), scenes.map((s) => s.measuredMean)),
    maxDifference: round1(median(scenes.map((s) => s.measuredMax - s.declaredMax))),
  };
  const far = Math.abs(center) > cal.values.doviLumaMaxDifference ||
    (luminance.correlation !== null && luminance.correlation < cal.values.doviLumaMinCorrelation);
  return { luminance, far };
}

// ---------------------------------------------------------------- misura

const showBars = (b: Bars) => SIDES.map((s) => b[s]).join('/');

/** Dove cadono le finestre: dal 3% al 91% del film, lontano da loghi e titoli di coda. */
export function windowStarts(durationMs: number, windowMs: number, count: number): number[] {
  const room = Math.max(0, durationMs - windowMs);
  return Array.from({ length: count }, (_, k) => room * (0.03 + (0.88 * k) / (count - 1)));
}

/** L'indice dell'ultimo fotogramma che comincia entro `ms`. */
function frameAt(timesMs: readonly number[], ms: number): number {
  let [a, b] = [0, timesMs.length - 1];
  while (a < b) {
    const m = (a + b + 1) >> 1;
    if (timesMs[m]! <= ms + 5) a = m;
    else b = m - 1;
  }
  return a;
}

/**
 * La misura (§4–§5): RPU in 8.1, tempi dei fotogrammi, finestre, spostamento,
 * bande e luminosità. Riempie `section` man mano; i file vanno in `dir`.
 *
 * Errori: `DoviRefusedError`, `INPUT_UNREADABLE`, `MERGE_FAILED`,
 * `TOOL_MISSING`; con `signal` interrotto, l'errore dell'annullamento.
 */
export async function measureDovi(inputs: DoviInputs, dir: string, section: DoviSection, o: DoviOptions): Promise<DoviMeasurement> {
  const { video, source } = inputs;
  const cal = o.calibration;
  const warn = (code: Warning['code'], message: string, explanation: Explanation, value?: number) =>
    section.warnings.push({ code, message, explanation, ...(value === undefined ? {} : { value }) });

  const leftOut = tracksOnlyInSource(inputs);
  section.tracksLeftOut = leftOut.map(({ id, type, codec, language, name }) => ({ id, type, codec, language, name }));
  if (leftOut.length > 0) {
    const names = leftOut.map((t) => `${t.type} ${trackLanguage(t) ?? 'und'} (${t.codec}${t.forced ? ', forced' : ''})`);
    warn('DOVI_TRACKS_LEFT_OUT', `tracks only in the Dolby Vision file, left out: ${leftOut.map((t) => t.id).join(', ')}`, explain.doviTracksLeftOut(names), leftOut.length);
  }

  // La RPU, già in 8.1, e i tempi del video da tenere.
  // Due letture intere, una per file: ognuna pesa quanto il suo file.
  o.onProgress?.({ phase: 'rpu', percent: null });
  const share = source.fingerprint.size / (source.fingerprint.size + video.fingerprint.size);
  let shown = -1;
  const onRead = (from: number, part: number) => (percent: number) => {
    const now = Math.floor(100 * from + percent * part);
    if (now <= shown) return;
    shown = now;
    o.onProgress?.({ phase: 'rpu', percent: now });
  };
  const rpu = join(dir, 'source.rpu');
  await extractRpu(o, source.path, source.video.trackId, rpu, source.video.dvProfile === 5 ? 3 : 2, unreadable(source), onRead(0, share));
  const summary = await rpuSummary(o, rpu);
  section.source = { profile: source.video.dvProfile, ...summary };
  if (!summary.levels.includes(2) && !summary.levels.includes(8)) {
    warn('DOVI_POOR_RPU', `the Dolby Vision has no trims (levels ${summary.levels.join(', ')}, neither 2 nor 8)`, explain.doviPoorRpu());
  }
  const timesFile = join(dir, 'times.txt');
  const timesMs = await frameTimes(o, video, timesFile, onRead(share, 1 - share));
  section.videoFrames = timesMs.length;
  const file = (name: string) => join(dir, name);
  await runOk(o, 'dovi_tool', ['export', '-i', rpu, '-d', `scenes=${file('scenes.txt')}`, '-l', `level1=${file('l1.csv')},level5=${file('l5.csv')}`], rpuFailed);
  const scenes = (await readFile(file('scenes.txt'), 'utf8')).split(/\s+/).filter((x) => x !== '').map(Number);
  const l1 = await readCsv(file('l1.csv'));
  const l5 = await readCsv(file('l5.csv'));

  // Le finestre: tagli, luminosità e bande del video da tenere.
  const fps = video.video.fps;
  const { doviWindows, videoWindowMs, videoSceneThreshold, maxOffsetMs } = cal.values;
  const sceneSet = new Set(scenes);
  const first = timesMs[0] ?? 0;
  const windowMs = Math.min(videoWindowMs, video.video.durationMs);
  const read: { window: DoviWindow; frames: (WindowFrame & { index: number })[] }[] = [];
  for (const [i, start] of windowStarts(video.video.durationMs, windowMs, doviWindows).entries()) {
    o.onProgress?.({ phase: 'align', done: i, total: doviWindows });
    const { frames, bars } = await readWindow(o, video, first + start, windowMs);
    const indexed = frames.map((f) => ({ ...f, index: frameAt(timesMs, f.timeMs) }));
    // Il primo fotogramma non ha un precedente: il suo punteggio non è un taglio.
    const cuts = indexed.slice(1).filter((f) => f.scene > videoSceneThreshold).map((f) => f.index);
    const window: DoviWindow = {
      startMs: Math.round(first + start),
      endMs: Math.round(first + start + windowMs),
      cuts: cuts.length,
      ...matchCuts(cuts, sceneSet, Math.round((maxOffsetMs / 1000) * fps), cal),
      bars,
    };
    section.windows.push(window);
    read.push({ window, frames: indexed });
  }
  o.onProgress?.({ phase: 'align', done: doviWindows, total: doviWindows });
  const decided = decideOffset(section.windows, timesMs.length, summary.frames, fps, cal);
  Object.assign(section, decided);

  // Inquadratura (§5.2): L5 del secondo file, o le sue bande se L5 non dice niente.
  const size = video.video;
  const measured = section.windows.flatMap((w) => (w.bars ? [w.bars] : []));
  let bars = largestPicture(measured) ?? { left: 0, right: 0, top: 0, bottom: 0 };
  const vary = measured.some((b) => barsDiffer(b, bars, size, cal));
  const declared = declaredBars(l5);
  const shiftMs = (decided.offsetFrames / fps) * 1000;
  const fromPicture = declared === null
    ? await sourceBars(o, source, section.windows.filter((w) => w.valid).map((w) => ({ startMs: w.startMs - first - shiftMs, endMs: w.endMs - first - shiftMs })))
    : null;
  const other = declared ?? fromPicture;
  section.bars = { video: bars, source: other, sourceFrom: declared ? 'level5' : fromPicture ? 'picture' : null, vary };
  if (other && measured.length > 0 && barsDiffer(bars, other, size, cal)) {
    throw new DoviRefusedError(
      'DOVI_FRAMING_DIFFERS',
      `black bars (left/right/top/bottom) ${showBars(bars)} in the video, ${showBars(other)} in the Dolby Vision file`,
      explain.doviFramingDiffers('bars', showBars(bars), showBars(other)),
    );
  }
  // Dichiarate da chi ha fatto il Dolby Vision, sono più precise di quelle misurate e seguono i cambi di formato.
  if (declared) bars = declared;
  else if (vary) warn('DOVI_BARS_VARY', `the black bars change along the video: ${showBars(bars)} (left/right/top/bottom) is used for all of it`, explain.doviBarsVary());

  // Luminosità (§5.3), scena per scena, solo le scene intere nelle finestre valide.
  const [declaredMean, declaredMax] = [l1.column('avg_pq'), l1.column('max_pq')];
  const lights: SceneLight[] = [];
  for (const { window, frames } of read) {
    if (!window.valid) continue;
    for (let k = 0; k + 1 < scenes.length; k++) {
      const from = scenes[k]! + decided.offsetFrames;
      const to = scenes[k + 1]! + decided.offsetFrames;
      const inside = frames.filter((f) => f.index >= from && f.index < to);
      if (inside.length === 0 || inside.length !== to - from || declaredMean[scenes[k]!] === undefined) continue;
      lights.push({
        declaredMean: declaredMean[scenes[k]!]!,
        measuredMean: inside.reduce((s, f) => s + meanLight(f, bars, video), 0) / inside.length,
        declaredMax: declaredMax[scenes[k]!]!,
        measuredMax: (Math.max(...inside.map((f) => f.peak)) / 1023) * 4095,
      });
    }
  }
  const { luminance, far } = compareLight(lights, cal);
  section.luminance = luminance;
  if (luminance && far) {
    warn(
      'DOVI_MASTER_DIFFERS',
      `the declared brightness is far from the measured one: median difference ${luminance.meanDifference} (PQ, of 4095), correlation ${luminance.correlation}`,
      explain.doviMasterDiffers(luminance.meanDifference, luminance.correlation),
      luminance.meanDifference,
    );
  }
  return { rpu, rpuFrames: summary.frames, cmVersion: summary.cmVersion, timesMs, timesFile, bars, keepLevel5: declared !== null, ...decided };
}

/** Le bande dichiarate da L5: l'immagine più grande tra i valori non rari; `null` se L5 manca o è sempre zero. */
function declaredBars(l5: { column: (name: string) => number[] }): Bars | null {
  const columns = SIDES.map((s) => l5.column(`active_area_${s}_offset`));
  const counts = new Map<string, number>();
  const frames = columns[0]!.length;
  for (let i = 0; i < frames; i++) {
    const key = columns.map((c) => c[i]).join('/');
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const common = [...counts].filter(([, n]) => n >= frames * 0.01).map(([key]) => {
    const [left, right, top, bottom] = key.split('/').map(Number) as [number, number, number, number];
    return { left, right, top, bottom };
  });
  const bars = largestPicture(common);
  return bars && SIDES.some((s) => bars[s] > 0) ? bars : null;
}
