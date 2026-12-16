import type { Calibration } from './calibration.js';
import {
  DyadrrError,
  REFUSAL_CODES,
  type Decision,
  type ErrorCode,
  type RefusalCode,
  type WarningCode,
} from './codes.js';
import {
  chooseMeasureLanguage,
  isItalian,
  trackLanguage,
  type MeasureLanguageChoice,
  type TrackLanguageFields,
} from './languages.js';
import type { GivenBeyond } from './bounds.js';
import type { CreditsCheck } from './credits-check.js';
import { uncoveredStretchIndexes, uncoveredStretches, videoChange, type VideoMeasure } from './video.js';
import * as explain from './explain.js';
import type { Explanation } from './explain.js';

// Decisione (studio §9, test 1e): una funzione pura dalle misure e dalla
// taratura al giudizio sulla coppia. Non legge file e non lancia programmi:
// chi misura le passa i numeri, e i test le passano serie sintetiche.
//
// I controlli si valutano nell'ordine di §9.4 e il primo che fallisce in modo
// bloccante ferma tutto: i successivi risultano `skipped`.

// ---------------------------------------------------------------- ingressi

/** Livelli HDR di §3.2: SDR < HLG ≈ HDR10 < HDR10+ ≈ Dolby Vision. */
export type HdrFormat = 'SDR' | 'HLG' | 'HDR10' | 'HDR10+' | 'DV';
const HDR_LEVEL: Readonly<Record<HdrFormat, number>> = { SDR: 0, HLG: 1, HDR10: 1, 'HDR10+': 2, DV: 2 };

export interface VideoFacts {
  width: number;
  height: number;
  hdr: HdrFormat;
  codec: string;
  /** Bit al secondo dai tag statistici; `null` se mancano. */
  bitrate: number | null;
  fps: number;
  durationMs: number;
}

/** Un file in ingresso, nell'ordine in cui è stato passato. */
export interface FileFacts {
  audio: readonly TrackLanguageFields[];
  video: VideoFacts;
  /** Esito del controllo di integrità (§4.8). */
  truncated: boolean;
}

/** Un picco di correlazione: spostamento S (decimale) e confidenza (§4.4). */
export interface Match {
  offsetMs: number;
  ncc: number;
  ratio: number;
}

export interface AnchorMeasure extends Match {
  /** Posizione del tratto nel riferimento. */
  positionMs: number;
}

export interface CheckpointMeasure {
  /** Posizione reale nel riferimento, dopo l'eventuale spostamento sul contenuto. */
  positionMs: number;
  /** Energia della finestra del donatore. */
  energyDbfs: number;
  /** Picco migliore vicino allo spostamento delle ancore. */
  local: Match | null;
  /** Picco migliore su tutto l'intervallo di ricerca, se la ricerca locale non ha trovato niente. */
  wide: Match | null;
  /** Punto aggiunto nei tratti scoperti (§4.5, punto 7). */
  added: boolean;
  /**
   * Seconda prova sulle altre coppie di tracce (§4.5, punto 3, dalla 0.24.0),
   * nell'ordine in cui si sono provate; vuota o assente se non è servita.
   */
  alternates?: readonly AlternateMeasure[];
}

/** Una coppia di tracce, per ID di mkvmerge e segnale (§4.2). */
export interface PairIds {
  referenceTrackId: number;
  donorTrackId: number;
  mix: 'center' | 'leftRight' | 'side';
}

/** Un punto di conferma riprovato su un'altra coppia di tracce (§4.5, punto 3). */
export interface AlternateMeasure extends PairIds {
  /** Spostamento della coppia sull'ancora accettata: la ricerca vicina è intorno a questo. */
  anchorOffsetMs: number;
  /** Picco migliore entro ±1 s da `anchorOffsetMs`; `null` se nel donatore è muto o non c'è audio. */
  match: Match | null;
}

/** Ricerca prima del confine iniziale o oltre quello finale (§4.6). */
export interface EdgeProbe {
  side: 'start' | 'end';
  positionMs: number;
  match: Match | null;
}

/** Controllo di trasferimento: italiano contro lingua di misura nel donatore (§4.7). */
export interface TransferProbe {
  positionMs: number;
  match: Match | null;
}

export interface DecisionInput {
  files: readonly [FileFacts, FileFacts];
  /** Valore già validato di `--original-language`. */
  originalLanguage: string | null;
  anchors?: readonly AnchorMeasure[];
  /** Rapporto di velocità trovato dalla diagnosi (§4.4, punto 5), se c'è. */
  speedRatio?: number | null;
  checkpoints?: readonly CheckpointMeasure[];
  commonMaterial?: {
    startMs: number;
    endMs: number;
    probes: readonly EdgeProbe[];
    /** I confini della ricerca, prima che le prove a S li spostassero (dalla 0.30.0); assenti vale come uguali. */
    searched?: { startMs: number; endMs: number };
    /** Lati con il riferimento muto oltre il confine (dalla 0.30.0). */
    silentBeyond?: { start: boolean; end: boolean };
    /** `--common-start` e `--common-end` (dalla 0.36.0); assenti vale come non dati. */
    given?: { startMs: number | null; endMs: number | null };
    /** Lati in cui vale il confine dato (dalla 0.36.0). */
    manual?: { start: boolean; end: boolean };
    /** I confini senza le opzioni (dalla 0.36.0); assenti vale come quelli finali. */
    measured?: { startMs: number; endMs: number };
    /** I confini dati oltre quelli misurati (dalla 0.37.0); assenti vale come nessuno. */
    beyondGiven?: { start: GivenBeyond | null; end: GivenBeyond | null };
  };
  /** Verifica dei titoli con la musica e le immagini (§4.6, dalla 0.37.0); assente o `null` se non fatta. */
  creditsCheck?: CreditsCheck | null;
  transfer?: readonly TransferProbe[];
  /**
   * La traccia del trasferimento ha lo stesso formato dell'italiano; tra
   * formati diversi la tolleranza è `transferCrossFormatToleranceMs` (dalla
   * 0.21, decisione 3). Assente vale come stesso formato.
   */
  transferSameFormat?: boolean;
  /**
   * Le tracce principali (§4.2) sull'ancora accettata, se la coppia scelta è
   * un'altra; `null` o assente se è la stessa.
   */
  mainPair?: { referenceTrackId: number; donorTrackId: number; match: Match | null } | null;
  /** Controllo del video (§4.10), se letto: cambia i messaggi o, in `merge`, lo S. */
  video?: VideoMeasure | null;
  /**
   * Titoli di coda (§4.11, dalla 0.41): l'inizio accettato, o `null` se non
   * riconosciuti, e l'inizio del film. Con i titoli riconosciuti la copertura
   * si calcola sul film senza i titoli (§9.3). Assente vale come non riconosciuti.
   */
  credits?: {
    startMs: number | null;
    filmStartMs: number;
    /** Da dove viene `startMs` (dalla 0.35.0); assente vale come `measured`. */
    origin?: 'measured' | 'option';
    /** L'inizio riconosciuto dai segnali, con `--credits-start`. */
    measuredStartMs?: number | null;
  } | null;
}

// ---------------------------------------------------------------- report

export const CHECK_NAMES = [
  'roles',
  'measure-language',
  'video',
  'framerate',
  'integrity',
  'anchor-match',
  'offset-range',
  'anchor-agreement',
  'drift',
  'contradiction',
  'unmatched',
  'edges',
  'checkpoint-distribution',
  'coverage',
  'transfer',
  'ending',
] as const;
export type CheckName = (typeof CHECK_NAMES)[number];

export interface Check {
  name: CheckName;
  result: 'pass' | 'fail' | 'skipped';
  /** Falso per i controlli che danno solo avvisi. */
  blocking: boolean;
  code?: RefusalCode | ErrorCode | WarningCode;
  measured?: number | string;
  threshold?: number | string;
  detail?: string;
}

export interface Reason {
  code: RefusalCode | ErrorCode;
  message: string;
  /** Che cosa significa per il film (§12.1); solo per i rifiuti. */
  explanation?: Explanation;
}

export interface Warning {
  code: WarningCode;
  message: string;
  value?: number;
  /** Che cosa significa per il film (§12.1). */
  explanation?: Explanation;
}

