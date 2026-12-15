import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadCalibration, parseCalibration } from '../src/calibration.js';
import * as explain from '../src/explain.js';
import { ADVICE_CODES, EXPLANATION_KINDS, LIP_SYNC, SUMMARY_KINDS, clock, duration, lipSync } from '../src/explain.js';
import { decide, type DecisionInput, type FileFacts, type Match } from '../src/decision.js';

// Le spiegazioni (studio §12.1, TehMaat/dyadrr#91): forme dei tempi, soglie
// dello sfasamento, segno dei salti e le spiegazioni che la decisione mette
// accanto ai rifiuti e agli avvisi.

const cal = loadCalibration();

test('spiegazioni: istanti in h:mm:ss e durate leggibili', () => {
  assert.equal(clock(3_730_000), '1:02:10');
  assert.equal(clock(59_600), '0:01:00');
  assert.equal(clock(0), '0:00:00');
  assert.equal(duration(18), '18 ms');
  assert.equal(duration(-125.4), '125 ms');
  assert.equal(duration(1500), '1.5 s');
  assert.equal(duration(60_000), '1 min');
  assert.equal(duration(130_000), '2 min 10 s');
  assert.equal(duration(3_900_000), '1 h 5 min');
});

test('spiegazioni: lo sfasamento non si nota sotto 40 ms, si nota da 90 ms (taratura 11)', () => {
  assert.equal(cal.values.lipSyncUnnoticedMs, 40);
  assert.equal(cal.values.lipSyncNoticedMs, 90);
  assert.equal(lipSync(18, cal), 'unnoticed');
  assert.equal(lipSync(-39.9, cal), 'unnoticed');
  assert.equal(lipSync(40, cal), 'noticeable');
  assert.equal(lipSync(-60, cal), 'noticeable');
  assert.equal(lipSync(90, cal), 'noticed');
  assert.equal(lipSync(-120, cal), 'noticed');
  assert.match(explain.subframeJumps(4, 18, cal).text, /up to 18 ms: not noticeable/);
  assert.equal(explain.italianOffInOutput(-120, cal).facts.lipSync, 'noticed');

  const file = { version: 11, values: { ...cal.values, lipSyncUnnoticedMs: 90 }, provisional: [] };
  assert.throws(() => parseCalibration(file), /lipSyncUnnoticedMs = 90 is not below lipSyncNoticedMs = 90/);
});

test('spiegazioni: il segno dei salti dice chi ha del film in più (S = riferimento − donatore)', () => {
  const jump = (amountMs: number) => ({
    kind: 'single-jump' as const,
    jumps: [{ afterMs: 3_730_000, beforeMs: 3_870_000, amountMs, frames: (amountMs * 24) / 1000 }],
  });
  // S cala: lo stesso fotogramma arriva più tardi nell'italiano.
  const more = explain.contradiction(jump(-60_000), 3, cal);
  assert.equal(more.kind, 'donor-has-more');
  assert.equal(
    more.text,
    'Between 1:02:10 and 1:04:30 the Italian file has 1 min more: from there the same frame comes 1 min later in it. Probably another edition (a longer or added scene).',
  );
  assert.deepEqual(more.facts, { afterMs: 3_730_000, beforeMs: 3_870_000, amountMs: 60_000, frames: 1440 });
  assert.equal(more.advice?.code, 'look-for-other-edition');

  const less = explain.contradiction(jump(60_000), 3, cal);
  assert.equal(less.kind, 'reference-has-more');
  assert.match(less.text, /the better video has 1 min that the Italian file lacks/);

  const small = explain.contradiction(jump(125), 3, cal);
  assert.equal(small.kind, 'small-shift');
  assert.match(small.text, /slips by 3 frame\(s\) \(125 ms\)/);
  assert.equal(small.advice?.code, 'try-video-check-merge');

  const several = explain.contradiction({
    kind: 'multiple-jumps',
    jumps: [
      { afterMs: 1_260_000, beforeMs: 1_300_000, amountMs: -60_000, frames: -1440 },
      { afterMs: 3_480_000, beforeMs: 3_500_000, amountMs: -70_000, frames: -1680 },
      { afterMs: 5_400_000, beforeMs: 5_420_000, amountMs: 20_000, frames: 480 },
    ],
  }, 9, cal);
  assert.equal(several.kind, 'several-cuts');
  assert.equal(
    several.text,
    'The offset changes 3 times along the film (at 0:21:00, 0:58:00, 1:30:00): in all the Italian file has 2 min 10 s more and the better video has 20 s more. Probably another edition.',
  );
  assert.equal(explain.contradiction({ kind: 'noise', jumps: [] }, 1, cal).kind, 'erratic-offset');
  assert.equal(explain.contradiction(null, 1, cal).kind, 'erratic-offset');
  assert.equal(explain.contradiction({
    kind: 'multiple-jumps',
    jumps: [
      { afterMs: 1_000_000, beforeMs: 1_100_000, amountMs: 42, frames: 1 },
      { afterMs: 3_000_000, beforeMs: 3_100_000, amountMs: -84, frames: -2 },
    ],
  }, 5, cal).kind, 'small-shifts');
});

