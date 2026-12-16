import { assertUnchanged } from './audio.js';
import type { Calibration } from './calibration.js';
import { DyadrrError } from './codes.js';
import type { InputFile } from './inputs.js';
import { DEFAULT_TOOLS, runTool, type ToolPaths } from './tools.js';

// Spostamento del video dai tagli di scena (studio §4.10, dalla 0.36). Quando
// i punti di conferma si contraddicono, il video dice se il film è lo stesso a
// uno spostamento costante (e sono le tracce di misura a non andare a tempo
// tra loro) o se cambia davvero. Si decodifica solo il video, ridotto, e si
// tengono i timestamp dei tagli: una lettura, mai una ricodifica (P1).

/** `--video-check`: se e come si legge il video (§4.10). Non è una scelta di §10.1. */
export const VIDEO_CHECK = {
  option: '--video-check',
  env: 'DYADRR_VIDEO_CHECK',
  values: ['off', 'diagnose', 'merge'],
} as const;
export type VideoCheckMode = (typeof VIDEO_CHECK)['values'][number];

// Costanti del metodo, non parametri di taratura (§4.10, §9.2).

/** Larghezza del quadro ridotto su cui ffmpeg calcola il punteggio di scena. */
export const SCENE_WIDTH = 320;

/** Ricerca intorno allo spostamento dell'ancora: la finestra del donatore è più larga di tanto per lato. */
export const VIDEO_SEARCH_MS = 1000;

/** Un taglio della finestra del donatore si legge da così prima (il seek cade su un fotogramma chiave). */
export const VIDEO_PREROLL_MS = 2000;

/**
 * Oltre un confine (§4.6, dalla 0.39): una finestra con pochi tagli si riprova
 * a tanti passi lunghi una finestra, prima verso il bordo del film e poi
 * verso il confine, fino a `VIDEO_EDGE_STEPS` passi per parte.
 */
export const VIDEO_EDGE_STEPS = 2;

/** Finestre al massimo della ricerca del video oltre un confine, per lato (§4.6). */
export const VIDEO_EDGE_MAX_TESTS = 30;

/** Una finestra del video, per il report (§11.3). */
export interface VideoWindow {
  /** Inizio e durata della finestra nel riferimento. */
  positionMs: number;
  durationMs: number;
  /** Tagli trovati nella finestra di ogni file. */
  referenceCuts: number;
  donorCuts: number;
  /** Tagli del riferimento accoppiati a un taglio del donatore allo spostamento della finestra. */
  matched: number;
  /** Mediana delle differenze dei tagli accoppiati; `null` se la finestra non è valida. */
  offsetMs: number | null;
  /**
   * Il tratto dell'audio di cui è la finestra, indice in `VideoMeasure.stretches`
   * (dalla 0.40); `null` per le finestre del buco massimo e oltre i confini.
   */
  stretch: number | null;
}

/**
 * Un tratto dei punti di conferma a uno spostamento dell'audio (§4.10, dalla
 * 0.40): una corsa di punti con un picco sicuro allo stesso spostamento, entro
 * la tolleranza dal primo del tratto, o una corsa di punti senza
 * corrispondenza. I punti non conclusivi non contano per nessun tratto.
 */
export interface VideoStretch {
  /** Inizio del primo e dell'ultimo punto del tratto, nel riferimento. */
  startMs: number;
  endMs: number;
  /** Spostamento dell'audio del tratto (mediana dei picchi), al decimo di ms; `null` per i punti senza corrispondenza. */
  audioOffsetMs: number | null;
  /** Inizio di ogni punto del tratto, in ordine. */
  points: number[];
  /**
   * Il tratto ha punti contraddittori o senza corrispondenza (dalla 0.40.0,
   * TehMaat/dyadrr#93): solo lì serve una finestra valida, perché è lì che
   * l'audio non basta. Un tratto di punti coerenti o spostati sotto il
   * fotogramma conferma già S. Assente (report di prima) vale come `true`.
   */
  blocking?: boolean;
}

export type VideoResult = 'constant' | 'changes' | 'insufficient';

/**
 * Una finestra del video oltre un confine del materiale in comune (§4.6,
 * dalla 0.39): `common` se è valida allo spostamento del video, `elsewhere` se
 * è valida a un altro spostamento, `insufficient` se ha pochi tagli.
 */
export interface VideoEdgeWindow extends VideoWindow {
  side: 'start' | 'end';
  verdict: 'common' | 'elsewhere' | 'insufficient';
}

