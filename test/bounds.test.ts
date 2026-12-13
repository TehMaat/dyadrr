import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkGivenBounds, extendToGiven, restrictBounds } from '../src/bounds.js';
import type { InputFile } from '../src/inputs.js';

// Confini del materiale in comune dati a mano (§4.6, TehMaat/dyadrr#85, #87).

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

test('extendToGiven: un confine dato oltre quello misurato vale fin dove c\'è film in comune, se niente in mezzo dice altro (#87)', () => {
  const limits = { startMs: 0, endMs: 7_768_760 };
  const none = { start: false, end: false };
  // Oltre la fine misurata: vale fino al punto dato.
  assert.deepEqual(extendToGiven(measured, { startMs: null, endMs: 7_157_000 }, none, limits, []), {
    ...measured,
    endMs: 7_157_000,
    beyond: { start: null, end: { outcome: 'extended', atMs: 7_157_000 } },
  });
  // Oltre il limite dei due file: fin lì.
  assert.deepEqual(extendToGiven(measured, { startMs: null, endMs: 7_768_760 }, none, { startMs: 0, endMs: 7_500_000 }, []).beyond.end, { outcome: 'extended', atMs: 7_500_000 });
  // Prima dell'inizio misurato, fino al limite dei due file.
  assert.deepEqual(extendToGiven(measured, { startMs: 0, endMs: null }, none, { startMs: 1500, endMs: 7_768_760 }, []), {
    ...measured,
    startMs: 1500,
    beyond: { start: { outcome: 'extended', atMs: 1500 }, end: null },
  });
  // Nessun film in comune oltre il confine misurato.
  assert.deepEqual(extendToGiven(measured, { startMs: 0, endMs: null }, none, { startMs: 2000, endMs: 7_768_760 }, []).beyond.start, { outcome: 'no-room' });
  // Una prova a un altro spostamento in mezzo: non vale, e si dice dove.
  const evidence = [{ side: 'end' as const, positionMs: 7_100_000, endMs: 7_110_000, offsetMs: 1500, what: 'the film' }];
  assert.deepEqual(extendToGiven(measured, { startMs: null, endMs: 7_157_000 }, none, limits, evidence), {
    ...measured,
    beyond: { start: null, end: { outcome: 'contradicted', atMs: 7_100_000, offsetMs: 1500, what: 'the film' } },
  });
  // Una prova oltre il punto dato non conta; un lato già ristretto non si tocca; dentro non è oltre.
  assert.equal(extendToGiven(measured, { startMs: null, endMs: 7_050_000 }, none, limits, evidence).beyond.end?.outcome, 'extended');
  assert.deepEqual(extendToGiven(measured, { startMs: null, endMs: 7_157_000 }, { start: false, end: true }, limits, []).beyond.end, null);
  assert.deepEqual(extendToGiven(measured, { startMs: 60_000, endMs: 6_900_000 }, none, limits, []).beyond, { start: null, end: null });
});
