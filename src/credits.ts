import { assertUnchanged, energyDbfs, hasCenter, readAudioWindow } from './audio.js';
import type { Calibration } from './calibration.js';
import { DyadrrError } from './codes.js';
import type { InputFile, InputTrack } from './inputs.js';
import { readCueEnds, scanBlockEnds } from './matroska.js';
import { classifySubtitles } from './plan.js';
import { DEFAULT_TOOLS, runTool, type ToolPaths } from './tools.js';

// Titoli di coda (studio §4.11, dalla 0.41, TehMaat/dyadrr#69). Su ogni coppia
// si stima dove cominciano i titoli di coda del riferimento, in quattro modi
// indipendenti: la fine dei sottotitoli, l'ultimo capitolo, il canale centrale
// che cala rispetto a L+R e il video scuro con pochi tagli. L'inizio vale solo
// se almeno due segnali concordano e il video è tra questi; serve alla
// copertura (§9.3), che si calcola sul film senza i titoli, e al controllo del
// finale (§9.7): l'italiano non deve fermarsi prima dei titoli.
//
// Si legge poco: i sottotitoli e i capitoli dall'indice e dall'intestazione
// (dalla 0.34.0 i sottotitoli che l'indice non ha dalle sole intestazioni dei
// blocchi, TehMaat/dyadrr#81), l'audio a finestre brevi, il video solo nei
// fotogrammi chiave, intorno agli istanti proposti dagli altri segnali e, se lì
// è tutto scuro, più indietro. Una lettura, mai una ricodifica (P1).

/** I quattro segnali, nell'ordine del report. */
export const CREDITS_SIGNALS = ['subtitles', 'chapters', 'audio', 'video'] as const;
export type CreditsSignal = (typeof CREDITS_SIGNALS)[number];

// Costanti del metodo, non parametri di taratura (§4.11, §9.2).

/** L'audio si legge a finestre di tanto, una ogni `CREDITS_AUDIO_STEP_MS`. */
export const CREDITS_AUDIO_WINDOW_MS = 2000;
export const CREDITS_AUDIO_STEP_MS = 15_000;

/**
 * Un tratto di dialogo è almeno tanti campioni dell'audio di fila: un campione
 * solo (una battuta sui titoli, un rumore sul centrale) non sposta l'inizio.
 */
export const CREDITS_DIALOGUE_RUN = 2;

/** Il video si legge da tanto prima del primo istante proposto a tanto dopo l'ultimo. */
export const CREDITS_VIDEO_AROUND_MS = 120_000;

/** Un tratto letto tutto scuro: si legge ancora indietro di tanto alla volta, fino all'inizio della finestra. */
export const CREDITS_VIDEO_BACK_MS = 2 * CREDITS_VIDEO_AROUND_MS;

/** Larghezza del quadro ridotto su cui si misurano luminosità e tagli. */
export const CREDITS_VIDEO_WIDTH = 160;

/** Un tratto chiaro è almeno tanti fotogrammi chiave di fila: un lampo non sposta l'inizio. */
export const CREDITS_BRIGHT_RUN = 2;

/** Dall'inizio trovato alla fine del tratto letto devono restare almeno tanti ms di titoli. */
export const CREDITS_MIN_RUN_MS = 30_000;

/** Prove del video tra la fine del tratto letto e la fine del film: tante, lunghe tanto. */
export const CREDITS_TAIL_PROBES = 3;
export const CREDITS_TAIL_PROBE_MS = 20_000;

/** Nelle prove della coda e dopo l'inizio, almeno questa frazione di fotogrammi scuri. */
export const CREDITS_DARK_FRACTION = 0.9;

// ---------------------------------------------------------------- tipi

/** La fine dell'ultimo sottotitolo di una traccia, sulla linea del tempo del riferimento. */
export interface SubtitleEnd {
  file: 'reference' | 'donor';
  trackId: number;
  endMs: number;
  /** Da dove viene: l'indice del file, o le intestazioni dei blocchi se l'indice non ha la traccia (dalla 0.34.0). */
  source: 'index' | 'blocks';
}

/** Un campione dell'audio della fine: energia del centrale e di L+R. */
export interface CreditsAudioSample {
  positionMs: number;
  centerDbfs: number;
  leftRightDbfs: number;
}

