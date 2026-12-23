import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { loadCalibration, type Calibration, type CalibrationName } from './calibration.js';
import { writeOutcomeReport } from './cli.js';
import { DyadrrError, EXIT_CODES, exitCodeFor, type Decision } from './codes.js';
import { isConfident, type AnchorOutcome, type ContradictionShape, type Match } from './decision.js';
import { parseOriginalLanguage } from './languages.js';
import { CONTENT_MARGIN_DB, bestPair, type TrackPair } from './measure.js';
import { REPORT_FORMAT, dyadrrVersion, type Report } from './report.js';
import { JOB_ID } from './runner.js';
import type { ToolVersions } from './tools.js';

// Le coppie reali della fase 1 (studio §15, punto 3): `dyadrr-pairs` lancia
// `dyadrr analyze` su un elenco di coppie, una alla volta e ognuna nel suo
// processo, e ne riassume i report per la taratura (decisione 12). Nella
// cartella dei risultati `<id>.json` (il report) e `<id>.log` (lo stderr di
// Dyadrr) per ogni coppia, `summary.json` e `summary.md` per la serie. Una
// coppia con `report` non si misura: entra nel riassunto con quel report,
// importato, anche senza i file. Il processo (segnali, argomenti) sta in
// `pairs-bin.ts`.

/** Le categorie di una coppia: le sette del punto 3, tre del punto 2 e `other` (§15). */
export const PAIR_CATEGORIES = {
  'uhd-bd': 'UHD Atmos against an old 5.1 BD',
  'long-silences': 'film with long silences',
  'disney-pixar': 'a Disney or Pixar film',
  'distributor-logos': 'different distributor logos',
  'dubbing-card': 'dubbing card at the end of the film',
  'non-english': 'a film not in English',
  'two-discs': 'a film on two discs',
  'different-cut': 'theatrical against extended',
  'different-speed': 'different framerate or speed',
  'different-film': 'two different films',
  other: 'other',
} as const;
export type PairCategory = keyof typeof PAIR_CATEGORIES;

/** Le categorie che il criterio di uscita della fase 1 chiede di coprire (§15, punto 3). */
export const PHASE1_CATEGORIES: readonly PairCategory[] = [
  'uhd-bd',
  'long-silences',
  'disney-pixar',
  'distributor-logos',
  'dubbing-card',
  'non-english',
  'two-discs',
];

/** Il criterio di uscita della fase 1 (§15): coppie minime, salti "di 1–2 fotogrammi". */
export const PHASE1 = { minPairs: 15, smallJumpFrames: 2 } as const;

/** Le chiavi di una coppia nell'elenco. */
export const PAIR_KEYS = ['input', 'report', 'expected', 'original-language', 'category', 'offset-ms', 'cause', 'note'] as const;

/** I verdetti di una coppia (§15). */
export const VERDICTS = ['ok', 'good-refused', 'wrong-merge', 'stale', 'error', 'cancelled', 'missing'] as const;
export type Verdict = (typeof VERDICTS)[number];

/** Una versione di Dyadrr che ha cambiato cosa scrive `analyze` sugli stessi file. */
export interface AnalysisChange {
  version: string;
  /** Cosa è cambiato, in inglese come il riassunto. */
  what: string;
  /** Se un report di prima di questa versione non vale più; altrimenti è solo una differenza. */
  stale: (report: Report) => boolean;
}

/**
 * I report importati (§15) valgono dalla prima versione di `dyadrr-pairs`,
 * con i picchi misurati dei punti di conferma.
 */
export const IMPORT_SINCE = '0.13.0';

/**
 * Le versioni dopo `IMPORT_SINCE` che hanno cambiato cosa scrive `analyze`
 * sugli stessi file (§15): misure, decisione, avvisi. Un report importato di
 * prima vale se nessuna lo rende superato (`stale`); le altre sono differenze,
 * elencate nel riassunto. Ogni PR che cambia l'analisi aggiunge qui la sua
 * versione (CONTRIBUTING.md).
 */
export const ANALYSIS_CHANGES: readonly AnalysisChange[] = [
  {
    version: '0.14.0',
    what: 'contradiction shape: a one-point stretch at an edge of the film is a jump',
    stale: (r) => r.measurement?.contradiction != null,
  },
  { version: '0.14.0', what: 'warning MAIN_TRACKS_DISAGREE', stale: () => false },
  { version: '0.14.0', what: 'transfer check on every track of the measure language', stale: () => false },
  { version: '0.16.0', what: 'Italian text subtitles taken; forced by blocks within the same format', stale: () => false },
  {
    version: '0.18.0',
    what: 'jumps below a frame: warning SUBFRAME_JUMPS instead of CHECKPOINT_CONTRADICTION; shifted checkpoints count for the distribution',
    stale: (r) => r.measurement?.contradiction != null,
  },
  {
    version: '0.19.0',
    what: 'a similar but not unique peak at the offset makes a checkpoint inconclusive, not unmatched',
    stale: (r) => r.measurement?.checkpoints?.some((c) => c.outcome === 'unmatched') ?? false,
  },
  {
    version: '0.20.0',
    what: 'another offset beyond a boundary near the edge of the film: warning EDGE_CONTINUES_ELSEWHERE, Italian cut at the boundary',
    stale: (r) => r.checks?.some((c) => c.name === 'edges' && c.result === 'fail') ?? false,
  },
  { version: '0.21.0', what: 'warning MAIN_TRACKS_DISAGREE only between main tracks of the same format', stale: () => false },
  {
    version: '0.21.0',
    what: 'measure pair: at equal similarity, the main tracks before the file order',
    stale: (r) => pairChoiceChanged(r),
  },
  {
    version: '0.21.2',
    what: 'integrity: a file whose last clusters end after the declared duration is not truncated',
    stale: (r) =>
      r.inputs?.some(
        (i) =>
          i?.integrity?.result === 'fail' &&
          i.integrity.lastTimestampMs != null &&
          i.integrity.declaredDurationMs != null &&
          i.integrity.lastTimestampMs > i.integrity.declaredDurationMs
      ) ?? false,
  },
  {
    version: '0.22.0',
    what: 'a silent checkpoint window moves to content at least 10 dB above the silence threshold, if there is any',
    stale: movedToFaintContent,
  },
  {
    version: '0.24.0',
    what: 'a checkpoint without a match is tried again on the other track pairs, each at its own offset on the anchor',
    stale: (r) => r.measurement?.checkpoints?.some((c) => c.outcome === 'unmatched') ?? false,
  },
  {
    version: '0.27.0',
    what: 'a boundary test with a similar but not unique peak at the offset is tried again nearby, instead of moving the boundary',
    // I test dei confini non sono nel report: può cambiare ogni report in cui
    // un confine non è all'estremo, cioè con delle ricerche oltre i confini.
    stale: (r) => (r.measurement?.edgeProbes?.length ?? 0) > 0,
  },
  {
    version: '0.28.0',
    what: 'video offset from scene cuts with --video-check (off by default): a diagnosis, or the offset of the merge after a confirmation',
    stale: () => false,
  },
  {
    version: '0.29.0',
    what: 'a unique peak at the offset, below nccMin but at least weakPeakNccMin, makes a checkpoint inconclusive, not unmatched',
    stale: (r) => r.measurement?.checkpoints?.some((c) => c.outcome === 'unmatched') ?? false,
  },
  {
    version: '0.30.0',
    what: 'boundaries as far as the film is at the offset: a quiet window with a confident peak is common material, probes at the offset move the boundary; Italian cut without a choice where the reference is silent beyond it',
    // Come per la 0.27.0: cambia ogni report con un confine non all'estremo.
    stale: (r) => (r.measurement?.edgeProbes?.length ?? 0) > 0,
  },
  {
    version: '0.31.0',
    what: 'with --video-check merge and a constant video: probes beyond the boundaries within the band of the video offset, and boundaries searched with the video where the audio is not enough',
    stale: (r) => r.measurement?.video?.mode === 'merge' && r.measurement.video.result === 'constant',
  },
  {
    version: '0.32.0',
    what: 'video check: one window for each stretch of the audio at one offset, and more only where a gap would exceed videoMaxGapMs (was 12 even windows)',
    stale: (r) => (r.measurement?.video ?? null) !== null,
  },
  {
    version: '0.33.0',
    what: 'end credits recognized from subtitles, chapters, audio and video: coverage on the film without the credits, ENDING_WITHOUT_ITALIAN when the Italian stops before them',
    // Cambia la copertura di ogni coppia misurata e aggiunge un rifiuto.
    stale: (r) => r.measurement != null && r.measurement.credits === undefined,
  },
  {
    version: '0.34.0',
    what: 'end credits: subtitle ends from the block headers when the index lacks them (MakeMKV), at least two samples without dialogue after the last dialogue, video read further back while all dark',
    // Cambia i titoli non riconosciuti e quelli riconosciuti senza nessuna fine dei sottotitoli.
    stale: (r) => r.measurement?.credits != null && (r.measurement.credits.startMs === null || r.measurement.credits.subtitles.length === 0),
  },
  {
    version: '0.37.0',
    what: 'end credits checked with the music and, if that is inconclusive, with the pictures when the common material stops near them: then it reaches the end of the film',
    // Cambia i report con i titoli e il materiale in comune che finisce prima della fine del film.
    stale: (r) => {
      const credits = r.measurement?.credits;
      const common = r.measurement?.commonMaterial;
      return credits?.startMs != null && common != null && r.measurement!.creditsCheck === undefined && common.endMs < credits.filmEndMs - 2000;
    },
  },
  {
    version: '0.40.0',
    what: 'video check: a valid window is needed only in the stretches of the audio with contradictory or unmatched checkpoints (end credits without scene cuts no longer leave the video insufficient)',
    // Cambia solo il video `insufficient`: può diventare costante.
    stale: (r) => r.measurement?.video?.result === 'insufficient',
  },
  {
    version: '0.42.1',
    what: 'HDR10+ recognized (it was read as HDR10): it can change which file has the better video',
    stale: hdr10PlusMatters,
  },
];