test('spiegazioni: riepilogo, consigli e testi fissi', () => {
  const same = explain.summary({ source: 'audio', offsetMs: 1234, coverage: 0.98, confirming: 42, checkpoints: 44, creditsExcluded: false });
  assert.equal(same.kind, 'same-cut');
  assert.equal(same.text, 'Same cut: the Italian is moved 1.2 s later; 98% of the film in common, 42 of 44 points agree.');
  const picture = explain.summary({ source: 'video', offsetMs: -500, coverage: 0.95, confirming: 10, checkpoints: 30, creditsExcluded: true });
  assert.equal(picture.kind, 'same-picture');
  assert.match(picture.text, /moved 500 ms earlier, at the offset of the video; 95% of the film in common \(without the end credits\)/);

  assert.equal(explain.lowCoverage(0.61, 4_200_000, 6_900_000, false).advice?.code, 'set-credits-start');
  assert.equal(explain.lowCoverage(0.61, 4_200_000, 6_900_000, true).advice?.code, 'look-for-other-edition');
  assert.equal(explain.continuesFar('end', 6_300_000, 720_000, -40_000).kind, 'different-ending');
  assert.equal(explain.continuesFar('start', 800_000, 700_000, 40_000).advice?.code, 'set-common-start');
  assert.equal(explain.noItalianAt('start', 720_000).text, 'The first 12 min of the film have no Italian.');
  assert.equal(explain.edgeContinuesElsewhere('end', 6_750_000, 180_000, 'the film').text,
    'After 1:52:30 the two files differ (other credits, outro or logos): the Italian stops there, and the last 3 min have none.');
  assert.equal(explain.offsetTooLarge(360_000, 180_000).facts.later, 'reference');

  const pal = explain.speedRatio('PAL_SPEEDUP', 25 / 24, 7_020_000, 6_739_200);
  assert.equal(pal.kind, 'pal-speedup');
  assert.equal(pal.facts.faster, 'donor');
  assert.equal(pal.facts.fasterPercent, 4.2);

  // Ogni valore fisso compare una volta sola.
  for (const list of [EXPLANATION_KINDS, ADVICE_CODES, SUMMARY_KINDS, LIP_SYNC]) {
    assert.equal(new Set<string>(list).size, list.length);
  }
});

// ---------------------------------------------------------------- dalla decisione

const FPS = 24000 / 1001;
const DURATION = 7_200_000;
const S = 1234.4;
const files = (): [FileFacts, FileFacts] => [
  {
    audio: [{ language: 'eng' }],
    video: { width: 3840, height: 2160, hdr: 'HDR10', codec: 'hevc', bitrate: 60e6, fps: FPS, durationMs: DURATION },
    truncated: false,
  },
  {
    audio: [{ language: 'ita' }, { language: 'eng' }],
    video: { width: 1920, height: 1080, hdr: 'SDR', codec: 'h264', bitrate: 30e6, fps: 23.976, durationMs: DURATION + 20_000 },
    truncated: false,
  },
];
const match = (offsetMs: number): Match => ({ offsetMs, ncc: 0.9, ratio: 3 });
const positions = Array.from({ length: 30 }, (_, i) => Math.round(2000 + ((i + 0.5) / 30) * (DURATION - 12_000)));
const input = (offsetAt: (positionMs: number) => number): DecisionInput => ({
  files: files(),
  originalLanguage: null,
  anchors: [0.15, 0.25].map((f) => ({ positionMs: DURATION * f, ...match(S) })),
  speedRatio: null,
  checkpoints: positions.map((p) => ({ positionMs: p, energyDbfs: -22, local: match(offsetAt(p)), wide: null, added: false })),
  commonMaterial: { startMs: 2000, endMs: DURATION - 10_000, probes: [] },
  transfer: [0.15, 0.4, 0.6, 0.85].map((f) => ({ positionMs: DURATION * f, match: { offsetMs: 0.3, ncc: 0.7, ratio: 2 } })),
});

test('CHECKPOINT_CONTRADICTION spiegato: una scena di un minuto in più nell\'italiano, o in meno', () => {
  const more = decide(input((p) => (p < DURATION / 2 ? S : S - 60_000)), cal);
  assert.equal(more.decision, 'refused');
  const e = more.reasons[0]!.explanation!;
  assert.equal(e.kind, 'donor-has-more');
  assert.equal(e.facts.amountMs, 60_000);
  assert.ok((e.facts.afterMs as number) < DURATION / 2 && (e.facts.beforeMs as number) > DURATION / 2);
  assert.match(e.text, /the Italian file has 1 min more: from there the same frame comes 1 min later in it/);

  const less = decide(input((p) => (p < DURATION / 2 ? S : S + 60_000)), cal);
  assert.equal(less.reasons[0]!.explanation!.kind, 'reference-has-more');
});

test('spiegazioni: ogni rifiuto e ogni avviso della decisione ne ha una', () => {
  const cases: DecisionInput[] = [
    input(() => S),
    input((p) => (p < DURATION / 2 ? S : S + 2000 / FPS)),
    input((p) => S + (p / 3_600_000) * 30),
    { ...input(() => S), files: [files()[0], { ...files()[1], audio: [{ language: 'eng' }] }] },
    { ...input(() => S), originalLanguage: 'fra' },
    input((p) => (p > DURATION / 2 && p < DURATION / 2 + 400_000 ? S + 25 : S)),
  ];
  let seen = 0;
  for (const c of cases) {
    const r = decide(c, cal);
    for (const x of [...r.reasons, ...r.warnings]) {
      assert.ok(x.explanation, `${x.code} without an explanation`);
      assert.ok((EXPLANATION_KINDS as readonly string[]).includes(x.explanation.kind));
      assert.ok(x.explanation.text.length > 0);
      seen++;
    }
  }
  assert.ok(seen >= 4, String(seen));
});
