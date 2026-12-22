import type { Calibration } from './calibration.js';
import { CHOICES, type GivenChoices } from './choices.js';
import { DyadrrError } from './codes.js';
import {
  ANALYSIS_RATE,
  LOWPASS_HZ,
  analysisMix,
  energyDbfs,
  hasCenter,
  hasLeftRight,
  readAudioWindow,
  trackSpan,
  type Mix,
} from './audio.js';
import { NO_GIVEN_BOUNDS, checkGivenBounds, extendToGiven, restrictBounds, type ElsewhereEvidence, type GivenBeyond, type GivenBounds, type Sides } from './bounds.js';
import { CREDITS_IMAGE_SEARCH_MS, audioProbeResult, checkCredits, compareFrames, readGrayFrames, type CreditsCheck } from './credits-check.js';
import { findPeaks, stretch } from './correlation.js';
import { CREDITS_STEPS, checkCreditsStart, measureCredits, type CreditsMeasure } from './credits.js';
import {
  applyEndingCheck,
  checkStructure,
  checkpointPeak,
  decide,
  isConfident,
  needsSecondTry,
  similarAtS,
  transferResult,
  type AlternateMeasure,
  type AnchorMeasure,
  type CheckpointMeasure,
  type CheckpointOutcome,
  type DecisionInput,
  type DecisionReport,
  type EdgeProbe,
  type EndingInput,
  type EndingReport,
  type Match,
  type TransferProbe,
} from './decision.js';
import { isCommentaryOrDescription, mainItalianTrack, type InputFile, type InputTrack } from './inputs.js';
import { trackLanguage } from './languages.js';
import { planPair, type Plan } from './plan.js';
import { checkSelection, type TrackSelection } from './selection.js';
import { DEFAULT_TOOLS, type ToolPaths } from './tools.js';
import {
  VIDEO_SEARCH_MS,
  extendWithVideo,
  matchCuts,
  readSceneCuts,
  stretchWindowPositions,
  videoGap,
  videoResult,
  videoStretches,
  type VideoCheckMode,
  type VideoMeasure,
  type VideoWindow,
} from './video.js';

// Misura (studio §4.2, §4.4–4.7): dalle finestre audio dei due file alle misure
// che la decisione si aspetta (`AnchorMeasure`, `CheckpointMeasure`,
// `EdgeProbe`, `TransferProbe`). Il pezzo da cercare si prende sempre dal
// riferimento e la ricerca si fa nel donatore (§4.3). Le posizioni vengono
// dagli inizi reali delle finestre, mai da quelli richiesti; S resta decimale
// e lo arrotonda all'intero solo la decisione (§4.1).
//
// Le fasi seguono l'ordine della decisione (§9.4) e si fermano quando la
// decisione non avrebbe bisogno di altro: senza un'ancora sicura, con ancore
// in disaccordo, con S oltre il massimo, o con un punto contraddittorio o
// senza corrispondenza. Con `--video-check` acceso, lì si legge il video
// (§4.10); con `merge` e il video costante le misure continuano.

// Costanti del metodo, non parametri di taratura (§4.4–4.7): dicono dove e come
// cercare, non quando una coppia è idonea.

/** Posizioni delle ancore, in frazioni della durata del video di riferimento (§4.4). */
export const ANCHOR_FRACTIONS = [0.15, 0.25, 0.35, 0.5] as const;

/** Ricerca vicina a S dei punti di conferma, dei confini e del trasferimento: ±1 s (§4.5). */
export const LOCAL_SEARCH_MS = 1000;

/** Raggio della rifinitura NCC intorno al picco della correlazione sbiancata. */
export const REFINE_RADIUS_MS = 2;

/** Banda della correlazione sbiancata: fino al passa-basso della lettura (§4.3). */
export const PHAT_BAND_HZ = [20, LOWPASS_HZ] as const;

/** Spostamento massimo di una finestra muta in cerca di contenuto (§4.5, punto 2). */
export const CONTENT_SHIFT_MS = 60_000;

/** Passo con cui si cerca il contenuto vicino a una finestra muta. */
export const CONTENT_STEP_MS = 250;

/**
 * Margine sopra E_min del contenuto su cui si sposta un punto di conferma muto
 * (§4.5, punto 2, dalla 0.22.0): il tratto più vicino appena sopra E_min è quasi
 * muto anche lui, e lì il picco è debole (Mercante di Varno, −49,2 dBFS).
 */
export const CONTENT_MARGIN_DB = 10;

/**
 * Dove spostare una finestra muta (§4.5, punto 2; §4.6): le posizioni da
 * `fromMs` a `toMs`, a passi di `CONTENT_STEP_MS` a partire da `preferMs` e
 * alternando prima e dopo, con l'energia data da `energyAt` (`null` fuori
 * dalla lettura). Con `strongDbfs` la prima con energia almeno `strongDbfs`;
 * se non c'è, o senza `strongDbfs`, la prima almeno `minDbfs`. `null` se è
 * tutto sotto `minDbfs`.
 */
export function pickContent(
  energyAt: (ms: number) => number | null,
  fromMs: number,
  toMs: number,
  preferMs: number,
  minDbfs: number,
  strongDbfs: number | null,
): number | null {
  if (toMs < fromMs) return null;
  let nearest: number | null = null;
  const steps = Math.ceil(Math.max(preferMs - fromMs, toMs - preferMs) / CONTENT_STEP_MS);
  for (let k = 0; k <= steps; k++) {
    for (const q of k === 0 ? [preferMs] : [preferMs - k * CONTENT_STEP_MS, preferMs + k * CONTENT_STEP_MS]) {
      if (q < fromMs || q > toMs) continue;
      const e = energyAt(q);
      if (e === null || e < minDbfs) continue;
      if (strongDbfs === null || e >= strongDbfs) return q;
      nearest ??= q;
    }
  }
  return nearest;
}

/** Finestre brevi della ricerca fine dei confini (§4.6). */
export const EDGE_WINDOW_MS = 2000;

/** La ricerca dei confini si ferma quando l'intervallo è più corto di così (§4.6). */
export const EDGE_PRECISION_MS = 1000;

/**
 * Prove al massimo per confine, oltre la prima: la metà per volta ne usa una
 * dozzina; il tetto garantisce che la ricerca finisca.
 */
export const EDGE_MAX_TESTS = 50;

/**
 * Una prova dei confini con un picco a S somigliante ma poco netto non sposta
 * il confine (§4.6, dalla 0.27.0, TehMaat/dyadrr#60): si riprova a questi passi
 * dalla prova, prima verso il bordo del film e poi verso le ancore, fino a
 * `EDGE_SIMILAR_STEPS` passi per parte, entro i 60 s delle finestre mute.
 */
export const EDGE_SIMILAR_STEP_MS = 20_000;

/** Passi per parte delle prove ripetute dei confini (§4.6). */
export const EDGE_SIMILAR_STEPS = 3;

/** Ricerche al massimo prima del confine iniziale e oltre quello finale, per lato (§4.6). */
export const EDGE_PROBES = 3;

/**
 * Oltre un confine il riferimento è muto se ogni finestra di `EDGE_WINDOW_MS`,
 * sul centrale e su L+R, sta sotto questo livello (§4.6, §5, dalla 0.30.0,
 * TehMaat/dyadrr#27): lì l'originale non si sente, e l'italiano si taglia al
 * confine senza chiedere. Molto sotto E_min: un tratto appena udibile resta
 * una scelta dell'utente.
 */
export const SILENT_BEYOND_DBFS = -70;

/** Punti del controllo di trasferimento (§4.7). */
export const TRANSFER_PROBES = 5;

/** Due coppie di tracce con somiglianze più vicine di così sono alla pari (§4.2). */
export const PAIR_TIE_NCC = 0.02;

/** Rapporti di velocità della diagnosi, provati in tutti e due i versi (§4.4, punto 5). */
export const SPEED_RATIOS = [1001 / 1000, 25 / 24, 25 / (24000 / 1001)] as const;

// ---------------------------------------------------------------- tipi

/** Una coppia di tracce nella lingua di misura, con il segnale con cui si confronta (§4.2). */
export interface TrackPair {
  referenceTrackId: number;
  donorTrackId: number;
  mix: Mix;
}

/** Una coppia provata su un'ancora, per il report (§11.2, punto 3). */
export interface PairTrial extends TrackPair {
  positionMs: number;
  /** `null` se nel donatore non c'è audio nell'intervallo di ricerca. */
  match: Match | null;
}

export interface MeasuredCheckpoint extends CheckpointMeasure {
  /** Posizione richiesta, prima dell'eventuale spostamento sul contenuto. */
  requestedMs: number;
  /** Seconda prova sulle altre coppie di tracce (§4.5, punto 3): vuota se non è servita. */
  alternates: AlternateMeasure[];
}

/** Una traccia provata nel controllo di trasferimento: spostamento mediano e picchi sicuri. */
export interface TransferCandidate {
  trackId: number;
  offsetMs: number | null;
  confident: number;
}

export interface MeasuredTransferProbe extends TransferProbe {
  /** Segnale usato: `side` se le tracce non hanno il centrale, `leftRight` se `side` è muto. */
  mix: Mix;
}