/**
 * Se un HDR10 del report, letto oggi come HDR10+, cambierebbe il controllo del
 * video (§3.2): a parità di risoluzione, il donatore supererebbe un
 * riferimento HLG o HDR10, o il riferimento pareggerebbe un donatore Dolby Vision.
 */
export function hdr10PlusMatters(r: Report): boolean {
  const reference = r.roles && r.inputs?.[r.roles.reference]?.video;
  const donor = r.roles && r.inputs?.[r.roles.donor]?.video;
  if (!reference || !donor || reference.width * reference.height !== donor.width * donor.height) return false;
  return donor.hdr === 'HDR10' ? reference.hdr === 'HDR10' || reference.hdr === 'HLG' : donor.hdr === 'DV' && reference.hdr === 'HDR10';
}

/**
 * Se un punto di conferma muto si è spostato su un tratto sotto E_min +
 * `CONTENT_MARGIN_DB`: dalla 0.22.0 si sposterebbe su un tratto più forte, se
 * c'è (§4.5, punto 2). Uno spostato su un tratto già sopra il margine resta
 * dov'è: era anche il più vicino sopra il margine.
 */
export function movedToFaintContent(r: Report): boolean {
  const silence = r.calibration?.values?.silenceDbfs;
  if (typeof silence !== 'number') return false;
  return r.measurement?.checkpoints?.some(
    (c) => c.positionMs !== c.requestedMs && c.energyDbfs !== null && c.energyDbfs < silence + CONTENT_MARGIN_DB,
  ) ?? false;
}

/** Una versione della taratura (§9.2) e cosa ha cambiato. */
export interface CalibrationChange {
  version: number;
  what: string;
  /** Se un report di una taratura di prima non vale più; altrimenti è solo una differenza. */
  stale: (report: Report) => boolean;
}

/** I report importati valgono dalla taratura della fase 1. */
export const CALIBRATION_SINCE = 4;

/**
 * Le versioni della taratura dopo `CALIBRATION_SINCE` (§9.2, §15). Come per
 * `ANALYSIS_CHANGES`: un report di una taratura di prima vale se nessuna lo
 * rende superato, e le altre sono differenze. Una taratura che cambia solo
 * avvisi non rende superato niente.
 */
export const CALIBRATION_CHANGES: readonly CalibrationChange[] = [
  {
    version: 5,
    what: 'ABRUPT_START above -25 dBFS (was -40); transfer tolerance 40 ms between different formats (transferCrossFormatToleranceMs)',
    stale: () => false,
  },
  {
    version: 6,
    what: 'values of the video check (videoSceneThreshold, videoWindowMs, videoWindowCount, videoMinCuts, videoMinWindows, videoMaxGapMs, videoAudioBandMs)',
    stale: () => false,
  },
  {
    version: 7,
    what: 'weakPeakNccMin 0.2: minimum similarity of a unique peak at the offset that makes a checkpoint inconclusive',
    stale: (r) => r.measurement?.checkpoints?.some((c) => c.outcome === 'unmatched') ?? false,
  },
  {
    version: 8,
    what: 'videoWindowCount and videoMinWindows removed: the video windows follow the stretches of the audio (one valid window for each)',
    // Lo rende superato la 0.32.0 dell'analisi, con le stesse finestre.
    stale: () => false,
  },
  {
    version: 9,
    what: 'values of the end credits and of the ending check (creditsAgreementMs, creditsMaxMs, creditsMaxFraction, creditsCenterDb, creditsDarkLuma, creditsSceneThreshold, creditsMaxCutsPerMin, endingToleranceMs)',
    // Lo rende superato la 0.33.0 dell'analisi, che misura i titoli.
    stale: () => false,
  },
  {
    version: 10,
    what: 'values of the check of the end credits with the pictures (creditsImageNccMin, creditsImageMargin)',
    // Lo rende superato la 0.37.0 dell'analisi, che verifica i titoli.
    stale: () => false,
  },
  {
    version: 11,
    what: 'thresholds of the explanations (lipSyncUnnoticedMs, lipSyncNoticedMs, sceneJumpMs)',
    // Solo le parole delle spiegazioni: la decisione non cambia.
    stale: () => false,
  },
  {
    version: 12,
    what: 'values of dyadrr dovi (doviWindows, doviMinWindows, doviMatchRatioMin, doviMaxEdgeMs, doviBarsFraction, doviLumaMaxDifference, doviLumaMinCorrelation)',
    // Li usa solo il comando `dovi`: l'analisi non li legge.
    stale: () => false,
  },
];

