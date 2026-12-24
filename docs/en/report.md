# Report

[Italiano](../it/report.md)

The report is Dyadrr's contract (study §11): one JSON file for every
`analyze`, `merge` or `dovi`. The caller decides **only** from the `decision` field; a
missing or unreadable report, or an undocumented exit code, is an error. The
type is `Report` in `src/report.ts`.

In the container, if a job doesn't reach the command line or Dyadrr ends
without a report, the runner writes it: the same shape, with only outcome and
reason (and `mode` and `arguments.files` if the job says them), the rest `null`
or empty ([Container](container.md#a-job)).

## Format version

Format version: **1** (`format`, `REPORT_FORMAT` in `src/report.ts`).

It is separate from Dyadrr's version and goes up only with an incompatible
change: a field removed or changed in meaning. A new field or event doesn't
raise it: readers ignore what they don't know. The same goes for the lines of
`--progress json`. `merge --expect` accepts only reports of the same version.

## Fields

The test `test/docs.test.ts` checks that this table lists the report fields, in
the order they are written.

| Field | Content |
|---|---|
| `format` | Format version, an integer |
| `dyadrr` | Dyadrr version |
| `mode` | `analyze`, `merge`, `dovi` (since 0.42.0), or `null` if the command isn't recognized |
| `startedAt` | Start, ISO 8601 in UTC |
| `finishedAt` | End, ISO 8601 in UTC |
| `durationMs` | Duration, in ms |
| `tools` | Versions of mkvmerge, ffprobe and ffmpeg, and with `dovi` of dovi_tool (`dovi_tool`); `null` if not read |
| `arguments` | Files as passed, `output`, `report` (the path written: next to `--report` if a cancellation or an error doesn't replace a finished report, [CLI](cli.md#report)), `originalLanguage`, `tempDir`, `expect` (absolute paths), `expectScope` (`all` or `inputs` with `--expect`, `null` without, since 0.38.0), `progress`, `videoCheck` (`value` `off`, `diagnose` or `merge`, `origin` `option`, `env` or `default`, since 0.28.0), `creditsStartMs` (`--credits-start` in ms, `null` if not given, since 0.35.0), `commonStartMs` and `commonEndMs` (`--common-start` and `--common-end` in ms, `null` if not given, since 0.36.0), `donorTracks` and `referenceTracks` (the IDs of `--donor-tracks` and `--reference-tracks`, `[]` for `none`, `null` if not given, since 0.41.0), choices from option and from environment variable (`choices`, with the origin) |
| `calibration` | Calibration used: version, all values, which ones are provisional ([Calibration](calibration.md)) |
| `decision` | `eligible`, `refused`, `error`, `cancelled`. A completed and verified merge or `dovi` is `eligible` |
| `reasons` | `{ code, message, explanation }`: a single reason for a refusal, an error or a cancellation (`CANCELLED`), none for `eligible` ([Codes](codes.md)). Since 0.39.0 `explanation` says what it means for the film, with an advice (`kind`, `text`, `facts`, `advice`, [Codes](codes.md#explanations)); `null` for an error or a cancellation |
| `summary` | Since 0.39.0, the summary of an eligible pair, shaped like `explanation` (`same-cut` or `same-picture`; for `dovi`, `dolby-vision`; [Codes](codes.md#explanations)); `null` otherwise |
| `inputs` | The two files in the order they were passed: path, fingerprint, duration, `startTimeMs`, integrity, video (codec, resolution, framerate, HDR, Dolby Vision profile, bitrate), every track (mkvmerge ID, type, language, codec and profile, channels, name, flags, compression, first and last timestamp, statistics tags), Italian or not; `null` for a file not read |
| `roles` | `reference` and `donor` (indexes in `inputs`), `reason`, video check (`video`), original language and measurement language (`measureLanguage`), track pairs tried with the confidence (`pairs`); `null` if the roles weren't decided |
| `measurement` | Language and chosen pair, anchors with the outcome (`accepted`, `agrees`, `shifted`, `disagrees`, `ambiguous`, `no-match`), `speedRatio`, `offset` (anchor S, median, final, spread; `source` `audio`, or `video` when S comes from the video, since 0.28.0), `drift`, `contradiction`, `checkpoints` (requested and real position, energy, offset, deviation, NCC, ratio, outcome `consistent`, `shifted`, `inconclusive`, `contradictory` or `unmatched`, added; `shifted` since 0.18.0 for deviations below one frame; the peaks measured before the decision, `local` of the near search and `wide` over the whole range, `{ offsetMs, ncc, ratio }` or `null`, for the calibration: [Pairs](pairs.md); since 0.24.0 the second try of a point without a match on the measurement pair: `alternates`, the other pairs tried again with their offset on the anchor (`anchorOffsetMs`) and the peak (`match`), empty if not needed, and `alternatePair`, the pair that decided the point, `null` if the measurement pair decided; with a pair of the second try, offset and deviation are on the scale of the measurement pair), `commonMaterial` (edges, `continuesElsewhere` with the sides where the film continues at another offset near the edge, since 0.20.0; since 0.30.0 `extended`, the sides where the searches beyond the boundary moved it as far as the film is still at S, and `silentBeyond`, the sides where the reference is silent beyond the boundary and the Italian is cut at the boundary without asking; verified stretch, coverage; since 0.33.0 `creditsExcluded`, when the coverage is on the film without the end credits; since 0.36.0 `given`, the boundaries given with `--common-start` and `--common-end` (`null` if not given), `manual`, the sides where they apply (the Italian is cut there without asking), and `measuredStartMs`, `measuredEndMs`, the boundaries without the options, [CLI](cli.md#common-material-boundaries); since 0.37.0 `extendedByHand`, the sides where a boundary given beyond the measured one widens it, and `creditsVerified`, whether the credits check confirmed them), `edgeProbes`, `transfer` (track used, Italian, `sameFormat` if they have the same format, since 0.21.0, offset, safe peaks, points; `candidates`, every track of the measurement language tried with its offset and its safe peaks), `video` (since 0.28.0, with `--video-check`: `mode`, `result` `constant`, `changes` or `insufficient`, `offsetMs` and `frames` when constant, `medianMs`, `windows` with position, duration, cuts of each file, matched cuts and offset; since 0.32.0 `stretches`, the stretches of the audio at one offset (`startMs` and `endMs` of the first and last point, `audioOffsetMs`, `null` for unmatched points, `points`; since 0.40.0 `blocking`, whether the stretch has contradictory or unmatched points, the only ones that need a valid window), and in each window `stretch`, the index of its stretch, `null` for the windows of the maximum gap and beyond the boundaries; since 0.31.0 `edges`, the windows read beyond the boundaries of the common material with `merge` and a constant video, with the side (`side`) and the outcome (`verdict`: `common`, `elsewhere`, `insufficient`), empty if not read; `null` if the video wasn't read, [CLI](cli.md#video-check)), `credits` (since 0.33.0, the end credits of the reference, study §4.11: `filmStartMs` and `filmEndMs`, `windowStartMs`, where they are searched; `signals`, the instant of `subtitles`, `chapters`, `audio` and `video`, `null` if the signal is missing; `subtitles`, the end of the last event of each track read (`file`, `trackId`, `endMs`; since 0.34.0 `source`, `index` from the MKV index or `blocks` from the block headers, for a track the index lacks, as in MakeMKV rips); `lastChapterMs`; `audio`, the track and the samples (`positionMs`, `centerDbfs`, `leftRightDbfs`); `video`, the stretches read (`kind` `stretch` or `probe`, `frames`, `darkFraction`, `cuts`); `agreeing`, the signals that agree; `startMs`, the accepted start, `null` if not recognized, with the reason in `reason`; since 0.35.0 `origin`, `measured`, or `option` when `startMs` comes from `--credits-start`, and `measuredStartMs`, the start the signals agree on, `null` if they don't recognize the credits; with the option `reason` still says why the signals don't recognize them (since 0.34.0 a missing video signal says which condition fails, after `no video signal:`); `bytesRead`; `ending`, the ending check, study §9.7: `creditsStartMs`, `italianEndMs`, `missingMs`, `result` `pass`, `fail`, `pending` or `not-recognized`, and with a pending end `refusedValues`, the values of the choice that would leave the ending without Italian), `creditsCheck` (since 0.37.0, the check of the credits from the end boundary to the end of the film, study §4.6: `fromMs`, `toMs`, `offsetMs` and `bandMs`; `audio`, with `verdict` `confirmed`, `contradicted` or `inconclusive`, `reachedMs`, how far the probes in common reached, and `probes`, each with `positionMs`, `durationMs`, `energyDbfs`, `match` and `result` `common`, `elsewhere`, `inconclusive` or `silent`; `image`, the picture probes, only if the music is inconclusive, `null` otherwise, with `referenceFrames`, `donorFrames`, `offsetMs`, `ncc`, `nccAway`, `peakFromMs`, `peakToMs` and `result`, also `blank` for a uniform stretch; `verdict` and `endMs`, the end of the common material that follows; `null` if not done), `bytesRead`; `null` if a structural check already decided or if the analysis stopped |
| `checks` | All the checks of the decision: name, outcome (`pass`, `fail`, `skipped`), blocking or not, code, measured value, threshold |
| `choices` | All the choices: needed or not, state (`decided`, `pending`, `ignored`, `not-needed`), value and origin (`option`, `env`, `prompt`; since 0.41.0 `default`, the prudent value of a choice that exists only because of `--donor-tracks`), effect of each value for the needed ones; `null` without a plan |
| `plan` | The start and end plan (study §5): S, film, material in common, start and end (case, amount, different intro or ending, cut, gap, level at the cut, excess), range of the Italian, audio tracks with role and reason, subtitles taken and forced (`pgs` and, since 0.16.0, `text` for SubRip, SSA/ASS and WebVTT: a new field that doesn't raise the format version), Italian PGS of the reference, pending choices (`pending`); `null` for a pair that isn't eligible. Since 0.41.0 `selection`, `null` without `--donor-tracks` and `--reference-tracks` ([CLI](cli.md#tracks-chosen-one-by-one)): the lists `donor` and `reference` (`null` for the one not given), `audio` and `subtitles`, the non-Italian tracks taken from the donor (`id`, `language`, `name`, `startMs`, `endMs`, cuts in `cutStartMs` and `cutEndMs`, end before the cut in `sourceEndMs`; for subtitles `pgs` and `text`), and `referenceDropped`, the IDs removed from the reference |
| `expect` | With `--expect`: `path`, `scope` (`all` or `inputs`, since 0.38.0), `result` (`pass`, `fail`) and `differences`; otherwise `null` |
| `output` | In the merge, once the build has finished: `path`, `delivered` (the final file is there), `sizeBytes`, `durationMs`, `build` (cuts, final tracks in order, subtitles lost at the cuts, space, commands run with exit code, warnings and errors, the final file that was already there to be replaced in `replace` and whether it was deleted in `replaced`) `verification` (outcome of each check, start and end of the Italian and, with `--donor-tracks`, of the added audio in `italian`, duration, transfer with the reference tracks tried in `candidates`) and `inputs` (`value` `keep` or `delete`, `origin` `option`, `env`, `prompt` or `default`, the paths deleted in `deleted`; `null` if the file isn't delivered); after `VERIFY_FAILED` everything is there and `delivered` is false. With `dovi` it is there only for a delivered file, with `build`, `verification` and `inputs` set to `null`: the rest is in `dovi`. Otherwise `null` |
| `dovi` | Only with the `dovi` command, since 0.42.0; `null` otherwise. It is filled along the way, `null` is what wasn't reached: `source` (the Dolby Vision of the second file: `profile`, `frames`, `cmVersion` `2.9` or `4.0`, `levels`), `videoFrames`, `offsetFrames` (frames of the video before the first of the second file; negative if it has fewer), `windows` (the windows of the video: `startMs`, `endMs`, `cuts`, cuts that match in `matched` and at the second offset in `secondBest`, `offsetFrames`, `valid`, `bars`), `added` and `removed` (`start` and `end`: frames the Dolby Vision was added to, and metadata removed), `bars` (in pixels: `video` measured, `source` of the other file with `sourceFrom` `level5` or `picture`, `vary`), `luminance` (measured minus declared, in PQ units out of 4095: `scenes`, `meanDifference`, `spread`, `correlation`, `maxDifference`), `tracksLeftOut` (`id`, `type`, `codec`, `language`, `name`), `space`, `commands` (with the exit code) and `checks` (the final checks: `name`, `result`, `details`) |
| `warnings` | All the warnings in a single list: `{ code, message, value?, explanation, source }`, with `source` the phase that gave it (`analysis`, `plan`, `build`, `verify`, `inputs`, `dovi`); since 0.39.0 `explanation`, as for `reasons` |

**Values:** in English, like the codes. Times in milliseconds on the timeline of
the reference, integers except where a decimal is needed. Tracks with the IDs of
mkvmerge -J. The energy of an all-zero stretch (−∞) is written `null`.

The subtitles lost at the cuts aren't known in `analyze`: they are read from the
donor during the build (`output.build.droppedSubtitles`).

## Progress

With `--progress json`, on stderr one JSON line per event, with `event`,
`phase` and `elapsedMs` (ms since start). There is nothing else on stderr.

| Event | Fields | When |
|---|---|---|
| `phase` | `phase` | At the start of each phase |
| `progress` | `phase`, `done`, `total` (`null` if not known in advance); `outcomes` in the checkpoints | Inside the phases of the analysis and `align` |
| `progress` | `phase`, `step`, `steps`, `percent` (`null` until mkvtoolnix says it) | Inside `intermediate` and `merge`; with `dovi`, without `step` and `steps`, inside `rpu`, `extract`, `inject` and `merge` |
| `end` | `decision`, `exitCode` | Last, as soon as the report is written |

The test `test/docs.test.ts` checks that this table lists the phases, in the
order they arrive.

| Phase | What is done |
|---|---|
| `read` | Reading of the inputs |
| `anchors` | Initial measurement: the anchors |
| `edges` | Edges of the material in common |
| `checkpoints` | Checkpoints, with the points by outcome (`outcomes`: `consistent`, `shifted`, `inconclusive`, `contradictory`, `unmatched`; `shifted` since 0.18.0) |
| `video` | Video check, with `--video-check` and contradictory or unmatched checkpoints (since 0.28.0) |
| `edge-probes` | Searches beyond the edges |
| `transfer` | Transfer check in the donor |
| `credits` | End credits: subtitles, chapters, audio, video and tail (since 0.33.0); since 0.37.0 also their check with the music and the pictures, one `progress` per probe with `total` `null` |
| `plan` | Start and end plan |
| `intermediate` | Intermediate with the Italian tracks (merge) |
| `rpu` | Reading of the Dolby Vision metadata of the second file (dovi, since 0.42.0) |
| `align` | Alignment on the scene changes, bars and brightness, with the windows read (dovi) |
| `extract` | The video extracted from the first file (dovi) |
| `inject` | The Dolby Vision metadata added to the video (dovi) |
| `merge` | Final merge (merge, dovi) |
| `verify` | Checks after the merge (merge, dovi) |

A phase can be missing: the analysis stops at the first check that fails, and
`intermediate`, `merge` and `verify` are there only in the merge. With `dovi`
they are `read`, `rpu`, `align`, `extract`, `inject`, `merge` and `verify`.

An eligible analysis, with only the phase start lines, the totals and the end:

![Terminal: dyadrr analyze --progress json, with the phase lines from read to plan, the totals of anchors, checkpoints and transfer, and the end line with eligible and exit 0](../img/screens/progress.svg)