/** Confini del materiale in comune (§4.6), sulla linea del tempo del riferimento. */
export interface Boundaries {
  startMs: number;
  endMs: number;
  /**
   * Dove li ha messi la ricerca, prima delle prove oltre i confini, che li
   * spostano fin dove il film è ancora a S (dalla 0.30.0). Assente se le prove
   * non sono state fatte.
   */
  searched?: { startMs: number; endMs: number };
  /**
   * Lati in cui oltre il confine il riferimento è muto (sotto
   * `SILENT_BEYOND_DBFS`, dalla 0.30.0): lì l'italiano si taglia al confine.
   */
  silentBeyond?: { start: boolean; end: boolean };
  /** `--common-start` e `--common-end` (§4.6, dalla 0.36.0); assenti vale come non dati. */
  given?: GivenBounds;
  /** Lati in cui vale il confine dato (dalla 0.36.0): lì l'italiano si taglia al confine. */
  manual?: Sides;
  /**
   * I confini senza le opzioni (dalla 0.36.0): fin dove si è cercato su un
   * lato ristretto prima dei punti, altrimenti quelli spostati dalle prove.
   */
  measured?: { startMs: number; endMs: number };
  /**
   * I confini dati oltre quelli misurati (dalla 0.37.0, TehMaat/dyadrr#87):
   * per lato, se valgono e fin dove, o perché no; `null` se non ce n'è.
   */
  beyondGiven?: { start: GivenBeyond | null; end: GivenBeyond | null };
}

export interface Measurement {
  measureLanguage: string;
  /** Tutte le coppie provate, con la loro confidenza, finché una ha dato un picco sicuro. */
  pairs: PairTrial[];
  /** La coppia scelta: misura ancore, confini e punti. */
  pair: TrackPair;
  /** Ancore della coppia scelta, nell'ordine di misura. */
  anchors: AnchorMeasure[];
  /** Rapporto di velocità della diagnosi: durata nel donatore ÷ durata nel riferimento. */
  speedRatio: number | null;
  /** S dell'ancora accettata, intorno a cui si cercano confini e punti; `null` senza ancora sicura. */
  anchorOffsetMs: number | null;
  /** Confini del materiale in comune (§4.6), sulla linea del tempo del riferimento. */
  boundaries: Boundaries | null;
  checkpoints: MeasuredCheckpoint[] | null;
  edgeProbes: EdgeProbe[] | null;
  /** Le tracce principali sull'ancora accettata (§4.2), se la coppia scelta è un'altra. */
  mainPair: (TrackPair & { match: Match | null }) | null;
  transfer: {
    measureTrackId: number;
    italianTrackId: number;
    /** La traccia usata ha lo stesso formato dell'italiano: altrimenti vale `transferCrossFormatToleranceMs` (§4.7). */
    sameFormat: boolean;
    probes: MeasuredTransferProbe[];
    /** Ogni traccia della lingua di misura provata (§4.7), con il suo esito. */
    candidates: TransferCandidate[];
  } | null;
  /** Controllo del video (§4.10); `null` se non letto. */
  video: VideoMeasure | null;
  /** Titoli di coda (§4.11, dalla 0.41); `null` se la misura non è arrivata fin lì. */
  credits: CreditsMeasure | null;
  /**
   * Verifica dei titoli con la musica e le immagini (§4.6, dalla 0.37.0);
   * `null` se non fatta (confine lontano dai titoli, titoli non riconosciuti,
   * confine dato, il film che continua altrove).
   */
  creditsCheck: CreditsCheck | null;
  /** Byte letti da ogni file (§11.2, punto 4). */
  bytesRead: { reference: number; donor: number };
}

/**
 * Fasi dell'analisi per l'avanzamento (§11.1): ancore, confini, punti di
 * conferma, video (§4.10), ricerche oltre i confini, trasferimento, piano.
 */
export type AnalysisPhase = 'anchors' | 'edges' | 'checkpoints' | 'video' | 'edge-probes' | 'transfer' | 'credits' | 'plan';

export interface MeasureProgress {
  phase: AnalysisPhase;
  /** Prove fatte nella fase finora. */
  done: number;
  /** Prove previste; `null` dove non si sanno prima (confini, ricerche oltre i confini, piano). */
  total: number | null;
  /** Solo per i punti di conferma: quanti punti per esito, finora. */
  outcomes?: Record<CheckpointOutcome, number>;
}

export interface MeasureOptions {
  tools?: ToolPaths;
  /** Interrompe la lettura in corso: la misura fallisce con l'errore dell'annullamento. */
  signal?: AbortSignal;
  /** Ogni passo della misura, per l'avanzamento. */
  onProgress?: (progress: MeasureProgress) => void;
  /** `--video-check` (§4.10): `off` se assente. */
  videoCheck?: VideoCheckMode;
  /** `--credits-start` (§4.11, dalla 0.35.0), in ms sulla linea del tempo del riferimento. */
  creditsStartMs?: number | null;
  /** `--common-start` e `--common-end` (§4.6, dalla 0.36.0), in ms sulla linea del tempo del riferimento. */
  commonBounds?: GivenBounds;
}

// ---------------------------------------------------------------- segnali

/** Un tratto di segnale a 8 kHz con l'istante reale del suo primo campione. */
interface Signal {
  startMs: number;
  samples: Float32Array;
}

interface TrackSignal {
  track: InputTrack;
  mix: Mix;
}

const MS = ANALYSIS_RATE / 1000; // campioni per millisecondo
const round3 = (x: number) => Math.round(x * 1000) / 1000;
const round2 = (x: number) => Math.round(x * 100) / 100;
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const key = (s: TrackSignal) => `${s.track.id}:${s.mix}`;

/** La parte di `w` tra due istanti, con il suo inizio reale. */
function slice(w: Signal, fromMs: number, toMs: number): Signal {
  const n = w.samples.length;
  const a = clamp(Math.round((fromMs - w.startMs) * MS), 0, n);
  const b = clamp(Math.round((toMs - w.startMs) * MS), a, n);
  return { startMs: w.startMs + a / MS, samples: w.samples.subarray(a, b) };
}

const durationOf = (s: Signal) => s.samples.length / MS;

/** Energia in dBFS con due decimali; −∞ per un tratto vuoto o tutto a zero. */
const energy = (s: Signal | null) => (s && s.samples.length > 0 ? round2(energyDbfs(s.samples)) : -Infinity);

/** Un file con i byte letti finora. Le letture si limitano al tratto in cui le tracce hanno audio. */
class Side {
  bytes = 0;

  constructor(readonly file: InputFile, private readonly tools: ToolPaths, private readonly signal?: AbortSignal) {}

  /** Tratto in cui tutte le tracce hanno audio (§4.3). */
  span(tracks: readonly InputTrack[]): { start: number; end: number } {
    let start = -Infinity;
    let end = Infinity;
    for (const t of tracks) {
      const s = trackSpan(this.file, t);
      start = Math.max(start, s.start);
      end = Math.min(end, s.end);
    }
    return { start, end };
  }

  /** Una finestra per segnale, nella stessa lettura; `null` se il tratto cade fuori dalle tracce. */
  async read(signals: readonly TrackSignal[], fromMs: number, toMs: number): Promise<Signal[] | null> {
    const span = this.span(signals.map((s) => s.track));
    const from = Math.max(fromMs, span.start);
    const to = Math.min(toMs, span.end);
    if (!(to - from >= 1)) return null;
    const reading = await readAudioWindow(
      this.file,
      signals.map((s) => ({ trackId: s.track.id, mix: s.mix })),
      { startMs: from, durationMs: to - from },
      { tools: this.tools, signal: this.signal },
    );
    this.bytes += reading.bytesRead ?? 0;
    return reading.windows.map((w) => ({ startMs: w.startMs, samples: w.samples }));
  }
}

/**
 * Cerca ogni pezzo del riferimento nel tratto del donatore. S = istante reale
 * del pezzo − istante del donatore in cui il pezzo comincia (§4.1).
 */
function search(needles: readonly Signal[], hay: Signal | null, cal: Calibration): (Match | null)[] {
  if (!hay) return needles.map(() => null);
  const peaks = findPeaks(
    needles.map((n) => n.samples),
    hay.samples,
    {
      rate: ANALYSIS_RATE,
      bandHz: PHAT_BAND_HZ,
      exclusion: Math.round(cal.values.exclusionZoneMs * MS),
      refineRadius: REFINE_RADIUS_MS * MS,
    },
  );
  return peaks.map((p, i) =>
    p && { offsetMs: round3(needles[i]!.startMs - (hay.startMs + p.lag / MS)), ncc: p.ncc, ratio: p.ratio });
}

// ---------------------------------------------------------------- tracce

/** Una traccia senza perdite: FLAC, TrueHD, PCM, DTS-HD Master Audio e simili (§4.2). */
export function isLossless(track: Pick<InputTrack, 'codec' | 'codecId'>): boolean {
  return /^A_(FLAC|TRUEHD|MLP|PCM|ALAC|WAVPACK)/i.test(track.codecId ?? '') ||
    /flac|truehd|master audio|pcm|lossless/i.test(track.codec);
}

/**
 * Segnale del controllo di trasferimento (§4.7), sui canali non centrali: L+R
 * se entrambe le tracce hanno il centrale (lì il dialogo non c'è), altrimenti
 * (L − R)/2, che toglie il dialogo al centro di una traccia stereo; L+R se una
 * delle due non ha nemmeno L e R.
 */