/** Un fotogramma chiave del video della fine. */
export interface CreditsFrame {
  timeMs: number;
  /** Luminosità media, 0–255. */
  luma: number;
  /** Punteggio di scena rispetto al fotogramma chiave prima (0–1). */
  scene: number;
}

/** Un tratto del video letto, per il report. */
export interface CreditsVideoStretch {
  startMs: number;
  endMs: number;
  /** `stretch` intorno agli istanti proposti, `probe` una prova tra il tratto e la fine del film. */
  kind: 'stretch' | 'probe';
  frames: number;
  /** Fotogrammi scuri sul totale, al millesimo. */
  darkFraction: number;
  cuts: number;
}

export interface CreditsMeasure {
  /** Il film: il video del riferimento. */
  filmStartMs: number;
  filmEndMs: number;
  /** Dove si cercano i titoli: da `filmEndMs` meno la durata massima. */
  windowStartMs: number;
  /** L'istante di ogni segnale, o `null`. */
  signals: Record<CreditsSignal, number | null>;
  /** Le tracce di sottotitoli usate, con la fine dell'ultimo evento. */
  subtitles: SubtitleEnd[];
  /** Inizio dell'ultimo capitolo del riferimento, se c'è. */
  lastChapterMs: number | null;
  /** La traccia dell'audio letta (con il centrale) e i campioni; `null` se nessuna traccia ha il centrale. */
  audio: { trackId: number; samples: CreditsAudioSample[] } | null;
  video: CreditsVideoStretch[];
  /** I segnali che concordano con il video, se c'è un riconoscimento. */
  agreeing: CreditsSignal[];
  /**
   * Inizio dei titoli usato dal controllo del finale e dalla copertura: quello
   * di `--credits-start` se c'è, altrimenti quello riconosciuto; `null` se nessuno dei due.
   */
  startMs: number | null;
  /** Da dove viene `startMs` (dalla 0.35.0): `option` se da `--credits-start`. */
  origin: 'measured' | 'option';
  /** L'inizio riconosciuto dai segnali, anche con `--credits-start`; `null` se non riconosciuti. */
  measuredStartMs: number | null;
  /** Perché i segnali non li riconoscono; `null` se li riconoscono. */
  reason: string | null;
  bytesRead: { reference: number; donor: number };
}

// ---------------------------------------------------------------- segnali

const round1 = (x: number) => Math.round(x * 10) / 10;
const round3 = (x: number) => Math.round(x * 1000) / 1000;

/** Un istante come h:mm:ss, per i motivi del report. */
export const formatClock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

/** Durata massima dei titoli: `creditsMaxMs` o `creditsMaxFraction` del film, la minore. */
export function creditsLimitMs(filmStartMs: number, filmEndMs: number, cal: Calibration): number {
  return Math.min(cal.values.creditsMaxMs, cal.values.creditsMaxFraction * (filmEndMs - filmStartMs));
}

/**
 * Segnale dei sottotitoli: la fine condivisa dal gruppo più numeroso di
 * tracce, cioè l'istante e con più tracce che finiscono tra e − tolleranza
 * dell'accordo ed e (a parità il più tardo). Le tracce che continuano molto
 * oltre le altre (canzoni dei titoli, per non udenti) restano fuori dal
 * gruppo; quelle che finiscono presto, se sono poche, anche.
 */
export function subtitleSignal(ends: readonly SubtitleEnd[], windowStartMs: number, filmEndMs: number, cal: Calibration): number | null {
  const inWindow = ends.map((e) => e.endMs).filter((e) => e >= windowStartMs && e <= filmEndMs);
  let best: { at: number; count: number } | null = null;
  for (const e of inWindow) {
    const count = inWindow.filter((x) => x <= e && x >= e - cal.values.creditsAgreementMs).length;
    if (!best || count > best.count || (count === best.count && e > best.at)) best = { at: e, count };
  }
  return best === null ? null : round3(best.at);
}

/**
 * Segnale dei capitoli: l'inizio dell'ultimo capitolo, se cade nella finestra
 * dei titoli e non prima dell'ultimo dialogo (la fine dei sottotitoli meno la
 * tolleranza dell'accordo: un capitolo dei titoli comincia spesso qualche
 * secondo prima che finisca l'ultima battuta).
 */