/**
 * `shifted`: un picco sicuro oltre la tolleranza dallo S dell'ancora accettata,
 * ma a meno di un fotogramma del riferimento (dalla 0.18, studio §9.1): un
 * salto che il video non può dare, solo un avviso. Da un fotogramma in su
 * l'ancora è `disagrees` e il punto `contradictory`.
 */
export type AnchorOutcome = 'accepted' | 'agrees' | 'shifted' | 'disagrees' | 'ambiguous' | 'no-match';
export type CheckpointOutcome = 'consistent' | 'shifted' | 'inconclusive' | 'contradictory' | 'unmatched';

export interface CheckpointReport {
  positionMs: number;
  energyDbfs: number;
  outcome: CheckpointOutcome;
  /** Spostamento del picco usato; `null` se non ce n'è uno sicuro. */
  offsetMs: number | null;
  /** Scarto dallo spostamento delle ancore. */
  deviationMs: number | null;
  ncc: number | null;
  ratio: number | null;
  added: boolean;
  /**
   * La coppia della seconda prova che ha deciso il punto (dalla 0.24.0);
   * `null` se ha deciso la coppia di misura. Spostamento e scarto sono allora
   * riportati sulla scala della coppia di misura (§9.6).
   */
  alternatePair: PairIds | null;
}

export interface Jump {
  /** Ultimo punto prima del salto e primo dopo, nel riferimento. */
  afterMs: number;
  beforeMs: number;
  fromOffsetMs: number;
  toOffsetMs: number;
  amountMs: number;
  frames: number;
}

/** Forma di una contraddizione (§4.5, punto 6). */
export interface ContradictionShape {
  kind: 'single-jump' | 'multiple-jumps' | 'noise';
  jumps: Jump[];
}

export interface DecisionReport {
  decision: Exclude<Decision, 'cancelled'>;
  reasons: Reason[];
  warnings: Warning[];
  checks: Check[];
  /** Indici in `files`. */
  roles: { reference: 0 | 1; donor: 0 | 1 } | null;
  measureLanguage: (MeasureLanguageChoice & { originalLanguage: string | null }) | null;
  anchors: (AnchorMeasure & { outcome: AnchorOutcome })[];
  offset: {
    /** Da dove viene S definitivo: i punti coerenti, o il video (§4.10, §9.6). */
    source: 'audio' | 'video';
    /** S dell'ancora accettata. */
    anchorMs: number;
    /** Mediana dei punti coerenti (con il video, delle finestre valide), al decimo di ms. */
    medianMs: number;
    /** S definitivo, intero, per mkvmerge `--sync`. */
    offsetMs: number;
    /** Deviazione assoluta mediana dei punti coerenti (con il video, dei punti con un picco dallo S del video). */
    dispersionMs: number;
  } | null;
  drift: { msPerHour: number; totalMs: number; spanMs: number } | null;
  contradiction: ContradictionShape | null;
  checkpoints: CheckpointReport[];
  commonMaterial: {
    startMs: number;
    endMs: number;
    /**
     * Lati in cui, vicino al bordo del film, il film continua a un altro
     * spostamento oltre il confine (dalla 0.20, decisione 10): lì l'italiano
     * si taglia sempre al confine.
     */
    continuesElsewhere: { start: boolean; end: boolean };
    /**
     * Lati in cui le prove oltre il confine lo hanno spostato fin dove il film
     * è ancora a S (dalla 0.30.0, TehMaat/dyadrr#27).
     */
    extended: { start: boolean; end: boolean };
    /**
     * Lati in cui oltre il confine il riferimento è muto (dalla 0.30.0): lì
     * l'italiano si taglia al confine, senza la scelta `--edge-mismatch`.
     */
    silentBeyond: { start: boolean; end: boolean };
    /** Tratto verificato: dal primo all'ultimo punto coerente. */
    verifiedStartMs: number | null;
    verifiedEndMs: number | null;
    /** `--common-start` e `--common-end` in ms (§4.6, dalla 0.36.0); `null` quelli non dati. */
    given: { startMs: number | null; endMs: number | null };
    /**
     * Lati in cui vale il confine dato (dalla 0.36.0): lì l'italiano si taglia
     * al confine, e oltre il film non conta.
     */
    manual: { start: boolean; end: boolean };
    /** I confini senza le opzioni (dalla 0.36.0); uguali a `startMs` e `endMs` senza. */
    measuredStartMs: number;
    measuredEndMs: number;
    /**
     * Lati in cui il confine dato oltre quello misurato vale (dalla 0.37.0,
     * TehMaat/dyadrr#87): il tratto in mezzo è in comune senza una verifica.
     */
    extendedByHand: { start: boolean; end: boolean };
    /** Il materiale in comune arriva fino alla fine del film con la verifica dei titoli (dalla 0.37.0). */
    creditsVerified: boolean;
    /** Con i titoli riconosciuti (§4.11, dalla 0.41), sul film senza i titoli; altrimenti sul video di riferimento. */
    coverage: number;
    /** La copertura è calcolata senza i titoli di coda (dalla 0.41). */
    creditsExcluded: boolean;
  } | null;
  transfer: { offsetMs: number | null; probes: number; confident: number } | null;
  calibration: Calibration;
}

// ---------------------------------------------------------------- calcoli

const round1 = (x: number) => Math.round(x * 10) / 10;
const round4 = (x: number) => Math.round(x * 1e4) / 1e4;
/** Il maggiore dei valori che ci sono; `null` se nessuno. */
const maxOrNull = (...values: (number | null)[]): number | null => {
  const present = values.filter((x): x is number => x !== null);
  return present.length === 0 ? null : Math.max(...present);
};