export function transferMix(
  a: Pick<InputTrack, 'channelLayout' | 'channels'>,
  b: Pick<InputTrack, 'channelLayout' | 'channels'>,
): Mix {
  if (hasCenter(a) && hasCenter(b)) return 'leftRight';
  return hasLeftRight(a) && hasLeftRight(b) ? 'side' : 'leftRight';
}

interface Pair {
  reference: InputTrack;
  donor: InputTrack;
  mix: Mix;
}

const pairIds = (p: Pair): TrackPair => ({ referenceTrackId: p.reference.id, donorTrackId: p.donor.id, mix: p.mix });

/**
 * Le coppie possibili nella lingua di misura (§4.2): tutte, esclusi commenti e
 * audiodescrizioni. Se in un file restano solo quelli, si usano comunque.
 */
export function candidatePairs(reference: InputFile, donor: InputFile, language: string): Pair[] {
  const tracks = (f: InputFile) => measureTracks(f.audio, language);
  return tracks(reference).flatMap((r) => tracks(donor).map((d) => ({ reference: r, donor: d, mix: analysisMix(r, d) })));
}

/** Le tracce di una lingua, esclusi commenti e audiodescrizioni se ne resta qualcuna. */
export function measureTracks<T extends InputTrack>(audio: readonly T[], language: string): T[] {
  const all = audio.filter((t) => trackLanguage(t) === language);
  const clean = all.filter((t) => !isCommentaryOrDescription(t));
  return clean.length > 0 ? clean : all;
}

/**
 * La traccia principale di un file nella lingua di misura (§4.2): quella con
 * più canali, poi senza perdite, poi la prima. Un commento non segnato è quasi
 * sempre stereo, e il film no.
 */
export function mainTrack<T extends Pick<InputTrack, 'channels' | 'codec' | 'codecId'>>(tracks: readonly T[]): T | null {
  const score = (t: T) => (t.channels ?? 0) * 2 + (isLossless(t) ? 1 : 0);
  return tracks.reduce<T | null>((best, t) => (best === null || score(t) > score(best) ? t : best), null);
}

/** Stesso formato: lo stesso codec (§4.2, §4.7). Tracce di formati diversi possono essere sfasate di qualche decina di ms. */
export function sameFormat(a: Pick<InputTrack, 'codec' | 'codecId'>, b: Pick<InputTrack, 'codec' | 'codecId'>): boolean {
  return (a.codecId ?? a.codec) === (b.codecId ?? b.codec);
}

type PairTracks = Pick<InputTrack, 'channels' | 'codec' | 'codecId'>;

/**
 * La coppia migliore tra `indices` (§4.2): la somiglianza più alta; alla pari
 * (entro `PAIR_TIE_NCC`) due tracce senza perdite, poi lo stesso codec, poi
 * le tracce principali dei due file (dalla 0.21, decisione 7: la traccia del
 * film, non un commento o una traccia secondaria), poi l'ordine delle tracce.
 */
export function bestPair<T extends PairTracks>(
  indices: readonly number[],
  pairs: readonly { reference: T; donor: T }[],
  ncc: (i: number) => number,
): number {
  const top = Math.max(...indices.map(ncc));
  const tied = indices.filter((i) => ncc(i) >= top - PAIR_TIE_NCC);
  const mainReference = mainTrack(pairs.map((p) => p.reference));
  const mainDonor = mainTrack(pairs.map((p) => p.donor));
  const score = (i: number) => {
    const p = pairs[i]!;
    return (isLossless(p.reference) && isLossless(p.donor) ? 6 : 0) +
      (sameFormat(p.reference, p.donor) ? 3 : 0) +
      (p.reference === mainReference ? 1 : 0) + (p.donor === mainDonor ? 1 : 0);
  };
  return tied.reduce((best, i) => (score(i) > score(best) ? i : best));
}

// ---------------------------------------------------------------- misura

/**
 * Misura una coppia di file già passata per i controlli strutturali
 * (`checkStructure`): ruoli e lingua di misura vengono da lì.
 *
 * Errori: quelli della lettura delle finestre (`INPUT_UNREADABLE`,
 * `INPUT_BUSY`, `TOOL_MISSING`); `INTERNAL` se nella lingua di misura non c'è
 * una coppia di tracce o il donatore non ha una traccia italiana.
 */