export function chapterSignal(
  lastChapterMs: number | null,
  windowStartMs: number,
  filmEndMs: number,
  subtitlesMs: number | null,
  cal: Calibration,
): number | null {
  if (lastChapterMs === null || lastChapterMs < windowStartMs || lastChapterMs >= filmEndMs) return null;
  if (subtitlesMs !== null && lastChapterMs < subtitlesMs - cal.values.creditsAgreementMs) return null;
  return lastChapterMs;
}

/**
 * Segnale dell'audio: il primo campione dopo l'ultimo tratto di dialogo, cioè
 * di almeno `CREDITS_DIALOGUE_RUN` campioni di fila con il centrale non più
 * basso di `creditsCenterDb` rispetto a L+R. Un campione muto (tutti e due
 * sotto E_min) non è dialogo. Senza dialogo nella finestra (tutta musica) non
 * si sa dove cominciano i titoli: `null`, come senza musica dopo l'ultimo
 * dialogo. Dopo l'ultimo tratto di dialogo servono almeno
 * `CREDITS_DIALOGUE_RUN` campioni che non sono dialogo: un campione solo alla
 * fine del film (la musica che sfuma, il silenzio dopo l'ultima nota) non è
 * l'inizio dei titoli (TehMaat/dyadrr#81).
 */
export function audioSignal(samples: readonly CreditsAudioSample[], cal: Calibration): number | null {
  const sorted = [...samples].sort((a, b) => a.positionMs - b.positionMs);
  const dialogue = sorted.map((s) =>
    !(s.centerDbfs < cal.values.silenceDbfs && s.leftRightDbfs < cal.values.silenceDbfs)
    && s.centerDbfs - s.leftRightDbfs > cal.values.creditsCenterDb);
  let lastRunEnd = -1;
  let run = 0;
  for (let i = 0; i < dialogue.length; i++) {
    run = dialogue[i] ? run + 1 : 0;
    if (run >= CREDITS_DIALOGUE_RUN) lastRunEnd = i;
  }
  if (lastRunEnd === -1) return null;
  if (dialogue.slice(lastRunEnd + 1).filter((d) => !d).length < CREDITS_DIALOGUE_RUN) return null;
  // Dopo l'ultimo tratto di dialogo, il primo campione di musica.
  const after = sorted.slice(lastRunEnd + 1).findIndex((_, k) => !dialogue[lastRunEnd + 1 + k]);
  return after === -1 ? null : sorted[lastRunEnd + 1 + after]!.positionMs;
}

/** I fotogrammi di un tratto, per il report: scuri e tagli. */
function stretchSummary(frames: readonly CreditsFrame[], startMs: number, endMs: number, kind: CreditsVideoStretch['kind'], cal: Calibration): CreditsVideoStretch {
  const dark = frames.filter((f) => f.luma <= cal.values.creditsDarkLuma).length;
  return {
    startMs: round3(startMs),
    endMs: round3(endMs),
    kind,
    frames: frames.length,
    darkFraction: frames.length === 0 ? 0 : Math.round((dark / frames.length) * 1000) / 1000,
    cuts: frames.filter((f) => f.scene > cal.values.creditsSceneThreshold).length,
  };
}

/** Il segnale del video, o perché non c'è. */
export interface VideoVerdict {
  atMs: number | null;
  /** Perché non c'è il segnale; `null` se c'è. */
  reason: string | null;
  /** Nessun tratto chiaro nel tratto letto: l'inizio, se c'è, è prima. */
  darkThroughout: boolean;
}

/** Il motivo di un riconoscimento mancato per il video, nel report. */
export const NO_VIDEO_SIGNAL = 'no video signal';

/**
 * Segnale del video in un tratto letto: il primo fotogramma scuro dopo
 * l'ultimo tratto chiaro (almeno `CREDITS_BRIGHT_RUN` fotogrammi chiave di
 * fila sopra `creditsDarkLuma`). Vale se da lì alla fine del tratto restano
 * almeno `CREDITS_MIN_RUN_MS`, con almeno `CREDITS_DARK_FRACTION` di
 * fotogrammi scuri e al più `creditsMaxCutsPerMin` tagli al minuto: testo su
 * nero. Senza un tratto chiaro nel tratto letto l'inizio è prima
 * (`darkThroughout`). Il motivo dice quale condizione manca (dalla 0.34.0).
 */
