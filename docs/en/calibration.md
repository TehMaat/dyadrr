# Calibration

[Italiano](../it/calibration.md)

The thresholds that decide whether a pair is eligible (study §9). If they could
be changed at every run they would in fact be a "force anyway" option: that's
why **there is no option and no environment variable to change them**.

- **Values:** in the versioned file [`src/calibration.json`](../../src/calibration.json),
  which has its own `version` number. They change only with a PR.
- **Limits:** in the code, in `src/calibration.ts` (`CALIBRATION_LIMITS`), and
  they never exceed the fixed rules of §9.1 (per-point tolerance ≤ 30 ms,
  maximum offset ≤ 300 s). A value out of its limits, missing or unknown is
  `BAD_ARGUMENTS`.
- **Report:** it always records the calibration version, all the values used
  and which ones are provisional.
- **Provisional:** values set before the calibration on the real pairs (study
  §15, phase 1, point 3). Decision 12 (study §17, 0.22) left them as they are,
  still provisional: they are reviewed in phase 2, one at a time. The others
  are the initial values of the study. The real pairs are measured with
  `dyadrr-pairs`, which summarizes the margins of each provisional threshold
  ([Pairs](pairs.md)); the summary of phase 1 is in
  [fase1/summary.md](../fase1/summary.md).