export async function measurePair(
  files: readonly [InputFile, InputFile],
  roles: { reference: 0 | 1; donor: 0 | 1 },
  measureLanguage: string,
  cal: Calibration,
  options: MeasureOptions = {},
): Promise<Measurement> {
  const tools = options.tools ?? DEFAULT_TOOLS;
  const ref = new Side(files[roles.reference], tools, options.signal);
  const donor = new Side(files[roles.donor], tools, options.signal);
  const v = cal.values;
  const tol = v.toleranceMs;
  /** Un fotogramma del riferimento: sotto, uno scarto da S è solo un avviso (§9.1). */
  const frameMs = 1000 / ref.file.video.fps;
  const progress = (phase: AnalysisPhase, done: number, total: number | null, outcomes?: MeasureProgress['outcomes']) =>
    options.onProgress?.({ phase, done, total, ...(outcomes ? { outcomes } : {}) });

  const pairs = candidatePairs(ref.file, donor.file, measureLanguage);
  if (pairs.length === 0) {
    throw new DyadrrError('INTERNAL', `no ${measureLanguage} audio track in both files`);
  }

  // 1. Ancore (§4.4). Sulla prima ancora si misurano tutte le coppie, nella
  // stessa lettura; se nessuna dà un picco sicuro, anche sulle ancore dopo.
  const L = v.anchorWindowMs;
  const W = v.maxOffsetMs + v.searchMarginMs;
  const refVideo = ref.file.tracks.find((t) => t.id === ref.file.video.trackId);
  const filmStart = refVideo?.startMs ?? ref.file.startTimeMs ?? 0;
  const anchorSpan = ref.span(pairs.map((p) => p.reference));
  // Sempre oltre l'intervallo di ricerca, così nel donatore c'è posto per ogni S.
  const positions = [...new Set(ANCHOR_FRACTIONS.map((f) =>
    Math.round(clamp(filmStart + Math.max(f * ref.file.video.durationMs, W), anchorSpan.start, anchorSpan.end - L))))];

  const trials: PairTrial[] = [];
  const perPair: AnchorMeasure[][] = pairs.map(() => []);
  let chosen: number | null = null;
  let firstReading: { needles: Map<string, Signal>; hays: Map<string, Signal | null> } | null = null;

  progress('anchors', 0, positions.length);
  for (const [n, position] of positions.entries()) {
    const active: number[] = chosen === null ? pairs.map((_, i) => i) : [chosen];
    const unique = (list: TrackSignal[]) => [...new Map(list.map((s) => [key(s), s])).values()];
    const refSignals = unique(active.map((i) => ({ track: pairs[i]!.reference, mix: pairs[i]!.mix })));
    const donorSignals = unique(active.map((i) => ({ track: pairs[i]!.donor, mix: pairs[i]!.mix })));
    const [refWindows, donorWindows] = await Promise.all([
      ref.read(refSignals, position, position + L),
      donor.read(donorSignals, position - W, position + L + W),
    ]);
    if (!refWindows) throw new DyadrrError('INTERNAL', `anchor at ${position} ms is outside the reference tracks`);
    const needles = new Map(refSignals.map((s, j) => [key(s), refWindows[j]!]));
    const hays = new Map(donorSignals.map((s, j) => [key(s), donorWindows?.[j] ?? null]));
    firstReading ??= { needles, hays };

    // Ogni tratto del donatore si trasforma una volta per tutte le coppie che lo usano.
    const matches = new Map<number, Match | null>();
    for (const s of donorSignals) {
      const users = active.filter((i) => key({ track: pairs[i]!.donor, mix: pairs[i]!.mix }) === key(s));
      const found = search(users.map((i) => needles.get(key({ track: pairs[i]!.reference, mix: pairs[i]!.mix }))!), hays.get(key(s))!, cal);
      users.forEach((i, k) => matches.set(i, found[k]!));
    }
    for (const i of active) {
      const needle = needles.get(key({ track: pairs[i]!.reference, mix: pairs[i]!.mix }))!;
      const m = matches.get(i) ?? null;
      // Senza audio del donatore nell'intervallo non c'è corrispondenza.
      perPair[i]!.push({ positionMs: round3(needle.startMs), ...(m ?? { offsetMs: 0, ncc: 0, ratio: 0 }) });
      if (chosen === null) trials.push({ ...pairIds(pairs[i]!), positionMs: round3(needle.startMs), match: m });
    }
    progress('anchors', n + 1, positions.length);
    if (chosen === null) {
      const confident: number[] = active.filter((i) => isConfident(matches.get(i), cal));
      if (confident.length > 0) chosen = bestPair<InputTrack>(confident, pairs, (i: number) => matches.get(i)!.ncc);
    }
    if (chosen !== null) {
      const sure = perPair[chosen]!.filter((a) => isConfident(a, cal));
      // Due ancore sicure bastano; con S oltre il massimo la decisione si ferma lì.
      if (sure.length >= 2 || Math.abs(sure[0]!.offsetMs) > v.maxOffsetMs) break;
    }
  }

  // Senza ancore sicure si tiene la coppia più somigliante.
  const pick = chosen ?? bestPair<InputTrack>(pairs.map((_, i) => i), pairs, (i: number) => Math.max(...perPair[i]!.map((a) => a.ncc)));
  // Le tracce principali sull'ancora accettata, se la coppia scelta è un'altra:
  // fino a quell'ancora sono state misurate tutte le coppie.
  const mainIndex = pairs.findIndex((p) =>
    p.reference === mainTrack(pairs.map((x) => x.reference)) && p.donor === mainTrack(pairs.map((x) => x.donor)));
  const acceptedAt = chosen === null ? -1 : perPair[chosen]!.findIndex((a) => isConfident(a, cal));
  // Solo tra tracce dello stesso formato (dalla 0.21, decisione 2): tra formati
  // diversi le tracce principali sono sfasate di qualche decina di ms anche
  // quando la misura è giusta (Gina contro tutti, L'allieva del dojo).
  const mainMeasure = mainIndex === -1 || mainIndex === chosen || acceptedAt === -1
    || !sameFormat(pairs[mainIndex]!.reference, pairs[mainIndex]!.donor) ? undefined : perPair[mainIndex]![acceptedAt];
  const mainPair = mainMeasure ? { ...pairIds(pairs[mainIndex]!), match: { offsetMs: mainMeasure.offsetMs, ncc: mainMeasure.ncc, ratio: mainMeasure.ratio } } : null;
  const result = (fields: Partial<Measurement>): Measurement => ({
    measureLanguage,
    pairs: trials,
    pair: pairIds(pairs[pick]!),
    anchors: perPair[pick]!,
    speedRatio: null,
    anchorOffsetMs: null,
    boundaries: null,
    checkpoints: null,
    edgeProbes: null,
    mainPair,
    transfer: null,
    video: null,
    credits: null,
    creditsCheck: null,
    ...fields,
    bytesRead: { reference: ref.bytes, donor: donor.bytes },
  });

  const pair = pairs[pick]!;
  const signal: TrackSignal = { track: pair.donor, mix: pair.mix };
  if (chosen === null) {
    // Diagnosi di velocità sul tratto della prima ancora, già in memoria.
    const needle = firstReading!.needles.get(key({ track: pair.reference, mix: pair.mix }))!;
    const hay = firstReading!.hays.get(key(signal)) ?? null;
    for (const ratio of SPEED_RATIOS.flatMap((r) => [r, 1 / r])) {
      const [m] = search([{ startMs: needle.startMs, samples: stretch(needle.samples, ratio) }], hay, cal);
      if (isConfident(m, cal)) return result({ speedRatio: Math.round(ratio * 1e6) / 1e6 });
    }
    return result({});
  }

  const anchors = perPair[pick]!;
  const S = anchors.find((a) => isConfident(a, cal))!.offsetMs;
  const agreeing = anchors.filter((a) => isConfident(a, cal) && Math.abs(a.offsetMs - S) < frameMs);
  if (Math.abs(S) > v.maxOffsetMs || agreeing.length < anchors.filter((a) => isConfident(a, cal)).length) {
    return result({ anchorOffsetMs: S });
  }

  // Le misure dopo le ancore usano solo la coppia scelta.
  const Lc = v.checkpointWindowMs;
  const refSignal: TrackSignal = { track: pair.reference, mix: pair.mix };
  const refSpan = ref.span([pair.reference]);
  const donorSpan = donor.span([pair.donor]);

  interface Local {
    needle: Signal;
    energyDbfs: number;
    local: Match | null;
  }

  /**
   * Il tratto [x, x + len] del riferimento cercato nel donatore vicino allo
   * spostamento `offset` (±1 s), con l'energia della finestra corrispondente
   * del donatore, sulle tracce date. Su una finestra muta non si correla: il
   * non conclusivo si decide dall'energia. Con `always` si correla comunque
   * (i confini, dalla 0.30.0). `null` se il tratto è fuori dalla traccia del
   * riferimento.
   */
  const localCheckOn = async (
    refSig: TrackSignal,
    donorSig: TrackSignal,
    offset: number,
    x: number,
    len: number,
    always = false,
  ): Promise<Local | null> => {
    const [refWindows, donorWindows] = await Promise.all([
      ref.read([refSig], x, x + len),
      donor.read([donorSig], x - offset - LOCAL_SEARCH_MS, x + len - offset + LOCAL_SEARCH_MS),
    ]);
    if (!refWindows) return null;
    const needle = refWindows[0]!;
    const hay = donorWindows?.[0] ?? null;
    const e = energy(hay && slice(hay, needle.startMs - offset, needle.startMs - offset + durationOf(needle)));
    return { needle, energyDbfs: e, local: e >= v.silenceDbfs || always ? search([needle], hay, cal)[0]! : null };
  };

  /** `localCheckOn` sulla coppia di misura, vicino a S. */
  const localCheck = async (x: number, len: number, always = false): Promise<Local> => {
    const r = await localCheckOn(refSignal, signal, S, x, len, always);
    if (!r) throw new DyadrrError('INTERNAL', `window at ${x} ms is outside reference track ${pair.reference.id}`);
    return r;
  };

  // Seconda prova (§4.5, punto 3, dalla 0.24.0): le altre coppie con un picco
  // sicuro sull'ancora accettata a meno di un fotogramma da S, dalla più
  // somigliante lì. Sono già state misurate tutte su quell'ancora (§4.2).
  const alternatePairs = pairs
    .flatMap((p, i) => {
      const a = i === pick ? undefined : perPair[i]![acceptedAt];
      return a && isConfident(a, cal) && Math.abs(a.offsetMs - S) < frameMs ? [{ p, a }] : [];
    })
    .sort((x, y) => y.a.ncc - x.a.ncc);

  /**
   * L'inizio, nel donatore, del tratto lungo `len` con energia sopra E_min più
   * vicino a `preferMs`, con l'inizio tra `fromMs` e `toMs` (§4.5, punto 2).
   * Con `strong` il più vicino almeno `CONTENT_MARGIN_DB` sopra E_min, se c'è
   * (`pickContent`).
   */
  const findContent = async (fromMs: number, toMs: number, len: number, preferMs: number, strong = false): Promise<number | null> => {
    if (toMs < fromMs) return null;
    const windows = await donor.read([signal], fromMs, toMs + len);
    if (!windows) return null;
    const w = windows[0]!;
    const n = Math.round(len * MS);
    const sums = new Float64Array(w.samples.length + 1);
    for (let i = 0; i < w.samples.length; i++) sums[i + 1] = sums[i]! + w.samples[i]! * w.samples[i]!;
    const index = (q: number) => Math.round((q - w.startMs) * MS);
    const energyAt = (q: number) => {
      const i = index(q);
      return i < 0 || i + n > w.samples.length ? null : 10 * Math.log10((sums[i + n]! - sums[i]!) / n);
    };
    const strongDbfs = strong ? v.silenceDbfs + CONTENT_MARGIN_DB : null;
    const q = pickContent(energyAt, fromMs, toMs, preferMs, v.silenceDbfs, strongDbfs);
    return q === null ? null : w.startMs + index(q) / MS;
  };

  const wideSearch = async (needle: Signal): Promise<Match | null> => {
    const hay = await donor.read([signal], needle.startMs - W, needle.startMs + durationOf(needle) + W);
    return search([needle], hay?.[0] ?? null, cal)[0]!;
  };

  // 2. Confini del materiale in comune (§4.6): dalle ancore coerenti verso
  // l'inizio e verso la fine, a metà per volta. "In comune" vuol dire che il
  // tratto ha un picco sicuro vicino a S: se il film continua a uno spostamento
  // poco diverso (un salto, una deriva) lo dicono i punti di conferma.
  //
  // Ogni prova dà il punto `at` che restringe l'intervallo [lo, hi] in cui sta
  // il confine: l'inizio della finestra per il confine iniziale, la fine per
  // quello finale. Una finestra muta si sposta sul contenuto più vicino, ma
  // strettamente dentro l'intervallo, così ogni prova lo restringe; se intorno
  // è tutto muto, il tratto muto resta fuori dal materiale in comune.
  type Verdict = { kind: 'match' | 'mismatch' | 'similar' | 'silent'; at: number };
  let edgeTests = 0;
  const testOnce = async (side: 'start' | 'end', m: number, len: number, lo: number, hi: number): Promise<Verdict> => {
    progress('edges', edgeTests++, null);
    const startOf = (at: number) => (side === 'start' ? at : at - len);
    // Anche una finestra sotto E_min si misura: un picco sicuro a S dice che
    // lì c'è lo stesso film, solo molto basso (una dissolvenza, dalla 0.30.0,
    // TehMaat/dyadrr#27). Senza picco si va sul contenuto più vicino, come prima.
    let r = await localCheck(startOf(m), len, true);
    let at = m;
    if (r.energyDbfs < v.silenceDbfs && isConfident(r.local, cal)) return { kind: 'match', at };
    if (r.energyDbfs < v.silenceDbfs) {
      const margin = EDGE_PRECISION_MS / 2;
      const from = Math.max(lo + margin, m - CONTENT_SHIFT_MS);
      const to = Math.min(hi - margin, m + CONTENT_SHIFT_MS);
      const q = await findContent(startOf(from) - S, startOf(to) - S, len, startOf(m) - S);
      if (q === null) return { kind: 'silent', at: m };
      r = await localCheck(q + S, len);
      at = side === 'start' ? r.needle.startMs : r.needle.startMs + len;
    }
    const kind = isConfident(r.local, cal) ? 'match' : similarAtS(r.local, S, frameMs, cal) ? 'similar' : 'mismatch';
    return { kind, at };
  };
  // Un picco a S somigliante ma poco netto (musica continua, un sottofondo) non
  // dice dove finisce il film (dalla 0.27.0, TehMaat/dyadrr#60): con la metà per
  // volta, contarlo come diverso a intervallo largo taglia via metà film. Si
  // riprova poco più in là, prima verso il bordo; decide la prima prova con un
  // picco sicuro o senza picco a S. Se sono tutte somiglianti, o mute, il
  // confine si sposta come per un tratto diverso: la scelta prudente.
  const boundaryTest = async (side: 'start' | 'end', m: number, len: number, lo: number, hi: number): Promise<Verdict> => {
    const first = await testOnce(side, m, len, lo, hi);
    if (first.kind !== 'similar') return first;
    const outward = side === 'end' ? 1 : -1;
    const margin = EDGE_PRECISION_MS / 2;
    for (let k = 1; k <= EDGE_SIMILAR_STEPS; k++) {
      for (const d of [outward * k * EDGE_SIMILAR_STEP_MS, -outward * k * EDGE_SIMILAR_STEP_MS]) {
        const x = m + d;
        if (x <= lo + margin || x >= hi - margin) continue;
        const r = await testOnce(side, x, len, lo, hi);
        if (r.kind === 'match' || r.kind === 'mismatch') return r;
      }
    }
    return { kind: 'mismatch', at: first.at };
  };

  const lo0 = Math.max(refSpan.start, donorSpan.start + S);
  const hi0 = Math.min(refSpan.end, donorSpan.end + S);
  const firstAnchor = Math.min(...agreeing.map((a) => a.positionMs));
  const lastAnchorEnd = Math.max(...agreeing.map((a) => a.positionMs + L));

  // Si prova prima l'estremo: di solito il materiale in comune arriva fin lì.
  // Le finestre lunghe finché l'intervallo è largo, poi quelle brevi.
  let lo = lo0;
  let hi = clamp(firstAnchor, lo0, hi0);
  const startStep = (r: Verdict) => (r.kind === 'match' ? (hi = Math.min(hi, r.at)) : (lo = Math.max(lo, r.at)));
  startStep(await boundaryTest('start', lo, Lc, lo, hi));
  for (let n = 0; hi - lo > EDGE_PRECISION_MS && n < EDGE_MAX_TESTS; n++) {
    startStep(await boundaryTest('start', (lo + hi) / 2, hi - lo > Lc ? Lc : EDGE_WINDOW_MS, lo, hi));
  }
  const foundStartMs = Math.round(hi);

  lo = clamp(lastAnchorEnd, foundStartMs, hi0);
  hi = hi0;
  const endStep = (r: Verdict) => (r.kind === 'match' ? (lo = Math.max(lo, r.at)) : (hi = Math.min(hi, r.at)));
  endStep(await boundaryTest('end', hi, Lc, lo, hi));
  for (let n = 0; hi - lo > EDGE_PRECISION_MS && n < EDGE_MAX_TESTS; n++) {
    endStep(await boundaryTest('end', (lo + hi) / 2, hi - lo > Lc ? Lc : EDGE_WINDOW_MS, lo, hi));
  }
  const foundEndMs = Math.round(lo);
  // I confini dati a mano dentro quelli della ricerca (§4.6, dalla 0.36.0):
  // i punti di conferma si mettono tra loro, e oltre non si prova niente.
  const given = options.commonBounds ?? NO_GIVEN_BOUNDS;
  const early = restrictBounds({ startMs: foundStartMs, endMs: foundEndMs }, given);
  const { startMs, endMs } = early;
  let boundaries: Boundaries = { startMs, endMs };

  // 3. Punti di conferma (§4.5), al centro di intervalli uguali del materiale
  // in comune. Una finestra muta si sposta sul contenuto, ma resta nel suo
  // intervallo: al massimo metà della distanza dai vicini, e 60 s. Dalla 0.22.0
  // sul contenuto vero, con un margine sopra E_min, se c'è.
  const measureCheckpoint = async (x: number, bound: number, added: boolean): Promise<MeasuredCheckpoint> => {
    let r = await localCheck(x, Lc);
    if (r.energyDbfs < v.silenceDbfs) {
      const from = Math.max(x - bound, startMs);
      const to = Math.min(x + bound, endMs - Lc);
      const q = await findContent(from - S, to - S, Lc, x - S, true);
      if (q !== null) r = await localCheck(q + S, Lc);
    }
    // Senza corrispondenza vicina: di nuovo su tutto l'intervallo ±(S_max + margine).
    const wide = r.energyDbfs >= v.silenceDbfs && !isConfident(r.local, cal) ? await wideSearch(r.needle) : null;
    const point: MeasuredCheckpoint = {
      requestedMs: round3(x),
      positionMs: round3(r.needle.startMs),
      energyDbfs: r.energyDbfs,
      local: r.local,
      wide,
      added,
      alternates: [],
    };
    // Senza corrispondenza sulla coppia di misura: lo stesso tratto sulle altre
    // coppie, ognuna al suo spostamento sull'ancora, fino alla prima con un picco sicuro.
    if (needsSecondTry(point, S, frameMs, cal)) {
      for (const { p, a } of alternatePairs) {
        const s = await localCheckOn({ track: p.reference, mix: p.mix }, { track: p.donor, mix: p.mix }, a.offsetMs, r.needle.startMs, Lc);
        point.alternates.push({ ...pairIds(p), anchorOffsetMs: a.offsetMs, match: s?.local ?? null });
        if (isConfident(s?.local, cal)) break;
      }
    }
    return point;
  };

  /** Esito di un punto, con le regole della decisione (§9.6). */
  const outcome = (c: CheckpointMeasure) => {
    const peak = checkpointPeak(c, S, frameMs, cal);
    if (typeof peak === 'string') return peak;
    const d = Math.abs(peak.match.offsetMs - S);
    return d <= tol ? 'consistent' : d < frameMs ? 'shifted' : 'contradictory';
  };
  /** Coerente o spostato sotto il fotogramma: conferma S (§9.3). */
  const confirms = (c: CheckpointMeasure) => outcome(c) === 'consistent' || outcome(c) === 'shifted';

  /** I punti coerenti bastano e sono distribuiti bene (§9.3)? */
  const coverageOk = (consistent: readonly number[]) => {
    const edge = (endMs - startMs) * v.edgeFraction;
    let gap = 0;
    for (let i = 1; i < consistent.length; i++) gap = Math.max(gap, consistent[i]! - consistent[i - 1]!);
    return consistent.length >= v.minConsistentCheckpoints && gap <= v.maxCheckpointGapMs &&
      consistent.some((p) => p <= startMs + edge) && consistent.some((p) => p >= endMs - edge);
  };

  const checkpoints: MeasuredCheckpoint[] = [];
  const checkpointProgress = () => {
    const outcomes = { consistent: 0, shifted: 0, inconclusive: 0, contradictory: 0, unmatched: 0 };
    for (const c of checkpoints) outcomes[outcome(c)]++;
    progress('checkpoints', checkpoints.length, Math.max(v.checkpointCount, checkpoints.length), outcomes);
  };
  checkpointProgress();
  const slot = (endMs - startMs) / v.checkpointCount;
  for (let i = 0; i < v.checkpointCount; i++) {
    const x = clamp(startMs + (i + 0.5) * slot - Lc / 2, startMs, endMs - Lc);
    checkpoints.push(await measureCheckpoint(x, Math.min(CONTENT_SHIFT_MS, slot / 2), false));
    checkpointProgress();
  }

  // Punti aggiunti nei tratti scoperti (§4.5, punto 7): finché la
  // distribuzione dei punti coerenti non basta, a metà del buco più lungo tra
  // due punti coerenti (o tra un confine e il primo punto coerente). Un buco
  // in cui il punto aggiunto non è coerente non si riprova.
  const tried = new Set<string>();
  while (checkpoints.length < v.maxCheckpointCount) {
    const outcomes = checkpoints.map(outcome);
    if (outcomes.some((o) => o === 'contradictory' || o === 'unmatched')) break;
    const consistent = checkpoints.filter((c) => confirms(c)).map((c) => c.positionMs).sort((a, b) => a - b);
    if (coverageOk(consistent)) break;
    const marks = [startMs, ...consistent, endMs - Lc];
    let gap: [number, number] | null = null;
    for (let i = 1; i < marks.length; i++) {
      const [a, b] = [marks[i - 1]!, marks[i]!];
      if (b - a >= Lc && !tried.has(`${a}-${b}`) && (gap === null || b - a > gap[1] - gap[0])) gap = [a, b];
    }
    if (gap === null) break;
    const point = await measureCheckpoint((gap[0] + gap[1]) / 2, Math.min(CONTENT_SHIFT_MS, (gap[1] - gap[0]) / 4), true);
    checkpoints.push(point);
    checkpointProgress();
    if (!confirms(point)) tried.add(`${gap[0]}-${gap[1]}`);
  }
  checkpoints.sort((a, b) => a.positionMs - b.positionMs);

  /**
   * Una finestra del video lunga `videoWindowMs` dall'istante `x` del
   * riferimento, con i tagli del donatore cercati vicino allo spostamento
   * `expected` (±1 s, §4.10).
   */
  const readVideoWindow = async (x: number, expected: number, stretch: number | null = null): Promise<VideoWindow> => {
    const len = v.videoWindowMs;
    const read = { tools, signal: options.signal };
    const from = Math.max(0, x - expected - VIDEO_SEARCH_MS);
    const [r, d] = await Promise.all([
      readSceneCuts(ref.file, { startMs: x, durationMs: len }, v.videoSceneThreshold, read),
      readSceneCuts(donor.file, { startMs: from, durationMs: x + len - expected + VIDEO_SEARCH_MS - from }, v.videoSceneThreshold, read),
    ]);
    ref.bytes += r.bytesRead ?? 0;
    donor.bytes += d.bytesRead ?? 0;
    const m = matchCuts(r.cuts, d.cuts, expected, frameMs);
    return { positionMs: x, durationMs: len, referenceCuts: r.cuts.length, donorCuts: d.cuts.length, ...m, stretch };
  };

  const blocked = checkpoints.some((c) => outcome(c) === 'contradictory' || outcome(c) === 'unmatched');
  const videoCheck = options.videoCheck ?? 'off';
  if (blocked && videoCheck === 'off') return result({ anchorOffsetMs: S, boundaries, checkpoints });

  // 3b. Spostamento del video (§4.10): solo dove l'audio si contraddice.
  let video: VideoMeasure | null = null;
  if (blocked && videoCheck !== 'off') {
    // Una finestra per tratto dell'audio (dalla 0.40, TehMaat/dyadrr#66): il
    // video deve restare fermo in ogni gradino. I tagli del donatore si
    // cercano vicino allo spostamento del tratto; per i punti senza
    // corrispondenza, vicino a quello dell'ancora. Si leggono tutti i tratti,
    // ma solo quelli che bloccano devono avere una finestra valida (#93).
    const stretches = videoStretches(
      checkpoints.flatMap((c) => {
        const peak = checkpointPeak(c, S, frameMs, cal);
        if (peak === 'inconclusive') return [];
        const o = outcome(c);
        return [{
          positionMs: c.positionMs,
          offsetMs: peak === 'unmatched' ? null : peak.match.offsetMs,
          blocking: o === 'contradictory' || o === 'unmatched',
        }];
      }),
      tol,
    );
    const windows: VideoWindow[] = [];
    const valid = (w: VideoWindow) => w.offsetMs !== null && w.matched >= v.videoMinCuts;
    const total = () => Math.max(stretches.length, windows.length);
    progress('video', 0, total());
    for (const [i, stretch] of stretches.entries()) {
      // Una finestra con pochi tagli si riprova una volta su un altro punto del tratto.
      for (const x of stretchWindowPositions(stretch, Lc, boundaries, cal)) {
        const w = await readVideoWindow(x, stretch.audioOffsetMs ?? S, i);
        windows.push(w);
        progress('video', windows.length, total());
        if (valid(w)) break;
      }
    }
    // Il buco massimo (§4.10): a metà del tratto più lungo senza una finestra
    // valida, finché supera `videoMaxGapMs`; un buco in cui la finestra in più
    // non è valida non si riprova.
    const triedGaps = new Set<string>();
    for (let gap = videoGap(windows, boundaries, cal); gap !== null; gap = videoGap(windows, boundaries, cal)) {
      const key = `${gap.fromMs}-${gap.toMs}`;
      if (triedGaps.has(key)) break;
      triedGaps.add(key);
      const x = Math.round(clamp((gap.fromMs + gap.toMs - v.videoWindowMs) / 2, boundaries.startMs, boundaries.endMs - v.videoWindowMs));
      windows.push(await readVideoWindow(x, S));
      progress('video', windows.length, total());
    }
    windows.sort((a, b) => a.positionMs - b.positionMs);
    video = videoResult(videoCheck, windows, stretches, boundaries, ref.file.video.fps, cal);
    if (videoCheck !== 'merge' || video.result !== 'constant') {
      return result({ anchorOffsetMs: S, boundaries, checkpoints, video });
    }
  }

  // 4. Oltre i confini (§4.6): il riferimento prima del confine iniziale e dopo
  // quello finale, cercato nel donatore a qualsiasi spostamento.
  const edgeProbes: EdgeProbe[] = [];
  const probeEnds: number[] = [];
  progress('edge-probes', 0, null);
  for (const side of ['start', 'end'] as const) {
    if (early.applied[side]) continue;
    const outside = side === 'start' ? startMs - refSpan.start : refSpan.end - endMs;
    if (outside < EDGE_WINDOW_MS) continue;
    const len = Math.min(Lc, outside);
    const count = Math.max(1, Math.min(EDGE_PROBES, Math.floor(outside / len)));
    const spacing = count > 1 ? (outside - len) / (count - 1) : 0;
    for (let j = 0; j < count; j++) {
      // La prima ricerca è quella accanto al confine.
      const x = side === 'start' ? startMs - len - j * spacing : endMs + j * spacing;
      const windows = await ref.read([refSignal], x, x + len);
      if (!windows) continue;
      const w = windows[0]!;
      edgeProbes.push({ side, positionMs: round3(w.startMs), match: await wideSearch(w) });
      probeEnds.push(w.startMs + durationOf(w));
      progress('edge-probes', edgeProbes.length, null);
    }
  }

  // Con `merge` e il video costante (qui `video` c'è solo così), le prove
  // dell'audio si confrontano con lo spostamento del video e la sua fascia
  // (§9.6), e dove l'audio non basta il confine si cerca con il video (§4.6,
  // dalla 0.39, TehMaat/dyadrr#67).
  const videoS = video?.result === 'constant' ? video.offsetMs : null;
  const extended = extendToProbes(
    { startMs, endMs },
    edgeProbes.map((probe, i) => ({ ...probe, endMs: probeEnds[i]! })),
    videoS ?? S,
    cal,
    videoS === null ? v.toleranceMs : v.videoAudioBandMs,
  );
  let { startMs: finalStart, endMs: finalEnd } = extended;
  if (video && videoS !== null) {
    // Fin dove ci sono i due video e le tracce della coppia, come per la
    // ricerca dei confini con l'audio.
    const limits = {
      start: Math.max(lo0, 0, videoS),
      end: Math.min(hi0, ref.file.video.durationMs, donor.file.video.durationMs + videoS),
    };
    const len = v.videoWindowMs;
    for (const side of ['start', 'end'] as const) {
      if (early.applied[side]) continue;
      const r = await extendWithVideo(
        side,
        side === 'start' ? finalStart : finalEnd,
        limits[side],
        len,
        async (x) => {
          const w = await readVideoWindow(x, videoS);
          progress('edge-probes', edgeProbes.length + video.edges.length + 1, null);
          return w;
        },
        videoS,
        frameMs,
        cal,
      );
      video.edges.push(...r.windows);
      if (side === 'start') finalStart = Math.min(finalStart, r.boundaryMs);
      else finalEnd = Math.max(finalEnd, r.boundaryMs);
    }
  }

  // Il riferimento muto oltre il confine (§5, dalla 0.30.0): ogni finestra
  // breve sotto SILENT_BEYOND_DBFS, sul centrale e su L+R.
  const silentSignals: TrackSignal[] = [
    ...(hasCenter(pair.reference) ? [{ track: pair.reference, mix: 'center' as const }] : []),
    { track: pair.reference, mix: 'leftRight' as const },
  ];
  const silentBetween = async (fromMs: number, toMs: number): Promise<boolean> => {
    // Sotto i 100 ms non c'è niente da tagliare, e l'ultimo frammento
    // dell'audio può non decodificarsi (il confine verificato fino alla fine, #87).
    if (toMs - fromMs < 100) return false;
    const windows = await ref.read(silentSignals, fromMs, toMs);
    if (!windows) return false;
    return windows.every((w) => {
      for (let t = w.startMs; t < w.startMs + durationOf(w); t += EDGE_WINDOW_MS) {
        if (energy(slice(w, t, t + EDGE_WINDOW_MS)) >= SILENT_BEYOND_DBFS) return false;
      }
      return true;
    });
  };
  // Un confine dato oltre quello della ricerca ma dentro quello spostato
  // ferma lo spostamento (§4.6, dalla 0.36.0).
  const moved = { startMs: finalStart, endMs: finalEnd };
  const late = restrictBounds({ startMs: finalStart, endMs: finalEnd }, given, early.applied);
  finalStart = late.startMs;
  finalEnd = late.endMs;
  const applied: Sides = { start: early.applied.start || late.applied.start, end: early.applied.end || late.applied.end };

  // 5. Controllo di trasferimento (§4.7): nel donatore, italiano contro lingua
  // di misura, al centro di intervalli uguali del materiale in comune.
  const italian = mainItalianTrack(donor.file.audio);
  if (italian === null) throw new DyadrrError('INTERNAL', 'the donor has no Italian audio track');
  const transferAt = transferPositions(finalStart, finalEnd, Lc).map((x) => x - S);
  progress('transfer', 0, transferAt.length);
  const candidates = transferCandidates(measureTracks(donor.file.audio, measureLanguage), italian, pair.donor.id);
  const perTrack = (await transferProbesIn(donor, candidates, italian, transferAt, cal))
    .map((probes) => probes.map((probe) => ({ ...probe, positionMs: round3(probe.positionMs + S) })));
  const best = bestTransfer(candidates, perTrack, cal);
  progress('transfer', transferAt.length, transferAt.length);

  // 6. Titoli di coda (§4.11, dalla 0.41), su ogni coppia che arriva fin qui.
  let creditSteps = 0;
  progress('credits', 0, CREDITS_STEPS);
  const credits = await measureCredits(ref.file, donor.file, S, pair.reference, cal, {
    tools,
    signal: options.signal,
    startMs: options.creditsStartMs ?? null,
    onStep: () => progress('credits', ++creditSteps, CREDITS_STEPS),
  });
  ref.bytes += credits.bytesRead.reference;
  donor.bytes += credits.bytesRead.donor;

  // Le prove a un altro spostamento oltre i confini: fermano la verifica dei
  // titoli e i confini dati oltre quelli misurati (§4.6, dalla 0.37.0).
  const Sx = videoS ?? S;
  const band = videoS === null ? v.toleranceMs : v.videoAudioBandMs;
  const elsewhereAt = (offsetMs: number) => (videoS !== null ? Math.abs(offsetMs - Sx) > band : Math.abs(offsetMs - Sx) >= frameMs);
  const evidence: ElsewhereEvidence[] = [
    ...edgeProbes.flatMap((probe, i) => isConfident(probe.match, cal) && elsewhereAt(probe.match!.offsetMs)
      ? [{ side: probe.side, positionMs: probe.positionMs, endMs: probeEnds[i]!, offsetMs: probe.match!.offsetMs, what: 'the film' }]
      : []),
    ...(video?.edges ?? []).filter((w) => w.verdict === 'elsewhere')
      .map((w) => ({ side: w.side, positionMs: w.positionMs, endMs: w.positionMs + w.durationMs, offsetMs: w.offsetMs!, what: 'the video' })),
  ];

  // 6b. Verifica dei titoli (§4.6, dalla 0.37.0, TehMaat/dyadrr#87): con il
  // confine finale vicino ai titoli, il tratto fino alla fine del film si
  // confronta con la musica e, se non basta, con le immagini.
  const filmEnd = Math.min(hi0, ref.file.video.durationMs, donor.file.video.durationMs + Sx);
  const creditsStart = credits.startMs;
  let creditsCheck: CreditsCheck | null = null;
  if (
    !applied.end && creditsStart !== null && filmEnd - finalEnd >= EDGE_WINDOW_MS &&
    finalEnd >= creditsStart - v.endingToleranceMs &&
    !evidence.some((e) => e.side === 'end' && e.endMs > finalEnd)
  ) {
    const music: Mix = hasLeftRight(pair.reference) && hasLeftRight(pair.donor) ? 'leftRight' : pair.mix;
    const imageRead = { tools, signal: options.signal };
    creditsCheck = await checkCredits({
      fromMs: finalEnd,
      toMs: filmEnd,
      S: Sx,
      bandMs: band,
      audioWindowMs: Lc,
      audio: async (x, len) => {
        const r = await localCheckOn({ track: pair.reference, mix: music }, { track: pair.donor, mix: music }, Sx, x, len);
        if (!r) return null;
        return {
          positionMs: round3(r.needle.startMs),
          durationMs: round3(durationOf(r.needle)),
          energyDbfs: r.energyDbfs,
          match: r.local,
          result: audioProbeResult(r.local, r.energyDbfs, Sx, band, cal, isConfident),
        };
      },
      image: async (x, len) => {
        const from = Math.max(0, x - Sx - CREDITS_IMAGE_SEARCH_MS);
        const [r, d] = await Promise.all([
          readGrayFrames(ref.file, { startMs: x, durationMs: len }, imageRead),
          readGrayFrames(donor.file, { startMs: from, durationMs: x + len - Sx + CREDITS_IMAGE_SEARCH_MS - from }, imageRead),
        ]);
        ref.bytes += r.bytesRead ?? 0;
        donor.bytes += d.bytesRead ?? 0;
        return { positionMs: round3(x), durationMs: len, ...compareFrames(r, d, Sx, frameMs, cal) };
      },
      onProbe: () => progress('credits', ++creditSteps, null),
    });
    if (creditsCheck.endMs !== null && creditsCheck.endMs > finalEnd) finalEnd = Math.round(creditsCheck.endMs);
    for (const probe of [...creditsCheck.audio.probes, ...(creditsCheck.image?.probes ?? [])]) {
      const offsetMs = 'match' in probe ? probe.match?.offsetMs ?? null : probe.offsetMs;
      if (probe.result !== 'elsewhere' || offsetMs === null) continue;
      evidence.push({
        side: 'end',
        positionMs: probe.positionMs,
        endMs: probe.positionMs + probe.durationMs,
        offsetMs,
        what: 'match' in probe ? 'the end credits music' : 'the end credits pictures',
      });
    }
  }

  // I confini misurati, senza le opzioni (dalla 0.36.0): fin dove si è cercato
  // su un lato ristretto prima dei punti, altrimenti quelli spostati.
  const measured = {
    startMs: early.applied.start ? foundStartMs : moved.startMs,
    endMs: early.applied.end ? foundEndMs : late.applied.end ? moved.endMs : finalEnd,
  };
  // 6c. Un confine dato oltre quello misurato (§4.6, dalla 0.37.0): il film in
  // comune arriva fin lì, se in mezzo nessuna prova dice altro.
  const hand = extendToGiven(
    { startMs: finalStart, endMs: finalEnd },
    given,
    applied,
    { startMs: Math.max(lo0, 0, Sx), endMs: filmEnd },
    evidence,
  );
  finalStart = hand.startMs;
  finalEnd = hand.endMs;
  boundaries = {
    startMs: finalStart,
    endMs: finalEnd,
    searched: { startMs, endMs },
    given,
    manual: {
      start: applied.start || hand.beyond.start?.outcome === 'extended',
      end: applied.end || hand.beyond.end?.outcome === 'extended',
    },
    beyondGiven: hand.beyond,
    measured,
    silentBeyond: {
      start: await silentBetween(refSpan.start, finalStart),
      end: await silentBetween(finalEnd, refSpan.end),
    },
  };

  return result({
    credits,
    creditsCheck,
    anchorOffsetMs: S,
    boundaries,
    checkpoints,
    video,
    edgeProbes,
    transfer: {
      measureTrackId: candidates[best]!.id,
      italianTrackId: italian.id,
      sameFormat: sameFormat(candidates[best]!, italian),
      probes: perTrack[best]!,
      candidates: candidates.map((t, i) => {
        const r = transferResult(perTrack[i]!, cal);
        return { trackId: t.id, offsetMs: r.offsetMs, confident: r.confident };
      }),
    },
  });
}