function median(values: readonly number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  if (s.length === 0) return NaN;
  return s.length % 2 === 1 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

/** Un picco è sicuro se è abbastanza somigliante e abbastanza unico (§4.4). */
export function isConfident(match: Match | null | undefined, cal: Calibration): boolean {
  return !!match && match.ncc >= cal.values.nccMin && match.ratio >= cal.values.peakRatioMin;
}

/**
 * Un picco della ricerca vicina proprio a S, somigliante ma non unico (dalla
 * 0.19, decisione 8): NCC almeno θ_ncc, rapporto sotto θ_rapporto, a meno di
 * un fotogramma da S. Su un sottofondo continuo, una musica ripetitiva o un
 * tratto quasi muto il film corrisponde, ma somiglia a sé stesso a tanti
 * spostamenti: il punto non conferma S e non lo smentisce, è non conclusivo.
 */
export function similarAtS(local: Match | null | undefined, S: number, frameMs: number, cal: Calibration): boolean {
  return !!local && local.ncc >= cal.values.nccMin && local.ratio < cal.values.peakRatioMin
    && Math.abs(local.offsetMs - S) < frameMs;
}

/**
 * Un picco della ricerca vicina netto ma poco somigliante proprio a S (dalla
 * 0.29.0, TehMaat/dyadrr#32): rapporto almeno θ_rapporto, NCC sotto θ_ncc ma
 * almeno θ_debole, entro la tolleranza da S. Il picco unico a S dice che lì
 * c'è lo stesso film, con il mix della lingua di misura fatto diversamente:
 * il punto non conferma S e non lo smentisce, è non conclusivo.
 */
export function weakAtS(local: Match | null | undefined, S: number, cal: Calibration): boolean {
  const v = cal.values;
  return !!local && local.ncc < v.nccMin && local.ncc >= v.weakPeakNccMin && local.ratio >= v.peakRatioMin
    && Math.abs(local.offsetMs - S) <= v.toleranceMs;
}

/**
 * Un punto con contenuto senza picco sicuro, né vicino né ampio, e senza un
 * picco poco netto a S: si riprova sulle altre coppie (§4.5, punto 3). Prima
 * della regola del picco poco somigliante, che vale solo dopo la seconda prova.
 */
export function needsSecondTry(c: CheckpointMeasure, S: number, frameMs: number, cal: Calibration): boolean {
  return c.energyDbfs >= cal.values.silenceDbfs && !isConfident(c.local, cal) && !isConfident(c.wide, cal)
    && !similarAtS(c.local, S, frameMs, cal);
}

/**
 * Il picco che decide un punto di conferma (§4.5, punto 3; §9.6), o perché
 * non ce n'è uno: muto o picco poco netto a S (`inconclusive`), nessun picco
 * sicuro neanche sulle altre coppie (`unmatched`). Prima la coppia di misura
 * (ricerca vicina, poi ampia); poi la prima coppia della seconda prova con un
 * picco sicuro, riportato sulla scala della coppia di misura:
 * S + (picco − spostamento della coppia sull'ancora). Senza neanche quello,
 * un picco netto ma poco somigliante a S lascia il punto non conclusivo. La
 * usano la decisione e la misura, che ne ha bisogno per sapere quando fermarsi.
 */
export function checkpointPeak(
  c: CheckpointMeasure,
  S: number,
  frameMs: number,
  cal: Calibration,
): { match: Match; alternate: AlternateMeasure | null } | 'inconclusive' | 'unmatched' {
  // Il non conclusivo si decide dall'energia, mai dall'assenza di un picco.
  if (c.energyDbfs < cal.values.silenceDbfs) return 'inconclusive';
  const m = isConfident(c.local, cal) ? c.local : isConfident(c.wide, cal) ? c.wide : null;
  if (m) return { match: m, alternate: null };
  // Nessun picco sicuro: con un picco somigliante proprio a S il punto è non conclusivo.
  if (similarAtS(c.local, S, frameMs, cal)) return 'inconclusive';
  const alternate = c.alternates?.find((a) => isConfident(a.match, cal));
  if (!alternate) return weakAtS(c.local, S, cal) ? 'inconclusive' : 'unmatched';
  const { offsetMs, ncc, ratio } = alternate.match!;
  return { match: { offsetMs: S + (offsetMs - alternate.anchorOffsetMs), ncc, ratio }, alternate };
}

/**
 * Esito del controllo di trasferimento (§4.7): la mediana dei picchi sicuri,
 * al decimo di ms; `null` se nessun punto ne ha uno. Lo usano la decisione e
 * la stessa verifica sul file finale (§9.5).
 */
export function transferResult(
  probes: readonly TransferProbe[],
  cal: Calibration,
): { offsetMs: number | null; probes: number; confident: number } {
  const confident = probes.filter((p) => isConfident(p.match, cal)).map((p) => p.match!.offsetMs);
  return {
    offsetMs: confident.length > 0 ? round1(median(confident)) : null,
    probes: probes.length,
    confident: confident.length,
  };
}

interface Point {
  x: number;
  y: number;
}

/** Retta robusta di Theil–Sen: pendenza mediana tra tutte le coppie di punti. */
function theilSen(points: readonly Point[]): { slope: number; intercept: number } {
  const slopes: number[] = [];
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      const a = points[i]!;
      const b = points[j]!;
      if (b.x !== a.x) slopes.push((b.y - a.y) / (b.x - a.x));
    }
  }
  const slope = slopes.length > 0 ? median(slopes) : 0;
  return { slope, intercept: median(points.map((p) => p.y - slope * p.x)) };
}

/**
 * Divide i punti, in ordine di posizione, in tratti a spostamento costante: un
 * tratto finisce quando un punto si allontana dal primo del tratto più della
 * tolleranza. Due tratti sono un salto; più tratti sono più salti, se quelli in
 * mezzo hanno almeno due punti; un punto solo tra due tratti è rumore. Il primo
 * e l'ultimo tratto possono avere un punto solo: vicino ai bordi del film i
 * punti sono pochi, e un salto lì li sposta tutti (§4.5, punto 6).
 */
function contradictionShape(points: readonly Point[], toleranceMs: number, fps: number): ContradictionShape | null {
  const sorted = [...points].sort((a, b) => a.x - b.x);
  const segments: Point[][] = [];
  for (const p of sorted) {
    const current = segments[segments.length - 1];
    if (current && Math.abs(p.y - current[0]!.y) <= toleranceMs) current.push(p);
    else segments.push([p]);
  }
  if (segments.length < 2) return null;

  const jumps = segments.slice(1).map((seg, i): Jump => {
    const prev = segments[i]!;
    const from = median(prev.map((p) => p.y));
    const to = median(seg.map((p) => p.y));
    return {
      afterMs: prev[prev.length - 1]!.x,
      beforeMs: seg[0]!.x,
      fromOffsetMs: round1(from),
      toOffsetMs: round1(to),
      amountMs: round1(to - from),
      frames: round1(((to - from) * fps) / 1000),
    };
  });
  const kind =
    segments.length === 2 ? 'single-jump'
    : segments.slice(1, -1).every((s) => s.length >= 2) ? 'multiple-jumps'
    : 'noise';
  return { kind, jumps };
}

/** Rapporti di velocità della diagnosi (§4.4, punto 5). */
const SPEED_RATIOS: readonly { ratio: number; code: RefusalCode }[] = [
  { ratio: 1001 / 1000, code: 'FPS_MISMATCH' },
  { ratio: 25 / 24, code: 'PAL_SPEEDUP' },
  { ratio: 25 / (24000 / 1001), code: 'PAL_SPEEDUP' },
];

function speedCode(ratio: number): RefusalCode {
  const r = ratio >= 1 ? ratio : 1 / ratio;
  let best = SPEED_RATIOS[0]!;
  for (const s of SPEED_RATIOS) if (Math.abs(r - s.ratio) < Math.abs(r - best.ratio)) best = s;
  return best.code;
}

const missing = (what: string) =>
  new DyadrrError('INTERNAL', `decision: ${what} missing although the previous checks passed`);

const REFUSALS: ReadonlySet<string> = new Set(REFUSAL_CODES);

// ---------------------------------------------------------------- decisione

/**
 * Dalle misure e dalla taratura al giudizio sulla coppia. Le misure di una fase
 * servono solo se le fasi precedenti sono passate; se mancano quando servono è
 * un errore interno (`INTERNAL`).
 */
export function decide(input: DecisionInput, cal: Calibration): DecisionReport {
  return evaluate(input, cal, false);
}

/**
 * Solo i controlli strutturali (§9.4, punto 1): ruoli, lingua di misura,
 * video, framerate, integrità. Serve a sapere se vale la pena misurare: se
 * uno fallisce il report è già quello definitivo; se passano tutti la
 * decisione è `eligible`, ma i controlli delle misure risultano `skipped` e il
 * giudizio vero lo dà `decide` con le misure.
 */
export function checkStructure(
  input: Pick<DecisionInput, 'files' | 'originalLanguage'>,
  cal: Calibration,
): DecisionReport {
  return evaluate(input, cal, true);
}