export function videoVerdict(frames: readonly CreditsFrame[], stretchEndMs: number, cal: Calibration): VideoVerdict {
  const v = cal.values;
  const none = (why: string, darkThroughout = false): VideoVerdict => ({ atMs: null, reason: `${NO_VIDEO_SIGNAL}: ${why}`, darkThroughout });
  const sorted = [...frames].sort((a, b) => a.timeMs - b.timeMs);
  if (sorted.length === 0) return none('no keyframes read');
  const bright = sorted.map((f) => f.luma > v.creditsDarkLuma);
  let lastRunEnd = -1;
  let run = 0;
  for (let i = 0; i < bright.length; i++) {
    run = bright[i] ? run + 1 : 0;
    if (run >= CREDITS_BRIGHT_RUN) lastRunEnd = i;
  }
  if (lastRunEnd === -1) return none('the video read is dark throughout, the credits start before it', true);
  const start = sorted.slice(lastRunEnd + 1).findIndex((_, k) => !bright[lastRunEnd + 1 + k]);
  if (start === -1) return none('the video is bright up to the end (credits over pictures, or the film goes on)');
  const tail = sorted.slice(lastRunEnd + 1 + start);
  const at = tail[0]!.timeMs;
  if (stretchEndMs - at < CREDITS_MIN_RUN_MS) {
    return none(`the dark frames after the last bright ones last ${round1((stretchEndMs - at) / 1000)} s, less than ${CREDITS_MIN_RUN_MS / 1000} s`);
  }
  const dark = tail.filter((f) => f.luma <= v.creditsDarkLuma).length / tail.length;
  // Il primo fotogramma del tratto ha il punteggio rispetto a un fotogramma chiaro: non conta come taglio.
  const cuts = tail.slice(1).filter((f) => f.scene > v.creditsSceneThreshold).length;
  const perMinute = cuts / ((stretchEndMs - at) / 60_000);
  if (dark >= CREDITS_DARK_FRACTION && perMinute <= v.creditsMaxCutsPerMin) return { atMs: round3(at), reason: null, darkThroughout: false };
  return none(`after the last bright frames the video is ${Math.round(dark * 100)}% dark with ${round1(perMinute)} cuts per minute, not text on black`);
}

/** Il solo istante di `videoVerdict`. */
export function videoSignal(frames: readonly CreditsFrame[], stretchEndMs: number, cal: Calibration): number | null {
  return videoVerdict(frames, stretchEndMs, cal).atMs;
}

/**
 * Il video da `fromMs` a `toMs` e, finché il tratto letto è tutto scuro,
 * ancora indietro di `CREDITS_VIDEO_BACK_MS` alla volta fino a
 * `windowStartMs` (TehMaat/dyadrr#81): con un solo segnale tardo il tratto
 * intorno può cadere tutto dentro i titoli. `read` legge un tratto.
 */
export async function readVideoBackwards(
  read: (fromMs: number, toMs: number) => Promise<{ frames: CreditsFrame[]; bytesRead: number | null }>,
  fromMs: number,
  toMs: number,
  windowStartMs: number,
  cal: Calibration,
): Promise<{ frames: CreditsFrame[]; stretches: CreditsVideoStretch[]; verdict: VideoVerdict; bytesRead: number }> {
  const first = await read(fromMs, toMs);
  let frames = first.frames;
  let bytesRead = first.bytesRead ?? 0;
  // In ordine di tempo, come i fotogrammi.
  const stretches = [stretchSummary(frames, fromMs, toMs, 'stretch', cal)];
  let verdict = videoVerdict(frames, toMs, cal);
  let from = fromMs;
  while (verdict.darkThroughout && from > windowStartMs) {
    const earlier = Math.max(windowStartMs, from - CREDITS_VIDEO_BACK_MS);
    const back = await read(earlier, from);
    bytesRead += back.bytesRead ?? 0;
    stretches.unshift(stretchSummary(back.frames, earlier, from, 'stretch', cal));
    frames = [...back.frames, ...frames];
    from = earlier;
    verdict = videoVerdict(frames, toMs, cal);
  }
  if (verdict.darkThroughout) {
    verdict = { ...verdict, reason: `${NO_VIDEO_SIGNAL}: the video is dark from the start of the credits window` };
  }
  return { frames, stretches, verdict, bytesRead };
}

/** Una prova della coda: testo su nero se almeno `CREDITS_DARK_FRACTION` dei fotogrammi è scura. */
export function tailProbeIsCredits(frames: readonly CreditsFrame[], cal: Calibration): boolean {
  if (frames.length === 0) return true;
  return frames.filter((f) => f.luma <= cal.values.creditsDarkLuma).length / frames.length >= CREDITS_DARK_FRACTION;
}