/**
 * Posizioni del controllo di trasferimento (§4.7): l'inizio di una finestra
 * lunga `windowMs` al centro di ognuno di `TRANSFER_PROBES` intervalli uguali
 * tra `fromMs` e `toMs`.
 */
export function transferPositions(fromMs: number, toMs: number, windowMs: number): number[] {
  return Array.from({ length: TRANSFER_PROBES }, (_, i) =>
    clamp(fromMs + ((i + 0.5) * (toMs - fromMs)) / TRANSFER_PROBES - windowMs / 2, fromMs, toMs - windowMs));
}

/**
 * Le tracce della lingua di misura da provare nel controllo di trasferimento
 * (§4.7), in ordine di preferenza: lo stesso codec dell'italiano, poi la stessa
 * classe (con o senza perdite), poi la traccia `preferredId` (quella della
 * misura), poi l'ordine del file. Tracce di codec diversi possono essere
 * sfasate tra loro di qualche decina di ms anche nello stesso disco.
 */
export function transferCandidates<T extends Pick<InputTrack, 'id' | 'codec' | 'codecId'>>(
  tracks: readonly T[],
  italian: Pick<InputTrack, 'codec' | 'codecId'>,
  preferredId: number,
): T[] {
  const codec = (t: Pick<InputTrack, 'codec' | 'codecId'>) => t.codecId ?? t.codec;
  const score = (t: T) => (codec(t) === codec(italian) ? 4 : 0) + (isLossless(t) === isLossless(italian) ? 2 : 0) +
    (t.id === preferredId ? 1 : 0);
  return tracks.map((t, i) => ({ t, i })).sort((a, b) => score(b.t) - score(a.t) || a.i - b.i).map((x) => x.t);
}

