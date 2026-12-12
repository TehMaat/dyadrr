// Confini del materiale in comune dati a mano (§4.6, dalla 0.36.0,
// TehMaat/dyadrr#85): `--common-start` e `--common-end`, sulla linea del tempo
// del riferimento. Possono solo restringere il materiale in comune misurato.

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