function evaluate(input: DecisionInput, cal: Calibration, structureOnly: boolean): DecisionReport {
  const v = cal.values;
  const tol = v.toleranceMs;
  /** Scarto da S: entro la tolleranza, sotto un fotogramma del riferimento, oltre (§9.1). */
  const gap = (deviationMs: number, frameMs: number) =>
    Math.abs(deviationMs) <= tol ? 'within' : Math.abs(deviationMs) < frameMs ? 'subframe' : 'beyond';

  const report: DecisionReport = {
    decision: 'eligible',
    reasons: [],
    warnings: [],
    checks: CHECK_NAMES.map((name) => ({ name, result: 'skipped', blocking: name !== 'transfer' })),
    roles: null,
    measureLanguage: null,
    anchors: [],
    offset: null,
    drift: null,
    contradiction: null,
    checkpoints: [],
    commonMaterial: null,
    transfer: null,
    calibration: cal,
  };

  const check = (name: CheckName) => report.checks.find((c) => c.name === name)!;
  const pass = (name: CheckName, fields: Partial<Check> = {}) => {
    Object.assign(check(name), fields, { result: 'pass' });
  };
  /** Fallimento bloccante: chiude il report con un rifiuto o un errore. */
  const fail = (name: CheckName, code: RefusalCode | ErrorCode, message: string, fields: Partial<Check> = {}, explanation?: Explanation) => {
    Object.assign(check(name), fields, { result: 'fail', code });
    report.reasons.push(explanation ? { code, message, explanation } : { code, message });
    report.decision = REFUSALS.has(code) ? 'refused' : 'error';
    return report;
  };
  const warn = (code: WarningCode, message: string, value: number | undefined, explanation: Explanation) => {
    report.warnings.push({ code, message, ...(value === undefined ? {} : { value }), explanation });
  };

  // 1. Controlli strutturali (§9.4, punto 1).

  const italian = input.files.map((f) => f.audio.some(isItalian));
  if (!italian[0] && !italian[1]) {
    return fail('roles', 'NO_ITALIAN_AUDIO', 'neither file has an Italian audio track', {}, explain.noItalianAudio());
  }
  if (italian[0] && italian[1]) {
    return fail('roles', 'BOTH_ITALIAN_AUDIO', 'both files have an Italian audio track: nothing to merge', {}, explain.bothItalianAudio());
  }
  const donorIndex = italian[0] ? 0 : 1;
  const roles = { reference: (1 - donorIndex) as 0 | 1, donor: donorIndex as 0 | 1 };
  report.roles = roles;
  const reference = input.files[roles.reference];
  const donor = input.files[roles.donor];
  pass('roles', { detail: `file ${roles.donor + 1} is the only one with Italian audio` });

  const languages = (f: FileFacts) => f.audio.map(trackLanguage).filter((l): l is string => l !== null);
  const measure = chooseMeasureLanguage(languages(reference), languages(donor), input.originalLanguage);
  if (measure === null) {
    return fail(
      'measure-language',
      'NO_COMMON_LANGUAGE',
      'no non-Italian audio language is present in both files: rip the Italian disc keeping English or the original language',
      {},
      explain.noCommonLanguage(),
    );
  }
  report.measureLanguage = { ...measure, originalLanguage: input.originalLanguage };
  pass('measure-language', { measured: measure.language, detail: measure.reason });
  if (measure.originalNotCommon) {
    warn(
      'ORIGINAL_LANGUAGE_NOT_COMMON',
      `original language ${input.originalLanguage} is not in both files: measuring on ${measure.language}`,
      undefined,
      explain.originalLanguageNotCommon(input.originalLanguage, measure.language),
    );
  }

  const rv = reference.video;
  const dv = donor.video;
  const rPixels = rv.width * rv.height;
  const dPixels = dv.width * dv.height;
  const resolutions = `${dv.width}x${dv.height} vs ${rv.width}x${rv.height}`;
  const betterVideo = () => explain.donorBetterVideo(`${rv.width}x${rv.height} ${rv.hdr}`, `${dv.width}x${dv.height} ${dv.hdr}`);
  if (dPixels > rPixels) {
    return fail('video', 'DONOR_BETTER_VIDEO', `the donor video has a higher resolution (${resolutions})`, {}, betterVideo());
  }
  if (dPixels === rPixels && HDR_LEVEL[dv.hdr] > HDR_LEVEL[rv.hdr]) {
    return fail('video', 'DONOR_BETTER_VIDEO', `the donor video has a higher HDR level (${dv.hdr} vs ${rv.hdr})`, {}, betterVideo());
  }
  const sameClass =
    dPixels === rPixels && HDR_LEVEL[dv.hdr] === HDR_LEVEL[rv.hdr] && dv.codec.toLowerCase() === rv.codec.toLowerCase();
  if (sameClass && (dv.bitrate === null || rv.bitrate === null)) {
    pass('video', { detail: 'bitrate unknown: criterion skipped' });
  } else if (sameClass && dv.bitrate! > rv.bitrate! * (1 + v.bitrateMargin)) {
    const excess = round4(dv.bitrate! / rv.bitrate! - 1);
    pass('video', { measured: excess, threshold: v.bitrateMargin, detail: 'donor bitrate higher' });
    warn(
      'VIDEO_QUALITY_UNCERTAIN',
      `same resolution, HDR and codec, but the donor bitrate is ${Math.round(excess * 100)}% higher`,
      excess,
      explain.videoQualityUncertain(excess),
    );
  } else {
    pass('video');
  }

  const fpsDiff = Math.abs(rv.fps - dv.fps) / rv.fps;
  if (!(fpsDiff < v.fpsRelativeTolerance)) {
    return fail('framerate', 'FPS_MISMATCH', `different frame rates: ${dv.fps} vs ${rv.fps}`, {
      measured: fpsDiff,
      threshold: v.fpsRelativeTolerance,
    }, explain.differentFrameRates(rv.fps, dv.fps));
  }
  pass('framerate', { measured: fpsDiff, threshold: v.fpsRelativeTolerance });

  for (const role of ['reference', 'donor'] as const) {
    if (input.files[roles[role]].truncated) {
      return fail('integrity', 'INPUT_TRUNCATED', `the ${role} file is truncated`);
    }
  }
  pass('integrity');
  if (structureOnly) return report;
  const frameMs = 1000 / rv.fps;

  // 2. Misura iniziale: le ancore (§4.4).

  if (!input.anchors) throw missing('anchors');
  const accepted = input.anchors.find((a) => isConfident(a, cal));
  report.anchors = input.anchors.map((a) => ({
    ...a,
    outcome:
      a === accepted ? 'accepted'
      : isConfident(a, cal) ? ({ within: 'agrees', subframe: 'shifted', beyond: 'disagrees' } as const)[gap(a.offsetMs - accepted!.offsetMs, frameMs)]
      : a.ncc >= v.nccMin ? 'ambiguous'
      : 'no-match',
  }));

  if (!accepted) {
    const best = Math.max(...input.anchors.map((a) => a.ncc));
    const fields = { measured: Number.isFinite(best) ? best : 'none', threshold: v.nccMin };
    if (report.anchors.some((a) => a.outcome === 'ambiguous')) {
      return fail(
        'anchor-match',
        'AMBIGUOUS_MATCH',
        'the anchors match, but not uniquely (repetitive content)',
        { ...fields, detail: `peak ratio below ${v.peakRatioMin}` },
        explain.ambiguousMatch(),
      );
    }
    if (input.speedRatio != null) {
      const code = speedCode(input.speedRatio);
      return fail('anchor-match', code, `the files match only at a speed ratio of ${round4(input.speedRatio)}`, {
        ...fields,
        detail: `speed ratio ${round4(input.speedRatio)}`,
      }, explain.speedRatio(code as 'FPS_MISMATCH' | 'PAL_SPEEDUP', input.speedRatio, rv.durationMs, dv.durationMs));
    }
    return fail('anchor-match', 'NO_MATCH', 'no anchor finds a sufficiently similar match', fields, explain.noMatch(measure.language));
  }
  pass('anchor-match', { measured: accepted.ncc, threshold: v.nccMin });
  if (accepted.ncc < v.nccMin + v.measureMixDiffersBand) {
    warn(
      'MEASURE_MIX_DIFFERS',
      `the measure tracks are only moderately similar (NCC ${accepted.ncc}): the mixes probably differ`,
      accepted.ncc,
      explain.measureMixDiffers(accepted.ncc, measure.language),
    );
  }

  const anchorS = accepted.offsetMs;
  // Una coppia diversa da quella delle tracce principali, per esempio due
  // commenti identici, può dare uno S che le tracce del film non confermano.
  const main = input.mainPair;
  if (main && isConfident(main.match, cal) && Math.abs(main.match!.offsetMs - anchorS) > tol) {
    warn(
      'MAIN_TRACKS_DISAGREE',
      `the main tracks (reference ${main.referenceTrackId}, donor ${main.donorTrackId}) give an offset of ${round1(main.match!.offsetMs)} ms, the measure pair ${round1(anchorS)} ms`,
      round1(main.match!.offsetMs - anchorS),
      explain.mainTracksDisagree(main.match!.offsetMs - anchorS, cal),
    );
  }
  if (Math.abs(anchorS) > v.maxOffsetMs) {
    return fail('offset-range', 'OFFSET_TOO_LARGE', `offset ${round1(anchorS)} ms is beyond the maximum`, {
      measured: round1(anchorS),
      threshold: v.maxOffsetMs,
    }, explain.offsetTooLarge(anchorS, v.maxOffsetMs));
  }
  pass('offset-range', { measured: round1(anchorS), threshold: v.maxOffsetMs });

  const disagreeing = report.anchors.filter((a) => a.outcome === 'disagrees');
  if (disagreeing.length > 0) {
    const confident = report.anchors.filter((a) => a.outcome !== 'ambiguous' && a.outcome !== 'no-match');
    const points = confident.map((a) => ({ x: a.positionMs, y: a.offsetMs }));
    report.contradiction = contradictionShape(points, tol, rv.fps);
    return fail(
      'anchor-agreement',
      'CHECKPOINT_CONTRADICTION',
      `confident anchors disagree by a frame or more: ${confident.map((a) => `${round1(a.offsetMs)} ms`).join(', ')}`,
      { measured: round1(Math.max(...disagreeing.map((a) => Math.abs(a.offsetMs - anchorS)))), threshold: round1(frameMs) },
      // Il video non si legge per le ancore (§4.10): nessun consiglio su --video-check (#94).
      explain.contradiction(report.contradiction, disagreeing.length, cal, null),
    );
  }
  const agreeing = report.anchors.filter((a) => a.outcome === 'agrees').length;
  const shiftedAnchors = report.anchors.filter((a) => a.outcome === 'shifted').length;
  pass('anchor-agreement', {
    detail: agreeing + shiftedAnchors > 0
      ? `${agreeing + shiftedAnchors + 1} confident anchors agree${shiftedAnchors > 0 ? `, ${shiftedAnchors} within a frame` : ''}`
      : 'single confident anchor: confirmed by the checkpoints',
  });

  // 3. Punti di conferma (§4.5): deriva, contraddizioni, confini, copertura.

  if (!input.checkpoints) throw missing('checkpoints');
  report.checkpoints = input.checkpoints.map((c): CheckpointReport => {
    const base = { positionMs: c.positionMs, energyDbfs: c.energyDbfs, added: c.added };
    const peak = checkpointPeak(c, anchorS, frameMs, cal);
    if (typeof peak === 'string') {
      return { ...base, outcome: peak, offsetMs: null, deviationMs: null, ncc: null, ratio: null, alternatePair: null };
    }
    const m = peak.match;
    const deviation = m.offsetMs - anchorS;
    const alt = peak.alternate;
    return {
      ...base,
      outcome: ({ within: 'consistent', subframe: 'shifted', beyond: 'contradictory' } as const)[gap(deviation, frameMs)],
      offsetMs: m.offsetMs,
      deviationMs: round1(deviation),
      ncc: m.ncc,
      ratio: m.ratio,
      alternatePair: alt && { referenceTrackId: alt.referenceTrackId, donorTrackId: alt.donorTrackId, mix: alt.mix },
    };
  });
  const points = report.checkpoints;
  const consistent = points.filter((p) => p.outcome === 'consistent').sort((a, b) => a.positionMs - b.positionMs);
  const matched = points
    .filter((p) => p.offsetMs !== null)
    .map((p) => ({ x: p.positionMs, y: p.offsetMs! }))
    .sort((a, b) => a.x - b.x);

  if (consistent.length > 0) {
    const med = median(consistent.map((p) => p.offsetMs!));
    report.offset = {
      source: 'audio',
      anchorMs: round1(anchorS),
      medianMs: round1(med),
      offsetMs: Math.round(med),
      dispersionMs: round1(median(consistent.map((p) => Math.abs(p.offsetMs! - med)))),
    };
    // Un punto spostato resta sotto il fotogramma anche dallo S definitivo,
    // quello del merge: altrimenti è contraddittorio (§9.1).
    for (const p of points) {
      if (p.outcome === 'shifted' && Math.abs(p.offsetMs! - report.offset.offsetMs) >= frameMs) p.outcome = 'contradictory';
    }
  }
  /** I punti che confermano S: coerenti o spostati sotto il fotogramma (§9.3). */
  const confirming = points
    .filter((p) => p.outcome === 'consistent' || p.outcome === 'shifted')
    .sort((a, b) => a.positionMs - b.positionMs);

  // Deriva prima delle contraddizioni: se una retta spiega tutti i punti con un
  // picco sicuro e la deriva totale supera la tolleranza, è DRIFT. Se la retta
  // non li spiega (un salto, rumore), la deriva non c'entra e decidono le
  // contraddizioni.
  if (matched.length >= 3) {
    const { slope, intercept } = theilSen(matched);
    const spanMs = matched[matched.length - 1]!.x - matched[0]!.x;
    const totalMs = slope * spanMs;
    report.drift = { msPerHour: round1(slope * 3_600_000), totalMs: round1(totalMs), spanMs };
    const fitsLine = matched.every((p) => Math.abs(p.y - (intercept + slope * p.x)) <= tol);
    if (fitsLine && Math.abs(totalMs) > tol) {
      return fail(
        'drift',
        'DRIFT',
        `the offset drifts by ${round1(slope * 3_600_000)} ms per hour (${round1(totalMs)} ms over the measured span)`,
        { measured: round1(totalMs), threshold: tol },
        explain.drift(round1(slope * 3_600_000), round1(totalMs)),
      );
    }
    pass('drift', { measured: round1(totalMs), threshold: tol });
  } else {
    pass('drift', { detail: 'fewer than 3 matched checkpoints: drift not measurable' });
  }

  const contradictory = points.filter((p) => p.outcome === 'contradictory');
  const unmatched = points.filter((p) => p.outcome === 'unmatched');

  // Spostamento del video (§4.10, §9.6): letto solo dove i punti bloccano. In
  // `merge`, con il video costante e i punti entro la fascia, S viene dal video.
  const video = contradictory.length + unmatched.length > 0 ? input.video ?? null : null;
  const deviations = video?.offsetMs != null ? matched.map((p) => p.y - video.offsetMs!) : [];
  const band = v.videoAudioBandMs;
  const videoS = video?.mode === 'merge' && video.result === 'constant' && deviations.every((d) => Math.abs(d) <= band)
    ? video.offsetMs
    : null;
  const signed = (x: number) => `${x > 0 ? '+' : ''}${round1(x)}`;
  const spread = deviations.length === 0 ? ''
    : `: the measure tracks are between ${signed(Math.min(...deviations))} and ${signed(Math.max(...deviations))} ms from it`;
  const videoNote = (() => {
    if (!video) return '';
    const valid = video.windows.filter((w) => w.offsetMs !== null).length;
    if (video.result === 'constant') {
      const beyond = video.mode === 'merge' && videoS === null ? `, beyond the ±${band} ms band` : '';
      return `; the video is at a constant ${video.offsetMs} ms (${video.frames} frames) in ${valid} windows${spread}${beyond}`;
    }
    if (video.result === 'changes') {
      const c = videoChange(video, rv.fps);
      return c ? `; the video changes too (${round1(c.fromMs)} ms, then ${round1(c.toMs)} ms from ${round1(c.atMs / 60_000)} min)` : '; the video changes too';
    }
    const uncovered = uncoveredStretches(video);
    const stretches = uncovered > 0 ? `, ${uncovered} of ${video.stretches.length} stretches of the audio without one` : '';
    return `; too few scene cuts to measure the video (${valid} valid windows of ${video.windows.length}${stretches})`;
  })();

  // Il consiglio dove il video potrebbe decidere (TehMaat/dyadrr#94): provare
  // `merge` solo se il video non si è letto, o se in `diagnose` è costante
  // entro la fascia; un video che cambia o oltre la fascia dice un'altra
  // edizione; con pochi tagli solo nell'ultimo tratto, i titoli di coda.
  const videoAdvice: explain.VideoAdvice = (() => {
    if (!video) return 'try-video-check-merge';
    if (video.result === 'changes') return 'look-for-other-edition';
    if (video.result === 'constant') {
      return video.mode === 'diagnose' && deviations.every((d) => Math.abs(d) <= band) ? 'try-video-check-merge' : 'look-for-other-edition';
    }
    const last = video.stretches.length - 1;
    return uncoveredStretchIndexes(video).includes(last) ? 'common-end-before-credits' : null;
  })();

  if (contradictory.length > 0) {
    report.contradiction = contradictionShape(matched, tol, rv.fps);
  }
  if (contradictory.length > 0 && videoS === null) {
    const shape = report.contradiction;
    const first = shape?.jumps[0];
    const what =
      shape?.kind === 'single-jump' && first
        ? `a single jump of ${first.amountMs} ms (${first.frames} frames) between ${first.afterMs} and ${first.beforeMs} ms`
        : shape?.kind === 'multiple-jumps' ? `${shape.jumps.length} jumps`
        : 'noise';
    return fail(
      'contradiction',
      'CHECKPOINT_CONTRADICTION',
      `${contradictory.length} checkpoint(s) match at another offset, a frame or more away: ${what}${videoNote}`,
      { measured: contradictory.length, threshold: 0 },
      explain.contradiction(shape, contradictory.length, cal, videoAdvice),
    );
  }
  const shiftedPoints = points.filter((p) => p.outcome === 'shifted');
  if (shiftedPoints.length > 0 && contradictory.length === 0) report.contradiction = contradictionShape(matched, tol, rv.fps);
  const fromVideo = videoS === null ? '' : `; the offset comes from the video (${videoS} ms)`;
  pass('contradiction', {
    measured: contradictory.length,
    threshold: 0,
    ...(contradictory.length > 0 ? { detail: `${contradictory.length} checkpoint(s) at another offset${fromVideo}` }
      : shiftedPoints.length > 0 ? { detail: `${shiftedPoints.length} checkpoint(s) shifted by less than a frame` } : {}),
  });

  if (unmatched.length > 0 && videoS === null) {
    return fail(
      'unmatched',
      'CHECKPOINT_UNMATCHED',
      `${unmatched.length} checkpoint(s) with content match nowhere, first at ${unmatched[0]!.positionMs} ms${videoNote}`,
      { measured: unmatched.length, threshold: 0 },
      explain.unmatched(unmatched.length, unmatched[0]!.positionMs, videoAdvice),
    );
  }
  pass('unmatched', {
    measured: unmatched.length,
    threshold: 0,
    ...(unmatched.length > 0 ? { detail: `${unmatched.length} checkpoint(s) match nowhere${fromVideo}` } : {}),
  });

  if (videoS !== null) {
    const largest = deviations.length === 0 ? 0 : deviations.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a));
    report.offset = {
      source: 'video',
      anchorMs: round1(anchorS),
      medianMs: video!.medianMs!,
      offsetMs: videoS,
      dispersionMs: deviations.length === 0 ? 0 : round1(median(deviations.map(Math.abs))),
    };
    warn(
      'VIDEO_OFFSET',
      `the offset comes from the video, ${videoS} ms (${video!.frames} frames)${spread}` +
        `${unmatched.length > 0 ? `; ${unmatched.length} checkpoint(s) match nowhere` : ''}: the Italian audio keeps the sync it has on the donor`,
      round1(largest),
      explain.offsetFromVideo(videoS, largest, cal),
    );
  }

  // Confini del materiale in comune (§4.6): oltre i confini il film non deve
  // continuare a un altro spostamento.
  if (!input.commonMaterial) throw missing('common material');
  const { startMs, endMs, probes } = input.commonMaterial;
  const searched = input.commonMaterial.searched ?? { startMs, endMs };
  const givenBounds = input.commonMaterial.given ?? { startMs: null, endMs: null };
  const manual = input.commonMaterial.manual ?? { start: false, end: false };
  const beyondGiven = input.commonMaterial.beyondGiven ?? { start: null, end: null };
  const creditsCheck = input.creditsCheck ?? null;
  const validWindows = video?.windows.filter((w) => w.offsetMs !== null) ?? [];
  // Il tratto verificato con il video comprende le finestre in comune oltre i
  // confini (§4.6, dalla 0.39).
  const verifiedWindows = [...validWindows, ...(videoS !== null ? video!.edges.filter((w) => w.verdict === 'common') : [])];
  // Con i titoli di coda riconosciuti (§4.11, dalla 0.41) la copertura guarda
  // il film: il materiale in comune prima dei titoli, sul film fino ai titoli.
  const creditsStart = input.credits?.startMs ?? null;
  const coverageOf = creditsStart === null
    ? (endMs - startMs) / rv.durationMs
    : Math.max(0, Math.min(endMs, creditsStart) - startMs) / (creditsStart - input.credits!.filmStartMs);
  report.commonMaterial = {
    startMs,
    endMs,
    continuesElsewhere: { start: false, end: false },
    extended: { start: startMs < searched.startMs, end: endMs > searched.endMs },
    silentBeyond: input.commonMaterial.silentBeyond ?? { start: false, end: false },
    given: givenBounds,
    manual,
    measuredStartMs: input.commonMaterial.measured?.startMs ?? startMs,
    measuredEndMs: input.commonMaterial.measured?.endMs ?? endMs,
    extendedByHand: {
      start: beyondGiven.start?.outcome === 'extended',
      end: beyondGiven.end?.outcome === 'extended',
    },
    creditsVerified: creditsCheck?.verdict === 'confirmed',
    verifiedStartMs: videoS !== null ? Math.min(...verifiedWindows.map((w) => w.positionMs)) : confirming[0]?.positionMs ?? null,
    // Fin dove arrivano le prove in comune della verifica dei titoli, se più in là (dalla 0.37.0).
    verifiedEndMs: maxOrNull(
      videoS !== null ? Math.max(...verifiedWindows.map((w) => w.positionMs + w.durationMs)) : confirming[confirming.length - 1]?.positionMs ?? null,
      creditsCheck?.endMs ?? null,
    ),
    coverage: round4(coverageOf),
    creditsExcluded: creditsStart !== null,
  };
  const S = videoS ?? report.offset?.medianMs ?? anchorS;
  const confidentProbes = probes.filter((p) => isConfident(p.match, cal));
  // Con S dal video le tracce di misura se ne scostano: un altro spostamento è oltre la fascia (§9.6).
  const elsewhere = (offsetMs: number) => (videoS !== null ? Math.abs(offsetMs - S) > band : gap(offsetMs - S, frameMs) === 'beyond');
  // Le prove dell'audio a un altro spostamento e, con S dal video, le finestre
  // del video valide a un altro spostamento oltre i confini (§4.6, dalla 0.39).
  // Oltre un confine dato a mano il film non conta (§4.6, dalla 0.36.0).
  const beyond: { side: 'start' | 'end'; positionMs: number; offsetMs: number; what: string; credits?: boolean }[] = [
    ...confidentProbes.filter((p) => elsewhere(p.match!.offsetMs))
      .map((p) => ({ side: p.side, positionMs: p.positionMs, offsetMs: p.match!.offsetMs, what: 'the film' })),
    ...(videoS !== null ? video!.edges : []).filter((w) => w.verdict === 'elsewhere')
      .map((w) => ({ side: w.side, positionMs: w.positionMs, offsetMs: w.offsetMs!, what: 'the video' })),
    // La verifica dei titoli a un altro spostamento (dalla 0.37.0): sono i
    // titoli, mai il film, quindi sempre vicino al bordo.
    ...(creditsCheck?.audio.probes ?? []).filter((p) => p.result === 'elsewhere')
      .map((p) => ({ side: 'end' as const, positionMs: p.positionMs, offsetMs: p.match!.offsetMs, what: 'the end credits music', credits: true })),
    ...(creditsCheck?.image?.probes ?? []).filter((p) => p.result === 'elsewhere')
      .map((p) => ({ side: 'end' as const, positionMs: p.positionMs, offsetMs: p.offsetMs!, what: 'the end credits pictures', credits: true })),
  ].filter((p) => !manual[p.side]);
  // Un confine dato oltre quello misurato vale fin dove i due file hanno film
  // in comune, se in mezzo niente dice che il film continua a un altro
  // spostamento (§4.6, dalla 0.37.0, TehMaat/dyadrr#87); altrimenti non vale.
  const measuredSpan = `${report.commonMaterial.measuredStartMs}–${report.commonMaterial.measuredEndMs} ms`;
  for (const side of ['start', 'end'] as const) {
    const value = side === 'start' ? givenBounds.startMs : givenBounds.endMs;
    const outcome = beyondGiven[side];
    if (value === null) continue;
    const option = side === 'start' ? '--common-start' : '--common-end';
    const measuredAt = side === 'start' ? report.commonMaterial.measuredStartMs : report.commonMaterial.measuredEndMs;
    if (outcome?.outcome === 'extended') {
      const taken = round1(Math.abs(outcome.atMs - measuredAt));
      const limited = outcome.atMs !== value ? `, up to ${outcome.atMs} ms where the two files have the film in common` : '';
      warn(
        'COMMON_BOUNDARY_EXTENDED',
        `${option} ${value} ms is beyond the measured common material (${measuredSpan}): ${taken} ms are taken as common without a check${limited}`,
        taken,
        explain.commonBoundaryExtended(side, value, taken),
      );
      continue;
    }
    if (manual[side]) continue;
    const why = outcome?.outcome === 'contradicted'
      ? ` and ${outcome.what} continues at another offset (${round1(outcome.offsetMs)} ms) at ${outcome.atMs} ms, before it`
      : outcome?.outcome === 'no-room'
        ? ' and the two files have no film in common beyond it'
        : '';
    warn(
      'COMMON_BOUNDARY_IGNORED',
      `${option} ${value} ms is outside the measured common material (${measuredSpan})${why}: the measured ${side} stays`,
      round1(value - measuredAt),
      explain.commonBoundaryIgnored(side, value, measuredAt, outcome?.outcome === 'contradicted' || outcome?.outcome === 'no-room' ? outcome.outcome : 'outside'),
    );
  }
  // Quanto film del riferimento resta oltre il confine, per lato. Vicino al
  // bordo (titoli di coda, outro, loghi) un altro spostamento non rifiuta: lì
  // l'italiano si taglia al confine (dalla 0.20, decisione 10).
  const outside = { start: startMs, end: rv.durationMs - endMs };
  const near = (side: 'start' | 'end') => outside[side] <= v.longGapWithoutItalianMs;
  const far = beyond.filter((p) => !near(p.side) && !p.credits);
  if (beyond.length > 0) {
    const edgePoints = [...matched, ...beyond.map((p) => ({ x: p.positionMs, y: p.offsetMs }))];
    report.contradiction = contradictionShape(edgePoints, tol, rv.fps);
  }
  if (far.length > 0) {
    const p = far[0]!;
    return fail(
      'edges',
      'CHECKPOINT_CONTRADICTION',
      `${p.what} continues at another offset (${round1(p.offsetMs)} ms) ${p.side === 'start' ? 'before the start' : 'after the end'} of the common material, ${round1(outside[p.side] / 60_000)} min from the ${p.side} of the film`,
      { measured: far.length, threshold: 0 },
      explain.continuesFar(p.side, p.side === 'start' ? startMs : endMs, outside[p.side], p.offsetMs - S),
    );
  }
  for (const side of ['start', 'end'] as const) {
    const p = beyond.find((x) => x.side === side);
    if (!p) continue;
    report.commonMaterial.continuesElsewhere[side] = true;
    warn(
      'EDGE_CONTINUES_ELSEWHERE',
      `${p.what} continues at another offset (${round1(p.offsetMs)} ms) ${side === 'start' ? 'before the start' : 'after the end'} of the common material, in the ${round1(outside[side] / 1000)} s ${side === 'start' ? 'before it' : 'after it'}: the Italian audio is cut at the boundary there`,
      round1(outside[side]),
      explain.edgeContinuesElsewhere(side, side === 'start' ? startMs : endMs, outside[side], p.what),
    );
  }
  pass('edges', {
    detail: `common material ${startMs}–${endMs} ms${beyond.length > 0 ? '; the film continues at another offset near the edge' : ''}`,
  });

  // Salti sotto il fotogramma (§9.1, dalla 0.18): ancore, punti e prove oltre
  // i confini a più della tolleranza ma a meno di un fotogramma da S. Il video
  // non salta di meno di un fotogramma: sono le tracce audio dei dischi.
  const finalS = report.offset?.offsetMs ?? anchorS;
  const shifts = videoS !== null ? [] : [
    ...report.anchors.filter((a) => a.outcome === 'shifted').map((a) => a.offsetMs),
    ...shiftedPoints.map((p) => p.offsetMs!),
    ...confidentProbes.filter((p) => gap(p.match!.offsetMs - S, frameMs) === 'subframe').map((p) => p.match!.offsetMs),
  ].map((o) => o - finalS);
  if (shifts.length > 0) {
    const largest = shifts.reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a));
    warn(
      'SUBFRAME_JUMPS',
      `${shifts.length} measure(s) match within a frame (${round1(frameMs)} ms) of the offset but beyond the tolerance, up to ${round1(largest)} ms: in those stretches the Italian track is off by that much`,
      round1(largest),
      explain.subframeJumps(shifts.length, largest, cal),
    );
  }

  // Copertura dei punti coerenti (§9.3).
  // Contano anche i punti spostati sotto il fotogramma: confermano lo stesso
  // film nella stessa versione (dalla 0.18).
  const problems: string[] = [];
  if (videoS !== null) {
    pass('checkpoint-distribution', {
      measured: validWindows.length,
      threshold: video!.stretches.length,
      detail: `replaced by the video: ${validWindows.length} valid windows for ${video!.stretches.length} stretches of the audio`,
    });
  } else if (confirming.length < v.minConsistentCheckpoints) {
    problems.push(`${confirming.length} consistent checkpoints (minimum ${v.minConsistentCheckpoints})`);
  }
  let maxGap = 0;
  for (let i = 1; i < confirming.length; i++) {
    maxGap = Math.max(maxGap, confirming[i]!.positionMs - confirming[i - 1]!.positionMs);
  }
  if (maxGap > v.maxCheckpointGapMs) {
    problems.push(`a gap of ${round1(maxGap / 60_000)} min between consistent checkpoints (maximum ${round1(v.maxCheckpointGapMs / 60_000)})`);
  }
  // Sul materiale della ricerca: i punti si distribuiscono lì, prima che le
  // prove oltre i confini lo allarghino (dalla 0.30.0).
  const edge = (searched.endMs - searched.startMs) * v.edgeFraction;
  const pct = Math.round(v.edgeFraction * 100);
  if (!confirming.some((p) => p.positionMs <= searched.startMs + edge)) {
    problems.push(`no consistent checkpoint in the first ${pct}% of the common material`);
  }
  if (!confirming.some((p) => p.positionMs >= searched.endMs - edge)) {
    problems.push(`no consistent checkpoint in the last ${pct}% of the common material`);
  }
  if (videoS === null && problems.length > 0) {
    return fail('checkpoint-distribution', 'TOO_FEW_CHECKPOINTS', problems.join('; '), {
      measured: confirming.length,
      threshold: v.minConsistentCheckpoints,
    }, explain.tooFewCheckpoints({
      confirming: confirming.length,
      minimum: v.minConsistentCheckpoints,
      maxGapMs: maxGap > v.maxCheckpointGapMs ? maxGap : null,
      missingStart: !confirming.some((p) => p.positionMs <= searched.startMs + edge),
      missingEnd: !confirming.some((p) => p.positionMs >= searched.endMs - edge),
      edgePercent: pct,
    }));
  }
  if (videoS === null) pass('checkpoint-distribution', { measured: confirming.length, threshold: v.minConsistentCheckpoints });

  const coverage = report.commonMaterial.coverage;
  const of = creditsStart === null ? 'of the reference video' : `of the film before the end credits (from ${creditsStart} ms)`;
  if (coverage < v.minCoverage) {
    return fail(
      'coverage',
      'LOW_COVERAGE',
      `the common material covers ${round1(coverage * 100)}% ${of} (minimum ${round1(v.minCoverage * 100)}%)`,
      { measured: coverage, threshold: v.minCoverage, ...(creditsStart === null ? {} : { detail: 'without the end credits' }) },
      explain.lowCoverage(
        coverage,
        creditsStart === null ? endMs - startMs : Math.max(0, Math.min(endMs, creditsStart) - startMs),
        creditsStart === null ? rv.durationMs : creditsStart - input.credits!.filmStartMs,
        creditsStart !== null,
      ),
    );
  }
  pass('coverage', { measured: coverage, threshold: v.minCoverage, ...(creditsStart === null ? {} : { detail: 'without the end credits' }) });

  // Sui non conclusivi non c'è una soglia di rifiuto propria: solo un avviso,
  // quando la copertura è comunque sufficiente.
  const inconclusive = points.filter((p) => p.outcome === 'inconclusive').length;
  const inconclusiveFraction = inconclusive / points.length;
  if (inconclusiveFraction > v.manyInconclusiveFraction) {
    warn(
      'MANY_INCONCLUSIVE',
      `${inconclusive} of ${points.length} checkpoints are inconclusive (silence, or a similar but not unique peak at the offset)`,
      round4(inconclusiveFraction),
      explain.manyInconclusive(inconclusive, points.length),
    );
  }

  // Controllo di trasferimento (§4.7): per ora dà solo avvisi.
  if (!input.transfer) throw missing('transfer probes');
  report.transfer = transferResult(input.transfer, cal);
  const transferOffset = report.transfer.offsetMs;
  // Tra formati diversi le tracce sono sfasate di 20–30 ms anche nello stesso
  // disco (decisione 3): lì vale una tolleranza più larga.
  const transferTol = input.transferSameFormat === false ? v.transferCrossFormatToleranceMs : tol;
  if (transferOffset === null) {
    Object.assign(check('transfer'), { result: 'fail', code: 'ITALIAN_UNVERIFIED' });
    warn('ITALIAN_UNVERIFIED', 'the Italian track does not correlate with the measure language in the donor', undefined, explain.italianUnverified(measure.language));
  } else if (Math.abs(transferOffset) > transferTol) {
    Object.assign(check('transfer'), { result: 'fail', code: 'ITALIAN_TRANSFER_OFFSET', measured: transferOffset, threshold: transferTol });
    warn(
      'ITALIAN_TRANSFER_OFFSET',
      `in the donor the Italian track is offset by ${transferOffset} ms from the measure language (tolerance ${transferTol} ms${input.transferSameFormat === false ? ', different formats' : ''})`,
      transferOffset,
      explain.italianOffOnDonor(transferOffset, measure.language, cal),
    );
  } else {
    pass('transfer', { measured: transferOffset, threshold: transferTol });
  }

  // Il controllo del finale (§9.7) si fa dopo il piano (`applyEndingCheck`):
  // senza titoli riconosciuti non c'è niente da controllare.
  if ((input.credits?.startMs ?? null) === null) pass('ending', { detail: 'end credits not recognized: no ending check' });
  // L'inizio dato con --credits-start lontano da quello su cui concordano i segnali (§4.11).
  const given = input.credits?.origin === 'option' ? input.credits.startMs : null;
  const measured = input.credits?.measuredStartMs ?? null;
  if (given !== null && measured !== null && Math.abs(given - measured) > cal.values.creditsAgreementMs) {
    warn(
      'CREDITS_START_DIFFERS',
      `--credits-start ${given} ms is ${round1(Math.abs(given - measured) / 1000)} s from the end credits start the signals agree on (${measured} ms): the ending is checked from ${given} ms`,
      round1(given - measured),
      explain.creditsStartDiffers(given, measured),
    );
  }

  return report;
}