/**
 * L'accordo (§4.11): il video deve esserci; tra le finestre lunghe la
 * tolleranza dell'accordo che contengono il video vale quella con più segnali
 * (a parità la più tarda). Servono almeno due segnali; l'inizio dei titoli è
 * il più tardo di quelli che concordano, la scelta prudente che toglie meno
 * film. Titoli più lunghi della durata massima non valgono.
 */
export function creditsAgreement(
  signals: Readonly<Record<CreditsSignal, number | null>>,
  filmStartMs: number,
  filmEndMs: number,
  cal: Calibration,
  videoReason: string | null = null,
): { startMs: number | null; agreeing: CreditsSignal[]; reason: string | null } {
  const tol = cal.values.creditsAgreementMs;
  const video = signals.video;
  if (video === null) {
    return { startMs: null, agreeing: [], reason: videoReason ?? `${NO_VIDEO_SIGNAL} (dark frames with few cuts until the end)` };
  }
  const present = CREDITS_SIGNALS.filter((n) => signals[n] !== null).map((n) => ({ name: n, at: signals[n]! }));
  let best: { members: typeof present } | null = null;
  for (const lo of present.map((p) => p.at).filter((a) => a <= video && a >= video - tol)) {
    const members = present.filter((p) => p.at >= lo && p.at <= lo + tol);
    const later = (a: typeof present, b: typeof present) => Math.max(...a.map((p) => p.at)) > Math.max(...b.map((p) => p.at));
    if (!best || members.length > best.members.length || (members.length === best.members.length && later(members, best.members))) best = { members };
  }
  const members = best?.members ?? [];
  if (members.length < 2) {
    return { startMs: null, agreeing: [], reason: `no other signal within ${round1(tol / 1000)} s of the video` };
  }
  const startMs = Math.max(...members.map((p) => p.at));
  const limit = creditsLimitMs(filmStartMs, filmEndMs, cal);
  if (filmEndMs - startMs > limit) {
    return { startMs: null, agreeing: [], reason: `the credits would last ${round1((filmEndMs - startMs) / 60_000)} min, more than ${round1(limit / 60_000)} min` };
  }
  return { startMs: round3(startMs), agreeing: CREDITS_SIGNALS.filter((n) => members.some((p) => p.name === n)), reason: null };
}

/**
 * Il controllo del finale (§9.7): l'italiano finisce prima dell'inizio dei
 * titoli di più della tolleranza? `missingMs` è il film senza italiano prima
 * dei titoli (0 se non manca niente).
 */
export function endingVerdict(creditsStartMs: number, italianEndMs: number, cal: Calibration): { ok: boolean; missingMs: number } {
  const missingMs = Math.max(0, round3(creditsStartMs - italianEndMs));
  return { ok: missingMs <= cal.values.endingToleranceMs, missingMs };
}

// ---------------------------------------------------------------- lettura

/** I fotogrammi chiave nell'uscita di `metadata=print`: istante, luminosità, punteggio di scena. */
export function parseCreditsFrames(stderr: string): CreditsFrame[] {
  const frames: CreditsFrame[] = [];
  let current: Partial<CreditsFrame> | null = null;
  for (const line of stderr.split('\n')) {
    const head = /\] frame:\s*\d+\s+pts:\s*-?\d+\s+pts_time:\s*(-?[\d.]+)/.exec(line);
    if (head) {
      if (current?.timeMs !== undefined && current.luma !== undefined) frames.push({ timeMs: current.timeMs, luma: current.luma, scene: current.scene ?? 0 });
      current = { timeMs: round3(Number(head[1]) * 1000) };
      continue;
    }
    if (!current) continue;
    const y = /lavfi\.signalstats\.YAVG=([\d.]+)/.exec(line);
    if (y) current.luma = Number(y[1]);
    const s = /lavfi\.scene_score=([\d.]+)/.exec(line);
    if (s) current.scene = Number(s[1]);
  }
  if (current?.timeMs !== undefined && current.luma !== undefined) frames.push({ timeMs: current.timeMs, luma: current.luma, scene: current.scene ?? 0 });
  return frames;
}

const seconds = (ms: number) => (ms / 1000).toFixed(6);

