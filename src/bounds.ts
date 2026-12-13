// Confini del materiale in comune dati a mano (§4.6, dalla 0.36.0,
// TehMaat/dyadrr#85): `--common-start` e `--common-end`, sulla linea del tempo
// del riferimento. Restringono il materiale in comune misurato e, dalla 0.37.0
// (TehMaat/dyadrr#87), lo allargano fin lì se niente in mezzo dice che il
// film continua a un altro spostamento.

import { DyadrrError } from './codes.js';
import { creditsFilm, formatClock } from './credits.js';
import type { InputFile } from './inputs.js';

/** I valori di `--common-start` e `--common-end` in ms; `null` quelli non dati. */
export interface GivenBounds {
  startMs: number | null;
  endMs: number | null;
}

/** Un valore per lato del materiale in comune. */
export interface Sides {
  start: boolean;
  end: boolean;
}

export const NO_GIVEN_BOUNDS: GivenBounds = { startMs: null, endMs: null };
const NO_SIDES: Sides = { start: false, end: false };

/**
 * I confini dati dentro il video del riferimento, e l'inizio prima della fine;
 * altrimenti `BAD_ARGUMENTS`. Si controlla dopo aver letto gli ingressi (prima
 * non si sa qual è il riferimento) e prima di misurare.
 */
export function checkGivenBounds(given: GivenBounds, reference: InputFile): void {
  const { filmStartMs, filmEndMs } = creditsFilm(reference);
  const options: [string, number | null][] = [['--common-start', given.startMs], ['--common-end', given.endMs]];
  for (const [option, ms] of options) {
    if (ms !== null && (ms < filmStartMs || ms > filmEndMs)) {
      throw new DyadrrError(
        'BAD_ARGUMENTS',
        `${option} ${formatClock(ms)} is outside the reference video (${formatClock(filmStartMs)} – ${formatClock(filmEndMs)})`,
      );
    }
  }
  if (given.startMs !== null && given.endMs !== null && given.startMs >= given.endMs) {
    throw new DyadrrError(
      'BAD_ARGUMENTS',
      `--common-start ${formatClock(given.startMs)} is not before --common-end ${formatClock(given.endMs)}`,
    );
  }
}

/**
 * Un confine dato dentro i confini misurati (estremi compresi) prende il loro
 * posto; uno fuori non vale. `done` sono i lati già ristretti, che non si
 * toccano. Restituisce i confini e i lati ristretti ora.
 */
export function restrictBounds(
  bounds: { startMs: number; endMs: number },
  given: GivenBounds,
  done: Sides = NO_SIDES,
): { startMs: number; endMs: number; applied: Sides } {
  let { startMs, endMs } = bounds;
  const applied = { start: false, end: false };
  if (!done.start && given.startMs !== null && given.startMs >= startMs && given.startMs < endMs) {
    startMs = Math.round(given.startMs);
    applied.start = true;
  }
  if (!done.end && given.endMs !== null && given.endMs <= endMs && given.endMs > startMs) {
    endMs = Math.round(given.endMs);
    applied.end = true;
  }
  return { startMs, endMs, applied };
}

/**
 * Un confine dato oltre quello misurato (dalla 0.37.0, TehMaat/dyadrr#87):
 * `extended` se vale (fino a `atMs`, il valore dato o, se il film in comune
 * finisce prima nei due file, fin lì); `contradicted` se in mezzo c'è una prova
 * a un altro spostamento; `no-room` se oltre il confine misurato i due file non
 * hanno più film in comune.
 */
export type GivenBeyond =
  | { outcome: 'extended'; atMs: number }
  | { outcome: 'contradicted'; atMs: number; offsetMs: number; what: string }
  | { outcome: 'no-room' };

/** Una prova a un altro spostamento oltre un confine: dove, a quale spostamento, che cosa. */
export interface ElsewhereEvidence {
  side: 'start' | 'end';
  positionMs: number;
  endMs: number;
  offsetMs: number;
  what: string;
}

/**
 * Allarga i confini fino a quelli dati oltre (dalla 0.37.0): chi ha guardato il
 * film sa dove finiscono le scene. Vale fino al limite in cui i due file hanno
 * ancora film (`limits`), e solo se nessuna prova a un altro spostamento cade
 * tra il confine misurato e quello dato. `done` sono i lati in cui un confine
 * dato vale già (dentro quelli misurati), che non si toccano.
 */
export function extendToGiven(
  bounds: { startMs: number; endMs: number },
  given: GivenBounds,
  done: Sides,
  limits: { startMs: number; endMs: number },
  evidence: readonly ElsewhereEvidence[],
): { startMs: number; endMs: number; beyond: { start: GivenBeyond | null; end: GivenBeyond | null } } {
  let { startMs, endMs } = bounds;
  const beyond: { start: GivenBeyond | null; end: GivenBeyond | null } = { start: null, end: null };
  if (!done.start && given.startMs !== null && given.startMs < startMs) {
    const target = Math.round(Math.max(given.startMs, limits.startMs));
    const against = evidence.find((e) => e.side === 'start' && e.endMs > target && e.positionMs < startMs);
    if (target >= startMs) beyond.start = { outcome: 'no-room' };
    else if (against) beyond.start = { outcome: 'contradicted', atMs: against.positionMs, offsetMs: against.offsetMs, what: against.what };
    else {
      startMs = target;
      beyond.start = { outcome: 'extended', atMs: target };
    }
  }
  if (!done.end && given.endMs !== null && given.endMs > endMs) {
    const target = Math.round(Math.min(given.endMs, limits.endMs));
    const against = evidence.find((e) => e.side === 'end' && e.positionMs < target && e.endMs > endMs);
    if (target <= endMs) beyond.end = { outcome: 'no-room' };
    else if (against) beyond.end = { outcome: 'contradicted', atMs: against.positionMs, offsetMs: against.offsetMs, what: against.what };
    else {
      endMs = target;
      beyond.end = { outcome: 'extended', atMs: target };
    }
  }
  return { startMs, endMs, beyond };
}