/** La traccia che il controllo di trasferimento usa: più picchi sicuri, poi l'ordine di preferenza. */
export function bestTransfer(candidates: readonly unknown[], tried: readonly (readonly TransferProbe[])[], cal: Calibration): number {
  let best = 0;
  candidates.forEach((_, i) => {
    if (transferResult(tried[i]!, cal).confident > transferResult(tried[best]!, cal).confident) best = i;
  });
  return best;
}

/**
 * Il controllo di trasferimento in un file (§4.7): in ogni posizione, la
 * finestra di ogni traccia della lingua di misura cercata nell'italiano vicino
 * allo spostamento zero (±1 s), sui canali non centrali, in una sola lettura.
 * Lo spostamento è come S: posizione nella lingua di misura − posizione
 * nell'italiano. Posizioni sulla linea del tempo del file; un elenco di punti
 * per traccia.
 */
async function transferProbesIn(
  side: Side,
  measures: readonly InputTrack[],
  italian: InputTrack,
  positions: readonly number[],
  cal: Calibration,
): Promise<MeasuredTransferProbe[][]> {
  const len = cal.values.checkpointWindowMs;
  const mixes = measures.map((m) => transferMix(m, italian));
  const signals = [...new Map(measures.flatMap((m, i): TrackSignal[] => [
    { track: m, mix: mixes[i]! }, { track: italian, mix: mixes[i]! },
    ...(mixes[i] === 'side' ? [{ track: m, mix: 'leftRight' as Mix }, { track: italian, mix: 'leftRight' as Mix }] : []),
  ]).map((x) => [key(x), x])).values()];
  const probes: MeasuredTransferProbe[][] = measures.map(() => []);
  for (const x of positions) {
    const w = await side.read(signals, x - LOCAL_SEARCH_MS, x + len + LOCAL_SEARCH_MS);
    measures.forEach((m, i) => {
      const mix = mixes[i]!;
      if (!w) {
        probes[i]!.push({ positionMs: round3(x), match: null, mix });
        return;
      }
      const at = (track: InputTrack, which: Mix) => w[signals.findIndex((sg) => key(sg) === key({ track, mix: which }))]!;
      let used = mix;
      let needle = slice(at(m, mix), x, x + len);
      let hay = at(italian, mix);
      // (L − R)/2 è muto se la traccia è un mono su due canali: si torna a L+R.
      if (mix === 'side' && energy(needle) < cal.values.silenceDbfs) {
        used = 'leftRight';
        needle = slice(at(m, 'leftRight'), x, x + len);
        hay = at(italian, 'leftRight');
      }
      probes[i]!.push({ positionMs: round3(needle.startMs), match: search([needle], hay, cal)[0]!, mix: used });
    });
  }
  return probes;
}