/** Il controllo del video, per la decisione e il report (`measurement.video`). */
export interface VideoMeasure {
  mode: Exclude<VideoCheckMode, 'off'>;
  result: VideoResult;
  /** Spostamento del video, intero; `null` se non è costante. */
  offsetMs: number | null;
  /** Lo stesso in fotogrammi del riferimento; `null` se non è costante. */
  frames: number | null;
  /** Mediana delle finestre valide, al decimo di ms; `null` senza finestre valide. */
  medianMs: number | null;
  /** I tratti dell'audio, uno per gradino (dalla 0.40). */
  stretches: VideoStretch[];
  windows: VideoWindow[];
  /**
   * Le finestre oltre i confini del materiale in comune, con `merge` e il
   * video costante (§4.6, dalla 0.39): vuoto se non si sono lette.
   */
  edges: VideoEdgeWindow[];
}

const round1 = (x: number) => Math.round(x * 10) / 10;

function median(values: readonly number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 === 1 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

const seconds = (ms: number) => (ms / 1000).toFixed(6);

/**
 * I timestamp dei fotogrammi scelti da `select` nell'uscita di `showinfo`, in
 * ms, con la base dei tempi che il filtro dichiara (`config in time_base`):
 * `pts_time` ha poche cifre significative, e a un'ora di film perderebbe i ms.
 */
export function parseSceneCuts(stderr: string): number[] {
  const base = /\[Parsed_showinfo_\d+ @ [^\]]*\] config in time_base: (\d+)\/(\d+)/.exec(stderr);
  const cuts = [...stderr.matchAll(/^\[Parsed_showinfo_\d+ @ [^\]]*\] n:\s*\d+ pts:\s*(-?\d+) /gm)];
  if (cuts.length === 0) return [];
  if (!base || Number(base[2]) === 0) throw new DyadrrError('INTERNAL', 'ffmpeg showinfo: no time base');
  const [num, den] = [Number(base[1]), Number(base[2])];
  return cuts.map((m) => Math.round(((Number(m[1]) * num) / den) * 1000 * 1000) / 1000);
}

export interface ReadCutsOptions {
  tools?: ToolPaths;
  signal?: AbortSignal;
}

/**
 * I tagli di scena del video di `file` tra `startMs` e `startMs + durationMs`,
 * in ms sulla linea del tempo delle tracce (§4.1), con i byte letti.
 *
 * Errori: `INPUT_UNREADABLE` se ffmpeg fallisce; `INPUT_BUSY` se il file è
 * cambiato da quando è stato letto; `INTERNAL` se il video non ha un flusso.
 */
export async function readSceneCuts(
  file: InputFile,
  request: { startMs: number; durationMs: number },
  threshold: number,
  options: ReadCutsOptions = {},
): Promise<{ cuts: number[]; bytesRead: number | null }> {
  const track = file.tracks.find((t) => t.id === file.video.trackId);
  if (track?.streamIndex == null) throw new DyadrrError('INTERNAL', `${file.path}: the video track has no ffmpeg stream`);
  await assertUnchanged(file);
  const endMs = request.startMs + request.durationMs;
  const seekMs = Math.max(0, request.startMs - VIDEO_PREROLL_MS);
  const filter = `trim=start=${seconds(request.startMs)}:end=${seconds(endMs)},scale=${SCENE_WIDTH}:-2,` +
    `select='gt(scene,${threshold})',showinfo`;
  const args = [
    '-hide_banner', '-nostdin', '-nostats', '-v', 'verbose',
    // Come per l'audio (§4.3): timestamp non ribasati, taglio sui timestamp decodificati.
    '-copyts', '-seek_timestamp', '1', '-noaccurate_seek',
    ...(seekMs > 0 ? ['-ss', seconds(seekMs)] : []),
    '-i', file.path,
    '-map', `0:${track.streamIndex}`, '-an', '-sn', '-dn',
    '-vf', filter,
    '-f', 'null', '-',
  ];
  const result = await runTool(options.tools ?? DEFAULT_TOOLS, 'ffmpeg', args, { signal: options.signal });
  if (result.exitCode !== 0) {
    const last = result.stderr.trim().split('\n').slice(-3).join(' / ');
    throw new DyadrrError(
      'INPUT_UNREADABLE',
      `${file.path}: ffmpeg could not decode the video ${request.startMs}–${endMs} ms (exit code ${result.exitCode}): ${last}`,
    );
  }
  const bytes = [...result.stderr.matchAll(/Statistics: (\d+) bytes read/g)].map((m) => Number(m[1]));
  return { cuts: parseSceneCuts(result.stderr), bytesRead: bytes.length > 0 ? bytes.reduce((a, b) => a + b, 0) : null };
}