/**
 * I fotogrammi chiave del video di `file` tra `startMs` e `endMs`, con
 * luminosità e punteggio di scena, e i byte letti. Si decodificano solo i
 * fotogrammi chiave (`-skip_frame nokey`): nei dischi ce n'è almeno uno al
 * secondo, e un fotogramma 4K costa poco.
 */
export async function readCreditsFrames(
  file: InputFile,
  startMs: number,
  endMs: number,
  options: { tools?: ToolPaths; signal?: AbortSignal } = {},
): Promise<{ frames: CreditsFrame[]; bytesRead: number | null }> {
  const track = file.tracks.find((t) => t.id === file.video.trackId);
  if (track?.streamIndex == null) throw new DyadrrError('INTERNAL', `${file.path}: the video track has no ffmpeg stream`);
  await assertUnchanged(file);
  const filter = `trim=start=${seconds(startMs)}:end=${seconds(endMs)},scale=${CREDITS_VIDEO_WIDTH}:-2,format=gray,signalstats,` +
    `select='gte(scene\\,0)',metadata=mode=print`;
  const args = [
    '-hide_banner', '-nostdin', '-nostats', '-v', 'verbose',
    '-skip_frame', 'nokey',
    '-copyts', '-seek_timestamp', '1', '-noaccurate_seek',
    ...(startMs > 0 ? ['-ss', seconds(startMs)] : []),
    '-i', file.path,
    '-map', `0:${track.streamIndex}`, '-an', '-sn', '-dn',
    '-vf', filter,
    '-f', 'null', '-',
  ];
  const result = await runTool(options.tools ?? DEFAULT_TOOLS, 'ffmpeg', args, { signal: options.signal });
  if (result.exitCode !== 0) {
    const last = result.stderr.trim().split('\n').slice(-3).join(' / ');
    throw new DyadrrError('INPUT_UNREADABLE', `${file.path}: ffmpeg could not decode the video ${startMs}–${endMs} ms (exit code ${result.exitCode}): ${last}`);
  }
  const bytes = [...result.stderr.matchAll(/Statistics: (\d+) bytes read/g)].map((m) => Number(m[1]));
  return { frames: parseCreditsFrames(result.stderr), bytesRead: bytes.length > 0 ? bytes.reduce((a, b) => a + b, 0) : null };
}

/** L'inizio dell'ultimo capitolo, da ffprobe; `null` senza capitoli. */
export async function readLastChapter(file: InputFile, options: { tools?: ToolPaths; signal?: AbortSignal } = {}): Promise<number | null> {
  const result = await runTool(options.tools ?? DEFAULT_TOOLS, 'ffprobe', ['-v', 'error', '-show_chapters', '-of', 'json', file.path], { signal: options.signal });
  if (result.exitCode !== 0) {
    throw new DyadrrError('INPUT_UNREADABLE', `${file.path}: ffprobe could not read the chapters (exit code ${result.exitCode})`);
  }
  const chapters = ((JSON.parse(result.stdout || '{}') as { chapters?: { start_time: string }[] }).chapters ?? [])
    .map((c) => Number(c.start_time) * 1000)
    .filter((x) => Number.isFinite(x));
  return chapters.length === 0 ? null : round3(Math.max(...chapters));
}

/** Le tracce di sottotitoli che contano: complete, non forced e non commenti (§4.11). */
function fullSubtitles(file: InputFile, cal: Calibration): InputTrack[] {
  const classes = classifySubtitles(file.tracks, cal);
  return file.tracks.filter((t) => {
    const c = classes.find((x) => x.id === t.id);
    return t.type === 'subtitles' && c !== undefined && !c.forced && !c.commentary;
  });
}

export interface CreditsOptions {
  tools?: ToolPaths;
  signal?: AbortSignal;
  /** `--credits-start`, già controllato con `checkCreditsStart`: prende il posto dell'inizio riconosciuto. */
  startMs?: number | null;
  /** Ogni lettura fatta, per l'avanzamento. */
  onStep?: () => void;
}

/**
 * Misura i titoli di coda del riferimento (§4.11). `offsetMs` è lo S
 * dell'ancora accettata: riporta i sottotitoli del donatore sulla linea del
 * tempo del riferimento. `audioTrack` è la traccia del riferimento da leggere
 * (quella della coppia di misura, se ha il centrale).
 */