/**
 * La coppia di misura cambierebbe con la regola della 0.21.0 (decisione 7)?
 * Si rifà la scelta sui picchi delle coppie provate che il report conserva
 * (`roles.pairs`): alla posizione dell'ultima prova, quella dell'ancora
 * accettata, o sulla somiglianza più alta se nessuna era sicura.
 */
export function pairChoiceChanged(r: Report): boolean {
  const trials = r.roles?.pairs ?? [];
  const chosen = r.measurement?.pair;
  const ref = r.roles ? r.inputs[r.roles.reference] : null;
  const donor = r.roles ? r.inputs[r.roles.donor] : null;
  if (!chosen || trials.length === 0 || !r.calibration || !ref || !donor) return false;
  const keyOf = (t: TrackPair) => `${t.referenceTrackId}/${t.donorTrackId}/${t.mix}`;
  const ids = [...new Map(trials.map((t) => [keyOf(t), t])).values()];
  const pairs = ids.map((t) => ({
    reference: ref.audio.find((a) => a.id === t.referenceTrackId),
    donor: donor.audio.find((a) => a.id === t.donorTrackId),
  }));
  if (pairs.some((p) => !p.reference || !p.donor)) return false;
  const tracks = pairs as { reference: NonNullable<(typeof pairs)[number]['reference']>; donor: NonNullable<(typeof pairs)[number]['donor']> }[];
  const last = Math.max(...trials.map((t) => t.positionMs));
  const at = (i: number) => trials.find((t) => keyOf(t) === keyOf(ids[i]!) && t.positionMs === last)?.match ?? null;
  const all = ids.map((_, i) => i);
  const sure = all.filter((i) => isConfident(at(i), r.calibration!));
  const pick = sure.length > 0
    ? bestPair(sure, tracks, (i) => at(i)!.ncc)
    : bestPair(all, tracks, (i) => Math.max(...trials.filter((t) => keyOf(t) === keyOf(ids[i]!)).map((t) => t.match?.ncc ?? 0)));
  return keyOf(ids[pick]!) !== keyOf(chosen);
}

/** I campi di `summary.json`, nell'ordine in cui si scrivono. */
export const SUMMARY_FIELDS = [
  'dyadrr',
  'writtenAt',
  'list',
  'results',
  'versions',
  'criterion',
  'thresholds',
  'verdicts',
  'pairs',
] as const;

// ---------------------------------------------------------------- elenco

export interface PairSpec {
  id: string;
  /** I percorsi come nell'elenco. */
  inputs: [string, string];
  /** `eligible`: lo stesso film nella stessa versione; `refused`: una coppia da rifiutare. */
  expected: 'eligible' | 'refused';
  originalLanguage: string | null;
  categories: PairCategory[];
  /** S controllato a mano. */
  offsetMs: number | null;
  /** Per una coppia buona rifiutata, la causa trovata guardandola. */
  cause: string | null;
  note: string | null;
  /** Un report di `dyadrr analyze` già fatto, come nell'elenco: la coppia non si misura. */
  report: string | null;
}

const badList = (message: string) => new DyadrrError('BAD_ARGUMENTS', `pair list: ${message}`);

/**
 * Legge l'elenco delle coppie (§15): sezioni `[<id>]` con righe
 * `chiave=valore` come nel job, righe vuote e commenti `#`. Ogni problema è
 * `BAD_ARGUMENTS`, e si controlla tutto prima di misurare.
 */
export function parsePairList(text: string): PairSpec[] {
  const sections: Array<{ id: string; line: number; values: Map<string, string[]> }> = [];
  text.split('\n').forEach((raw, i) => {
    const n = i + 1;
    const line = raw.endsWith('\r') ? raw.slice(0, -1) : raw;
    if (line === '' || line.startsWith('#')) return;
    const header = /^\[(.*)\]$/.exec(line);
    if (header) {
      const id = header[1]!;
      if (!JOB_ID.test(id)) throw badList(`line ${n}: "${id}" is not a valid id (1 to 64 letters, digits, - and _)`);
      if (sections.some((s) => s.id === id)) throw badList(`line ${n}: the id "${id}" is used twice`);
      sections.push({ id, line: n, values: new Map() });
      return;
    }
    const eq = line.indexOf('=');
    if (eq <= 0) throw badList(`line ${n} is not [id], key=value or a # comment`);
    const section = sections.at(-1);
    if (!section) throw badList(`line ${n}: a key before the first [id]`);
    const key = line.slice(0, eq);
    if (!(PAIR_KEYS as readonly string[]).includes(key)) throw badList(`line ${n}: unknown key "${key}"`);
    const values = section.values.get(key) ?? [];
    if (values.length > 0 && key !== 'input' && key !== 'category') {
      throw badList(`line ${n}: "${key}" is given more than once in [${section.id}]`);
    }
    values.push(line.slice(eq + 1));
    section.values.set(key, values);
  });
  if (sections.length === 0) throw badList('no pairs: each pair starts with [id]');

  return sections.map(({ id, values }): PairSpec => {
    const bad = (message: string) => badList(`[${id}]: ${message}`);
    const one = (key: string) => values.get(key)?.[0] ?? null;
    const inputs = values.get('input') ?? [];
    if (inputs.length !== 2) throw bad(`expected two input lines, found ${inputs.length}`);
    if (inputs.some((p) => p === '')) throw bad('an input is empty');
    if (one('report') === '') throw bad('report is empty');
    const expected = one('expected');
    if (expected === null) throw bad('expected is missing: eligible or refused');
    if (expected !== 'eligible' && expected !== 'refused') throw bad(`expected "${expected}": eligible or refused`);
    const categories = [...new Set(values.get('category') ?? [])];
    for (const c of categories) {
      if (!(c in PAIR_CATEGORIES)) throw bad(`unknown category "${c}" (${Object.keys(PAIR_CATEGORIES).join(', ')})`);
    }
    const offset = one('offset-ms');
    if (offset !== null && !/^-?\d+(\.\d+)?$/.test(offset)) throw bad(`offset-ms "${offset}" is not a number of ms`);
    const originalLanguage = one('original-language');
    if (originalLanguage !== null) {
      try {
        parseOriginalLanguage(originalLanguage);
      } catch (e) {
        throw bad((e as Error).message);
      }
    }
    return {
      id,
      inputs: [inputs[0]!, inputs[1]!],
      expected,
      originalLanguage,
      categories: categories as PairCategory[],
      offsetMs: offset === null ? null : Number(offset),
      cause: one('cause'),
      note: one('note'),
      report: one('report'),
    };
  });
}

/** Gli argomenti di `dyadrr analyze` per una coppia, con i percorsi assoluti. */
export function pairArguments(spec: PairSpec, cwd: string, reportPath: string): string[] {
  return [
    'analyze',
    ...spec.inputs.map((p) => resolve(cwd, p)),
    ...(spec.originalLanguage === null ? [] : [`--original-language=${spec.originalLanguage}`]),
    `--report=${reportPath}`,
    '--progress=json',
  ];
}

/** La cartella dei risultati per default: `<nome dell'elenco senza estensione>-results`, accanto all'elenco. */
export function defaultResults(listPath: string): string {
  return join(dirname(listPath), `${basename(listPath, extname(listPath))}-results`);
}

/**
 * Un report che c'è già si riusa (§15) se ha la stessa versione del formato,
 * di Dyadrr e della taratura, gli stessi ingressi e la stessa lingua
 * originale, e una decisione `eligible` o `refused`.
 */
