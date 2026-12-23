import { DyadrrError } from './codes.js';
import calibrationFile from './calibration.json';

// Parametri di taratura (studio §9.2). I valori stanno nel file versionato
// `calibration.json` e non si cambiano a ogni esecuzione; i limiti stanno qui,
// nel codice, e non si cambiano affatto. I limiti non superano mai le regole
// fisse di §9.1 (tolleranza per punto ≤ 30 ms, spostamento massimo ≤ 300 s).

interface Limit {
  min: number;
  max: number;
  integer?: boolean;
}

export const CALIBRATION_LIMITS = {
  /** Tolleranza per punto, in ms. §9.1: mai oltre 30 ms. */
  toleranceMs: { min: 1, max: 30 },
  /** Spostamento massimo S_max, in ms. §9.1: mai oltre 300 s. */
  maxOffsetMs: { min: 1000, max: 300_000 },
  /**
   * Margine oltre S_max dell'intervallo di ricerca ampio, ±(S_max + margine),
   * in ms (§4.4): un picco poco oltre S_max dà `OFFSET_TOO_LARGE` e non `NO_MATCH`.
   */
  searchMarginMs: { min: 1000, max: 120_000 },
  /** θ_ncc: somiglianza minima del picco (§4.4). */
  nccMin: { min: 0.2, max: 0.99 },
  /** θ_rapporto: unicità minima del picco (§4.4). */
  peakRatioMin: { min: 1.05, max: 10 },
  /**
   * θ_debole: somiglianza minima di un picco netto proprio a S perché un
   * punto senza picco sicuro sia non conclusivo (§4.5, punto 3, dalla 0.29.0).
   * Mai sopra θ_ncc.
   */
  weakPeakNccMin: { min: 0.05, max: 0.5 },
  /** Zona di esclusione intorno al picco per l'unicità, in ms per lato (§4.4). */
  exclusionZoneMs: { min: 5, max: 250 },
  /** Ampiezza della fascia sopra θ_ncc in cui scatta `MEASURE_MIX_DIFFERS`. */
  measureMixDiffersBand: { min: 0, max: 0.5 },
  /** Lunghezza del tratto di riferimento di ogni ancora, in ms (§4.4). */
  anchorWindowMs: { min: 10_000, max: 120_000 },
  /** Lunghezza delle finestre dei punti di conferma, dei confini e del trasferimento, in ms (§4.5–4.7). */
  checkpointWindowMs: { min: 2000, max: 60_000 },
  /** Punti di conferma previsti (§4.5). */
  checkpointCount: { min: 10, max: 100, integer: true },
  /** Punti di conferma al massimo, compresi quelli aggiunti nei tratti scoperti (§4.5, punto 7). */
  maxCheckpointCount: { min: 10, max: 200, integer: true },
  /** E_min: sotto questa energia la finestra è non conclusiva (§4.5). */
  silenceDbfs: { min: -90, max: -20 },
  /** Punti coerenti minimi (§9.3). */
  minConsistentCheckpoints: { min: 10, max: 60, integer: true },
  /** Buco massimo tra due punti coerenti consecutivi, in ms (§9.3). */
  maxCheckpointGapMs: { min: 60_000, max: 1_800_000 },
  /** Frazione iniziale e finale del materiale in comune con un punto coerente (§9.3). */
  edgeFraction: { min: 0.02, max: 0.25 },
  /** Copertura minima del video di riferimento (§9.3). */
  minCoverage: { min: 0.5, max: 1 },
  /** Frazione di punti non conclusivi oltre la quale scatta `MANY_INCONCLUSIVE`. */
  manyInconclusiveFraction: { min: 0.01, max: 0.5 },
  /** Un tratto del film senza italiano, all'inizio o alla fine, più lungo di così dà `LONG_GAP_WITHOUT_ITALIAN`, in ms (§5). */
  longGapWithoutItalianMs: { min: 60_000, max: 1_800_000 },
  /**
   * Tolleranza del controllo di trasferimento tra tracce di formati diversi,
   * in ms (§4.7, §9.5, dalla taratura 5): tracce Dolby compresse e senza
   * perdita sono sfasate di 20–30 ms anche nello stesso disco. Solo avvisi.
   */
  transferCrossFormatToleranceMs: { min: 10, max: 100 },
  /** Livello dell'italiano subito dopo il taglio iniziale oltre il quale scatta `ABRUPT_START`, in dBFS (§5). */
  abruptStartDbfs: { min: -70, max: -10 },
  /**
   * Una traccia di sottotitoli con meno blocchi di questa frazione di quelli
   * della traccia più grande nella stessa lingua è forced (§7). Il massimo
   * resta sotto la metà: una traccia con metà dei blocchi non è "solo forzati".
   */
  forcedSubsFraction: { min: 0.01, max: 0.5 },
  /** Margine di bitrate per `VIDEO_QUALITY_UNCERTAIN` (§3.2). */
  bitrateMargin: { min: 0.05, max: 1 },
  /**
   * Differenza relativa massima tra i framerate (§9.2). Il massimo resta sotto
   * 1e-3, la differenza tra 24 e 23,976: altrimenti passerebbero per uguali.
   */
  fpsRelativeTolerance: { min: 1e-6, max: 5e-4 },
  /** Tolleranza del controllo di integrità, per il file e per le tracce, in ms (§4.8). */
  integrityToleranceMs: { min: 50, max: 5000 },
  /** Un ingresso modificato da meno di così è ancora in scrittura (`INPUT_BUSY`, §10), in ms. */
  inputBusyMs: { min: 5000, max: 600_000 },
  /** Soglia del punteggio di scena di ffmpeg oltre cui un fotogramma è un taglio (§4.10). */
  videoSceneThreshold: { min: 0.02, max: 0.5 },
  /** Lunghezza delle finestre del video nel riferimento, in ms (§4.10). */
  videoWindowMs: { min: 10_000, max: 300_000 },
  /** Tagli accoppiati minimi perché una finestra del video sia valida (§4.10). */
  videoMinCuts: { min: 2, max: 20, integer: true },
  /** Tratto massimo del materiale in comune senza una finestra valida del video, in ms (§4.10). */
  videoMaxGapMs: { min: 300_000, max: 3_600_000 },
  /**
   * Scarto massimo dei punti con un picco sicuro dallo spostamento del video
   * perché il merge lo segua (`--video-check merge`, §9.6), in ms.
   */
  videoAudioBandMs: { min: 50, max: 1000 },
  /** Titoli di coda (§4.11, dalla taratura 9): due segnali concordano se distano al più tanto, in ms. */
  creditsAgreementMs: { min: 10_000, max: 300_000 },
  /** Durata massima dei titoli di coda, in ms (§4.11): oltre, il riconoscimento non vale. */
  creditsMaxMs: { min: 300_000, max: 1_800_000 },
  /** Durata massima dei titoli di coda come frazione del film (§4.11); vale la minore delle due. */
  creditsMaxFraction: { min: 0.05, max: 0.3 },
  /** Un campione dell'audio è dialogo se il centrale sta sopra L+R meno così, in dB (§4.11). */
  creditsCenterDb: { min: -30, max: 0 },
  /** Un fotogramma è scuro se la luminosità media (0–255) non supera questa (§4.11). */
  creditsDarkLuma: { min: 16, max: 100 },
  /** Punteggio di scena tra due fotogrammi chiave oltre cui c'è un taglio, nei titoli (§4.11). */
  creditsSceneThreshold: { min: 0.05, max: 0.9 },
  /** Tagli al minuto al massimo nel tratto dei titoli (§4.11). */
  creditsMaxCutsPerMin: { min: 0, max: 20 },
  /** L'italiano può fermarsi al più tanto prima dei titoli (§9.7), in ms. */
  endingToleranceMs: { min: 0, max: 600_000 },
  /**
   * Verifica dei titoli con le immagini (§4.6, dalla taratura 10): somiglianza
   * (NCC dei fotogrammi in grigi) minima del picco allo spostamento migliore.
   */
  creditsImageNccMin: { min: 0.3, max: 0.99 },
  /** Di quanto la somiglianza deve calare ad almeno 1 s dal picco (§4.6, dalla taratura 10). */
  creditsImageMargin: { min: 0.01, max: 0.5 },
  /**
   * Spiegazioni (§12.1, dalla taratura 11): uno sfasamento tra voce e labbra
   * sotto questo non si nota, in ms. Solo le parole delle spiegazioni.
   */
  lipSyncUnnoticedMs: { min: 10, max: 200 },
  /** Oltre questo lo sfasamento si nota (§12.1); in mezzo lo nota chi guarda le labbra, in ms. */
  lipSyncNoticedMs: { min: 20, max: 500 },
  /** Un salto dello spostamento da qui in su è una scena in più o in meno, sotto è uno scivolamento (§12.1), in ms. */
  sceneJumpMs: { min: 200, max: 10_000 },
  /**
   * Dolby Vision (studio sul Dolby Vision, §5 e §8, dalla taratura 12):
   * finestre del video lette per l'allineamento. La loro durata, la soglia dei
   * tagli e i tagli minimi sono quelli del controllo del video (`video*`).
   */
  doviWindows: { min: 2, max: 30, integer: true },
  /** Finestre che devono dare uno spostamento sicuro. Mai più di `doviWindows`. */
  doviMinWindows: { min: 1, max: 30, integer: true },
  /** Una finestra è sicura se i tagli allo spostamento migliore sono almeno così tante volte quelli al secondo. */
  doviMatchRatioMin: { min: 1.2, max: 10 },
  /** Differenza massima tra i due file all'inizio e alla fine, in ms: oltre, il montaggio può essere un altro. */
  doviMaxEdgeMs: { min: 0, max: 120_000 },
  /** Bande nere uguali se differiscono al più di questa frazione del lato (e comunque di 4 pixel). */
  doviBarsFraction: { min: 0.001, max: 0.05 },
  /** Scarto mediano tra la luminosità dichiarata e quella misurata oltre cui scatta `DOVI_MASTER_DIFFERS`, in unità PQ su 4095. */
  doviLumaMaxDifference: { min: 20, max: 1000 },
  /** Correlazione tra le due sotto cui scatta `DOVI_MASTER_DIFFERS`. */
  doviLumaMinCorrelation: { min: 0, max: 0.99 },
} as const satisfies Record<string, Limit>;