/**
 * Il controllo di trasferimento nel file finale (§9.5): le tracce della lingua
 * di misura del riferimento contro l'italiano principale, che lì devono
 * correlare a spostamento circa zero. Posizioni sulla linea del tempo del
 * file; un elenco di punti per traccia, nell'ordine di `measureTrackIds`.
 *
 * Errori: quelli della lettura delle finestre (`INPUT_UNREADABLE`,
 * `INPUT_BUSY`, `TOOL_MISSING`).
 */
export async function measureTransfer(
  file: InputFile,
  measureTrackIds: readonly number[],
  italianTrackId: number,
  positions: readonly number[],
  cal: Calibration,
  options: MeasureOptions = {},
): Promise<{ probes: MeasuredTransferProbe[][]; bytesRead: number }> {
  const side = new Side(file, options.tools ?? DEFAULT_TOOLS, options.signal);
  const track = (id: number) => {
    const t = file.audio.find((x) => x.id === id);
    if (!t) throw new DyadrrError('INTERNAL', `${file.path}: no audio track with ID ${id}`);
    return t;
  };
  const probes = await transferProbesIn(side, measureTrackIds.map(track), track(italianTrackId), positions, cal);
  return { probes, bytesRead: side.bytes };
}

/**
 * Il film ancora a S oltre il confine (§4.6, dalla 0.30.0, TehMaat/dyadrr#27):
 * le prove con un picco sicuro entro la tolleranza da S, una dopo l'altra a
 * partire da quella accanto al confine (l'ordine in cui si fanno), spostano il
 * confine fino alla fine della loro finestra. La prima prova che non lo è
 * ferma lo spostamento: oltre, il film non è verificato.
 */