export function reusable(
  report: Report | null,
  spec: PairSpec,
  cwd: string,
  current: { dyadrr: string; calibration: number },
): boolean {
  if (report === null || report.format !== REPORT_FORMAT || report.mode !== 'analyze') return false;
  if (report.decision !== 'eligible' && report.decision !== 'refused') return false;
  if (report.dyadrr !== current.dyadrr || report.calibration?.version !== current.calibration) return false;
  const files = report.arguments?.files ?? [];
  const inputs = spec.inputs.map((p) => resolve(cwd, p));
  return files.length === 2 && files.every((f, i) => f === inputs[i])
    && (report.arguments.originalLanguage ?? null) === spec.originalLanguage;
}

/** Confronta due versioni `x.y.z`: negativo se `a` è più vecchia. */
export function compareVersions(a: string, b: string): number {
  const parts = (v: string) => v.split('-')[0]!.split('.').map((n) => Number(n) || 0);
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
}

/** Un report importato: la sua versione, le differenze da oggi, e perché non vale più. */
export interface Imported {
  from: string;
  differences: string[];
  /** `null` se vale. */
  stale: string | null;
}

/**
 * Controlla un report importato (§15). Un report che non è di questa coppia è
 * un errore dell'elenco, `BAD_ARGUMENTS`: non è un'analisi, non ha misurato
 * (`error`, `cancelled`), ha altri file (per nome, in qualsiasi ordine) o
 * un'altra lingua originale. Uno di un altro formato, di prima di
 * `IMPORT_SINCE`, di un'altra taratura o superato da `ANALYSIS_CHANGES` è
 * `stale`: la coppia va rimisurata.
 */
export function checkImport(
  report: Report | null,
  spec: PairSpec,
  current: { dyadrr: string; calibration: number },
): Imported {
  const bad = (message: string) => badList(`[${spec.id}]: report ${spec.report}: ${message}`);
  if (report === null) throw bad('cannot be read as a Dyadrr report');
  if (report.mode !== 'analyze') throw bad(`is not an analysis (mode ${report.mode})`);
  if (report.decision !== 'eligible' && report.decision !== 'refused') {
    throw bad(`has decision ${report.decision}: only eligible or refused can be imported`);
  }
  const names = (paths: readonly string[]) => paths.map((f) => f.split(/[\\/]/).pop()!).sort();
  const files = report.arguments?.files ?? [];
  if (files.length !== 2 || JSON.stringify(names(files)) !== JSON.stringify(names(spec.inputs))) {
    throw bad(`is about other files (${names(files).join(', ')})`);
  }
  if ((report.arguments.originalLanguage ?? null) !== spec.originalLanguage) {
    throw bad(`has original language ${report.arguments.originalLanguage ?? 'none'}, the list ${spec.originalLanguage ?? 'none'}`);
  }
  const from = report.dyadrr;
  const later = ANALYSIS_CHANGES.filter((c) => compareVersions(c.version, from) > 0);
  const outdated = later.find((c) => c.stale(report));
  const calFrom = report.calibration?.version ?? null;
  const calLater = CALIBRATION_CHANGES.filter((c) => calFrom !== null && c.version > calFrom && c.version <= current.calibration);
  // Ogni versione dopo quella del report deve essere elencata: una taratura
  // che non si conosce rende superato il report.
  const calKnown = calFrom !== null && calFrom >= CALIBRATION_SINCE && calFrom <= current.calibration
    && calLater.length === current.calibration - calFrom;
  const calOutdated = calLater.find((c) => c.stale(report));
  const stale = report.format !== REPORT_FORMAT ? `report format ${report.format}, now ${REPORT_FORMAT}`
    : compareVersions(from, IMPORT_SINCE) < 0 ? `Dyadrr ${from}, imports start from ${IMPORT_SINCE}`
    : !calKnown ? `calibration ${calFrom ?? 'none'}, now ${current.calibration}`
    : calOutdated ? `calibration ${calFrom}, changed in calibration ${calOutdated.version}: ${calOutdated.what}`
    : outdated ? `Dyadrr ${from}, changed in ${outdated.version}: ${outdated.what}`
    : null;
  const differences = [
    ...later.filter((c) => !c.stale(report)).map((c) => `${c.version}: ${c.what}`),
    ...calLater.filter((c) => !c.stale(report)).map((c) => `calibration ${c.version}: ${c.what}`),
  ];
  return { from, differences, stale };
}

// ---------------------------------------------------------------- riassunto di una coppia

/** Un gruppo di picchi: quanti, e il minimo (sicuri a S) o il massimo (gli altri) di NCC e rapporto. */
export interface PeakGroup {
  count: number;
  ncc: number | null;
  ratio: number | null;
}

/** I margini di una coppia rispetto alle soglie provvisorie (§15). */
export interface PairMargins {
  /** Picchi dei punti con energia almeno E_min. */
  secureAtS: PeakGroup & { energyDbfs: number | null };
  unsureAtS: PeakGroup;
  secureElsewhere: PeakGroup;
  unsureElsewhere: PeakGroup;
  /** Punti sotto E_min, e quanti avevano comunque un picco sicuro a S. */
  silent: { count: number; secureAtS: number };
  /** Differenza più grande nel controllo di integrità dei due ingressi. */
  integrityGapMs: number | null;
  /** Dal piano: buchi senza italiano e livello dopo il taglio iniziale. */
  startGapMs: number | null;
  endGapMs: number | null;
  cutLevelDbfs: number | null;
}

export interface PairSummary {
  id: string;
  categories: PairCategory[];
  expected: PairSpec['expected'];
  manualOffsetMs: number | null;
  cause: string | null;
  note: string | null;
  /** Il report, nella cartella dei risultati; `null` senza report. */
  report: string | null;
  /** Il report c'era già ed è stato riusato. */
  reused: boolean;
  /** Il report è stato importato con `report`: la sua versione e le differenze da oggi. */
  imported: { from: string; differences: string[] } | null;
  verdict: Verdict;
  detail: string | null;
  decision: Decision | null;
  code: string | null;
  message: string | null;
  dyadrr: string | null;
  tools: ToolVersions | null;
  calibration: number | null;
  durationMs: number | null;
  /** Byte letti dai due file. */
  bytesRead: number | null;
  measureLanguage: string | null;
  pair: TrackPair | null;
  offset: { anchorMs: number; offsetMs: number; dispersionMs: number; manualDifferenceMs: number | null } | null;
  anchors: Array<{ positionMs: number; offsetMs: number; ncc: number; ratio: number; outcome: AnchorOutcome }>;
  checkpoints: { total: number; added: number; consistent: number; shifted: number; inconclusive: number; contradictory: number; unmatched: number } | null;
  drift: { msPerHour: number; totalMs: number; spanMs: number } | null;
  contradiction: ContradictionShape | null;
  /** Controllo del video (studio §4.10, dalla 0.28.0): esito e spostamento; `null` se non letto. */
  video: { result: string; offsetMs: number | null } | null;
  coverage: number | null;
  transfer: { offsetMs: number | null; confident: number; probes: number } | null;
  warnings: string[];
  margins: PairMargins | null;
}

const round3 = (x: number) => Math.round(x * 1000) / 1000;
const round1 = (x: number) => Math.round(x * 10) / 10;
const minOf = (xs: readonly number[]) => (xs.length > 0 ? Math.min(...xs) : null);
const maxOf = (xs: readonly number[]) => (xs.length > 0 ? Math.max(...xs) : null);