export type CalibrationName = keyof typeof CALIBRATION_LIMITS;
export const CALIBRATION_NAMES = Object.keys(CALIBRATION_LIMITS) as CalibrationName[];

export interface Calibration {
  /** Versione del file di taratura, registrata nel report. */
  version: number;
  values: Readonly<Record<CalibrationName, number>>;
  /** Parametri con un valore provvisorio, ancora da tarare in fase 1. */
  provisional: readonly CalibrationName[];
}

const bad = (message: string) => new DyadrrError('BAD_ARGUMENTS', `calibration: ${message}`);

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Valida un file di taratura. Un parametro mancante, sconosciuto o fuori dai
 * limiti è `BAD_ARGUMENTS` (§9.2): un valore fuori dai limiti è un errore di
 * utilizzo, non una taratura.
 */
export function parseCalibration(raw: unknown): Calibration {
  if (!isObject(raw) || !isObject(raw.values)) throw bad('expected { version, values, provisional }');
  const { version, values, provisional } = raw;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    throw bad('version must be a positive integer');
  }

  for (const key of Object.keys(values)) {
    if (!(CALIBRATION_NAMES as string[]).includes(key)) throw bad(`unknown parameter "${key}"`);
  }
  const parsed = {} as Record<CalibrationName, number>;
  for (const name of CALIBRATION_NAMES) {
    const value = values[name];
    const limit: Limit = CALIBRATION_LIMITS[name];
    if (typeof value !== 'number' || !Number.isFinite(value)) throw bad(`${name} is missing or not a number`);
    if (value < limit.min || value > limit.max) {
      throw bad(`${name} = ${value} is outside its limits [${limit.min}, ${limit.max}]`);
    }
    if (limit.integer && !Number.isInteger(value)) throw bad(`${name} must be an integer`);
    parsed[name] = value;
  }

  // Limiti che legano due parametri.
  if (parsed.maxCheckpointCount < parsed.checkpointCount) {
    throw bad(`maxCheckpointCount = ${parsed.maxCheckpointCount} is below checkpointCount = ${parsed.checkpointCount}`);
  }
  if (parsed.minConsistentCheckpoints > parsed.maxCheckpointCount) {
    throw bad(
      `minConsistentCheckpoints = ${parsed.minConsistentCheckpoints} is above maxCheckpointCount = ${parsed.maxCheckpointCount}: no pair could pass`,
    );
  }

  if (parsed.lipSyncUnnoticedMs >= parsed.lipSyncNoticedMs) {
    throw bad(`lipSyncUnnoticedMs = ${parsed.lipSyncUnnoticedMs} is not below lipSyncNoticedMs = ${parsed.lipSyncNoticedMs}`);
  }

  if (parsed.doviMinWindows > parsed.doviWindows) {
    throw bad(`doviMinWindows = ${parsed.doviMinWindows} is above doviWindows = ${parsed.doviWindows}: no pair could pass`);
  }

  if (parsed.weakPeakNccMin > parsed.nccMin) {
    throw bad(`weakPeakNccMin = ${parsed.weakPeakNccMin} is above nccMin = ${parsed.nccMin}`);
  }

  if (!Array.isArray(provisional)) throw bad('provisional must be a list of parameters');
  for (const name of provisional) {
    if (!(CALIBRATION_NAMES as unknown[]).includes(name)) throw bad(`unknown provisional parameter "${String(name)}"`);
  }

  return { version, values: parsed, provisional: provisional as CalibrationName[] };
}

/** La taratura versionata con Dyadrr. */
export function loadCalibration(): Calibration {
  return parseCalibration(calibrationFile);
}