export async function measureCredits(
  reference: InputFile,
  donor: InputFile,
  offsetMs: number,
  audioTrack: InputTrack | null,
  cal: Calibration,
  options: CreditsOptions = {},
): Promise<CreditsMeasure> {
  const tools = options.tools ?? DEFAULT_TOOLS;
  const io = { tools, signal: options.signal };
  const bytesRead = { reference: 0, donor: 0 };
  const { filmStartMs, filmEndMs } = creditsFilm(reference);
  const windowStartMs = round3(Math.max(filmStartMs, filmEndMs - creditsLimitMs(filmStartMs, filmEndMs, cal)));

  // 1. Sottotitoli: l'indice dei due file; le tracce che l'indice non ha, dai
  // blocchi della finestra dei titoli (i rip di MakeMKV indicizzano solo il video).
  const subtitles: SubtitleEnd[] = [];
  for (const [role, file, shift] of [['reference', reference, 0], ['donor', donor, offsetMs]] as const) {
    const tracks = fullSubtitles(file, cal).filter((t) => t.number != null);
    if (tracks.length === 0) continue;
    const cues = await readCueEnds(file.path);
    options.signal?.throwIfAborted();
    if (!cues) continue;
    bytesRead[role] += cues.bytesRead;
    const missing = tracks.filter((t) => !cues.ends.has(t.number!));
    const scan = missing.length === 0
      ? null
      : await scanBlockEnds(file.path, new Set(missing.map((t) => t.number!)), windowStartMs - shift, options.signal);
    if (scan) bytesRead[role] += scan.bytesRead;
    for (const t of tracks) {
      const fromIndex = cues.ends.get(t.number!);
      const end = fromIndex ?? scan?.ends.get(t.number!);
      if (end !== undefined) subtitles.push({ file: role, trackId: t.id, endMs: round3(end + shift), source: fromIndex !== undefined ? 'index' : 'blocks' });
    }
  }
  const subtitlesMs = subtitleSignal(subtitles, windowStartMs, filmEndMs, cal);
  options.onStep?.();

  // 2. Capitoli del riferimento.
  const lastChapterMs = await readLastChapter(reference, io);
  const chaptersMs = chapterSignal(lastChapterMs, windowStartMs, filmEndMs, subtitlesMs, cal);
  options.onStep?.();

  // 3. Audio: centrale e L+R a finestre brevi, nella finestra dei titoli.
  const centerTrack = audioTrack && hasCenter(audioTrack) ? audioTrack : reference.audio.find((t) => hasCenter(t)) ?? null;
  let audio: CreditsMeasure['audio'] = null;
  if (centerTrack?.streamIndex != null) {
    const samples: CreditsAudioSample[] = [];
    for (let at = windowStartMs; at + CREDITS_AUDIO_WINDOW_MS <= filmEndMs; at += CREDITS_AUDIO_STEP_MS) {
      const reading = await readAudioWindow(
        reference,
        [{ trackId: centerTrack.id, mix: 'center' }, { trackId: centerTrack.id, mix: 'leftRight' }],
        { startMs: at, durationMs: CREDITS_AUDIO_WINDOW_MS },
        io,
      );
      bytesRead.reference += reading.bytesRead ?? 0;
      const [c, lr] = reading.windows;
      if (!c || !lr || c.samples.length === 0) continue;
      const db = (x: number) => (Number.isFinite(x) ? Math.round(x * 100) / 100 : -200);
      samples.push({ positionMs: round3(c.startMs), centerDbfs: db(energyDbfs(c.samples)), leftRightDbfs: db(energyDbfs(lr.samples)) });
    }
    audio = { trackId: centerTrack.id, samples };
  }
  const audioMs = audio ? audioSignal(audio.samples, cal) : null;
  options.onStep?.();

  // 4. Video del riferimento: intorno agli istanti proposti, o tutta la finestra.
  const proposed = [subtitlesMs, chaptersMs, audioMs].filter((x): x is number => x !== null);
  const from = proposed.length === 0 ? windowStartMs : Math.max(windowStartMs, Math.min(...proposed) - CREDITS_VIDEO_AROUND_MS);
  const to = proposed.length === 0 ? filmEndMs : Math.min(filmEndMs, Math.max(...proposed) + CREDITS_VIDEO_AROUND_MS);
  const main = await readVideoBackwards((a, b) => readCreditsFrames(reference, a, b, io), from, to, windowStartMs, cal);
  bytesRead.reference += main.bytesRead;
  const video: CreditsVideoStretch[] = [...main.stretches];
  let videoMs = main.verdict.atMs;
  let videoReason = main.verdict.reason;
  options.onStep?.();
  // Fino alla fine: prove brevi tra il tratto letto e la fine del film.
  if (videoMs !== null && filmEndMs - to > CREDITS_TAIL_PROBE_MS * 2) {
    const step = (filmEndMs - to) / (CREDITS_TAIL_PROBES + 1);
    for (let i = 1; i <= CREDITS_TAIL_PROBES; i++) {
      const at = to + step * i - CREDITS_TAIL_PROBE_MS / 2;
      const probe = await readCreditsFrames(reference, at, at + CREDITS_TAIL_PROBE_MS, io);
      bytesRead.reference += probe.bytesRead ?? 0;
      video.push(stretchSummary(probe.frames, at, at + CREDITS_TAIL_PROBE_MS, 'probe', cal));
      if (!tailProbeIsCredits(probe.frames, cal)) {
        videoMs = null;
        videoReason = `${NO_VIDEO_SIGNAL}: the video is not dark up to the end of the film (a probe at ${formatClock(at)} is bright)`;
      }
    }
  }
  options.onStep?.();

  const signals = { subtitles: subtitlesMs, chapters: chaptersMs, audio: audioMs, video: videoMs };
  const agreement = creditsAgreement(signals, filmStartMs, filmEndMs, cal, videoReason);
  return {
    filmStartMs,
    filmEndMs,
    windowStartMs,
    signals,
    subtitles,
    lastChapterMs,
    audio,
    video,
    agreeing: agreement.agreeing,
    startMs: options.startMs ?? agreement.startMs,
    origin: options.startMs == null ? 'measured' : 'option',
    measuredStartMs: agreement.startMs,
    reason: agreement.reason,
    bytesRead,
  };
}