- **Version 5 (Dyadrr 0.21.0, decisions 3 and 5 of phase 2):** `ABRUPT_START`
  from −40 to −25 dBFS and the new transfer tolerance between different
  formats, 40 ms. Only warnings change: for `dyadrr-pairs` a report of
  calibration 4 stays valid, with the difference ([Pairs](pairs.md#imported-reports)).
- **Version 6 (Dyadrr 0.28.0, #59):** the values of the video check
  (`video…`, study §4.10), all provisional. They count only with
  `--video-check` ([CLI](cli.md#video-check)): for `dyadrr-pairs` a report of
  calibration 5 stays valid.
- **Version 7 (Dyadrr 0.29.0, #32):** `weakPeakNccMin`, the minimum similarity
  of a unique peak right at S that makes the point inconclusive instead of
  unmatched (study §4.5), provisional at 0.2. For `dyadrr-pairs` a report of
  calibration 6 with an unmatched point is outdated.
- **Version 8 (Dyadrr 0.32.0):** `videoWindowCount` and `videoMinWindows`
  removed: the video windows follow the stretches of the audio.
- **Version 9 (Dyadrr 0.33.0, #69):** the values of the end credits
  (`credits…`, study §4.11) and of the ending check (`endingToleranceMs`, study
  §9.7), all provisional. For `dyadrr-pairs` an older report is outdated:
  0.33.0 measures the credits and changes the coverage ([Pairs](pairs.md)).
- **Version 10 (Dyadrr 0.37.0, #87):** `creditsImageNccMin` and
  `creditsImageMargin`, the thresholds of the pictures in the credits check
  (study §4.6), provisional. They are used only when the music is
  inconclusive: on their own they don't make a report of calibration 9
  outdated (analysis 0.37.0 does, [Pairs](pairs.md)).
- **Version 11 (Dyadrr 0.39.0, #91):** `lipSyncUnnoticedMs`,
  `lipSyncNoticedMs` and `sceneJumpMs`, the thresholds of the explanations
  ([Codes](codes.md#explanations), study §12.1). They change only the words of
  the explanations, never the decision: for `dyadrr-pairs` no report is
  outdated.
- **Version 12 (Dyadrr 0.42.0, #103):** the `dovi…` values of the
  [`dovi`](cli.md#dolby-vision-from-another-file) command. The analysis doesn't
  read them: for `dyadrr-pairs` no report is outdated. They come from synthetic
  pairs and a single real pair, so they are all provisional.

## Parameters

The test `test/docs.test.ts` checks that this table matches the calibration
file and the limits in the code.

| Parameter | Key | Value | Limits | Provisional | Study |
|---|---|---|---|---|---|
| Per-point tolerance (ms) | `toleranceMs` | `10` | `1` – `30` | no | §9.1, §9.2 |
| Maximum offset S_max (ms) | `maxOffsetMs` | `180000` | `1000` – `300000` | no | §4.4, §9.1 |
| Search range margin, ±(S_max + margin) (ms) | `searchMarginMs` | `60000` | `1000` – `120000` | no | §4.4 |
| θ_ncc: minimum similarity of the peak | `nccMin` | `0.5` | `0.2` – `0.99` | yes | §4.4 |
| θ_ratio: minimum uniqueness of the peak | `peakRatioMin` | `1.5` | `1.05` – `10` | yes | §4.4 |
| θ_weak: minimum similarity of a unique peak at S for an inconclusive point, never above θ_ncc | `weakPeakNccMin` | `0.2` | `0.05` – `0.5` | yes | §4.5, §9.6 |
| Exclusion zone around the peak, per side (ms) | `exclusionZoneMs` | `25` | `5` – `250` | no | §4.4 |
| `MEASURE_MIX_DIFFERS` band above θ_ncc | `measureMixDiffersBand` | `0.1` | `0` – `0.5` | yes | §4.4 |
| Length of the anchors (ms) | `anchorWindowMs` | `30000` | `10000` – `120000` | no | §4.4 |
| Length of the checkpoint, edge and transfer windows (ms) | `checkpointWindowMs` | `10000` | `2000` – `60000` | yes | §4.5–4.7 |
| Planned checkpoints | `checkpointCount` | `30` | `10` – `100` | no | §4.5 |
| Maximum checkpoints, with the added ones | `maxCheckpointCount` | `60` | `10` – `200` | no | §4.5 |
| E_min: silence threshold (dBFS) | `silenceDbfs` | `-50` | `-90` – `-20` | yes | §4.5 |
| Minimum consistent checkpoints | `minConsistentCheckpoints` | `20` | `10` – `60` | no | §9.3 |
| Maximum gap between consistent checkpoints (ms) | `maxCheckpointGapMs` | `900000` | `60000` – `1800000` | no | §9.3 |
| Starting and ending fraction with a consistent checkpoint | `edgeFraction` | `0.1` | `0.02` – `0.25` | no | §9.3 |
| Minimum coverage | `minCoverage` | `0.9` | `0.5` – `1` | no | §4.6, §9.3 |
| `MANY_INCONCLUSIVE` threshold | `manyInconclusiveFraction` | `0.1` | `0.01` – `0.5` | no | §9.3 |
| Gap without Italian at the start or the end beyond which `LONG_GAP_WITHOUT_ITALIAN` fires (ms) | `longGapWithoutItalianMs` | `600000` | `60000` – `1800000` | yes | §5 |
| Tolerance of the transfer check between tracks of different formats (ms) | `transferCrossFormatToleranceMs` | `40` | `10` – `100` | yes | §4.7, §9.5 |
| Level after the initial cut beyond which `ABRUPT_START` fires (dBFS) | `abruptStartDbfs` | `-25` | `-70` – `-10` | yes | §5 |
| Forced: less than this fraction of the blocks of the largest track of the same language | `forcedSubsFraction` | `0.15` | `0.01` – `0.5` | yes | §7 |
| Bitrate margin for `VIDEO_QUALITY_UNCERTAIN` | `bitrateMargin` | `0.2` | `0.05` – `1` | no | §3.2 |
| Maximum relative difference between framerates | `fpsRelativeTolerance` | `0.0001` | `0.000001` – `0.0005` | no | §9.2 |
| Tolerance of the integrity check (ms) | `integrityToleranceMs` | `1000` | `50` – `5000` | yes | §4.8 |
| Scene threshold of the video check | `videoSceneThreshold` | `0.12` | `0.02` – `0.5` | yes | §4.10 |
| Length of the video windows (ms) | `videoWindowMs` | `60000` | `10000` – `300000` | yes | §4.10 |
| Minimum matched cuts in a valid window | `videoMinCuts` | `3` | `2` – `20` | yes | §4.10 |
| Maximum gap without a valid window (ms) | `videoMaxGapMs` | `1800000` | `300000` – `3600000` | yes | §4.10 |
| Band of the measure tracks around the video offset (ms) | `videoAudioBandMs` | `200` | `50` – `1000` | yes | §4.10, §9.6 |
| `INPUT_BUSY` window (ms) | `inputBusyMs` | `30000` | `5000` – `600000` | no | §10 |
| Agreement between the end-credits signals: all within this distance (ms) | `creditsAgreementMs` | `60000` | `10000` – `300000` | yes | §4.11 |
| Maximum length of the end credits (ms) | `creditsMaxMs` | `900000` | `300000` – `1800000` | yes | §4.11 |
| Maximum length of the end credits, as a fraction of the film (the smaller counts) | `creditsMaxFraction` | `0.15` | `0.05` – `0.3` | yes | §4.11 |
| Dialogue: the center no lower than this compared to L+R (dB) | `creditsCenterDb` | `-10` | `-30` – `0` | yes | §4.11 |
| Dark frame of the credits: average luma up to (0–255) | `creditsDarkLuma` | `40` | `16` – `100` | yes | §4.11 |
| Scene threshold of a cut in the end credits | `creditsSceneThreshold` | `0.3` | `0.05` – `0.9` | yes | §4.11 |
| Maximum cuts per minute in the end credits | `creditsMaxCutsPerMin` | `2` | `0` – `20` | yes | §4.11 |
| Film without Italian before the credits beyond which `ENDING_WITHOUT_ITALIAN` fires (ms) | `endingToleranceMs` | `60000` | `0` – `600000` | yes | §9.7 |
| Credits check with the pictures: minimum similarity of the peak | `creditsImageNccMin` | `0.6` | `0.3` – `0.99` | yes | §4.6 |
| Credits check with the pictures: minimum drop of the similarity at least 1 s from the peak | `creditsImageMargin` | `0.1` | `0.01` – `0.5` | yes | §4.6 |
| Explanations: an offset between voice and lips below this is not noticeable (ms) | `lipSyncUnnoticedMs` | `40` | `10` – `200` | no | §12.1 |
| Explanations: an offset between voice and lips from this on is noticeable; in between, to someone watching the lips (ms) | `lipSyncNoticedMs` | `90` | `20` – `500` | no | §12.1 |
| Explanations: a jump of the offset from this on is a scene more or less, below it a slip (ms) | `sceneJumpMs` | `1000` | `200` – `10000` | no | §12.1 |
| Dolby Vision (`dovi`): windows of the video read for the alignment, `videoWindowMs` long | `doviWindows` | `8` | `2` – `30` | yes | [DV](../STUDIO-DOLBY-VISION.md) §5.1 |
| Dolby Vision: windows that must give a secure offset | `doviMinWindows` | `4` | `1` – `30` | yes | [DV](../STUDIO-DOLBY-VISION.md) §5.1 |
| Dolby Vision: a window is secure if the cuts that match are at least this many times those at the second offset | `doviMatchRatioMin` | `2` | `1.2` – `10` | yes | [DV](../STUDIO-DOLBY-VISION.md) §5.1 |
| Dolby Vision: maximum difference between the two files at the start and at the end (ms) | `doviMaxEdgeMs` | `30000` | `0` – `120000` | yes | [DV](../STUDIO-DOLBY-VISION.md) §5.1 |
| Dolby Vision: black bars are equal if they differ by at most this fraction of the side, and in any case by 4 pixels | `doviBarsFraction` | `0.01` | `0.001` – `0.05` | yes | [DV](../STUDIO-DOLBY-VISION.md) §5.2 |
| Dolby Vision: median difference between the declared and the measured brightness beyond which it warns (PQ units out of 4095) | `doviLumaMaxDifference` | `150` | `20` – `1000` | yes | [DV](../STUDIO-DOLBY-VISION.md) §5.3 |
| Dolby Vision: correlation between the two below which it warns | `doviLumaMinCorrelation` | `0.5` | `0` – `0.99` | yes | [DV](../STUDIO-DOLBY-VISION.md) §5.3 |

`minConsistentCheckpoints`, `checkpointCount`, `maxCheckpointCount`,
`videoMinCuts`, `doviWindows` and `doviMinWindows` must be integers. The maximum of `fpsRelativeTolerance` stays below 0.001, the
difference between 24 and 23.976.

Some limits tie two parameters, and a file that doesn't respect them is
`BAD_ARGUMENTS`:
- `maxCheckpointCount` not below `checkpointCount`;
- `minConsistentCheckpoints` not above `maxCheckpointCount`: no pair could
  pass;
- `weakPeakNccMin` not above `nccMin`;
- `lipSyncUnnoticedMs` below `lipSyncNoticedMs`;
- `doviMinWindows` not above `doviWindows`.

The maximum of `forcedSubsFraction` stays below half: a track with half the
blocks of the largest one isn't "forced only". `longGapWithoutItalianMs` is
calibrated together with `minCoverage`: with a high minimum coverage, the pair
is refused before such a long gap can be there (study §5).

## Method constants

The pre-roll of the window reads (2 s), the threshold of timestamp gaps (2 ms)
and that of the too-short window (90% of the expected samples) are **not**
calibration parameters: they don't decide whether a pair is eligible but
whether the read is correct, and they live in the code (`src/audio.ts`) as
method constants (study §4.3).

The same goes for the constants of the correlation, in `src/measure.ts` (study
§4.4–4.7, §9.2): they say where and how to search, not when a pair is eligible.
The same for those of the video check, in `src/video.ts` (study §4.10): the
frame is scaled to 320 px before the scene score, the donor window is 1 s
wider per side than the anchor offset, its read starts 2 s earlier (the seek
lands on a keyframe), and two cuts match within half a frame.

| Constant | Value |
|---|---|
| Positions of the anchors | 15%, 25%, 35%, 50% of the duration of the reference video |
| Search near S (checkpoints, edges, transfer) | ±1 s |
| NCC refinement around the peak of the whitened correlation | ±2 ms |
| Band of the whitened correlation | 20 Hz – 3 kHz |
| Shift of a silent window onto content | up to 60 s, in steps of 250 ms, within the range of the point |
| Content margin for the checkpoints (`CONTENT_MARGIN_DB`, since 0.22.0) | the nearest stretch at least 10 dB above E_min; if there is none, the nearest above E_min. Not for the edges |
| Short windows and precision of the edge search | 2 s; 1 s; at most 50 tries per edge |
| Searches beyond the edges | up to 3 per side |
| Points of the transfer check | 5 |
| Tie between two track pairs | similarities within 0.02 |
| Ratios of the speed diagnosis | 1.001, 25/24, 25/23.976, in both directions |

The start and end plan has its own method constants too, in `src/plan.ts`
(study §5):

| Constant | Value |
|---|---|
| Different intros and endings and excess at the end shorter than this don't count (the precision of the edges) | 1 s |
| Stretch after the initial cut on which the level is measured, the highest between center and L+R | 250 ms |

And the build, in `src/build.ts` (study §6.5, §7, §13):

| Constant | Value |
|---|---|
| Free-space margin, beyond the reference and the Italian tracks twice | 2 GiB |
| Search of the TrueHD sync point after a cut | 1 s |
| Stretch before a cut where an on-screen subtitle is searched | 30 s |

And the checks after the merge, in `src/verify.ts` (study §9.5): how far the
start and the end of an Italian audio track can differ from the planned ones,
"within one packet" of the codec. The transfer check on the final file instead
uses the parameters of the one in the donor (`checkpointWindowMs`, `nccMin`,
`peakRatioMin`, `toleranceMs`, and `transferCrossFormatToleranceMs` between
different formats).

| Constant | Value |
|---|---|
| AC-3, E-AC-3 | 32 ms |
| DTS, also HD and X | 11 ms |
| TrueHD (at the end mkvmerge splits only on the sync points) | 107 ms |
| FLAC | 96 ms |
| Other codecs | 100 ms |
| Timestamp rounding, added to every time comparison | 1 ms |
| Duration of the final file, on top of the rounding | one video frame |

The end credits have their own method constants, in `src/credits.ts` (study
§4.11): they say where to read, not when a pair is eligible.

| Constant | Value |
|---|---|
| Audio samples in the credits window | 2 s every 15 s |
| Dialogue: samples in a row; samples that are not dialogue after the last dialogue, at least | 2; 2 |
| Video read around the instants proposed by the other signals | ±2 min (the whole window if none proposes one); all dark: 4 min further back at a time, up to the start of the window |
| Frame width for luma and scene score | 160 px, keyframes only |
| Bright stretch before the credits: keyframes in a row | 2 |
| Credits: at least this long in the stretch read, dark for at least this fraction | 30 s; 90% |
| Probes between the stretch read and the end of the film | 3, of 20 s |

The credits check (since 0.37.0), in `src/credits-check.ts` (study §4.6):

| Constant | Value |
|---|---|
| Music: windows on L+R, as long as the checkpoints | one a minute, at most 15; at least 2 in common (or all, if fewer) |
| Pictures, only if the music is inconclusive: probes | 3 s of frames every 2 minutes, at most 6 |
| Pictures: search in the donor around S | ±2.5 s |
| Pictures: frame | 256×144, grayscale, every frame |
| Pictures: uniform probe (black), skipped | gray deviation under 3 of 255 |
| Pictures: width of the peak; distance of the drop | within 0.02 of the maximum; at least 1 s |

## How to change a value

1. Change `src/calibration.json` and raise its `version`. For a provisional
   threshold, the PR brings the `summary.md` of the real pairs
   ([Pairs](pairs.md)). The new version goes into `CALIBRATION_CHANGES`
   (`src/pairs.ts`), with what changes and when it makes an earlier report
   outdated: without it, `dyadrr-pairs` considers all the reports of the
   previous calibration outdated.
2. Update the table of the [parameters](#parameters) (the test checks it).
3. If a limit changes, or a value stops being provisional after the
   calibration, update the study too (§9.2), with an entry in the history.
