# Codes

[Italiano](../it/codes.md)

Every refusal, error and warning has a **fixed code** and a readable message in
English (study §12). The codes are defined in `src/codes.ts`; the test
`test/docs.test.ts` checks that this page lists all of them, and only those.

## Where a refusal comes from

The analysis goes by phases (those of `--progress json`, [Report](report.md#progress))
and stops at the first check that fails: every refusal comes from a phase.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../img/diagrams/analysis.en-dark.svg">
  <img alt="The phases of the analysis: read and structural checks, anchors, edges, checkpoints, edge-probes, transfer and plan; the refusals of the structural checks, the anchors and the checkpoints lead to refused with exit 20, the rest to eligible with exit 0" src="../img/diagrams/analysis.en-light.svg">
</picture>

## Refusals

This pair must not be merged. Exit code **20**. Every refusal lists the tracks
found; if a language tag is involved, it suggests how to fix it with
mkvpropedit.

| Code | Meaning |
|---|---|
| `NO_ITALIAN_AUDIO` | Neither file has Italian audio |
| `BOTH_ITALIAN_AUDIO` | Both have Italian audio: the merge is useless |
| `NO_COMMON_LANGUAGE` | No measurement language in common |
| `DONOR_BETTER_VIDEO` | The donor's video is clearly better |
| `FPS_MISMATCH` | Different speeds (from the metadata or from the speed diagnosis) |
| `PAL_SPEEDUP` | PAL speedup, recognized from the measured ratio |
| `NO_MATCH` | No anchor finds a similar enough match |
| `AMBIGUOUS_MATCH` | Similar but not unique matches |
| `OFFSET_TOO_LARGE` | Safe offset but beyond the maximum |
| `CHECKPOINT_CONTRADICTION` | The offset changes mid-film by one frame or more, or the film continues at another offset beyond an edge far from the border. The report shows its shape. With `--video-check` (since 0.28.0) the message also says what the video does; with `merge` and a constant video the pair can pass ([CLI](cli.md#video-check)) |
| `CHECKPOINT_UNMATCHED` | A stretch with content finds no match anywhere. Since 0.19.0 a stretch with a similar but not sharp peak at S doesn't count: it is inconclusive. Since 0.29.0 neither does one with a sharp peak within the tolerance of S but little similarity, at least `weakPeakNccMin` (a different mix of the same film). With `--video-check` the same holds as for `CHECKPOINT_CONTRADICTION` |
| `DRIFT` | The offset grows over time |
| `TOO_FEW_CHECKPOINTS` | Too few or badly spread consistent checkpoints |
| `LOW_COVERAGE` | The material in common covers too little of the film. Since 0.33.0, when the end credits are recognized, coverage is counted on the film without the credits |
| `ENDING_WITHOUT_ITALIAN` | Since 0.33.0: the Italian audio stops before the end credits start by more than [`endingToleranceMs`](calibration.md): the end of the film would have no Italian. With a pending end the refusal holds only if every value of the choice leaves the ending without Italian; otherwise the choice that does is refused at the merge |
| `DOVI_BASE_NOT_HDR10` | `dovi`, since 0.42.0: the first file isn't an HEVC in HDR10 or HDR10+ (it is SDR, HLG, AV1, or already has Dolby Vision). If the two files are swapped, invert them |
| `DOVI_MISSING` | `dovi`: the second file has no Dolby Vision, or has it in a profile that can't be joined (only 5 and 8, in HEVC) |
| `DOVI_FRAMING_DIFFERS` | `dovi`: different resolution or black bars in the two videos, beyond [`doviBarsFraction`](calibration.md) |
| `DOVI_NOT_ALIGNED` | `dovi`: the scene cuts of the video match the scene changes of the Dolby Vision in fewer than [`doviMinWindows`](calibration.md) windows: another edit, or another episode |
| `DOVI_FRAMES_DIFFER` | `dovi`: the offset changes along the video (one frame more or less in the middle is enough), or at the start or at the end the difference is beyond [`doviMaxEdgeMs`](calibration.md) |

## Errors

Retryable or to be fixed, never a judgement on the pair. An error must never
lead to uploading a file without Italian.

| Code | Exit | Meaning |
|---|---|---|
| `BAD_ARGUMENTS` | 30 | Invalid command-line arguments, options or environment variables ([CLI](cli.md#options)), also a temporary folder without a dot in the path or on another disk, or an `--expect` report that can't be read, of another format version or not eligible; or a calibration value out of its limits. With `--report` equal to an input, the final file or the `--expect` report no report is written: only the message on stderr |
| `INPUT_UNREADABLE` | 30 | Missing, unreadable or non-MKV file, or an audio window that decodes less than 90% of the expected samples (for example beyond the point where the file is truncated), or a TrueHD track without a sync point within 1 s of a cut. In the container, also an input in a folder not mounted under `/data`: the runner decides it, with `<folder> is not mounted in this container (/data/<folder>)` ([Container](container.md#folders)) |
| `INPUT_TRUNCATED` | 30 | Truncated file: the end doesn't reach the declared duration, or a track ends before its statistics tags |
| `INPUT_BUSY` | 30 | File still being written: modified less than 30 s ago ([`inputBusyMs`](calibration.md)), with a date in the future, or changed during the read or between reading the inputs and reading the audio. Retryable |
| `INPUT_CHANGED` | 30 | The inputs (fingerprints), the roles, the offset or the plan don't match the confirmed analysis (`--expect`); the report lists the differences |
| `CHOICE_REQUIRED` | 30 | A choice needed for this pair is missing, and Dyadrr can't ask for it ([CLI](cli.md#choices)) |
| `OUTPUT_EXISTS` | 30 | The final file already exists (without a terminal, or with "no" to the question whether to delete it) or is one of the inputs, also if it appears during the merge or if the file to be replaced changes ([CLI](cli.md#final-file-already-there)) |
| `OUTPUT_NOT_WRITABLE` | 30 | Output folder missing or not writable, or a temporary folder that can't be created. If it is the report folder, no report: only the message on stderr |
| `NO_SPACE` | 30 | Not enough space before starting (the reference, the Italian tracks twice and 2 GiB), or a disk that fills up during the merge. Retryable, it isn't a refusal |
| `TOOL_MISSING` | 30 | mkvmerge, ffprobe or ffmpeg missing, or they can't be launched; for `dovi` also dovi_tool |
| `TOOL_TOO_OLD` | 30 | mkvmerge older than v57, or ffmpeg older than 6.1 or whose version can't be read; for `dovi`, dovi_tool older than 2.3.4 |
| `MERGE_FAILED` | 40 | mkvmerge failed (code 2, crash, I/O error), or ffmpeg failed while cutting the end of FLAC tracks |
| `VERIFY_FAILED` | 40 | A blocking check after the merge doesn't hold (tracks, video, packets of the reference tracks, start and end of the Italian, duration; for `dovi`, those in [CLI](cli.md#dolby-vision-from-another-file)), or the final file can't be read. The file isn't delivered and the temporary files are deleted |
| `INTERNAL` | 40 | Unexpected error. In the container also Dyadrr ending without a report ([Container](container.md#a-job)) |
| `INTERRUPTED` | 40 | In the container, a job ended without an outcome: Dyadrr killed by a signal, or a job found interrupted when the runner starts (container stopped abruptly, out of memory, power). Retryable ([Container](container.md#a-job)) |

## Cancellation

| Code | Exit | Meaning |
|---|---|---|
| `CANCELLED` | 50 | Interrupted with a stop signal (SIGINT, SIGTERM, SIGHUP): processes terminated, temporary files deleted, final file not delivered, report `cancelled` |

## Warnings

They don't change the decision: they go into the report.

| Code | When it fires |
|---|---|
| `VIDEO_QUALITY_UNCERTAIN` | Video can only be compared uncertainly |
| `ORIGINAL_LANGUAGE_NOT_COMMON` | The original language given isn't present in both files |
| `MEASURE_MIX_DIFFERS` | The similarity of the measurement pair is in a low but sufficient band |
| `MAIN_TRACKS_DISAGREE` | The measurement pair isn't the one of the main tracks, and the main tracks, of the same format in both files (since 0.21.0), give another S beyond the tolerance, with the difference: for example a measurement on two identical commentaries |
| `ITALIAN_TRANSFER_OFFSET` | The Italian is out of step with the measurement language inside the donor beyond the per-point tolerance; between tracks of different formats beyond [`transferCrossFormatToleranceMs`](calibration.md), 40 ms (since 0.21.0) |
| `ITALIAN_UNVERIFIED` | The alignment of the Italian with the measurement language couldn't be verified |
| `ITALIAN_TRACKS_SKIPPED` | An Italian audio track discarded with `--italian main`: one warning per track |
| `REFERENCE_HAS_ITALIAN_SUBS` | The reference already has Italian PGS, kept or discarded (`--reference-italian-subs`) |
| `ITALIAN_SUBS_NOT_PGS` | An Italian subtitle track of the donor neither PGS nor text (SubRip, SSA/ASS, WebVTT), for example VobSub: discarded. The name comes from when only PGS were taken |
| `NO_FORCED_ITALIAN_SUBS` | The reference has forced subtitles in another language and the donor has no Italian forced ones, PGS or text |
| `SDR_SUBS_ON_HDR` | Italian PGS from an SDR donor over an HDR reference video |
| `SUBTITLES_DROPPED_AT_CUT` | On-screen subtitles at a cut point, lost: at the start, or for PGS at the end if the cut falls before the end of the video. One warning, with the number |
| `INTRO_MISMATCH` | Different intros (more than 1 s of Italian before the material in common), Italian audio kept (`--edge-mismatch keep`) |
| `OUTRO_MISMATCH` | Different endings (more than 1 s of Italian after the material in common), Italian audio kept (`--edge-mismatch keep`) |
| `LONG_GAP_WITHOUT_ITALIAN` | At the start or the end of the film the Italian is missing for more than 10 minutes ([`longGapWithoutItalianMs`](calibration.md)) |
| `TAIL_EXCESS_KEPT` | Italian beyond the end of the reference video left (`--tail keep`) |
| `ABRUPT_START` | Initial cut with the Italian above −25 dBFS (−40 up to calibration 4) in the 250 ms after the cut ([`abruptStartDbfs`](calibration.md)) |
| `MANY_INCONCLUSIVE` | More than 10% of inconclusive checkpoints: silence, or since 0.19.0 a similar but not sharp peak at S, or since 0.29.0 a sharp but not similar one |
| `SUBFRAME_JUMPS` | Anchors, checkpoints or probes beyond the edges more than the tolerance away from S but less than one frame of the reference: jumps of the audio tracks, which the video can't give. The value is the largest deviation from the final S: in those stretches the Italian is shifted by that much (since 0.18.0) |
| `EDGE_CONTINUES_ELSEWHERE` | Beyond an edge of the material in common near the border of the film (at most 10 min of reference, [`longGapWithoutItalianMs`](calibration.md)) the film continues at another offset: different end credits, outros or logos. On that side the Italian is cut at the edge, without `--edge-mismatch`; the value is the stretch of the reference beyond the edge (since 0.20.0) |
| `VIDEO_OFFSET` | The offset of the merge comes from the video (`--video-check merge`, [CLI](cli.md#video-check)): the measure tracks are out of sync with each other, and unmatched checkpoints were tolerated. The value is the largest deviation of the measure tracks from the video; the Italian keeps the sync it has on the donor's disc (since 0.28.0) |
| `MKVMERGE_WARNING` | mkvmerge warnings (code 1), one per warning, of every pass |
| `OUTPUT_TRANSFER_OFFSET` | In the final file the Italian is out of step with the measurement language of the reference beyond the per-point tolerance (between different formats beyond `transferCrossFormatToleranceMs`, since 0.21.0): S wrong by that much, or Italian already out of step in the donor. Check after the merge, with the value |
| `INPUT_NOT_DELETED` | With `--inputs delete`, an input changed since it was read or that couldn't be deleted: it stays where it is. The final file is delivered ([CLI](cli.md#inputs-after-the-merge)) |
| `CREDITS_START_DIFFERS` | Since 0.35.0: the end credits start given with `--credits-start` is more than [`creditsAgreementMs`](calibration.md) away from the one the signals agree on. The ending and the coverage use the value given; the value is the difference in ms ([CLI](cli.md#end-credits-start)) |
| `COMMON_BOUNDARY_IGNORED` | Since 0.36.0: a boundary given with `--common-start` or `--common-end` is not applied: the measured one stays. Since 0.37.0 only if the film continues at another offset in between, or if the two files have no film in common beyond the measured boundary; the message says which. The value is the distance from the measured boundary in ms ([CLI](cli.md#common-material-boundaries)) |
| `COMMON_BOUNDARY_EXTENDED` | Since 0.37.0: a boundary given with `--common-start` or `--common-end` beyond the measured common material widens it up to there (or as far as the two files have film in common). The value is the ms taken as common material without a check ([CLI](cli.md#common-material-boundaries)) |
| `OUTPUT_TRANSFER_UNVERIFIED` | In the final file the Italian doesn't correlate with the measurement language of the reference: the alignment couldn't be verified again |
| `DOVI_MASTER_DIFFERS` | `dovi`, since 0.42.0: the brightness the Dolby Vision declares for the scenes is far from that of the video, beyond [`doviLumaMaxDifference`](calibration.md) or below [`doviLumaMinCorrelation`](calibration.md): maybe another master. The file is written anyway: compare it on the TV with the original. The value is the difference, in PQ units out of 4095 |
| `DOVI_POOR_RPU` | `dovi`: the Dolby Vision only has the brightness of the scenes (L1), without the colorist's corrections (L2 or L8): it adds little to HDR10 |
| `DOVI_BARS_VARY` | `dovi`: the black bars change along the video and the second file doesn't say where: the Dolby Vision declares the largest picture for the whole film |
| `DOVI_TRACKS_LEFT_OUT` | `dovi`: audio or subtitles only the Dolby Vision file has: they aren't taken. The value is how many, the list is in `dovi.tracksLeftOut` |

## Explanations

Since 0.39.0 every refusal and every warning has an `explanation`, and an eligible pair a `summary` (study §12.1, [Report](report.md#fields)): `kind` (a fixed value), `text` (the sentence, in English), `facts` (the numbers of the sentence; instants on the timeline of the reference video and durations, in ms) and `advice` (`{ code, text }`, or `null`). Whoever reads the report writes the sentence in their own language from `kind` and `facts`. Errors and cancellations have none: their message already says what to do.

Where a warning says how many ms the Italian is off, `facts.lipSync` says whether it shows: `unnoticed` below [`lipSyncUnnoticedMs`](calibration.md) (40 ms), `noticeable` below [`lipSyncNoticedMs`](calibration.md) (90 ms), `noticed` from there on. For the jumps, S = position in the reference − position in the donor: if S falls after a point, the Italian file has more film there.

| Kind | Code | Facts | Advice | Says |
|---|---|---|---|---|
| `no-italian-audio` | `NO_ITALIAN_AUDIO` | — | `fix-language-tag` | No track tagged Italian: maybe a wrong tag |
| `both-italian-audio` | `BOTH_ITALIAN_AUDIO` | — | — | Both files already have Italian |
| `no-common-language` | `NO_COMMON_LANGUAGE` | — | `keep-original-language` | No other language in common to measure on |
| `donor-better-video` | `DONOR_BETTER_VIDEO` | `referenceVideo`, `donorVideo` | — | The Italian file already has the better video |
| `different-frame-rates` | `FPS_MISMATCH` | `referenceFps`, `donorFps`, `slipMsPerHour` | `look-for-other-edition` | Different frame rates: how much the Italian would slip per hour |
| `different-speed` | `FPS_MISMATCH` | `ratio`, `fasterPercent`, `faster` (`reference` or `donor`), `referenceDurationMs`, `donorDurationMs`, `slipMsPerHour` | `look-for-other-edition` | Slightly different speeds, from the measured ratio |
| `pal-speedup` | `PAL_SPEEDUP` | `ratio`, `fasterPercent`, `faster`, `referenceDurationMs`, `donorDurationMs` | `look-for-other-edition` | PAL master: which file runs faster and by how much |
| `ambiguous-match` | `AMBIGUOUS_MATCH` | — | — | The audio looks alike in several places equally well |
| `no-match` | `NO_MATCH` | `language` | `check-same-film` | Nothing sounds alike: another film, or another mix |
| `offset-too-large` | `OFFSET_TOO_LARGE` | `offsetMs`, `maxOffsetMs`, `later` (`reference` or `donor`) | — | In which file the film starts later, and by how much |
| `donor-has-more` | `CHECKPOINT_CONTRADICTION` | `afterMs`, `beforeMs`, `amountMs`, `frames` | `look-for-other-edition` | One jump of `sceneJumpMs` or more with S falling: between the two instants the Italian file has `amountMs` more, and the same frame comes that much later in it |
| `reference-has-more` | `CHECKPOINT_CONTRADICTION` | `afterMs`, `beforeMs`, `amountMs`, `frames` | `look-for-other-edition` | One jump of `sceneJumpMs` or more with S rising: the better video has `amountMs` the Italian file lacks |
| `small-shift` | `CHECKPOINT_CONTRADICTION` | `afterMs`, `beforeMs`, `amountMs`, `frames` | by the video check, below | One jump under `sceneJumpMs`: a slip of a few frames, not a scene |
| `several-cuts` | `CHECKPOINT_CONTRADICTION` | `jumps`, `atMs` (list), `donorMoreMs`, `referenceMoreMs` | `look-for-other-edition` | Several jumps, at least one of `sceneJumpMs`: how much more film each file has in all |
| `small-shifts` | `CHECKPOINT_CONTRADICTION` | `jumps`, `atMs` (list), `donorMoreMs`, `referenceMoreMs`, `largestMs` | by the video check, below | Several jumps, all under `sceneJumpMs` |
| `erratic-offset` | `CHECKPOINT_CONTRADICTION` | `points` | by the video check, below | The offset jumps back and forth with no pattern (shape `noise`) |
| `different-opening` | `CHECKPOINT_CONTRADICTION` | `side`, `boundaryMs`, `outsideMs`, `deltaMs` | `set-common-start` | Before a start boundary far from the border the film is at another offset |
| `different-ending` | `CHECKPOINT_CONTRADICTION` | `side`, `boundaryMs`, `outsideMs`, `deltaMs` | `set-common-end` | After an end boundary far from the border the film is at another offset |
| `reference-only-material` | `CHECKPOINT_UNMATCHED` | `count`, `firstAtMs` | by the video check, below | The better video has audio that is nowhere in the Italian file |
| `drift` | `DRIFT` | `msPerHourAbs`, `totalMs` | `look-for-other-edition` | How much the Italian slides per hour and by the end |
| `too-few-checkpoints` | `TOO_FEW_CHECKPOINTS` | `confirming`, `minimum`, `maxGapMs`, `missingStart`, `missingEnd`, `edgePercent` | — | Which part of the film has nothing that confirms the offset |
| `low-coverage` | `LOW_COVERAGE` | `coverage`, `commonMs`, `filmMs`, `creditsExcluded` | `set-credits-start` without recognized credits, otherwise `look-for-other-edition` | How much of the film the two files have in common |
| `ending-without-italian` | `ENDING_WITHOUT_ITALIAN` | `italianEndMs` (`null` with a pending end), `creditsStartMs`, `missingMs`, `choice` | `set-credits-start` | Where the Italian stops, and how long before the end credits |
| `dovi-base-not-hdr10` | `DOVI_BASE_NOT_HDR10` | `video` | — | What the first file is, and what is needed; if it already has Dolby Vision, that the files must be swapped |
| `dovi-missing` | `DOVI_MISSING` | `profile` (`null` without Dolby Vision) | — | The second file has no Dolby Vision to take |
| `dovi-framing-differs` | `DOVI_FRAMING_DIFFERS` | `what` (`resolution` or `bars`), `first`, `second` | `use-same-service` | The two pictures are framed differently |
| `dovi-not-aligned` | `DOVI_NOT_ALIGNED` | `valid`, `windows` | `use-same-service` | In how many stretches the scene cuts match |
| `dovi-frames-differ` | `DOVI_FRAMES_DIFFER` | `where` (`middle`, `start` or `end`), `frames`, `differenceMs` | `use-same-service` | How many frames more one of the two has, and where |
| `original-language-not-common` | `ORIGINAL_LANGUAGE_NOT_COMMON` | `originalLanguage`, `language` | — | Which language the offset is measured on instead |
| `video-quality-uncertain` | `VIDEO_QUALITY_UNCERTAIN` | `excess` | — | The video kept may not be the better one |
| `measure-mix-differs` | `MEASURE_MIX_DIFFERS` | `ncc`, `language` | — | Different mixes: the offset holds, with less margin |
| `main-tracks-disagree` | `MAIN_TRACKS_DISAGREE` | `differenceMs`, `lipSync` | — | The main tracks give another offset: by how much, and whether it shows |
| `offset-from-video` | `VIDEO_OFFSET` | `offsetMs`, `largestMs`, `lipSync` | — | The offset comes from the picture |
| `common-boundary-extended` | `COMMON_BOUNDARY_EXTENDED` | `side`, `givenMs`, `uncheckedMs` | — | How much film is taken as common without a check |
| `common-boundary-ignored` | `COMMON_BOUNDARY_IGNORED` | `side`, `givenMs`, `measuredMs`, `why` (`contradicted`, `no-room`, `outside`) | — | Why a boundary given by hand is not used |
| `italian-cut-at-start` | `EDGE_CONTINUES_ELSEWHERE` | `side`, `boundaryMs`, `outsideMs`, `what` | — | Near the start the files differ: the Italian starts at the boundary |
| `italian-cut-at-end` | `EDGE_CONTINUES_ELSEWHERE` | `side`, `boundaryMs`, `outsideMs`, `what` | — | Near the end the files differ: the Italian stops at the boundary, and how much stays without |
| `subframe-jumps` | `SUBFRAME_JUMPS` | `count`, `largestMs`, `lipSync` | — | In how many stretches the Italian is off, by how much, and whether it shows |
| `many-inconclusive` | `MANY_INCONCLUSIVE` | `count`, `total` | — | The check covers less of the film than usual |
| `italian-unverified` | `ITALIAN_UNVERIFIED` | `language` | — | The sync of the Italian on its disc is taken on trust |
| `italian-off-on-donor` | `ITALIAN_TRANSFER_OFFSET` | `offsetMs`, `language`, `lipSync` | — | Already on the Italian disc the Italian is off: by how much, and whether it shows |
| `credits-start-differs` | `CREDITS_START_DIFFERS` | `givenMs`, `measuredMs` | — | The credits start given is far from the one found |
| `italian-track-skipped` | `ITALIAN_TRACKS_SKIPPED` | `trackId`, `name` | — | Which Italian track is left out |
| `italian-over-different-intro` | `INTRO_MISMATCH` | `durationMs` | — | How much Italian is kept out of sync over a different intro |
| `italian-over-different-ending` | `OUTRO_MISMATCH` | `durationMs` | — | How much Italian is kept out of sync over a different ending |
| `italian-past-video-end` | `TAIL_EXCESS_KEPT` | `durationMs` | — | How much Italian goes on after the video |
| `no-italian-at-start` | `LONG_GAP_WITHOUT_ITALIAN` | `durationMs` | — | How long the start of the film stays without Italian |
| `no-italian-at-end` | `LONG_GAP_WITHOUT_ITALIAN` | `durationMs` | — | How long the end of the film stays without Italian |
| `abrupt-start` | `ABRUPT_START` | `atMs`, `levelDbfs` | — | Where the Italian starts in the middle of a sound |
| `italian-subs-dropped` | `ITALIAN_SUBS_NOT_PGS` | `trackId` | — | Which Italian subtitle track is left out |
| `reference-has-italian-subs` | `REFERENCE_HAS_ITALIAN_SUBS` | `count`, `kept` (`null` while the choice is pending) | — | The better video already has Italian subtitles: kept or dropped |
| `no-forced-italian-subs` | `NO_FORCED_ITALIAN_SUBS` | — | — | Lines in a foreign language will have no Italian subtitles |
| `sdr-subs-on-hdr` | `SDR_SUBS_ON_HDR` | — | — | Subtitles possibly too bright |
| `subtitles-dropped-at-cut` | `SUBTITLES_DROPPED_AT_CUT` | `count`, `firstAtMs` | — | How many subtitles are lost at the cuts, and where |
| `mkvmerge-warning` | `MKVMERGE_WARNING` | — | — | mkvmerge went on: the technical message says what |
| `italian-off-in-output` | `OUTPUT_TRANSFER_OFFSET` | `offsetMs`, `lipSync` | — | In the merged file the Italian is off: by how much, and whether it shows |
| `output-unverified` | `OUTPUT_TRANSFER_UNVERIFIED` | — | — | The check after the merge is missing |
| `input-not-deleted` | `INPUT_NOT_DELETED` | `file` | — | Which input stays where it is |
| `dovi-master-differs` | `DOVI_MASTER_DIFFERS` | `meanDifference`, `correlation` (or `null`) | `use-same-service` | The declared brightness is far from that of the video |
| `dovi-poor-rpu` | `DOVI_POOR_RPU` | — | — | The Dolby Vision adds little |
| `dovi-bars-vary` | `DOVI_BARS_VARY` | — | — | The bars change along the film |
| `dovi-tracks-left-out` | `DOVI_TRACKS_LEFT_OUT` | `count`, `tracks` | — | Which tracks are left out |

Where the video check could settle a contradiction or unmatched checkpoints (`small-shift`, `small-shifts`, `erratic-offset`, `reference-only-material`), the advice depends on what the check did (TehMaat/dyadrr#94): `try-video-check-merge` when the video was not read, or with `diagnose` and a constant video within the band; `look-for-other-edition` when the video changes, or is constant but beyond the band; `common-end-before-credits` when the video has too few scene cuts only in the last stretch of the audio; none otherwise. The anchors and `too-few-checkpoints` have no advice there: the video is not read for them.

| Advice | What to do |
|---|---|
| `fix-language-tag` | Fix the language tag with mkvpropedit and analyze again |
| `keep-original-language` | Rip the Italian disc again keeping English or the original language |
| `look-for-other-edition` | Look for the same edition of the film as the better video |
| `check-same-film` | Check that the two files are the same film |
| `try-video-check-merge` | Try `--video-check merge` ([CLI](cli.md#video-check)) |
| `common-end-before-credits` | The picture has too few scene cuts at the end: if those are the end credits, mark the end of the film in common before them with `--common-end` ([CLI](cli.md#common-material-boundaries)) |
| `set-common-start` | Mark the start of the film in common with `--common-start` ([CLI](cli.md#common-material-boundaries)) |
| `set-common-end` | Mark the end of the film in common with `--common-end` ([CLI](cli.md#common-material-boundaries)) |
| `set-credits-start` | Mark the start of the end credits with `--credits-start` ([CLI](cli.md#end-credits-start)) |
| `use-same-service` | Take the two files from the same streaming service, in the same edition |

| Summary | Says |
|---|---|
| `same-cut` | S from the audio: by how much and which way the Italian moves, coverage, points that agree |
| `same-picture` | S from the video (`--video-check merge`): by how much and which way the Italian moves, coverage |
| `dolby-vision` | From the `dovi` command: which profile the Dolby Vision comes from, frames apart, stretches checked (`fromProfile`, `offsetFrames`, `valid`, `windows`, `addedFrames`) |

## Exit codes

Numbers Node never uses by itself (Node uses 1, 3–7, 9, 10, 12–14 and values
above 128): a Node crash exits with 1 and must not look like a refusal.

| Code | Outcome |
|---|---|
| 0 | Eligible (`analyze`) or merge completed and verified |
| 20 | Refused |
| 30 | Error in the inputs, the environment or the parameters |
| 40 | Internal error, merge failed or check failed |
| 50 | Cancelled |

Any other code, or a missing or unreadable report, must be treated as an
error.

## Tests

Every code and the test that produces it (study §15, test 1e): the tests of the
decision with synthetic series, those of the measurement (`test/measure.test.ts`)
with real MKVs generated on the fly (study §15, 1a and 1b), those of the plan
(`test/plan.test.ts`) with synthetic inputs and, where possible, also with the
measurement MKVs, those of the build (`test/build.test.ts`) with real MKVs and,
for the mkvmerge outcomes, with a fake mkvmerge, those of the checks
(`test/verify.test.ts`) with real MKVs and, for `VERIFY_FAILED`, injected
errors, those of the command line (`test/cli.test.ts`) with real MKVs, reports
written and read, stop signals and the real process, those of the runner
(`test/runner.test.ts`) with job files, the real Dyadrr and a fake one, those
of the Dolby Vision (`test/dovi.test.ts`) with synthetic P5 and HDR10 pairs. A code
of a module not written yet would point to the planned module
([Architecture](architecture.md#planned-modules)). The test
`test/docs.test.ts` checks that every code is listed and that every test cited
exists and uses that code. The test names are in Italian, as in the code.

| Code | Test |
|---|---|
| `NO_ITALIAN_AUDIO` | `test/decision.test.ts` › NO_ITALIAN_AUDIO: nessuno dei due file ha audio italiano; i controlli seguenti sono saltati<br>`test/measure.test.ts` › controlli strutturali falliti: non si legge l'audio<br>`test/cli.test.ts` › riga di comando: rifiuto con uscita 20, OUTPUT_EXISTS prima di leggere gli ingressi |
| `BOTH_ITALIAN_AUDIO` | `test/decision.test.ts` › BOTH_ITALIAN_AUDIO: entrambi i file hanno audio italiano |
| `NO_COMMON_LANGUAGE` | `test/decision.test.ts` › NO_COMMON_LANGUAGE: nessuna lingua di misura in comune |
| `DONOR_BETTER_VIDEO` | `test/decision.test.ts` › DONOR_BETTER_VIDEO: risoluzione più alta, o HDR più alto a parità di risoluzione |
| `FPS_MISMATCH` | `test/decision.test.ts` › FPS_MISMATCH: framerate diversi nei metadati; 23,976 scritto in modi diversi è uguale<br>`test/decision.test.ts` › FPS_MISMATCH: la diagnosi di velocità trova un rapporto 1,001<br>`test/measure.test.ts` › FPS_MISMATCH: con un rapporto di 1,001 nessuna ancora corrisponde, la diagnosi di velocità lo trova |
| `PAL_SPEEDUP` | `test/decision.test.ts` › PAL_SPEEDUP: la diagnosi di velocità trova un rapporto PAL, in un verso o nell'altro |
| `NO_MATCH` | `test/decision.test.ts` › NO_MATCH: nessuna ancora abbastanza somigliante<br>`test/measure.test.ts` › canale centrale contro L+R su un remix: la coppia con il centrale, NO_MATCH con il solo L+R |
| `AMBIGUOUS_MATCH` | `test/decision.test.ts` › AMBIGUOUS_MATCH: ancore somiglianti ma non uniche<br>`test/measure.test.ts` › AMBIGUOUS_MATCH: un contenuto che si ripete corrisponde ovunque |
| `OFFSET_TOO_LARGE` | `test/decision.test.ts` › OFFSET_TOO_LARGE: picco sicuro oltre lo spostamento massimo<br>`test/measure.test.ts` › OFFSET_TOO_LARGE: spostamento sicuro oltre il massimo, dentro l'intervallo di ricerca |
| `CHECKPOINT_CONTRADICTION` | `test/decision.test.ts` › CHECKPOINT_CONTRADICTION: due ancore sicure con spostamenti diversi<br>`test/decision.test.ts` › CHECKPOINT_CONTRADICTION: un salto di due fotogrammi a metà film<br>`test/decision.test.ts` › CHECKPOINT_CONTRADICTION: più salti, oppure rumore<br>`test/decision.test.ts` › CHECKPOINT_CONTRADICTION: il film continua a un altro spostamento oltre il confine, lontano dal bordo<br>`test/measure.test.ts` › CHECKPOINT_CONTRADICTION: un taglio a metà film, di 4 s o di pochi fotogrammi; EDGE_CONTINUES_ELSEWHERE vicino al bordo |
| `CHECKPOINT_UNMATCHED` | `test/decision.test.ts` › CHECKPOINT_UNMATCHED: un tratto con contenuto non trova corrispondenza da nessuna parte<br>`test/measure.test.ts` › CHECKPOINT_UNMATCHED: un tratto sostituito a metà film non trova corrispondenza |
| `DRIFT` | `test/decision.test.ts` › DRIFT: lo spostamento cresce nel tempo, e risulta deriva e non contraddizione<br>`test/measure.test.ts` › DRIFT: il donatore va più veloce di 0,3 per mille |
| `TOO_FEW_CHECKPOINTS` | `test/decision.test.ts` › TOO_FEW_CHECKPOINTS: meno di 20 punti coerenti<br>`test/decision.test.ts` › TOO_FEW_CHECKPOINTS: un buco oltre 15 minuti tra punti coerenti<br>`test/decision.test.ts` › TOO_FEW_CHECKPOINTS: nessun punto coerente nell'ultimo 10% del materiale in comune |
| `LOW_COVERAGE` | `test/decision.test.ts` › LOW_COVERAGE: il materiale in comune copre troppo poco del video di riferimento<br>`test/measure.test.ts` › code tagliate con --split: confine finale al secondo, LOW_COVERAGE se il materiale in comune non basta<br>`test/decision.test.ts` › copertura sul film senza i titoli di coda: i titoli non contano come film non verificato |
| `ENDING_WITHOUT_ITALIAN` | `test/decision.test.ts` › ENDING_WITHOUT_ITALIAN: l'italiano si ferma prima dei titoli di coda oltre la tolleranza<br>`test/decision.test.ts` › controllo del finale con la fine in sospeso: rifiuto solo se ogni valore lascia il finale senza italiano |
| `DOVI_BASE_NOT_HDR10` | `test/dovi.test.ts` › i due file: il primo HDR10 o HDR10+, il secondo Dolby Vision 5 o 8, stessa risoluzione |
| `DOVI_MISSING` | `test/dovi.test.ts` › i due file: il primo HDR10 o HDR10+, il secondo Dolby Vision 5 o 8, stessa risoluzione |
| `DOVI_FRAMING_DIFFERS` | `test/dovi.test.ts` › i due file: il primo HDR10 o HDR10+, il secondo Dolby Vision 5 o 8, stessa risoluzione<br>`test/dovi.test.ts` › bande diverse nei due file, misurate nell'immagine: DOVI_FRAMING_DIFFERS |
| `DOVI_NOT_ALIGNED` | `test/dovi.test.ts` › lo spostamento del film: DOVI_NOT_ALIGNED e DOVI_FRAMES_DIFFER<br>`test/dovi.test.ts` › un altro episodio: DOVI_NOT_ALIGNED |
| `DOVI_FRAMES_DIFFER` | `test/dovi.test.ts` › lo spostamento del film: DOVI_NOT_ALIGNED e DOVI_FRAMES_DIFFER<br>`test/dovi.test.ts` › un fotogramma perso a metà: DOVI_FRAMES_DIFFER |
| `BAD_ARGUMENTS` | `test/choices.test.ts` › valori non validi sono BAD_ARGUMENTS, da opzione o da variabile<br>`test/cli.test.ts` › BAD_ARGUMENTS: argomenti sbagliati, con il report comunque scritto; --help e --version senza report<br>`test/calibration.test.ts` › BAD_ARGUMENTS: un valore di taratura fuori dai limiti, mancante o sconosciuto<br>`test/build.test.ts` › CHOICE_REQUIRED, OUTPUT_EXISTS, OUTPUT_NOT_WRITABLE e BAD_ARGUMENTS prima di scrivere qualsiasi cosa<br>`test/runner.test.ts` › file job: chiavi e percorsi relativi alle cartelle montate; BAD_ARGUMENTS per un job sbagliato<br>`test/runner.test.ts` › runner: un job alla volta dal più vecchio, .log, .json e .exit; .cancel; BAD_ARGUMENTS; id riusati; dyadrr.runner.jsonl |
| `INPUT_UNREADABLE` | `test/inputs.test.ts` › INPUT_UNREADABLE: file mancante, non MKV o senza video<br>`test/audio.test.ts` › INPUT_UNREADABLE: finestra oltre la fine di un file troncato, o a cavallo del troncamento<br>`test/runner.test.ts` › cartelle montate: riga mounted all'avvio, ingressi nella riga del lavoro, INPUT_UNREADABLE per una cartella non montata |
| `INPUT_TRUNCATED` | `test/decision.test.ts` › INPUT_TRUNCATED: un ingresso troncato è un errore, non un rifiuto<br>`test/inputs.test.ts` › INPUT_TRUNCATED: un file troncato a metà, e una traccia più corta dei suoi tag |
| `INPUT_BUSY` | `test/inputs.test.ts` › INPUT_BUSY: file modificato negli ultimi secondi, o con una data nel futuro<br>`test/audio.test.ts` › INPUT_BUSY: il file è cambiato da quando è stato letto |
| `INPUT_CHANGED` | `test/cli.test.ts` › INPUT_CHANGED: impronte, S, piano o scelta diversi dall'analisi confermata |
| `CHOICE_REQUIRED` | `test/choices.test.ts` › merge senza terminale: una scelta in sospeso è CHOICE_REQUIRED<br>`test/cli.test.ts` › CHOICE_REQUIRED senza terminale; in un terminale la scelta si chiede, finché la risposta è valida<br>`test/plan.test.ts` › INTRO_MISMATCH: intro diverse, l'italiano dell'intro si tiene o si scarta con --edge-mismatch<br>`test/build.test.ts` › CHOICE_REQUIRED, OUTPUT_EXISTS, OUTPUT_NOT_WRITABLE e BAD_ARGUMENTS prima di scrivere qualsiasi cosa |
| `OUTPUT_EXISTS` | `test/build.test.ts` › CHOICE_REQUIRED, OUTPUT_EXISTS, OUTPUT_NOT_WRITABLE e BAD_ARGUMENTS prima di scrivere qualsiasi cosa<br>`test/cli.test.ts` › riga di comando: rifiuto con uscita 20, OUTPUT_EXISTS prima di leggere gli ingressi<br>`test/cli.test.ts` › OUTPUT_EXISTS: in un terminale si chiede se cancellare il file finale; si cancella solo dopo le verifiche<br>`test/build.test.ts` › rinomina: un file finale comparso durante il merge non si sovrascrive; avanzi di un'interruzione brusca |
| `OUTPUT_NOT_WRITABLE` | `test/build.test.ts` › CHOICE_REQUIRED, OUTPUT_EXISTS, OUTPUT_NOT_WRITABLE e BAD_ARGUMENTS prima di scrivere qualsiasi cosa |
| `NO_SPACE` | `test/build.test.ts` › NO_SPACE: con un disco piccolo ci si ferma prima di scrivere<br>`test/build.test.ts` › MERGE_FAILED: mkvmerge esce con 2, i temporanei si eliminano |
| `TOOL_MISSING` | `test/tools.test.ts` › TOOL_MISSING: mkvmerge, ffprobe o ffmpeg mancanti<br>`test/dovi.test.ts` › dovi_tool: versione, TOOL_MISSING e TOOL_TOO_OLD |
| `TOOL_TOO_OLD` | `test/tools.test.ts` › TOOL_TOO_OLD: mkvmerge più vecchio di v57<br>`test/tools.test.ts` › TOOL_TOO_OLD: ffmpeg più vecchio di 6.1<br>`test/dovi.test.ts` › dovi_tool: versione, TOOL_MISSING e TOOL_TOO_OLD |
| `MERGE_FAILED` | `test/build.test.ts` › MERGE_FAILED: mkvmerge esce con 2, i temporanei si eliminano |
| `VERIFY_FAILED` | `test/verify.test.ts` › VERIFY_FAILED: un risultato della costruzione alterato, o il file cambiato dopo; la cartella di lavoro si elimina<br>`test/dovi.test.ts` › se il file finale non è quello previsto: VERIFY_FAILED, e nessun file |
| `INTERNAL` | `test/decision.test.ts` › INTERNAL: mancano le misure di una fase che serve<br>`test/plan.test.ts` › INTERNAL: il piano di un donatore senza audio italiano<br>`test/runner.test.ts` › INTERRUPTED: .run rimasti all'avvio e Dyadrr ucciso; INTERNAL senza report; lo stop del runner annulla con un solo SIGTERM |
| `INTERRUPTED` | `test/runner.test.ts` › INTERRUPTED: .run rimasti all'avvio e Dyadrr ucciso; INTERNAL senza report; lo stop del runner annulla con un solo SIGTERM |
| `CANCELLED` | `test/cli.test.ts` › CANCELLED: un segnale di stop durante il merge o durante l'analisi; temporanei eliminati<br>`test/runner.test.ts` › runner: un job alla volta dal più vecchio, .log, .json e .exit; .cancel; BAD_ARGUMENTS; id riusati; dyadrr.runner.jsonl |
| `VIDEO_QUALITY_UNCERTAIN` | `test/decision.test.ts` › VIDEO_QUALITY_UNCERTAIN: stessa risoluzione, HDR e codec, bitrate del donatore oltre il margine |
| `ORIGINAL_LANGUAGE_NOT_COMMON` | `test/decision.test.ts` › ORIGINAL_LANGUAGE_NOT_COMMON: la lingua originale non è in entrambi i file |
| `MEASURE_MIX_DIFFERS` | `test/decision.test.ts` › MEASURE_MIX_DIFFERS: somiglianza nella fascia bassa ma sufficiente |
| `MAIN_TRACKS_DISAGREE` | `test/decision.test.ts` › MAIN_TRACKS_DISAGREE: le tracce principali danno un altro S |
| `ITALIAN_TRANSFER_OFFSET` | `test/decision.test.ts` › ITALIAN_TRANSFER_OFFSET: nel donatore l'italiano è sfasato rispetto alla lingua di misura<br>`test/decision.test.ts` › ITALIAN_TRANSFER_OFFSET: tra formati diversi la tolleranza è più larga (decisione 3) |
| `ITALIAN_UNVERIFIED` | `test/decision.test.ts` › ITALIAN_UNVERIFIED: l'italiano non correla con la lingua di misura |
| `ITALIAN_TRACKS_SKIPPED` | `test/plan.test.ts` › ITALIAN_TRACKS_SKIPPED: con --italian main si prende solo la traccia principale |
| `REFERENCE_HAS_ITALIAN_SUBS` | `test/plan.test.ts` › REFERENCE_HAS_ITALIAN_SUBS: PGS italiani già nel riferimento, tenuti o scartati |
| `ITALIAN_SUBS_NOT_PGS` | `test/plan.test.ts` › ITALIAN_SUBS_NOT_PGS: i sottotitoli italiani né PGS né di testo del donatore si scartano |
| `NO_FORCED_ITALIAN_SUBS` | `test/plan.test.ts` › NO_FORCED_ITALIAN_SUBS: il riferimento ha un forced in un'altra lingua e il donatore nessun forced italiano |
| `SDR_SUBS_ON_HDR` | `test/plan.test.ts` › SDR_SUBS_ON_HDR: PGS italiani da un disco SDR sopra un video HDR |
| `SUBTITLES_DROPPED_AT_CUT` | `test/build.test.ts` › SUBTITLES_DROPPED_AT_CUT: con S < 0 si taglia all'inizio del film; TrueHD riparte da un punto di sincronizzazione<br>`test/build.test.ts` › --edge-mismatch drop: tagli sui confini, anche prima della fine del video; i sottotitoli a cavallo si perdono<br>`test/build.test.ts` › sottotitoli di testo: si prendono come i PGS, si perdono solo al taglio iniziale, mai compressi |
| `INTRO_MISMATCH` | `test/plan.test.ts` › INTRO_MISMATCH: intro diverse, l'italiano dell'intro si tiene o si scarta con --edge-mismatch<br>`test/measure.test.ts` › INTRO_MISMATCH: su file veri l'italiano di un'intro diversa si tiene o si scarta (--edge-mismatch) |
| `OUTRO_MISMATCH` | `test/plan.test.ts` › OUTRO_MISMATCH: code diverse, l'italiano dopo il materiale in comune si tiene o si scarta<br>`test/plan.test.ts` › --tail non serve con code diverse e --edge-mismatch drop: il taglio cade già sul confine |
| `LONG_GAP_WITHOUT_ITALIAN` | `test/plan.test.ts` › LONG_GAP_WITHOUT_ITALIAN: un buco senza italiano oltre la soglia, all'inizio o alla fine |
| `TAIL_EXCESS_KEPT` | `test/plan.test.ts` › TAIL_EXCESS_KEPT: il donatore ha più coda, l'eccesso si lascia o si toglie con --tail<br>`test/measure.test.ts` › TAIL_EXCESS_KEPT: su file veri il donatore ha 20 s di coda in più; --tail trim taglia alla fine del video |
| `ABRUPT_START` | `test/plan.test.ts` › ABRUPT_START: taglio iniziale con l'italiano sopra soglia; senza il livello del taglio è INTERNAL<br>`test/measure.test.ts` › INTRO_MISMATCH: su file veri l'italiano di un'intro diversa si tiene o si scarta (--edge-mismatch) |
| `MANY_INCONCLUSIVE` | `test/decision.test.ts` › MANY_INCONCLUSIVE: più del 10% di punti non conclusivi, copertura comunque sufficiente<br>`test/measure.test.ts` › MANY_INCONCLUSIVE: silenzi lunghi danno punti non conclusivi, e punti aggiunti nei tratti scoperti |
| `SUBFRAME_JUMPS` | `test/decision.test.ts` › SUBFRAME_JUMPS: salti sotto il fotogramma a metà film, solo un avviso |
| `EDGE_CONTINUES_ELSEWHERE` | `test/decision.test.ts` › EDGE_CONTINUES_ELSEWHERE: un altro spostamento oltre il confine vicino al bordo, solo un avviso<br>`test/measure.test.ts` › CHECKPOINT_CONTRADICTION: un taglio a metà film, di 4 s o di pochi fotogrammi; EDGE_CONTINUES_ELSEWHERE vicino al bordo |
| `VIDEO_OFFSET` | `test/decision.test.ts` › VIDEO_OFFSET: con --video-check merge e il video costante, S viene dal video<br>`test/measure.test.ts` › VIDEO_OFFSET: l'audio salta di 100 ms, il video no; diagnose lascia il rifiuto, merge segue il video con la conferma |
| `MKVMERGE_WARNING` | `test/build.test.ts` › MKVMERGE_WARNING: mkvmerge esce con 1, il file si accetta e ogni avviso va nel report |
| `OUTPUT_TRANSFER_OFFSET` | `test/verify.test.ts` › OUTPUT_TRANSFER_OFFSET: con uno S sbagliato di 40 ms le verifiche bloccanti passano, il trasferimento lo trova |
| `OUTPUT_TRANSFER_UNVERIFIED` | `test/build.test.ts` › costruzione con S > 0 e --tail trim: ordine, flag, compressione, capitoli, coda tagliata anche in FLAC |
| `INPUT_NOT_DELETED` | `test/cli.test.ts` › INPUT_NOT_DELETED: --inputs delete cancella gli ingressi solo dopo un merge consegnato; chiesto in un terminale |
| `CREDITS_START_DIFFERS` | `test/decision.test.ts` › CREDITS_START_DIFFERS: l'inizio dei titoli dato a mano lontano da quello dei segnali (#83) |
| `COMMON_BOUNDARY_IGNORED` | `test/decision.test.ts` › confini dati a mano (#85, #87): oltre il confine il film non conta; uno fuori allarga, se niente in mezzo dice altro<br>`test/measure.test.ts` › --common-end oltre il materiale misurato (#87): vale fino al punto dato, se niente in mezzo dice altro |
| `COMMON_BOUNDARY_EXTENDED` | `test/decision.test.ts` › confini dati a mano (#85, #87): oltre il confine il film non conta; uno fuori allarga, se niente in mezzo dice altro<br>`test/measure.test.ts` › --common-end oltre il materiale misurato (#87): vale fino al punto dato, se niente in mezzo dice altro |
| `DOVI_MASTER_DIFFERS` | `test/dovi.test.ts` › luminosità lontana e bande che cambiano: DOVI_MASTER_DIFFERS e DOVI_BARS_VARY, ma il file esce |
| `DOVI_POOR_RPU` | `test/dovi.test.ts` › fotogrammi in più nel video, bande e valori statici: la RPU si adatta al primo file |
| `DOVI_BARS_VARY` | `test/dovi.test.ts` › luminosità lontana e bande che cambiano: DOVI_MASTER_DIFFERS e DOVI_BARS_VARY, ma il file esce |
| `DOVI_TRACKS_LEFT_OUT` | `test/dovi.test.ts` › P5 e HDR10 dello stesso film: un file 8.1 con tutto quello del primo |