function verdictOf(spec: PairSpec, report: Report | null, tolerance: number | null): { verdict: Verdict; detail: string | null } {
  if (report === null) return { verdict: 'missing', detail: null };
  switch (report.decision) {
    case 'cancelled':
      return { verdict: 'cancelled', detail: null };
    case 'error':
      return { verdict: 'error', detail: report.reasons[0]?.code ?? null };
    case 'refused':
      return spec.expected === 'refused'
        ? { verdict: 'ok', detail: null }
        : { verdict: 'good-refused', detail: spec.cause === null ? 'no cause given' : null };
    case 'eligible': {
      if (spec.expected === 'refused') return { verdict: 'wrong-merge', detail: 'eligible, but expected refused' };
      const offset = report.measurement?.offset?.offsetMs;
      if (spec.offsetMs !== null && offset != null && tolerance !== null && Math.abs(offset - spec.offsetMs) > tolerance) {
        return { verdict: 'wrong-merge', detail: `S = ${offset} ms, ${spec.offsetMs} ms by hand` };
      }
      return { verdict: 'ok', detail: null };
    }
  }
}

function group(peaks: readonly Match[], pick: (xs: readonly number[]) => number | null): PeakGroup {
  const ncc = pick(peaks.map((p) => p.ncc));
  const ratio = pick(peaks.map((p) => p.ratio));
  return { count: peaks.length, ncc: ncc === null ? null : round3(ncc), ratio: ratio === null ? null : round3(ratio) };
}

/** I margini dai picchi misurati, dall'integrità degli ingressi e dal piano. */
function marginsOf(report: Report, cal: Calibration): PairMargins | null {
  const m = report.measurement;
  const anchorMs = m?.anchors.find((a) => a.outcome === 'accepted')?.offsetMs ?? null;
  const gaps = report.inputs.flatMap((f) => {
    if (!f) return [];
    const i = f.integrity;
    const tracks = i.tracks.flatMap((t) => (t.endMs !== null && t.expectedEndMs !== null ? [Math.abs(t.endMs - t.expectedEndMs)] : []));
    const declared = i.declaredDurationMs !== null && i.lastTimestampMs !== null
      ? [Math.min(Math.abs(i.lastTimestampMs - i.declaredDurationMs), Math.abs(i.lastTimestampMs - (f.startTimeMs ?? 0) - i.declaredDurationMs))]
      : [];
    return [...tracks, ...declared];
  });
  const integrityGapMs = maxOf(gaps);
  if (!m && integrityGapMs === null) return null;

  const secureAtS: Array<Match & { energyDbfs: number }> = [];
  const unsureAtS: Match[] = [];
  const secureElsewhere: Match[] = [];
  const unsureElsewhere: Match[] = [];
  const silent = { count: 0, secureAtS: 0 };
  const atS = (p: Match) => anchorMs !== null && Math.abs(p.offsetMs - anchorMs) <= cal.values.toleranceMs;
  for (const c of m?.checkpoints ?? []) {
    const peaks = [c.local, c.wide].filter((p): p is Match => p != null);
    if (c.energyDbfs === null || c.energyDbfs < cal.values.silenceDbfs) {
      silent.count++;
      if (peaks.some((p) => isConfident(p, cal) && atS(p))) silent.secureAtS++;
      continue;
    }
    for (const p of peaks) {
      if (isConfident(p, cal)) (atS(p) ? secureAtS.push({ ...p, energyDbfs: c.energyDbfs }) : secureElsewhere.push(p));
      else (atS(p) ? unsureAtS : unsureElsewhere).push(p);
    }
  }
  const energy = minOf(secureAtS.map((p) => p.energyDbfs));
  const plan = report.plan;
  return {
    secureAtS: { ...group(secureAtS, minOf), energyDbfs: energy === null ? null : round1(energy) },
    unsureAtS: group(unsureAtS, maxOf),
    secureElsewhere: group(secureElsewhere, maxOf),
    unsureElsewhere: group(unsureElsewhere, maxOf),
    silent,
    integrityGapMs: integrityGapMs === null ? null : round1(integrityGapMs),
    startGapMs: plan?.start.gapMs ?? null,
    endGapMs: plan?.end.gapMs ?? null,
    cutLevelDbfs: plan?.start.cutLevelDbfs ?? null,
  };
}

/**
 * Il riassunto di una coppia dal suo report (§15); `report` è `null` se manca.
 * Un report importato superato non entra nelle misure: verdetto `stale`.
 */
export function summarizePair(
  spec: PairSpec,
  report: Report | null,
  file: string | null,
  reused: boolean,
  imported: Imported | null = null,
): PairSummary {
  if (imported?.stale) {
    return {
      ...summarizePair(spec, null, null, false),
      report: file,
      imported: { from: imported.from, differences: imported.differences },
      verdict: 'stale',
      detail: imported.stale,
      dyadrr: imported.from,
    };
  }
  const cal = report?.calibration ?? null;
  const m = report?.measurement ?? null;
  const offset = m?.offset ?? null;
  const count = (o: string) => m?.checkpoints.filter((c) => c.outcome === o).length ?? 0;
  return {
    id: spec.id,
    categories: spec.categories,
    expected: spec.expected,
    manualOffsetMs: spec.offsetMs,
    cause: spec.cause,
    note: spec.note,
    report: report === null ? null : file,
    reused: report !== null && reused,
    imported: report !== null && imported ? { from: imported.from, differences: imported.differences } : null,
    ...verdictOf(spec, report, cal?.values.toleranceMs ?? null),
    decision: report?.decision ?? null,
    code: report?.reasons[0]?.code ?? null,
    message: report?.reasons[0]?.message ?? null,
    dyadrr: report?.dyadrr ?? null,
    tools: report?.tools ?? null,
    calibration: cal?.version ?? null,
    durationMs: report?.durationMs ?? null,
    bytesRead: m ? m.bytesRead.reference + m.bytesRead.donor : null,
    measureLanguage: m?.language ?? null,
    pair: m?.pair ?? null,
    offset: offset && {
      anchorMs: offset.anchorMs,
      offsetMs: offset.offsetMs,
      dispersionMs: offset.dispersionMs,
      manualDifferenceMs: spec.offsetMs === null ? null : round1(offset.offsetMs - spec.offsetMs),
    },
    anchors: (m?.anchors ?? []).map((a) => ({
      positionMs: a.positionMs,
      offsetMs: a.offsetMs,
      ncc: round3(a.ncc),
      ratio: round3(a.ratio),
      outcome: a.outcome,
    })),
    checkpoints: m && {
      total: m.checkpoints.length,
      added: m.checkpoints.filter((c) => c.added).length,
      consistent: count('consistent'),
      shifted: count('shifted'),
      inconclusive: count('inconclusive'),
      contradictory: count('contradictory'),
      unmatched: count('unmatched'),
    },
    drift: m?.drift ?? null,
    contradiction: m?.contradiction ?? null,
    video: m?.video ? { result: m.video.result, offsetMs: m.video.offsetMs } : null,
    coverage: m?.commonMaterial?.coverage ?? null,
    transfer: m?.transfer ? { offsetMs: m.transfer.offsetMs, confident: m.transfer.confident, probes: m.transfer.probes.length } : null,
    warnings: (report?.warnings ?? []).map((w) => w.code),
    margins: report && cal ? marginsOf(report, cal) : null,
  };
}