/**
 * Accoppia i tagli di una finestra (§4.10). Ogni differenza tra un taglio del
 * riferimento e uno del donatore entro `searchMs` da `expectedMs` è uno
 * spostamento candidato; vale quello con più tagli del riferimento che hanno
 * un taglio del donatore entro mezzo fotogramma (a parità, il più vicino a
 * `expectedMs`). Lo spostamento è la mediana delle differenze accoppiate.
 */
export function matchCuts(
  reference: readonly number[],
  donor: readonly number[],
  expectedMs: number,
  frameMs: number,
  searchMs = VIDEO_SEARCH_MS,
): { offsetMs: number | null; matched: number } {
  const half = frameMs / 2;
  const candidates: number[] = [];
  for (const r of reference) for (const d of donor) if (Math.abs(r - d - expectedMs) <= searchMs) candidates.push(r - d);
  let best: { matched: number[]; candidate: number } | null = null;
  for (const c of candidates) {
    const matched: number[] = [];
    for (const r of reference) {
      // Il taglio del donatore più vicino a r − c.
      let diff: number | null = null;
      for (const d of donor) if (diff === null || Math.abs(r - d - c) < Math.abs(diff - c)) diff = r - d;
      if (diff !== null && Math.abs(diff - c) < half) matched.push(diff);
    }
    if (
      best === null || matched.length > best.matched.length ||
      (matched.length === best.matched.length && Math.abs(c - expectedMs) < Math.abs(best.candidate - expectedMs))
    ) best = { matched, candidate: c };
  }
  if (best === null || best.matched.length === 0) return { offsetMs: null, matched: 0 };
  return { offsetMs: round1(median(best.matched)), matched: best.matched.length };
}

/**
 * I tratti dell'audio (§4.10, dalla 0.40) dai punti di conferma in ordine di
 * posizione: `offsetMs` è il picco del punto, `null` per un punto senza
 * corrispondenza; i non conclusivi non si passano. Un tratto finisce quando un
 * punto si allontana dal primo del tratto più della tolleranza, come nella
 * forma della contraddizione (§4.5, punto 6), o cambia tra picco e nessuna
 * corrispondenza. `blocking` dice se il punto è contraddittorio o senza
 * corrispondenza (assente: sì); il tratto blocca se blocca uno dei suoi punti.
 */
export function videoStretches(
  points: readonly { positionMs: number; offsetMs: number | null; blocking?: boolean }[],
  toleranceMs: number,
): VideoStretch[] {
  const runs: { positionMs: number; offsetMs: number | null; blocking?: boolean }[][] = [];
  for (const p of [...points].sort((a, b) => a.positionMs - b.positionMs)) {
    const run = runs[runs.length - 1];
    const first = run?.[0];
    const same = first !== undefined && (first.offsetMs === null || p.offsetMs === null
      ? first.offsetMs === p.offsetMs
      : Math.abs(p.offsetMs - first.offsetMs) <= toleranceMs);
    if (run && same) run.push(p);
    else runs.push([p]);
  }
  return runs.map((run) => ({
    startMs: run[0]!.positionMs,
    endMs: run[run.length - 1]!.positionMs,
    audioOffsetMs: run[0]!.offsetMs === null ? null : round1(median(run.map((p) => p.offsetMs!))),
    points: run.map((p) => p.positionMs),
    blocking: run.some((p) => p.blocking ?? true),
  }));
}

/**
 * Dove leggere la finestra di un tratto (§4.10, dalla 0.40), in ordine di
 * prova: centrata sul punto più vicino al centro del tratto, così cade su
 * contenuto già letto; poi sul punto successivo per vicinanza. Un tratto di un
 * punto solo, o con il secondo punto nella stessa finestra, si riprova una
 * finestra più in là (o più in qua, se non c'è posto). Le posizioni restano nel materiale in comune.
 */