/** Il film su cui si cercano i titoli: il video del riferimento, dal suo inizio alla sua fine. */
export function creditsFilm(reference: InputFile): { filmStartMs: number; filmEndMs: number } {
  const refVideo = reference.tracks.find((t) => t.id === reference.video.trackId);
  const filmStartMs = refVideo?.startMs ?? reference.startTimeMs ?? 0;
  return { filmStartMs, filmEndMs: round3(filmStartMs + reference.video.durationMs) };
}

/**
 * Il valore di un'opzione con un istante (`--credits-start` dalla 0.35.0,
 * `--common-start` e `--common-end` dalla 0.36.0): `h:mm:ss`, `mm:ss`, con i
 * decimali dei secondi se servono (`1:58:30.5`), oppure i millisecondi
 * (`7110000`). Altrimenti `BAD_ARGUMENTS`.
 */
export function parseClockOption(option: string, text: string): number {
  const value = text.trim();
  if (/^\d+$/.test(value)) return Number(value);
  const m = /^(?:(\d+):)?([0-5]?\d):([0-5]\d(?:\.\d{1,3})?)$/.exec(value);
  if (!m) {
    throw new DyadrrError('BAD_ARGUMENTS', `${option} "${text}" is not valid (expected h:mm:ss[.mmm], mm:ss or milliseconds)`);
  }
  return round3(Number(m[1] ?? 0) * 3_600_000 + Number(m[2]) * 60_000 + Number(m[3]) * 1000);
}

/** Il valore di `--credits-start` (dalla 0.35.0), come `parseClockOption`. */
export const parseCreditsStart = (text: string): number => parseClockOption('--credits-start', text);

/** `--credits-start` dentro il video del riferimento, sulla sua linea del tempo; altrimenti `BAD_ARGUMENTS`. */
export function checkCreditsStart(startMs: number, reference: InputFile): void {
  const { filmStartMs, filmEndMs } = creditsFilm(reference);
  if (startMs <= filmStartMs || startMs >= filmEndMs) {
    throw new DyadrrError(
      'BAD_ARGUMENTS',
      `--credits-start ${formatClock(startMs)} is outside the reference video (${formatClock(filmStartMs)} – ${formatClock(filmEndMs)})`,
    );
  }
}

/** Letture della misura dei titoli, per l'avanzamento: sottotitoli, capitoli, audio, video, coda. */
export const CREDITS_STEPS = 5;