// ---------------------------------------------------------------- finale

/** Fine dell'italiano nel piano, per il controllo del finale (§9.7). */
export interface EndingInput {
  /** Inizio dei titoli di coda accettato (§4.11); `null` se non riconosciuti. */
  creditsStartMs: number | null;
  /** Fine dell'italiano nel piano; `null` se dipende da una scelta in sospeso. */
  italianEndMs: number | null;
  /**
   * Con la fine in sospeso: la fine per ogni valore della scelta da cui
   * dipende (`--edge-mismatch` o `--tail`); `null` dove dipende da un'altra.
   */
  alternatives?: readonly { choice: string; value: string; italianEndMs: number | null }[];
}

/** Il controllo del finale nel report (`measurement.credits.ending`). */
export interface EndingReport {
  creditsStartMs: number | null;
  italianEndMs: number | null;
  /** Film senza italiano prima dei titoli, in ms; `null` se non si sa. */
  missingMs: number | null;
  /** `pass`, `fail`, `pending` (dipende da una scelta in sospeso), `not-recognized` (titoli non riconosciuti). */
  result: 'pass' | 'fail' | 'pending' | 'not-recognized';
  /** Con la fine in sospeso, i valori che lascerebbero il finale senza italiano: il merge li rifiuta. */
  refusedValues: { choice: string; value: string; missingMs: number }[];
}

