import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkGivenBounds, restrictBounds } from '../src/bounds.js';
import type { InputFile } from '../src/inputs.js';

// Confini del materiale in comune dati a mano (§4.6, TehMaat/dyadrr#85).

const measured = { startMs: 2000, endMs: 7_000_000 };

test('restrictBounds: un confine dato dentro quelli misurati li restringe, uno fuori non vale', () => {
  assert.deepEqual(restrictBounds(measured, { startMs: 60_000, endMs: 6_900_000 }), {
    startMs: 60_000,
    endMs: 6_900_000,
    applied: { start: true, end: true },
  });
  // Fuori: prima dell'inizio misurato, dopo la fine misurata.
  assert.deepEqual(restrictBounds(measured, { startMs: 1000, endMs: 7_100_000 }), { ...measured, applied: { start: false, end: false } });
  // Sul confine misurato vale (non cambia niente, ma il lato è dato).
  assert.deepEqual(restrictBounds(measured, { startMs: 2000, endMs: null }).applied, { start: true, end: false });
  // Un lato già ristretto non si tocca più.
  assert.deepEqual(restrictBounds(measured, { startMs: 60_000, endMs: null }, { start: true, end: false }), {
    ...measured,
    applied: { start: false, end: false },
  });
  // Arrotondato al ms, come i confini misurati.
  assert.equal(restrictBounds(measured, { startMs: 60_000.4, endMs: null }).startMs, 60_000);
});

test('checkGivenBounds: dentro il video del riferimento, l\'inizio prima della fine; altrimenti BAD_ARGUMENTS', () => {
  const reference = { tracks: [{ id: 0, startMs: 0 }], video: { trackId: 0, durationMs: 60_000 }, startTimeMs: 0 } as unknown as InputFile;
  checkGivenBounds({ startMs: 0, endMs: 60_000 }, reference);
  checkGivenBounds({ startMs: null, endMs: null }, reference);
  assert.throws(() => checkGivenBounds({ startMs: null, endMs: 61_000 }, reference), /--common-end 0:01:01 is outside the reference video/);
  assert.throws(() => checkGivenBounds({ startMs: 30_000, endMs: 30_000 }, reference), /--common-start 0:00:30 is not before --common-end 0:00:30/);
});