export function stretchWindowPositions(
  stretch: VideoStretch,
  pointMs: number,
  common: { startMs: number; endMs: number },
  cal: Calibration,
): number[] {
  const len = cal.values.videoWindowMs;
  const fit = (x: number) => Math.round(Math.max(common.startMs, Math.min(common.endMs - len, x)));
  const centre = (stretch.startMs + stretch.endMs + pointMs) / 2;
  const byCentre = [...stretch.points].sort((a, b) => Math.abs(a + pointMs / 2 - centre) - Math.abs(b + pointMs / 2 - centre));
  const first = fit(byCentre[0]! + pointMs / 2 - len / 2);
  const next = byCentre.length > 1 ? fit(byCentre[1]! + pointMs / 2 - len / 2) : first;
  // Un punto solo, o due punti nella stessa finestra.
  const second = next !== first ? next : first + len <= common.endMs - len ? fit(first + len) : fit(first - len);
  return second === first ? [first] : [first, second];
}

const validWindows = (windows: readonly VideoWindow[], cal: Calibration) =>
  windows.filter((w) => w.offsetMs !== null && w.matched >= cal.values.videoMinCuts).sort((a, b) => a.positionMs - b.positionMs);

/**
 * Il tratto più lungo del materiale in comune senza una finestra valida (tra
 * due finestre valide, o tra un confine e la finestra valida più vicina), se
 * supera `videoMaxGapMs` (§4.10); altrimenti `null`.
 */
export function videoGap(
  windows: readonly VideoWindow[],
  common: { startMs: number; endMs: number },
  cal: Calibration,
): { fromMs: number; toMs: number } | null {
  const valid = validWindows(windows, cal);
  const marks = [common.startMs, ...valid.flatMap((w) => [w.positionMs, w.positionMs + w.durationMs]), common.endMs];
  let gap: { fromMs: number; toMs: number } | null = null;
  // Tra la fine di una finestra valida e l'inizio della successiva (e i confini).
  for (let i = 0; i + 1 < marks.length; i += 2) {
    if (gap === null || marks[i + 1]! - marks[i]! > gap.toMs - gap.fromMs) gap = { fromMs: marks[i]!, toMs: marks[i + 1]! };
  }
  return gap !== null && gap.toMs - gap.fromMs > cal.values.videoMaxGapMs ? gap : null;
}

/**
 * L'esito del controllo del video (§4.10) dalle finestre misurate. Valida è
 * una finestra con almeno `videoMinCuts` tagli accoppiati. `changes` se una
 * finestra valida è a mezzo fotogramma o più dalla mediana delle valide;
 * `constant` se ogni tratto dell'audio ha una finestra valida e nessun tratto
 * del materiale in comune senza una finestra valida supera `videoMaxGapMs`;
 * altrimenti `insufficient`.
 */
export function videoResult(
  mode: VideoMeasure['mode'],
  windows: readonly VideoWindow[],
  stretches: readonly VideoStretch[],
  common: { startMs: number; endMs: number },
  fps: number,
  cal: Calibration,
): VideoMeasure {
  const v = cal.values;
  const frameMs = 1000 / fps;
  const list = windows.map((w) => ({ ...w, offsetMs: w.matched >= v.videoMinCuts ? w.offsetMs : null }));
  const valid = validWindows(list, cal);
  const medianMs = valid.length > 0 ? round1(median(valid.map((w) => w.offsetMs!))) : null;
  const base = { mode, stretches: [...stretches], windows: list, medianMs, offsetMs: null, frames: null, edges: [] };
  if (valid.length >= 2 && valid.some((w) => Math.abs(w.offsetMs! - medianMs!) >= frameMs / 2)) {
    return { ...base, result: 'changes' };
  }
  if (valid.length === 0 || uncoveredStretches(base) > 0 || videoGap(list, common, cal) !== null) {
    return { ...base, result: 'insufficient' };
  }
  const offsetMs = Math.round(medianMs!);
  return { ...base, result: 'constant', offsetMs, frames: Math.round((offsetMs * fps) / 1000) };
}

/**
 * Gli indici dei tratti dell'audio che bloccano e non hanno una finestra
 * valida (§4.10): quelli in cui il video non si conosce dove servirebbe. Un
 * tratto che non blocca non conta (dalla 0.40.0, TehMaat/dyadrr#93): i titoli
 * di coda senza tagli, con l'audio a S, non rifiutano più.
 */
export function uncoveredStretchIndexes(video: Pick<VideoMeasure, 'stretches' | 'windows'>): number[] {
  return video.stretches.flatMap((s, i) =>
    s.blocking !== false && !video.windows.some((w) => w.stretch === i && w.offsetMs !== null) ? [i] : []);
}