// ---------------------------------------------------------------- riassunto della serie

/** Un margine della serie, con la coppia che lo dà. */
export interface SeriesMargin {
  value: number;
  pair: string;
}

export interface Threshold {
  /** Il valore nella taratura versionata. */
  value: number;
  provisional: boolean;
  margins: Record<string, SeriesMargin | null>;
}

export interface Summary {
  dyadrr: string;
  writtenAt: string;
  list: string;
  results: string;
  /** Le versioni delle coppie con un report; `mixed` se non sono tutte uguali. */
  versions: { dyadrr: string[]; calibration: number[]; tools: ToolVersions[]; mixed: boolean };
  criterion: {
    measured: { value: number; required: number };
    categories: { covered: Partial<Record<PairCategory, number>>; missing: PairCategory[] };
    wrongMerges: string[];
    goodRefused: { withCause: string[]; withoutCause: string[] };
    /** Coppie `uhd-bd` buone con un report, e quante sono rifiutate per salti di 1–2 fotogrammi. */
    uhdBdSmallJumps: { pairs: number; refused: number; fraction: number | null };
    met: boolean;
  };
  thresholds: Partial<Record<CalibrationName, Threshold>>;
  verdicts: Record<Verdict, number>;
  pairs: PairSummary[];
}

/** La coppia con il valore più basso (`min`) o più alto di un margine. */
function extreme(pairs: readonly PairSummary[], get: (p: PairSummary) => number | null | undefined, way: 'min' | 'max'): SeriesMargin | null {
  let best: SeriesMargin | null = null;
  for (const p of pairs) {
    const value = get(p);
    if (value == null) continue;
    if (best === null || (way === 'min' ? value < best.value : value > best.value)) best = { value, pair: p.id };
  }
  return best;
}

/**
 * Salti tutti di al più 2 fotogrammi, arrotondati (§15, criterio di uscita).
 * Non con il video costante (§4.10): lì il video non salta, sono le tracce di
 * misura a non andare a tempo tra loro.
 */
const smallJumps = (p: PairSummary) =>
  p.code === 'CHECKPOINT_CONTRADICTION' && p.video?.result !== 'constant' && p.contradiction !== null && p.contradiction.kind !== 'noise'
  && p.contradiction.jumps.length > 0
  && p.contradiction.jumps.every((j) => Math.round(Math.abs(j.frames)) <= PHASE1.smallJumpFrames);

/** Il riassunto della serie (§15): criterio di uscita della fase 1, margini delle soglie, verdetti. */
export function summarizeSeries(
  pairs: PairSummary[],
  x: { list: string; results: string; calibration: Calibration; at?: Date },
): Summary {
  const measured = pairs.filter((p) => p.decision === 'eligible' || p.decision === 'refused');
  const good = pairs.filter((p) => p.expected === 'eligible');
  const covered: Partial<Record<PairCategory, number>> = {};
  for (const p of measured) for (const c of p.categories) covered[c] = (covered[c] ?? 0) + 1;
  const missing = PHASE1_CATEGORIES.filter((c) => covered[c] === undefined);
  const wrongMerges = pairs.filter((p) => p.verdict === 'wrong-merge').map((p) => p.id);
  const goodRefused = pairs.filter((p) => p.verdict === 'good-refused');
  const uhdBd = measured.filter((p) => p.expected === 'eligible' && p.categories.includes('uhd-bd'));
  const uhdBdRefused = uhdBd.filter(smallJumps).length;
  const withoutCause = goodRefused.filter((p) => p.cause === null).map((p) => p.id);

  const v = x.calibration.values;
  const threshold = (name: CalibrationName, margins: Threshold['margins']): Threshold => ({
    value: v[name],
    provisional: x.calibration.provisional.includes(name),
    margins,
  });
  const distinct = <T>(values: T[]) => [...new Map(values.map((t) => [JSON.stringify(t), t])).values()];
  const versions = {
    dyadrr: distinct(measured.flatMap((p) => (p.dyadrr === null ? [] : [p.dyadrr]))),
    calibration: distinct(measured.flatMap((p) => (p.calibration === null ? [] : [p.calibration]))),
    tools: distinct(measured.flatMap((p) => (p.tools === null ? [] : [p.tools]))),
  };
  const verdicts = Object.fromEntries(VERDICTS.map((k) => [k, pairs.filter((p) => p.verdict === k).length])) as Record<Verdict, number>;

  return {
    dyadrr: dyadrrVersion(),
    writtenAt: (x.at ?? new Date()).toISOString(),
    list: x.list,
    results: x.results,
    versions: { ...versions, mixed: Object.values(versions).some((list) => list.length > 1) },
    criterion: {
      measured: { value: measured.length, required: PHASE1.minPairs },
      categories: { covered, missing },
      wrongMerges,
      goodRefused: { withCause: goodRefused.filter((p) => p.cause !== null).map((p) => p.id), withoutCause },
      uhdBdSmallJumps: {
        pairs: uhdBd.length,
        refused: uhdBdRefused,
        fraction: uhdBd.length === 0 ? null : round3(uhdBdRefused / uhdBd.length),
      },
      met: measured.length >= PHASE1.minPairs && missing.length === 0 && wrongMerges.length === 0
        && withoutCause.length === 0 && uhdBd.length > 0,
    },
    thresholds: {
      nccMin: threshold('nccMin', {
        secureAtSMin: extreme(good, (p) => p.margins?.secureAtS.ncc, 'min'),
        unsureAtSMax: extreme(good, (p) => p.margins?.unsureAtS.ncc, 'max'),
        unsureElsewhereMax: extreme(pairs, (p) => p.margins?.unsureElsewhere.ncc, 'max'),
      }),
      peakRatioMin: threshold('peakRatioMin', {
        secureAtSMin: extreme(good, (p) => p.margins?.secureAtS.ratio, 'min'),
        unsureAtSMax: extreme(good, (p) => p.margins?.unsureAtS.ratio, 'max'),
        unsureElsewhereMax: extreme(pairs, (p) => p.margins?.unsureElsewhere.ratio, 'max'),
      }),
      silenceDbfs: threshold('silenceDbfs', {
        secureAtSEnergyMin: extreme(pairs, (p) => p.margins?.secureAtS.energyDbfs, 'min'),
      }),
      integrityToleranceMs: threshold('integrityToleranceMs', {
        gapMax: extreme(pairs, (p) => p.margins?.integrityGapMs, 'max'),
      }),
      longGapWithoutItalianMs: threshold('longGapWithoutItalianMs', {
        gapMax: extreme(pairs, (p) => maxOf([p.margins?.startGapMs, p.margins?.endGapMs].filter((g): g is number => g != null)), 'max'),
      }),
      abruptStartDbfs: threshold('abruptStartDbfs', {
        cutLevelMax: extreme(pairs, (p) => p.margins?.cutLevelDbfs, 'max'),
      }),
    },
    verdicts,
    pairs,
  };
}

// ---------------------------------------------------------------- summary.md

const cell = (text: string | number | null | undefined) =>
  text === null || text === undefined || text === '' ? '—' : String(text).replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ');
const yes = (ok: boolean) => (ok ? 'yes' : 'no');
const margin = (m: SeriesMargin | null | undefined) => (m ? `${m.value} (${m.pair})` : '—');

