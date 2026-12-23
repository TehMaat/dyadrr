import type { Calibration } from './calibration.js';

// Le spiegazioni (studio §12.1, Dyadrr 0.39.0, TehMaat/dyadrr#91): accanto al
// codice e al messaggio tecnico, ogni rifiuto e ogni avviso dice che cosa
// significa per il film, con i tempi in h:mm:ss sulla linea del tempo del
// riferimento, e, dove esiste un'azione, che cosa si può fare. `kind` e
// `advice` sono valori fissi; i numeri stanno in `facts`, così chi legge il
// report (Wayfinderr) compone la frase nella sua lingua senza tradurre `text`.

export const EXPLANATION_KINDS = [
  // Rifiuti
  'no-italian-audio',
  'both-italian-audio',
  'no-common-language',
  'donor-better-video',
  'different-frame-rates',
  'different-speed',
  'pal-speedup',
  'ambiguous-match',
  'no-match',
  'offset-too-large',
  'donor-has-more',
  'reference-has-more',
  'small-shift',
  'several-cuts',
  'small-shifts',
  'erratic-offset',
  'different-opening',
  'different-ending',
  'reference-only-material',
  'drift',
  'too-few-checkpoints',
  'low-coverage',
  'ending-without-italian',
  'dovi-base-not-hdr10',
  'dovi-missing',
  'dovi-framing-differs',
  'dovi-not-aligned',
  'dovi-frames-differ',
  // Avvisi
  'original-language-not-common',
  'video-quality-uncertain',
  'measure-mix-differs',
  'main-tracks-disagree',
  'offset-from-video',
  'common-boundary-extended',
  'common-boundary-ignored',
  'italian-cut-at-start',
  'italian-cut-at-end',
  'subframe-jumps',
  'many-inconclusive',
  'italian-unverified',
  'italian-off-on-donor',
  'credits-start-differs',
  'italian-track-skipped',
  'italian-over-different-intro',
  'italian-over-different-ending',
  'italian-past-video-end',
  'no-italian-at-start',
  'no-italian-at-end',
  'abrupt-start',
  'italian-subs-dropped',
  'reference-has-italian-subs',
  'no-forced-italian-subs',
  'sdr-subs-on-hdr',
  'subtitles-dropped-at-cut',
  'mkvmerge-warning',
  'italian-off-in-output',
  'output-unverified',
  'input-not-deleted',
  'dovi-master-differs',
  'dovi-poor-rpu',
  'dovi-bars-vary',
  'dovi-tracks-left-out',
] as const;

export const ADVICE_CODES = [
  'fix-language-tag',
  'keep-original-language',
  'look-for-other-edition',
  'check-same-film',
  'try-video-check-merge',
  'common-end-before-credits',
  'set-common-start',
  'set-common-end',
  'set-credits-start',
  'use-same-service',
] as const;

/** Il riepilogo di una coppia idonea (`summary` del report). */
export const SUMMARY_KINDS = ['same-cut', 'same-picture', 'dolby-vision'] as const;

/** Quanto si nota uno sfasamento tra la voce e le labbra (taratura `lipSync*`). */
export const LIP_SYNC = ['unnoticed', 'noticeable', 'noticed'] as const;

export type ExplanationKind = (typeof EXPLANATION_KINDS)[number];
export type AdviceCode = (typeof ADVICE_CODES)[number];
export type SummaryKind = (typeof SUMMARY_KINDS)[number];
export type LipSync = (typeof LIP_SYNC)[number];

export type Fact = number | string | boolean | null | number[];

export interface Explanation<K extends string = ExplanationKind> {
  kind: K;
  /** La frase, in inglese. */
  text: string;
  /** I numeri della frase: ms sulla linea del tempo del riferimento, durate in ms. */
  facts: Record<string, Fact>;
  /** Che cosa si può fare; `null` se non c'è niente da fare. */
  advice: { code: AdviceCode; text: string } | null;
}

export type Summary = Explanation<SummaryKind>;

// ---------------------------------------------------------------- forme