/** Quanti tratti dell'audio che bloccano sono senza una finestra valida (§4.10). */
export function uncoveredStretches(video: Pick<VideoMeasure, 'stretches' | 'windows'>): number {
  return uncoveredStretchIndexes(video).length;
}

/** Le finestre che cambiano spostamento, per il messaggio: la prima valida e la prima che se ne scosta. */
export function videoChange(video: VideoMeasure, fps: number): { fromMs: number; toMs: number; atMs: number } | null {
  const valid = video.windows.filter((w) => w.offsetMs !== null).sort((a, b) => a.positionMs - b.positionMs);
  const first = valid[0];
  const other = valid.find((w) => Math.abs(w.offsetMs! - first!.offsetMs!) >= 500 / fps);
  return first && other ? { fromMs: first.offsetMs!, toMs: other.offsetMs!, atMs: other.positionMs } : null;
}

/** L'esito di una finestra oltre un confine (§4.6, dalla 0.39), rispetto allo spostamento del video `S`. */
export function edgeVerdict(w: VideoWindow, S: number, frameMs: number, cal: Calibration): VideoEdgeWindow['verdict'] {
  if (w.offsetMs === null || w.matched < cal.values.videoMinCuts) return 'insufficient';
  return Math.abs(w.offsetMs - S) < frameMs / 2 ? 'common' : 'elsewhere';
}

/**
 * Il materiale in comune oltre un confine, dal video (§4.6, dalla 0.39): con
 * `merge` e il video costante, dove l'audio non basta. Tra il confine
 * (`boundaryMs`) e il bordo (`limitMs`) si cerca a metà per volta, come con
 * l'audio, con finestre lunghe `len` lette da `read`: prima quella al bordo.
 * Una finestra `common` dice che il film è in comune fino alla sua fine (o dal
 * suo inizio, per il confine iniziale); una `elsewhere` o, dopo le riprove,
 * una `insufficient` ferma lo spostamento lì: la scelta prudente. Il confine
 * nuovo è preciso a una finestra.
 */
export async function extendWithVideo(
  side: 'start' | 'end',
  boundaryMs: number,
  limitMs: number,
  len: number,
  read: (x: number) => Promise<VideoWindow>,
  S: number,
  frameMs: number,
  cal: Calibration,
): Promise<{ boundaryMs: number; windows: VideoEdgeWindow[] }> {
  const windows: VideoEdgeWindow[] = [];
  // Il tratto non ancora deciso è [lo, hi]: dal lato del confine in comune.
  let lo = side === 'end' ? boundaryMs : limitMs;
  let hi = side === 'end' ? limitMs : boundaryMs;
  const outward = side === 'end' ? 1 : -1;
  const test = async (x: number) => {
    const w = await read(x);
    const tested: VideoEdgeWindow = { ...w, side, verdict: edgeVerdict(w, S, frameMs, cal) };
    windows.push(tested);
    return tested.verdict;
  };
  // Pochi tagli (titoli, nero, un dialogo lungo) non dicono niente: si riprova
  // poco più in là, prima verso il bordo; decide la prima finestra valida.
  const decide = async (x: number): Promise<{ verdict: VideoEdgeWindow['verdict']; x: number }> => {
    const first = await test(x);
    if (first !== 'insufficient') return { verdict: first, x };
    for (let k = 1; k <= VIDEO_EDGE_STEPS; k++) {
      for (const d of [outward * k * len, -outward * k * len]) {
        const y = x + d;
        if (y < lo || y > hi - len) continue;
        const verdict = await test(y);
        if (verdict !== 'insufficient') return { verdict, x: y };
      }
    }
    return { verdict: 'insufficient', x };
  };
  let x = side === 'end' ? hi - len : lo;
  for (let n = 0; hi - lo >= len && n < VIDEO_EDGE_MAX_TESTS; n++) {
    const r = await decide(x);
    if (side === 'end') {
      if (r.verdict === 'common') lo = r.x + len;
      else hi = r.x;
    } else if (r.verdict === 'common') hi = r.x;
    else lo = r.x + len;
    x = Math.max(lo, Math.min(hi - len, (lo + hi) / 2 - len / 2));
  }
  return { boundaryMs: Math.round(side === 'end' ? lo : hi), windows };
}