/** Le coppie con un report importato, con la versione e le differenze da oggi. */
function importedLines(pairs: readonly PairSummary[]): string[] {
  const imported = pairs.filter((p) => p.imported !== null);
  if (imported.length === 0) return [];
  return [
    '',
    'Imported reports (not measured by this run):',
    '',
    ...imported.map((p) => `- ${cell(p.id)}: Dyadrr ${p.imported!.from}`
      + `${p.verdict === 'stale' ? `, stale (${cell(p.detail)})` : ''}`
      + `${p.imported!.differences.length > 0 ? `; differences: ${p.imported!.differences.map(cell).join('; ')}` : ''}`),
  ];
}

/** `summary.md`: il riassunto da leggere e da portare nella PR della decisione 12. Nomina le coppie solo con l'id. */
export function summaryMarkdown(s: Summary): string {
  const c = s.criterion;
  const tools = s.versions.tools.map((t) => `mkvmerge ${t.mkvmerge}, ffmpeg ${t.ffmpeg}`).join('; ') || '—';
  const lines = [
    '# Dyadrr pairs',
    '',
    `Written by dyadrr-pairs ${s.dyadrr} on ${s.writtenAt}. Reports: Dyadrr ${s.versions.dyadrr.join(', ') || '—'}, `
      + `calibration ${s.versions.calibration.join(', ') || '—'}, ${tools}.`,
    ...(s.versions.mixed ? ['', '**Warning:** the pairs were not all measured with the same versions.'] : []),
    ...importedLines(s.pairs),
    '',
    '## Phase 1 exit criterion',
    '',
    '| Criterion | Value | Required | Met |',
    '|---|---|---|---|',
    `| Pairs measured | ${c.measured.value} | at least ${c.measured.required} | ${yes(c.measured.value >= c.measured.required)} |`,
    `| Categories of point 3 | ${PHASE1_CATEGORIES.length - c.categories.missing.length} of ${PHASE1_CATEGORIES.length}`
      + `${c.categories.missing.length > 0 ? ` (missing: ${c.categories.missing.join(', ')})` : ''} | all | ${yes(c.categories.missing.length === 0)} |`,
    `| Wrong merges | ${c.wrongMerges.length}${c.wrongMerges.length > 0 ? ` (${c.wrongMerges.join(', ')})` : ''} | 0 | ${yes(c.wrongMerges.length === 0)} |`,
    `| Good pairs refused without a cause | ${c.goodRefused.withoutCause.length}`
      + `${c.goodRefused.withoutCause.length > 0 ? ` (${c.goodRefused.withoutCause.join(', ')})` : ''} | 0 | ${yes(c.goodRefused.withoutCause.length === 0)} |`,
    `| Good uhd-bd pairs refused for jumps of 1–2 frames | ${c.uhdBdSmallJumps.refused} of ${c.uhdBdSmallJumps.pairs}`
      + `${c.uhdBdSmallJumps.fraction === null ? '' : ` (${Math.round(c.uhdBdSmallJumps.fraction * 100)}%)`} | measured | ${yes(c.uhdBdSmallJumps.pairs > 0)} |`,
    '',
    `Criterion met: **${yes(c.met)}**.`,
    '',
    '## Pairs',
    '',
    '| Pair | Categories | Expected | Decision | Verdict | S (ms) | Dispersion (ms) | Anchors (secure) | Checkpoints c/s/i/x/u | Coverage | Lowest secure NCC / ratio | Warnings |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|',
    ...s.pairs.map((p) => {
      const k = p.checkpoints;
      const secure = p.anchors.filter((a) => a.outcome === 'accepted' || a.outcome === 'agrees' || a.outcome === 'shifted' || a.outcome === 'disagrees').length;
      const m = p.margins?.secureAtS;
      return `| ${cell(p.id)} | ${cell(p.categories.join(', '))} | ${p.expected} | ${cell(p.decision === null ? null : `${p.decision}${p.code ? ` ${p.code}` : ''}`)} `
        + `| ${p.verdict}${p.detail ? ` (${cell(p.detail)})` : ''}${p.imported ? ` (imported, ${p.imported.from})` : ''} | ${cell(p.offset?.offsetMs)} | ${cell(p.offset?.dispersionMs)} `
        + `| ${p.anchors.length === 0 ? '—' : `${secure} of ${p.anchors.length}`} `
        + `| ${k ? `${k.consistent}/${k.shifted}/${k.inconclusive}/${k.contradictory}/${k.unmatched}` : '—'} | ${cell(p.coverage === null ? null : round3(p.coverage))} `
        + `| ${m && m.count > 0 ? `${m.ncc} / ${m.ratio}` : '—'} | ${cell([...new Set(p.warnings)].join(', '))} |`;
    }),
    '',
    '## Thresholds',
    '',
    '| Parameter | Value | Provisional | Margins |',
    '|---|---|---|---|',
    ...Object.entries(s.thresholds).map(([name, t]) => {
      const margins = Object.entries(t.margins).map(([k, m]) => `${k} ${margin(m)}`).join('; ');
      return `| \`${name}\` | ${t.value} | ${yes(t.provisional)} | ${margins} |`;
    }),
    '',
    '## Refusals and errors',
    '',
    '| Pair | Verdict | Code | Message | Cause |',
    '|---|---|---|---|---|',
    ...s.pairs
      .filter((p) => p.decision === 'refused' || p.decision === 'error' || p.verdict === 'stale')
      .map((p) => `| ${cell(p.id)} | ${p.verdict} | ${cell(p.code)} | ${cell(p.message ?? p.detail)} | ${cell(p.cause)} |`),
    '',
  ];
  return lines.join('\n');
}

// ---------------------------------------------------------------- la serie

export interface PairsOptions {
  /** L'elenco delle coppie. */
  list: string;
  /** La cartella dei risultati; per default accanto all'elenco (`defaultResults`). */
  results?: string;
  /** Solo queste coppie; le altre entrano nel riassunto con il report che hanno già. */
  only?: readonly string[];
  /** Rimisura anche le coppie con un report riusabile. */
  again?: boolean;
  /** Cartella da cui si risolvono i percorsi relativi; per default quella del processo. */
  cwd?: string;
  /** Il segnale di stop: la coppia in corso riceve SIGTERM e la serie si ferma. */
  signal?: AbortSignal;
  /** Come si lancia Dyadrr; per default `bin.js` di questo pacchetto con questo Node. */
  dyadrr?: readonly string[];
  env?: NodeJS.ProcessEnv;
  /** Righe di avanzamento (stderr). */
  log?: (line: string) => void;
  /** I percorsi del riassunto (stdout). */
  stdout?: (text: string) => void;
}

async function readReport(path: string): Promise<Report | null> {
  try {
    const report = JSON.parse(await readFile(path, 'utf8')) as Report;
    return typeof report.decision === 'string' && Array.isArray(report.reasons) ? report : null;
  } catch {
    return null;
  }
}

/** Scrive con un nome temporaneo che inizia con un punto e rinomina. */
async function writeAtomic(path: string, text: string): Promise<void> {
  const temp = join(dirname(path), `.${basename(path)}.${process.pid}.tmp`);
  try {
    await writeFile(temp, text);
    await rename(temp, path);
  } catch (e) {
    await rm(temp, { force: true });
    throw e;
  }
}

const duration = (ms: number) => (ms < 60_000 ? `${Math.round(ms / 1000)} s` : `${Math.round(ms / 60_000)} min`);