export function extendToProbes(
  boundaries: { startMs: number; endMs: number },
  probes: readonly (EdgeProbe & { endMs: number })[],
  S: number,
  cal: Calibration,
  withinMs = cal.values.toleranceMs,
): { startMs: number; endMs: number } {
  let { startMs, endMs } = boundaries;
  for (const side of ['start', 'end'] as const) {
    for (const p of probes.filter((x) => x.side === side)) {
      if (!isConfident(p.match, cal) || Math.abs(p.match!.offsetMs - S) > withinMs) break;
      if (side === 'start') startMs = Math.min(startMs, Math.round(p.positionMs));
      else endMs = Math.max(endMs, Math.round(p.endMs));
    }
  }
  return { startMs, endMs };
}

/** Le misure nella forma che la decisione si aspetta; quelle non fatte restano assenti. */
export function decisionMeasures(m: Measurement): Omit<DecisionInput, 'files' | 'originalLanguage'> {
  return {
    anchors: m.anchors,
    speedRatio: m.speedRatio,
    ...(m.checkpoints ? { checkpoints: m.checkpoints } : {}),
    ...(m.boundaries && m.edgeProbes ? { commonMaterial: { ...m.boundaries, probes: m.edgeProbes } } : {}),
    ...(m.creditsCheck ? { creditsCheck: m.creditsCheck } : {}),
    ...(m.transfer ? { transfer: m.transfer.probes, transferSameFormat: m.transfer.sameFormat } : {}),
    mainPair: m.mainPair,
    video: m.video,
    ...(m.credits
      ? {
        credits: {
          startMs: m.credits.startMs,
          filmStartMs: m.credits.filmStartMs,
          origin: m.credits.origin,
          measuredStartMs: m.credits.measuredStartMs,
        },
      }
      : {}),
  };
}

/**
 * La fine dell'italiano nel piano per il controllo del finale (§9.7): quella
 * del piano o, se dipende da una scelta in sospeso (`--edge-mismatch`,
 * `--tail`), quella di ogni valore.
 */
export function endingInput(credits: CreditsMeasure | null, plan: Plan): EndingInput {
  const alternatives = plan.italian.endMs !== null ? [] : plan.choices
    .filter((c) => plan.pending.includes(c.name) && (c.name === 'edgeMismatch' || c.name === 'tail'))
    .flatMap((c) => c.effects.map((e) => ({ choice: CHOICES[c.name].option, value: e.value, italianEndMs: e.italianEndMs })));
  return { creditsStartMs: credits?.startMs ?? null, italianEndMs: plan.italian.endMs, alternatives };
}

export interface PairAnalysis {
  report: DecisionReport;
  /** `null` se un controllo strutturale ha già deciso: niente da misurare. */
  measurement: Measurement | null;
  /** Piano di inizio e fine (`plan.ts`), per una coppia idonea o rifiutata dal controllo del finale. */
  plan: Plan | null;
  /** Il controllo del finale (§9.7, dalla 0.41), dopo il piano; `null` se non si è arrivati al piano. */
  ending: EndingReport | null;
}

export interface AnalyzeOptions extends MeasureOptions {
  /** Scelte indicate da opzione o variabile d'ambiente; quelle che mancano restano in sospeso. */
  choices?: GivenChoices;
  /** Tracce scelte una per una nel merge (§8.1): si controllano prima di misurare, e il piano è quello dell'italiano scelto. */
  selection?: TrackSelection;
}

/**
 * Analisi di una coppia: controlli strutturali, misura se servono, decisione
 * e, per una coppia idonea, il piano. Senza i controlli strutturali passati
 * non si legge l'audio: un ingresso troncato o un donatore con il video
 * migliore non costano gigabyte di lettura.
 */
export async function analyzePair(
  files: readonly [InputFile, InputFile],
  originalLanguage: string | null,
  cal: Calibration,
  options: AnalyzeOptions = {},
): Promise<PairAnalysis> {
  const structure = checkStructure({ files, originalLanguage }, cal);
  if (structure.decision !== 'eligible') return { report: structure, measurement: null, plan: null, ending: null };
  const roles = structure.roles!;
  // --credits-start, --common-start e --common-end dentro il video del riferimento, prima di leggere gigabyte.
  if (options.creditsStartMs != null) checkCreditsStart(options.creditsStartMs, files[roles.reference]);
  if (options.commonBounds) checkGivenBounds(options.commonBounds, files[roles.reference]);
  if (options.selection) checkSelection(options.selection, files[roles.reference], files[roles.donor]);
  const measurement = await measurePair(files, roles, structure.measureLanguage!.language, cal, options);
  const report = decide({ files, originalLanguage, ...decisionMeasures(measurement) }, cal);
  if (report.decision !== 'eligible') return { report, measurement, plan: null, ending: null };
  // Il piano parte dallo S definitivo, intero, e dai confini del materiale in comune.
  if (!report.offset || !measurement.boundaries) throw new DyadrrError('INTERNAL', 'eligible pair without offset or boundaries');
  options.onProgress?.({ phase: 'plan', done: 0, total: null });
  const plan = await planPair(
    files[roles.reference],
    files[roles.donor],
    report.offset.offsetMs,
    { ...measurement.boundaries, continuesElsewhere: report.commonMaterial?.continuesElsewhere },
    options.choices ?? {},
    cal,
    { ...options, offsetFromVideo: report.offset.source === 'video' },
  );
  // Il controllo del finale (§9.7): dopo il piano, che dice dove si ferma l'italiano.
  const ending = applyEndingCheck(report, endingInput(measurement.credits, plan), cal);
  return { report, measurement, plan, ending };
}