/**
 * Il controllo del finale (§9.7, dalla 0.41), dopo il piano: con i titoli di
 * coda riconosciuti, l'italiano non deve fermarsi prima del loro inizio di più
 * di `endingToleranceMs`. Un rifiuto senza scelte (`ENDING_WITHOUT_ITALIAN`).
 * Si applica a un report idoneo e lo cambia; si può rifare con un piano
 * diverso (nel merge, dopo le scelte): il controllo si riscrive ogni volta.
 */
export function applyEndingCheck(report: DecisionReport, input: EndingInput, cal: Calibration): EndingReport | null {
  const check = report.checks.find((c) => c.name === 'ending')!;
  // Un rifiuto di un controllo prima: niente da controllare.
  if (report.decision !== 'eligible' && check.result !== 'fail') return null;
  if (check.result === 'fail') {
    report.reasons = report.reasons.filter((r) => r.code !== 'ENDING_WITHOUT_ITALIAN');
    if (report.reasons.length === 0) report.decision = 'eligible';
  }
  for (const k of ['code', 'measured', 'threshold', 'detail'] as const) delete check[k];
  const tolerance = cal.values.endingToleranceMs;
  const base = { creditsStartMs: input.creditsStartMs, italianEndMs: input.italianEndMs, refusedValues: [] as EndingReport['refusedValues'] };
  if (input.creditsStartMs === null) {
    Object.assign(check, { result: 'pass', detail: 'end credits not recognized: no ending check' });
    return { ...base, missingMs: null, result: 'not-recognized' };
  }
  const credits = input.creditsStartMs;
  const minutes = (ms: number) => round1(ms / 60_000);
  if (input.italianEndMs !== null) {
    const missingMs = Math.max(0, round1(credits - input.italianEndMs));
    if (missingMs > tolerance) {
      Object.assign(check, { result: 'fail', code: 'ENDING_WITHOUT_ITALIAN', measured: missingMs, threshold: tolerance });
      report.reasons.push({
        code: 'ENDING_WITHOUT_ITALIAN',
        message: `the Italian audio stops at ${round1(input.italianEndMs)} ms, ${minutes(missingMs)} min before the end credits start (${credits} ms): the end of the film would have no Italian`,
        explanation: explain.endingWithoutItalian({ italianEndMs: round1(input.italianEndMs), creditsStartMs: credits, missingMs, choice: null }),
      });
      report.decision = 'refused';
      return { ...base, missingMs, result: 'fail' };
    }
    Object.assign(check, { result: 'pass', measured: missingMs, threshold: tolerance });
    return { ...base, missingMs, result: 'pass' };
  }
  // La fine dipende da una scelta in sospeso: si guarda ogni valore.
  const known = (input.alternatives ?? []).filter((a) => a.italianEndMs !== null)
    .map((a) => ({ ...a, missingMs: Math.max(0, round1(credits - a.italianEndMs!)) }));
  const refused = known.filter((a) => a.missingMs > tolerance);
  if (known.length > 0 && refused.length === known.length) {
    const worst = Math.min(...refused.map((a) => a.missingMs));
    Object.assign(check, { result: 'fail', code: 'ENDING_WITHOUT_ITALIAN', measured: worst, threshold: tolerance });
    report.reasons.push({
      code: 'ENDING_WITHOUT_ITALIAN',
      message: `with any value of ${refused[0]!.choice} the Italian audio stops at least ${minutes(worst)} min before the end credits start (${credits} ms): the end of the film would have no Italian`,
      explanation: explain.endingWithoutItalian({ italianEndMs: null, creditsStartMs: credits, missingMs: worst, choice: refused[0]!.choice }),
    });
    report.decision = 'refused';
    return { ...base, missingMs: worst, result: 'fail', refusedValues: refused.map(({ choice, value, missingMs }) => ({ choice, value, missingMs })) };
  }
  const detail = refused.length > 0
    ? refused.map((a) => `with ${a.choice} ${a.value} the Italian audio would stop ${minutes(a.missingMs)} min before the end credits: refused at the merge`).join('; ')
    : 'the end of the Italian audio depends on a pending choice: checked again at the merge';
  Object.assign(check, { result: 'pass', threshold: tolerance, detail });
  return { ...base, missingMs: null, result: 'pending', refusedValues: refused.map(({ choice, value, missingMs }) => ({ choice, value, missingMs })) };
}