/** "1:02:10": un istante del film, al secondo. */
export function clock(ms: number): string {
  const total = Math.round(Math.abs(ms) / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${ms < 0 ? '-' : ''}${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const round1 = (x: number) => Math.round(x * 10) / 10;

/** "40 ms", "1.5 s", "2 min 10 s", "1 h 5 min": una durata, senza segno. */
export function duration(ms: number): string {
  const a = Math.abs(ms);
  if (a < 1000) return `${Math.round(a)} ms`;
  if (a < 60_000) return `${round1(a / 1000)} s`;
  const totalS = Math.round(a / 1000);
  if (totalS < 3600) {
    const m = Math.floor(totalS / 60);
    const s = totalS % 60;
    return s === 0 ? `${m} min` : `${m} min ${s} s`;
  }
  const totalMin = Math.round(a / 60_000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

const percent = (fraction: number) => `${round1(fraction * 100)}%`;

const LANGUAGE_NAMES: Readonly<Record<string, string>> = {
  eng: 'English',
  fra: 'French',
  deu: 'German',
  spa: 'Spanish',
  por: 'Portuguese',
  jpn: 'Japanese',
  kor: 'Korean',
  zho: 'Chinese',
  rus: 'Russian',
};
const languageName = (code: string | null) => (code === null ? 'measure language' : LANGUAGE_NAMES[code] ?? code);

/** Quanto si nota uno sfasamento di tanti ms, con le soglie della taratura. */
export function lipSync(ms: number, cal: Calibration): LipSync {
  const a = Math.abs(ms);
  if (a < cal.values.lipSyncUnnoticedMs) return 'unnoticed';
  if (a < cal.values.lipSyncNoticedMs) return 'noticeable';
  return 'noticed';
}

const LIP_SYNC_TEXT: Readonly<Record<LipSync, string>> = {
  unnoticed: 'not noticeable',
  noticeable: 'someone watching the lips may notice it',
  noticed: 'noticeable: voice and lips do not match',
};

const ADVICE_TEXT: Readonly<Record<AdviceCode, string>> = {
  'fix-language-tag': 'If a track has the wrong language, fix its tag with mkvpropedit and analyze again.',
  'keep-original-language': 'Rip the Italian disc again keeping the English or the original-language audio.',
  'look-for-other-edition': 'Look for the same edition of the film as the better video.',
  'check-same-film': 'Check that the two files are the same film.',
  'try-video-check-merge': 'Try --video-check merge: if the picture has a single offset, the merge can follow it.',
  'common-end-before-credits':
    'The picture has too few scene cuts at the end to check the offset there: if those are the end credits, mark where the film in common ends before them with --common-end.',
  'set-common-start': 'If the opening really differs, mark where the film in common starts with --common-start.',
  'set-common-end': 'If the ending really differs, mark where the film in common ends with --common-end.',
  'set-credits-start': 'If the end credits start elsewhere, mark where with --credits-start.',
  'use-same-service': 'Take the two files from the same streaming service, and the same edition.',
};

function make(kind: ExplanationKind, text: string, facts: Record<string, Fact> = {}, advice: AdviceCode | null = null): Explanation {
  return { kind, text, facts, advice: advice === null ? null : { code: advice, text: ADVICE_TEXT[advice] } };
}

// ---------------------------------------------------------------- rifiuti

export const noItalianAudio = () =>
  make('no-italian-audio', 'Neither file has an audio track tagged Italian: if one of them is Italian, its language tag is wrong.', {}, 'fix-language-tag');

export const bothItalianAudio = () =>
  make('both-italian-audio', 'Both files already have Italian audio: there is nothing to add.');

export const noCommonLanguage = () =>
  make(
    'no-common-language',
    'The Italian file has no other audio language in common with the better video (usually English): the offset cannot be measured.',
    {},
    'keep-original-language',
  );

export const donorBetterVideo = (reference: string, donor: string) =>
  make(
    'donor-better-video',
    `The Italian file already has the better video (${donor} against ${reference}): keep that one, there is nothing to merge.`,
    { referenceVideo: reference, donorVideo: donor },
  );

export function differentFrameRates(referenceFps: number, donorFps: number): Explanation {
  const slipMsPerHour = Math.round(Math.abs(1 - referenceFps / donorFps) * 3_600_000);
  return make(
    'different-frame-rates',
    `The two videos run at different speeds (${donorFps} fps against ${referenceFps}): the Italian would slip by ${duration(slipMsPerHour)} every hour, and Dyadrr does not change speed.`,
    { referenceFps, donorFps, slipMsPerHour },
    'look-for-other-edition',
  );
}

/** Rapporto di velocità misurato dalle ancore (`FPS_MISMATCH` o `PAL_SPEEDUP`). */
export function speedRatio(code: 'FPS_MISMATCH' | 'PAL_SPEEDUP', ratio: number, referenceDurationMs: number, donorDurationMs: number): Explanation {
  const r = ratio >= 1 ? ratio : 1 / ratio;
  const fasterPercent = round1((r - 1) * 100);
  const faster = donorDurationMs < referenceDurationMs ? 'donor' : 'reference';
  const who = faster === 'donor' ? 'the Italian file' : 'the better video';
  const facts = { ratio: Math.round(r * 10_000) / 10_000, fasterPercent, faster, referenceDurationMs, donorDurationMs };
  if (code === 'PAL_SPEEDUP') {
    return make(
      'pal-speedup',
      `One file comes from a PAL master: ${who} runs ${fasterPercent}% faster (${clock(donorDurationMs)} against ${clock(referenceDurationMs)}). Dyadrr does not change speed.`,
      facts,
      'look-for-other-edition',
    );
  }
  const slipMsPerHour = Math.round((r - 1) * 3_600_000);
  return make(
    'different-speed',
    `The two files run at slightly different speeds (${fasterPercent}%): the Italian would slip by ${duration(slipMsPerHour)} every hour. Dyadrr does not change speed.`,
    { ...facts, slipMsPerHour },
    'look-for-other-edition',
  );
}

export const ambiguousMatch = () =>
  make('ambiguous-match', 'The audio looks alike in several places equally well (repeated music, silence): Dyadrr cannot tell which one is right.');

export const noMatch = (language: string | null) =>
  make(
    'no-match',
    `No stretch of the ${languageName(language)} audio sounds alike in the two files: they may not be the same film, or the two tracks have different mixes.`,
    { language },
    'check-same-film',
  );

export function offsetTooLarge(offsetMs: number, maxOffsetMs: number): Explanation {
  const later = offsetMs > 0 ? 'the better video' : 'the Italian file';
  return make(
    'offset-too-large',
    `In ${later} the film starts ${duration(offsetMs)} later than in the other, more than the ${duration(maxOffsetMs)} Dyadrr accepts: a very long intro or extra material at the start.`,
    { offsetMs: round1(offsetMs), maxOffsetMs, later: offsetMs > 0 ? 'reference' : 'donor' },
  );
}

/** Un salto della forma della contraddizione (§4.5), come nel report. */
interface JumpFacts {
  afterMs: number;
  beforeMs: number;
  amountMs: number;
  frames: number;
}

/**
 * Il consiglio dove il video potrebbe decidere (TehMaat/dyadrr#94): un salto
 * piccolo, rumore, punti senza corrispondenza. Dipende da che cosa ha già
 * fatto il controllo del video, che la decisione sceglie (`videoAdvice` di
 * `decision.ts`): `try-video-check-merge` se non si è letto, un altro
 * consiglio o nessuno se si è letto, o se lì non si leggerebbe.
 */
export type VideoAdvice = AdviceCode | null;

/**
 * La forma della contraddizione detta per il film. S = riferimento − donatore:
 * se dopo un punto S cala, nel donatore lo stesso fotogramma arriva più tardi,
 * cioè l'italiano ha del film in più; se cresce, ce l'ha il riferimento.
 */
export function contradiction(
  shape: { kind: 'single-jump' | 'multiple-jumps' | 'noise'; jumps: JumpFacts[] } | null,
  points: number,
  cal: Calibration,
  video: VideoAdvice = 'try-video-check-merge',
): Explanation {
  const scene = cal.values.sceneJumpMs;
  if (shape === null || shape.kind === 'noise' || shape.jumps.length === 0) {
    return make(
      'erratic-offset',
      `The offset jumps back and forth with no pattern (${points} point(s) away from it): more likely a different mix of the audio than a different cut.`,
      { points },
      video,
    );
  }
  if (shape.kind === 'single-jump') {
    const j = shape.jumps[0]!;
    const facts = { afterMs: j.afterMs, beforeMs: j.beforeMs, amountMs: Math.abs(j.amountMs), frames: Math.abs(j.frames) };
    const where = `Between ${clock(j.afterMs)} and ${clock(j.beforeMs)}`;
    if (Math.abs(j.amountMs) < scene) {
      return make(
        'small-shift',
        `${where} the Italian slips by ${Math.abs(j.frames)} frame(s) (${duration(j.amountMs)}): a retouched cut or a splice in the master, not a scene.`,
        facts,
        video,
      );
    }
    if (j.amountMs < 0) {
      return make(
        'donor-has-more',
        `${where} the Italian file has ${duration(j.amountMs)} more: from there the same frame comes ${duration(j.amountMs)} later in it. Probably another edition (a longer or added scene).`,
        facts,
        'look-for-other-edition',
      );
    }
    return make(
      'reference-has-more',
      `${where} the better video has ${duration(j.amountMs)} that the Italian file lacks: there the Italian would be missing. Probably another edition (a scene cut in the Italian).`,
      facts,
      'look-for-other-edition',
    );
  }
  const at = shape.jumps.map((j) => j.afterMs);
  const donorMoreMs = round1(-shape.jumps.filter((j) => j.amountMs < 0).reduce((s, j) => s + j.amountMs, 0));
  const referenceMoreMs = round1(shape.jumps.filter((j) => j.amountMs > 0).reduce((s, j) => s + j.amountMs, 0));
  const facts = { jumps: shape.jumps.length, atMs: at, donorMoreMs, referenceMoreMs };
  const where = at.map(clock).join(', ');
  if (shape.jumps.every((j) => Math.abs(j.amountMs) < scene)) {
    const largest = Math.max(...shape.jumps.map((j) => Math.abs(j.amountMs)));
    return make(
      'small-shifts',
      `The Italian slips ${shape.jumps.length} times along the film (at ${where}), by up to ${duration(largest)}: retouched cuts or splices in the master, not scenes.`,
      { ...facts, largestMs: largest },
      video,
    );
  }
  const parts = [
    ...(donorMoreMs > 0 ? [`the Italian file has ${duration(donorMoreMs)} more`] : []),
    ...(referenceMoreMs > 0 ? [`the better video has ${duration(referenceMoreMs)} more`] : []),
  ];
  return make(
    'several-cuts',
    `The offset changes ${shape.jumps.length} times along the film (at ${where}): in all ${parts.join(' and ')}. Probably another edition.`,
    facts,
    'look-for-other-edition',
  );
}

/** Il film continua a un altro spostamento oltre un confine lontano dal bordo (rifiuto). */
export function continuesFar(side: 'start' | 'end', boundaryMs: number, outsideMs: number, deltaMs: number): Explanation {
  const facts = { side, boundaryMs, outsideMs: round1(outsideMs), deltaMs: round1(Math.abs(deltaMs)) };
  if (side === 'end') {
    return make(
      'different-ending',
      `After ${clock(boundaryMs)} the two files go on ${duration(deltaMs)} apart for ${duration(outsideMs)}: a different ending or an extra epilogue.`,
      facts,
      'set-common-end',
    );
  }
  return make(
    'different-opening',
    `Before ${clock(boundaryMs)} the two files are ${duration(deltaMs)} apart for ${duration(outsideMs)}: a different opening or an extra prologue.`,
    facts,
    'set-common-start',
  );
}

export const unmatched = (count: number, firstAtMs: number, video: VideoAdvice = 'try-video-check-merge') =>
  make(
    'reference-only-material',
    `At ${clock(firstAtMs)}${count > 1 ? ` (and in ${count - 1} more point(s))` : ''} the better video has audio that is nowhere in the Italian file: a scene the Italian lacks, or different music.`,
    { count, firstAtMs },
    video,
  );

export const drift = (msPerHour: number, totalMs: number) =>
  make(
    'drift',
    `The Italian slides by ${duration(msPerHour)} every hour against the better video: a slightly different speed. By the end of the film it would be ${duration(totalMs)} off.`,
    { msPerHourAbs: Math.abs(msPerHour), totalMs: Math.abs(totalMs) },
    'look-for-other-edition',
  );

export function tooFewCheckpoints(x: {
  confirming: number;
  minimum: number;
  maxGapMs: number | null;
  missingStart: boolean;
  missingEnd: boolean;
  edgePercent: number;
}): Explanation {
  const parts = [
    ...(x.confirming < x.minimum ? [`only ${x.confirming} point(s) confirm the offset (${x.minimum} needed)`] : []),
    ...(x.maxGapMs !== null ? [`nothing confirms it for ${duration(x.maxGapMs)}`] : []),
    ...(x.missingStart ? [`nothing confirms it in the first ${x.edgePercent}% of the film in common`] : []),
    ...(x.missingEnd ? [`nothing confirms it in the last ${x.edgePercent}%`] : []),
  ];
  const text = parts.join('; ');
  // Nessun consiglio (TehMaat/dyadrr#94): il video si legge solo con punti che
  // bloccano, e con quelli la coppia si ferma prima; con il video costante la
  // distribuzione non si controlla. Qui `--video-check` non cambia niente.
  return make(
    'too-few-checkpoints',
    `${text.charAt(0).toUpperCase()}${text.slice(1)}: too much silence or music to trust the alignment.`,
    x,
  );
}

export function lowCoverage(coverage: number, commonMs: number, filmMs: number, creditsExcluded: boolean): Explanation {
  return make(
    'low-coverage',
    `The two files have only ${percent(coverage)} of the film in common (${duration(commonMs)} of ${duration(filmMs)}${creditsExcluded ? ', without the end credits' : ''}): very different editions, or not the same film.`,
    { coverage, commonMs: round1(commonMs), filmMs: round1(filmMs), creditsExcluded },
    creditsExcluded ? 'look-for-other-edition' : 'set-credits-start',
  );
}

export function endingWithoutItalian(x: { italianEndMs: number | null; creditsStartMs: number; missingMs: number; choice: string | null }): Explanation {
  const stops = x.italianEndMs === null
    ? `With any value of ${x.choice} the Italian stops at least ${duration(x.missingMs)}`
    : `The Italian stops at ${clock(x.italianEndMs)}, ${duration(x.missingMs)}`;
  return make(
    'ending-without-italian',
    `${stops} before the end credits start (${clock(x.creditsStartMs)}): the end of the film would have no Italian.`,
    x,
    'set-credits-start',
  );
}

// ---------------------------------------------------------------- avvisi

export const originalLanguageNotCommon = (original: string | null, measured: string) =>
  make(
    'original-language-not-common',
    `The original language (${original ?? '?'}) is not in both files: the offset is measured on ${languageName(measured)}, which works as well if the two tracks are the same dub.`,
    { originalLanguage: original, language: measured },
  );

export const videoQualityUncertain = (excess: number) =>
  make(
    'video-quality-uncertain',
    `The two videos have the same resolution, HDR and codec, but the Italian file's has a ${Math.round(excess * 100)}% higher bitrate: the one kept may not be the better.`,
    { excess },
  );

export const measureMixDiffers = (ncc: number, language: string) =>
  make(
    'measure-mix-differs',
    `The two ${languageName(language)} tracks are only moderately alike: probably different mixes. The offset holds, with less margin than usual.`,
    { ncc, language },
  );

export function mainTracksDisagree(differenceMs: number, cal: Calibration): Explanation {
  const lip = lipSync(differenceMs, cal);
  return make(
    'main-tracks-disagree',
    `The main tracks give an offset ${duration(differenceMs)} away from the one used (measured on other tracks, such as commentaries): if the main tracks are right, the Italian is off by that much, ${LIP_SYNC_TEXT[lip]}.`,
    { differenceMs: round1(Math.abs(differenceMs)), lipSync: lip },
  );
}

export function offsetFromVideo(offsetMs: number, largestMs: number, cal: Calibration): Explanation {
  const lip = lipSync(largestMs, cal);
  return make(
    'offset-from-video',
    `The audio tracks disagree, the picture does not: the offset comes from the picture (${duration(offsetMs)}). The measuring tracks are up to ${duration(largestMs)} away from it; the Italian keeps the sync it has on its own disc.`,
    { offsetMs, largestMs: round1(Math.abs(largestMs)), lipSync: lip },
  );
}

export const commonBoundaryExtended = (side: 'start' | 'end', givenMs: number, uncheckedMs: number) =>
  make(
    'common-boundary-extended',
    `The ${side} you gave at ${clock(givenMs)} is beyond the measured one: ${duration(uncheckedMs)} of film are taken as common without a check.`,
    { side, givenMs, uncheckedMs },
  );

export function commonBoundaryIgnored(
  side: 'start' | 'end',
  givenMs: number,
  measuredMs: number,
  why: 'contradicted' | 'no-room' | 'outside',
): Explanation {
  const reason = why === 'contradicted' ? 'the film goes on at another offset in between'
    : why === 'no-room' ? `the two files have no film in common beyond ${clock(measuredMs)}`
    : 'it is outside the measured film in common';
  return make(
    'common-boundary-ignored',
    `The ${side} you gave at ${clock(givenMs)} is not used: ${reason}. The measured one at ${clock(measuredMs)} stays.`,
    { side, givenMs, measuredMs, why },
  );
}

/** Il film continua a un altro spostamento oltre un confine vicino al bordo: l'italiano si ferma lì. */
export function edgeContinuesElsewhere(side: 'start' | 'end', boundaryMs: number, outsideMs: number, what: string): Explanation {
  const differs = what === 'the film' ? 'the two files differ' : `${what} differs`;
  const facts = { side, boundaryMs, outsideMs: round1(outsideMs), what: what.replace(/^the /, '') };
  if (side === 'end') {
    return make(
      'italian-cut-at-end',
      `After ${clock(boundaryMs)} ${differs} (other credits, outro or logos): the Italian stops there, and the last ${duration(outsideMs)} have none.`,
      facts,
    );
  }
  return make(
    'italian-cut-at-start',
    `Before ${clock(boundaryMs)} ${differs} (other logos or opening): the Italian starts there, and the first ${duration(outsideMs)} have none.`,
    facts,
  );
}

export function subframeJumps(count: number, largestMs: number, cal: Calibration): Explanation {
  const lip = lipSync(largestMs, cal);
  return make(
    'subframe-jumps',
    `In ${count} stretch(es) the Italian is off by up to ${duration(largestMs)}: ${LIP_SYNC_TEXT[lip]}.`,
    { count, largestMs: round1(Math.abs(largestMs)), lipSync: lip },
  );
}

export const manyInconclusive = (count: number, total: number) =>
  make(
    'many-inconclusive',
    `${percent(count / total)} of the points (${count} of ${total}) fall on silence or music: the check covers less of the film than usual.`,
    { count, total },
  );

export const italianUnverified = (language: string | null) =>
  make(
    'italian-unverified',
    `On the Italian disc the Italian could not be compared with the ${languageName(language)}: its sync with the picture is taken on trust.`,
    { language },
  );

export function italianOffOnDonor(offsetMs: number, language: string | null, cal: Calibration): Explanation {
  const lip = lipSync(offsetMs, cal);
  return make(
    'italian-off-on-donor',
    `Already on the Italian disc the Italian is ${duration(offsetMs)} off the ${languageName(language)}: it stays so in the merged file, ${LIP_SYNC_TEXT[lip]}.`,
    { offsetMs: round1(Math.abs(offsetMs)), language, lipSync: lip },
  );
}

export const creditsStartDiffers = (givenMs: number, measuredMs: number) =>
  make(
    'credits-start-differs',
    `The end credits start you gave (${clock(givenMs)}) is ${duration(givenMs - measuredMs)} from where Dyadrr finds them (${clock(measuredMs)}): yours is used.`,
    { givenMs, measuredMs },
  );

export const italianTrackSkipped = (trackId: number, name: string | null) =>
  make(
    'italian-track-skipped',
    `Italian track ${trackId}${name ? ` ("${name}")` : ''} is left out: only the main one is taken (--italian main).`,
    { trackId, name },
  );

export const italianOverDifferentIntro = (durationMs: number) =>
  make(
    'italian-over-different-intro',
    `The first ${duration(durationMs)} of Italian are kept over an intro that differs in the better video: there they are not in sync.`,
    { durationMs },
  );

export const italianOverDifferentEnding = (durationMs: number) =>
  make(
    'italian-over-different-ending',
    `The last ${duration(durationMs)} of Italian are kept over an ending that differs in the better video: there they are not in sync.`,
    { durationMs },
  );

export const italianPastVideoEnd = (durationMs: number) =>
  make('italian-past-video-end', `${duration(durationMs)} of Italian go on after the end of the video (kept with --tail keep).`, { durationMs });

export const noItalianAt = (side: 'start' | 'end', durationMs: number) =>
  make(
    side === 'start' ? 'no-italian-at-start' : 'no-italian-at-end',
    `The ${side === 'start' ? 'first' : 'last'} ${duration(durationMs)} of the film have no Italian.`,
    { durationMs },
  );

export const abruptStart = (atMs: number, levelDbfs: number) =>
  make(
    'abrupt-start',
    `The Italian starts at ${clock(atMs)} in the middle of a sound (${levelDbfs} dBFS): the first instant sounds cut.`,
    { atMs, levelDbfs },
  );

export const italianSubsDropped = (trackId: number) =>
  make(
    'italian-subs-dropped',
    `Italian subtitle track ${trackId} is in a format that cannot be carried over (such as VobSub): it is left out.`,
    { trackId },
  );

export function referenceHasItalianSubs(count: number, kept: boolean | null): Explanation {
  const what = kept === null ? 'kept or dropped with --reference-italian-subs'
    : kept ? 'kept, after those of the Italian file' : 'dropped';
  return make(
    'reference-has-italian-subs',
    `The better video already has ${count} Italian subtitle track(s): ${what}.`,
    { count, kept },
  );
}

export const noForcedItalianSubs = () =>
  make(
    'no-forced-italian-subs',
    'The better video has forced subtitles (for lines in a foreign language) in another language, and the Italian file has none in Italian: those lines will have no Italian subtitles.',
  );

export const sdrSubsOnHdr = () =>
  make('sdr-subs-on-hdr', 'The Italian subtitles come from an SDR disc and go over an HDR video: some players show them too bright.');

export const subtitlesDroppedAtCut = (count: number, firstAtMs: number) =>
  make(
    'subtitles-dropped-at-cut',
    `${count} subtitle(s) on screen right at a cut are lost (the first at ${clock(firstAtMs)}).`,
    { count, firstAtMs },
  );

export const mkvmergeWarning = () =>
  make('mkvmerge-warning', 'mkvmerge reported something and went on: the file is made and checked; the technical message says what.');

export function italianOffInOutput(offsetMs: number, cal: Calibration): Explanation {
  const lip = lipSync(offsetMs, cal);
  return make(
    'italian-off-in-output',
    `In the merged file the Italian is ${duration(offsetMs)} off the original audio: ${LIP_SYNC_TEXT[lip]}.`,
    { offsetMs: round1(Math.abs(offsetMs)), lipSync: lip },
  );
}

export const outputUnverified = () =>
  make(
    'output-unverified',
    'In the merged file the Italian could not be compared again with the original audio: the check after the merge is missing.',
  );

export const inputNotDeleted = (file: string) =>
  make('input-not-deleted', `${file} was not deleted (changed since it was read, or not deletable): it stays where it is.`, { file });

// ---------------------------------------------------------------- Dolby Vision

/** Il primo file non può ricevere il Dolby Vision: `video` è quello che è (`SDR`, `HLG`, `DV`, `AV1`…). */
export const doviBaseNotHdr10 = (video: string) =>
  make(
    'dovi-base-not-hdr10',
    video === 'DV'
      ? 'The first file already has Dolby Vision: the first must be the HDR10 or HDR10+ one, the second the Dolby Vision one.'
      : `The first file is ${video}: Dolby Vision 8.1 needs an HEVC video in HDR10 or HDR10+.`,
    { video },
  );

export const doviMissing = (profile: number | null) =>
  make(
    'dovi-missing',
    profile === null
      ? 'The second file has no Dolby Vision to take.'
      : `The second file has Dolby Vision profile ${profile}, which is not one that can be joined (5 or 8).`,
    { profile },
  );

export const doviFramingDiffers = (what: 'resolution' | 'bars', first: string, second: string) =>
  make(
    'dovi-framing-differs',
    what === 'resolution'
      ? `The two videos have different resolutions (${first} and ${second}): the Dolby Vision describes another picture.`
      : `The two videos are framed differently (black bars ${first} and ${second}, left/right/top/bottom): the Dolby Vision describes another picture.`,
    { what, first, second },
    'use-same-service',
  );

export const doviNotAligned = (valid: number, windows: number) =>
  make(
    'dovi-not-aligned',
    `The scene cuts of the two videos match in only ${valid} of ${windows} stretches: probably different edits, or not the same episode.`,
    { valid, windows },
    'use-same-service',
  );

/** `middle`: lo spostamento cambia lungo il film; altrimenti la differenza agli estremi è troppo lunga. */
export const doviFramesDiffer = (where: 'middle' | 'start' | 'end', frames: number, differenceMs: number) =>
  make(
    'dovi-frames-differ',
    where === 'middle'
      ? `Somewhere in the middle one of the two videos has ${frames} frame(s) more than the other (${duration(differenceMs)}): from there the Dolby Vision would be on the wrong pictures.`
      : `The two videos differ by ${duration(differenceMs)} at the ${where}: too much for a logo or a few extra frames, the edit may be another one.`,
    { where, frames, differenceMs },
    'use-same-service',
  );

export const doviMasterDiffers = (meanDifference: number, correlation: number | null) =>
  make(
    'dovi-master-differs',
    'The brightness that the Dolby Vision declares is far from that of the video: the two files may come from different masters, and the picture may look too dark or too bright. Compare it on the TV with the original.',
    { meanDifference, correlation },
    'use-same-service',
  );

export const doviPoorRpu = () =>
  make('dovi-poor-rpu', 'The Dolby Vision only has the brightness of each scene, without the corrections made by hand: it adds little to HDR10.');

export const doviBarsVary = () =>
  make(
    'dovi-bars-vary',
    'The black bars change along the video (or some stretches are very dark), and the second file does not say where: the Dolby Vision declares the largest picture for all of it.',
  );

export const doviTracksLeftOut = (tracks: string[]) =>
  make(
    'dovi-tracks-left-out',
    `${tracks.length} track(s) that only the Dolby Vision file has are left out: ${tracks.join(', ')}.`,
    { count: tracks.length, tracks: tracks.join(', ') },
  );

// ---------------------------------------------------------------- riepilogo

/** Il riepilogo di `dyadrr dovi`. */
export const doviSummary = (x: { fromProfile: number; offsetFrames: number; valid: number; windows: number; addedFrames: number }): Summary => ({
  kind: 'dolby-vision',
  text: `Dolby Vision 8.1 from the profile ${x.fromProfile} of the second file: ${x.offsetFrames === 0 ? 'the frames match one to one' : `${Math.abs(x.offsetFrames)} frame(s) apart at the start`}, checked in ${x.valid} of ${x.windows} stretches${x.addedFrames > 0 ? `; ${x.addedFrames} frame(s) that the second file does not have got their own` : ''}.`,
  facts: { ...x },
  advice: null,
});

/** Il riepilogo di una coppia idonea, dal report della decisione. */
export function summary(x: {
  source: 'audio' | 'video';
  offsetMs: number;
  coverage: number;
  confirming: number;
  checkpoints: number;
  creditsExcluded: boolean;
}): Summary {
  const move = x.offsetMs === 0 ? 'the Italian stays where it is'
    : `the Italian is moved ${duration(x.offsetMs)} ${x.offsetMs > 0 ? 'later' : 'earlier'}`;
  const common = `${percent(x.coverage)} of the film in common${x.creditsExcluded ? ' (without the end credits)' : ''}`;
  const facts = { ...x };
  if (x.source === 'video') {
    return { kind: 'same-picture', text: `Same picture: ${move}, at the offset of the video; ${common}.`, facts, advice: null };
  }
  return {
    kind: 'same-cut',
    text: `Same cut: ${move}; ${common}, ${x.confirming} of ${x.checkpoints} points agree.`,
    facts,
    advice: null,
  };
}