/**
 * La serie (§15): legge e controlla l'elenco, lancia `dyadrr analyze` per ogni
 * coppia senza un report riusabile, una alla volta, e scrive il riassunto.
 * Restituisce il codice di uscita: 0 se la serie è finita, 30 per un elenco
 * o argomenti sbagliati, 40 se il riassunto non si scrive, 50 se annullata.
 */
export async function runPairs(o: PairsOptions): Promise<number> {
  const cwd = o.cwd ?? process.cwd();
  const log = o.log ?? (() => {});
  const listPath = resolve(cwd, o.list);
  let specs: PairSpec[];
  try {
    let text: string;
    try {
      text = await readFile(listPath, 'utf8');
    } catch (e) {
      throw badList(`${listPath} cannot be read (${(e as NodeJS.ErrnoException).code ?? String(e)})`);
    }
    specs = parsePairList(text);
    for (const id of o.only ?? []) {
      if (!specs.some((s) => s.id === id)) throw new DyadrrError('BAD_ARGUMENTS', `--only: there is no pair [${id}] in the list`);
    }
  } catch (e) {
    if (!(e instanceof DyadrrError)) throw e;
    log(`${e.code}: ${e.message}`);
    return exitCodeFor('error', e.code);
  }

  const calibration = loadCalibration();
  const current = { dyadrr: dyadrrVersion(), calibration: calibration.version };
  // I report importati si controllano tutti prima di misurare, come l'elenco.
  const imports = new Map<string, { path: string; report: Report; info: Imported }>();
  try {
    for (const spec of specs) {
      if (spec.report === null) continue;
      const path = resolve(cwd, spec.report);
      const report = await readReport(path);
      imports.set(spec.id, { path, report: report!, info: checkImport(report, spec, current) });
    }
  } catch (e) {
    if (!(e instanceof DyadrrError)) throw e;
    log(`${e.code}: ${e.message}`);
    return exitCodeFor('error', e.code);
  }

  const results = o.results === undefined ? defaultResults(listPath) : resolve(cwd, o.results);
  try {
    await mkdir(results, { recursive: true });
  } catch (e) {
    log(`OUTPUT_NOT_WRITABLE: the results folder ${results} cannot be created (${(e as NodeJS.ErrnoException).code ?? String(e)})`);
    return exitCodeFor('error', 'OUTPUT_NOT_WRITABLE');
  }

  const selected = (s: PairSpec) => !o.only || o.only.length === 0 || o.only.includes(s.id);
  const summaries: PairSummary[] = [];
  let cancelled = false;
  for (const [i, spec] of specs.entries()) {
    const at = `[${i + 1}/${specs.length}] ${spec.id}`;
    const name = (ext: string) => `${spec.id}.${ext}`;
    const file = (ext: string) => join(results, name(ext));
    const imported = imports.get(spec.id);
    if (imported) {
      const { path, report, info } = imported;
      if (selected(spec)) log(`${at}: report imported (${info.stale ? `stale: ${info.stale}` : `${report.decision}, Dyadrr ${info.from}`})`);
      summaries.push(summarizePair(spec, report, path, false, info));
      continue;
    }
    const existing = await readReport(file('json'));
    const usable = reusable(existing, spec, cwd, current);
    if (!selected(spec) || (usable && !o.again) || o.signal?.aborted) {
      if (selected(spec) && usable && !o.again) log(`${at}: report reused (${existing!.decision})`);
      summaries.push(summarizePair(spec, usable ? existing : null, name('json'), true));
      continue;
    }
    await rm(file('json'), { force: true });
    await rm(file('log'), { force: true });
    log(`${at}: analyze`);
    await analyze(pairArguments(spec, cwd, file('json')), spec.inputs.map((p) => resolve(cwd, p)), file, cwd, o);
    const report = await readReport(file('json'));
    if (report?.decision === 'cancelled') cancelled = true;
    log(`${at}: ${report ? `${report.decision}${report.reasons[0] ? ` ${report.reasons[0].code}` : ''} (${duration(report.durationMs)})` : 'no report'}`);
    summaries.push(summarizePair(spec, report, name('json'), false));
  }
  if (o.signal?.aborted) cancelled = true;

  const summary = summarizeSeries(summaries, { list: listPath, results, calibration });
  const json = join(results, 'summary.json');
  const md = join(results, 'summary.md');
  try {
    const ordered = Object.fromEntries(SUMMARY_FIELDS.map((f) => [f, summary[f]]));
    await writeAtomic(json, `${JSON.stringify(ordered, null, 2)}\n`);
    await writeAtomic(md, summaryMarkdown(summary));
  } catch (e) {
    log(`INTERNAL: the summary cannot be written in ${results} (${(e as NodeJS.ErrnoException).code ?? String(e)})`);
    return EXIT_CODES.internalError;
  }
  o.stdout?.(`${json}\n${md}\n`);
  log(`${summary.criterion.measured.value} of ${specs.length} pairs measured; exit criterion met: ${summary.criterion.met ? 'yes' : 'no'}`);
  return cancelled ? EXIT_CODES.cancelled : EXIT_CODES.eligible;
}

/**
 * Una coppia: `dyadrr analyze` nel suo processo, con lo stderr in `<id>.log`.
 * Un solo SIGTERM allo stop; se Dyadrr finisce senza report, lo scrive qui
 * con il solo esito, come il runner (§14.1).
 */
async function analyze(argv: string[], files: string[], file: (ext: string) => string, cwd: string, o: PairsOptions): Promise<void> {
  const [command, ...args] = o.dyadrr ?? [process.execPath, join(__dirname, 'bin.js')];
  const startedAt = new Date();
  // In un gruppo di processi proprio: il Ctrl-C di un terminale arriva a
  // tutto il gruppo, e con il SIGTERM di `stop` Dyadrr riceverebbe due
  // segnali, che lo fanno uscire senza report (§10).
  const child = spawn(command!, [...args, ...argv], {
    cwd,
    env: o.env ?? process.env,
    stdio: ['ignore', 'ignore', 'pipe'],
    detached: true,
  });
  const logStream = createWriteStream(file('log'));
  const logged = new Promise<void>((done) => logStream.on('close', () => done()));
  child.stderr.pipe(logStream);

  let stopped = false;
  const stop = () => {
    if (stopped || child.exitCode !== null || child.signalCode !== null) return;
    stopped = true;
    child.kill('SIGTERM');
  };
  o.signal?.addEventListener('abort', stop);
  const end = await new Promise<{ code: number | null; signal: NodeJS.Signals | null; error?: Error }>((done) => {
    child.on('error', (error) => done({ code: null, signal: null, error }));
    child.on('close', (code, signal) => done({ code, signal }));
  });
  o.signal?.removeEventListener('abort', stop);
  if (!logStream.writableEnded) logStream.end();
  await logged;

  if (await readReport(file('json'))) return;
  await writeOutcomeReport(file('json'), { mode: 'analyze', files, startedAt }, end.error
    ? { decision: 'error', code: 'INTERNAL', message: `dyadrr cannot be launched: ${end.error.message}` }
    : end.signal !== null
      ? { decision: 'error', code: 'INTERRUPTED', message: `the analysis was interrupted: dyadrr was killed by ${end.signal}` }
      : { decision: 'error', code: 'INTERNAL', message: `dyadrr exited with code ${end.code} without a report` });
}
