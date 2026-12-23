# Command line

[Italiano](../it/cli.md)

> **Status:** implemented since 0.9.0 (study §10–11). The report shape and the
> events of `--progress json` are in [Report](report.md). In the container the
> job-file runner launches it ([Container](container.md)). For the real pairs
> of phase 1, `dyadrr-pairs` runs `analyze` on a list of pairs
> ([Pairs](pairs.md)).

## Commands

```
dyadrr analyze <a.mkv> <b.mkv> [options]
dyadrr merge   <a.mkv> <b.mkv> --output <file> [options]
dyadrr dovi    <video.mkv> <dv.mkv> --output <file> [options]
dyadrr --help
dyadrr --version
```

In `analyze` and `merge` the two files are passed without roles: Dyadrr decides
which one is the **donor** (the only one with Italian audio) and which one the
**reference** (study §3.2). In `dovi` the order matters: the video to keep
first.

| Command | What it does | Status |
|---|---|---|
| `analyze` | Measurement and checks. Writes only the report, no MKV. It never asks for the choices: it lists them, with the effect of each value | implemented |
| `merge` | Analysis, choices, writing of the final file, checks, delivery. The final file appears only if all the blocking checks pass | implemented |
| `dovi` | The Dolby Vision of the second file in the HDR10 or HDR10+ video of the first, as profile 8.1 ([below](#dolby-vision-from-another-file)) | implemented |
| `--help`, `--version` | Usage and version on stdout, exit 0, no report | implemented |

![Terminal: dyadrr --help with the analyze, merge and dovi commands, the options, the choices and the exit codes](../img/screens/help.svg)

The merge, from start to delivery (the sections below explain each step):

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../img/diagrams/merge.en-dark.svg">
  <img alt="The merge: final file already there, --expect, choices needed, intermediate with the Italian tracks, merge, checks, delivery and inputs kept or deleted" src="../img/diagrams/merge.en-light.svg">
</picture>

## Options

| Option | Commands | Meaning | Status |
|---|---|---|---|
| `--output <file>` | merge, dovi, required | Final file. If it already exists, in a terminal you are asked whether to delete it and go on ([below](#final-file-already-there)); otherwise, or if it is one of the inputs, or if it appears during the merge: `OUTPUT_EXISTS`. No overwrite option. Missing or non-writable folder: `OUTPUT_NOT_WRITABLE`. It is checked before reading the inputs | implemented |
| `--report <file>` | all | Path of the JSON report (below) | implemented |
| `--original-language <code>` | analyze, merge | Original language of the film (below) | implemented |
| `--temp-dir <folder>` | merge, dovi | Folder for temporary files. Default `.dyadrr/` next to the final file, removed when left empty; it must be on the same disk and in a folder starting with a dot, otherwise `BAD_ARGUMENTS` | implemented |
| `--expect <report>` | merge | Report of a confirmed analysis: if inputs, roles, offset or plan have changed, `INPUT_CHANGED` (below) | implemented |
| `--expect-scope all\|inputs` | merge | What `--expect` compares: everything (default) or only the inputs ([below](#confirmed-analysis---expect)) | implemented |
| `--progress json` | all | Progress on stderr, one JSON line per event ([Report](report.md#progress)) | implemented |
| `--inputs keep\|delete` | merge | What to do with the two inputs after a successful merge ([below](#inputs-after-the-merge)) | implemented |
| `--donor-tracks <id,id,…>` | merge | Full list of the audio tracks and subtitles to take from the donor ([below](#tracks-chosen-one-by-one)) | implemented |
| `--reference-tracks <id,id,…>\|none` | merge | Full list of the audio tracks and subtitles to keep of the reference ([below](#tracks-chosen-one-by-one)) | implemented |
| `--video-check off\|diagnose\|merge` | analyze, merge | Read the offset of the video when the checkpoints contradict each other ([below](#video-check)) | implemented |
| `--credits-start <h:mm:ss>` | analyze, merge | Where the end credits of the reference video start, instead of the start measured ([below](#end-credits-start)) | implemented |
| `--common-start <h:mm:ss>`, `--common-end <h:mm:ss>` | analyze, merge | Where the common material starts and ends, within the measured one ([below](#common-material-boundaries)) | implemented |

The options of the choices are in the [Choices](#choices) section. Options are
written `--name value` or `--name=value`. These are `BAD_ARGUMENTS`: an unknown
command, a number of files other than two, an unknown option, one without a
value or repeated, `--output`, `--temp-dir`, `--expect`, `--inputs`,
`--donor-tracks` or `--reference-tracks` with `analyze`,
`merge` or `dovi` without `--output`, with `dovi` an option that isn't one of
its four, `--progress` with a value other than
`json`.

## Report

- **Path:** `--report`; without it, `dyadrr-<mode>-<YYYYMMDD>T<HHMMSS>Z.json`
  in the current folder, with the UTC time.
- **Always written**, even for `BAD_ARGUMENTS`, with a temporary name starting
  with a dot and then renamed. A report that already exists is replaced,
  except in the case below.
- **A cancellation or an error don't delete a finished report:** if there is
  already an `eligible` or `refused` report, the `cancelled` or `error` report
  goes next to it, `<name>-<decision>-<YYYYMMDD>T<HHMMSS>Z.json` (with `-2`,
  `-3`… if needed). On stdout the path written; without `--progress json` also
  a line on stderr. Since 0.18.1.
- **Never in place of another file:** if `--report` is one of the inputs, the
  final file or the report of `--expect`, no report: `BAD_ARGUMENTS` message
  on stderr and exit 30.
- **Report folder missing or not writable:** no report, `OUTPUT_NOT_WRITABLE`
  message on stderr and exit 30, before reading the inputs.

## Original language

`--original-language` gives the original language of the film. It is used to
choose the language the sync is measured with (study §3.3): it can't be told
from the files. In Wayfinderr it is passed by Wayfinderr, which knows it from
TMDB.

- It accepts ISO 639-1 and 639-2 codes and IETF tags, upper or lower case:
  `ITA`, `ENG`, `jpn`, `fr`, `pt-BR`. `fra`, `fre` and `fr` are the same
  language. An unrecognizable value, or `und`, is `BAD_ARGUMENTS`.
- The measurement language is, in this order: the original language, English,
  the first other language present in both files. Never Italian.
- If the original language is Italian, it doesn't count for the measurement
  language.
- If the original language isn't present in both files, English is used with
  the `ORIGINAL_LANGUAGE_NOT_COMMON` warning.
- It has no environment variable: it changes from film to film.

## End credits start

`--credits-start` says where the end credits of the reference video (the one
with the better video) start, on its timeline, when Dyadrr doesn't recognize
them or recognizes them in the wrong place (study §4.11). For example on a
MakeMKV rip, or with credits over pictures of the film. Since 0.35.0.

- It accepts `h:mm:ss`, `mm:ss`, with the decimals of the seconds if needed
  (`1:58:30.5`), or milliseconds (`7110000`). Another value is
  `BAD_ARGUMENTS`, before reading the inputs; a start outside the reference
  video is `BAD_ARGUMENTS` after reading them, before measuring.
- It takes the place of the measured start for the coverage (on the film
  without the credits) and for the ending check (`ENDING_WITHOUT_ITALIAN`).
- The four signals are measured all the same and stay in the report: in
  `measurement.credits`, `origin` is `option` and `measuredStartMs` is the
  start the signals agree on. If they agree more than
  [`creditsAgreementMs`](calibration.md) away from the value given, the
  `CREDITS_START_DIFFERS` warning.
- In the report it is `arguments.creditsStartMs`. With `--expect`, a value
  other than the one of the confirmed analysis is `INPUT_CHANGED`.
- It has no environment variable: it changes from film to film. In Wayfinderr
  it is passed by Wayfinderr, when the start is marked on the frames of the
  report.

## Common material boundaries

`--common-start` and `--common-end` say where the common material of the two
files starts and ends, on the timeline of the reference video (the one with
the better video), when you see on the frames where the two editions stop
being the same: a different outro, a scene more at the end, a logo (study
§4.6). Since 0.36.0.

- They accept the same values as `--credits-start`. Another value is
  `BAD_ARGUMENTS`, before reading the inputs; a value outside the reference
  video, or a start not before the end, is `BAD_ARGUMENTS` after reading them,
  before measuring.
- **Narrowing.** A boundary inside the one the search found is applied before
  the checkpoints: they are placed between the boundaries given, nothing is
  probed beyond them, and a different stretch beyond doesn't contradict them.
  A boundary beyond the search but within the one the probes moved (the film
  still at S) stops the move there.
- **Widening** (since 0.37.0). A boundary beyond the measured common material
  widens it up to there: you know where the scenes end and the credits start
  even where Dyadrr has nothing left to compare (credits on black, another
  mix). It applies as far as the two files have film in common, with the
  `COMMON_BOUNDARY_EXTENDED` warning giving the ms taken without a check. It
  is not applied if a probe in between says the film continues at another
  offset, or if the two files have no film in common beyond the measured
  boundary: the measured one stays, with the `COMMON_BOUNDARY_IGNORED`
  warning saying why. Before 0.37.0 a boundary outside was never applied.
- On the side of a boundary given, the Italian is always cut at the boundary,
  as with `--edge-mismatch drop`, without asking; beyond it the film doesn't
  count (it doesn't "continue elsewhere").
- The thresholds don't change: the coverage, the checkpoint distribution and
  the ending check stay the same. An end far from the end of the film, or more
  than [`endingToleranceMs`](calibration.md) before the end credits, gets the
  pair refused (`LOW_COVERAGE`, `ENDING_WITHOUT_ITALIAN`).
- In the report: `arguments.commonStartMs` and `commonEndMs`; in
  `measurement.commonMaterial`, `given`, `manual` (the sides where they apply),
  `extendedByHand` (those where they widen it) and `measuredStartMs`,
  `measuredEndMs`. With `--expect`, a value other than
  the one of the confirmed analysis is `INPUT_CHANGED`.
- They have no environment variable: they change from film to film. In
  Wayfinderr they are passed by Wayfinderr, when they are marked on the
  timeline of the report.

## Choices

Some behaviors are decided by whoever uses Dyadrr (study §10.1). Each choice is
made in one of these ways, in order of precedence:

1. a command-line **option**, for the single film;
2. an **environment variable**, as a preset (for example in
   `docker-compose.yml`);
3. otherwise **the user at merge time**.

| Choice | Option | Environment variable | Values | Needed only if |
|---|---|---|---|---|
| Italian excess at the end | `--tail` | `DYADRR_TAIL` | `trim` (remove), `keep` (leave) | the donor has a longer ending than the reference |
| Italian audio tracks | `--italian` | `DYADRR_ITALIAN` | `all` (all of them), `main` (only the main one) | the donor has more than one Italian audio track |
| Italian PGS already in the reference | `--reference-italian-subs` | `DYADRR_REFERENCE_ITALIAN_SUBS` | `keep` (keep, never default), `drop` (discard) | the reference has Italian PGS |
| Italian audio on different intros or endings | `--edge-mismatch` | `DYADRR_EDGE_MISMATCH` | `drop` (discard), `keep` (keep, with a warning) | different intros or endings |
| Merge at the offset of the video | `--video-offset` | — | `accept` (confirm) | the offset comes from the video ([below](#video-check)) |

**Rules**

- A choice is asked only if it is needed for that pair. The `analyze` report
  lists the choices needed with the effect of each value, and for each one the
  value decided and its origin (`option`, `env`, `prompt`, or `default` for a
  choice that exists only because of
  [`--donor-tracks`](#tracks-chosen-one-by-one)) or "pending".
- The effect of a value is the range where the Italian is present, the Italian
  audio tracks taken, the Italian PGS of the reference kept and the warnings
  that would fire. What depends on another pending choice stays pending.
- `--tail` isn't needed with different endings and `--edge-mismatch drop`: the
  cut already falls on the edge of the material in common, before the end of
  the video.
- A different intro or ending, or an excess at the end, shorter than 1 s don't
  count: no choice. It is the precision the edges are found with.
- `--edge-mismatch` isn't asked for a side where the film continues at another
  offset beyond the boundary, nor, since 0.30.0, for a side where the reference
  is silent beyond the boundary (below −70 dBFS): there the Italian is always
  cut at the boundary.
- Since 0.33.0, with the end credits recognized, a value of `--edge-mismatch`
  or `--tail` that would stop the Italian more than one minute before the
  credits is refused at the merge with `ENDING_WITHOUT_ITALIAN`
  ([Codes](codes.md)); if every value does, the pair is refused already in
  `analyze`. The effect of each value in the report says so.
- `merge` with a needed choice pending:
  - if stdin and stderr are a terminal and there is no `--progress json`, it
    asks on stderr, with the effect of each value: first `--video-offset`, then
    `--edge-mismatch`, `--tail`, `--italian` and `--reference-italian-subs`, recomputing the
    plan after each answer. An invalid answer is asked again; the end of input
    (Ctrl-D) is `CHOICE_REQUIRED`;
  - otherwise it stops before writing with `CHOICE_REQUIRED`.
- A choice given but not needed is ignored, and the report says so.
- An invalid value is `BAD_ARGUMENTS`, even if it comes from an environment
  variable overridden by a valid option.
- An empty environment variable counts as not set.
- `--video-offset` has no environment variable and a single value: it is a
  confirmation, never a preset. In a terminal you answer `accept` or `no`;
  `no` is `CHOICE_REQUIRED`.

**Status:** implemented.

## Tracks chosen one by one

After `analyze`, the merge can take other tracks of the donor or keep fewer of
the reference (study §8.1, since 0.41.0). The IDs are the ones in the report,
`inputs[].tracks[].id` (the same as `mkvmerge -J`), separated by commas.

```bash
dyadrr merge a.mkv b.mkv --output film.mkv --expect analysis.json --donor-tracks 1,3,6 --reference-tracks 1
```

| Option | Full list of | Without the option |
|---|---|---|
| `--donor-tracks` | audio tracks and subtitles to take from the donor | the Italian tracks, with [`--italian`](#choices) |
| `--reference-tracks` | audio tracks and subtitles to keep of the reference; `none` to keep nothing | all of them, with [`--reference-italian-subs`](#choices) |

- The two options are optional and independent, and are only for `merge`. What
  isn't in the list doesn't go into the final file. The video of the reference
  always stays and isn't listed.
- The donor needs **at least one Italian audio track**. The subtitles of the
  donor must be PGS or text.
- An empty list, one with a repeated ID or one that isn't made of numbers is
  `BAD_ARGUMENTS` before reading the inputs. An ID that isn't in the file, a
  video track, a subtitle of the donor in another format or no Italian audio
  are `BAD_ARGUMENTS` after reading them, before measuring.
- **The plan stays the one of the Italian chosen**: start, end, cuts and
  choices are computed on the Italian audio tracks of the list. `--italian`
  with `--donor-tracks` and `--reference-italian-subs` with
  `--reference-tracks` aren't needed: if given they are ignored, and the report
  says so.
- **The other tracks of the donor** go at the same S and with the same cuts as
  the Italian, with no more choices. If they go beyond the Italian they are cut
  where the common material ends (except with `--edge-mismatch keep`) or at the
  end of the video (except with `--tail keep`).
- They are **never default** and go at the end of their type: audio after the
  audio of the reference, subtitles after the subtitles of the reference.
- **With `--expect`** inputs, roles, S and common material are still compared,
  but not what depends on the tracks chosen
  ([below](#confirmed-analysis---expect)). If `--tail` or `--edge-mismatch`
  becomes necessary only because of the list (for example because it takes a
  longer Italian commentary), the merge doesn't stop: the prudent value counts,
  `trim` or `drop`, with origin `default` in the report. Without `--expect` the
  choice has to be made like the others.
- The checks after the merge also cover the start and the end of the added
  audio, and that the tracks of the reference are exactly the listed ones. If
  the list removes all the audio in the measure language, the transfer check on
  the final file is skipped: it doesn't block, and the report says so.
- The report writes the lists in `arguments.donorTracks` and
  `arguments.referenceTracks`, and the tracks in `plan.selection`
  ([Report](report.md#fields)).

**Status:** implemented.

## Final file already there

If `--output` already exists and stdin and stderr are a terminal (without
`--progress json`), `merge` asks, before reading the inputs:

```
/film/Titolo (2020).mkv already exists.
Delete it and continue? It is deleted only after the new file is built and verified.
Choose yes or no:
```

- **`yes`:** the file is deleted only after the new file is built and
  verified, right before delivery, and only if it is still the same file. If
  the merge fails, is refused or cancelled, the old file stays.
- **`no`**, the end of input or no terminal: `OUTPUT_EXISTS`.
- A file that is also an input, the report of `--expect` or the report is
  never deleted, and it isn't even asked; the same for a folder or a link.
- The report says so in `output.build.replace` and `output.build.replaced`.

## Inputs after the merge

What to do with the two starting rips (study §10.2, decision 6). In Wayfinderr
it is a setting of the Dyadrr panel (keep or delete them): Wayfinderr deletes
them, and always passes `--inputs keep`.

| Option | Environment variable | Values |
|---|---|---|
| `--inputs` | `DYADRR_INPUTS` | `keep` (keep them), `delete` (delete them) |

- It applies only to `merge`, and only after a merge that succeeded, was
  verified and delivered: a refusal, an error or a cancellation never touch
  the inputs.
- The option wins over the variable; an invalid value is `BAD_ARGUMENTS`, an
  empty variable counts as not set. With `analyze` the option is
  `BAD_ARGUMENTS`, the variable is ignored.
- Without option or variable: in a terminal (stdin and stderr, without
  `--progress json`) it asks, with the two paths; otherwise, or at the end of
  input, the inputs **are kept**. It never gives `CHOICE_REQUIRED`.
- An input is deleted only if size and modification date are still those read
  at the start; if it changed or can't be deleted it stays where it is, with
  the `INPUT_NOT_DELETED` warning. The decision stays `eligible`.
- The report says so in `output.inputs` ([Report](report.md#fields)).

## Video check

When the checkpoints contradict each other, the audio alone can't tell
whether the video jumps (a different master) or the two measure tracks are out
of sync with each other while the video is identical. With the video check
Dyadrr reads the scene cuts of the two files and measures it (study §4.10).

| Option | Environment variable | Values |
|---|---|---|
| `--video-check` | `DYADRR_VIDEO_CHECK` | `off` (default: the video isn't read), `diagnose` (the refusal stays and says what the video does), `merge` (with a constant video the pair passes at the offset of the video, with your confirmation) |

- It works for `analyze` and for `merge`. The option wins over the variable;
  an invalid value is `BAD_ARGUMENTS`, an empty variable counts as not set.
  The report records it in `arguments.videoCheck`.
- The video is read **only** when a checkpoint is contradictory or unmatched.
  Decoding 4K video is costly: on a slow machine the analysis can take tens of
  minutes more ([Installation](installation.md#command-line-variables)).
- **Windows** (since 0.32.0): the checkpoints are split into stretches, one
  for each step of the audio (points at the same offset, or unmatched points;
  inconclusive ones don't count). One window of 60 s is read for each
  stretch, on the point nearest its centre, tried again once if it has few
  cuts; plus a window in the middle of each part of the material in common
  left without windows for more than 30 min. With a single jump that's
  usually 2–4 windows (it used to be 12 every time). The stretches are in
  `measurement.video.stretches`, and each window gives its own (`stretch`).
- **Result** (`measurement.video.result`): `constant` (the windows agree
  within half a frame, every stretch with contradictory or unmatched points
  has a valid window and no gap exceeds 30 min), `changes` (the video
  changes: the contradiction is real), `insufficient` (too few cuts, or such
  a stretch without a valid window). Since 0.40.0 a stretch whose points are
  all consistent or shifted below a frame (`blocking` `false`) doesn't need a
  valid window: there the audio already confirms the offset, and end credits
  without scene cuts no longer leave the video `insufficient` (TehMaat/dyadrr#93). With `changes` or `insufficient` the refusal stays in every mode.
- **`diagnose`:** the code stays `CHECKPOINT_CONTRADICTION` or
  `CHECKPOINT_UNMATCHED`, and the message adds the video, for example
  `…: noise; the video is at a constant 3253 ms (78 frames) in 10 windows: the measure tracks are between -16 and +121 ms from it`.
- **`merge`:** with a constant video and every checkpoint with a peak within
  ±200 ms of it (`videoAudioBandMs`), the pair is eligible at the offset of
  the video (`measurement.offset.source` `video`), with the warning
  `VIDEO_OFFSET`. The merge always asks for the confirmation
  `--video-offset accept` ([Choices](#choices)): the Italian keeps, against
  the pictures, the sync it has on the donor's disc.
- **Boundaries with `merge`** (since 0.31.0): with a constant video, the
  searches beyond the boundaries of the material in common move them when they
  are within ±200 ms of the video offset, and where the audio is not enough
  (for example a remix that no longer matches in the last part of the film)
  the boundaries are searched with the video: windows beyond the boundary,
  halving the stretch each time, are in common when their cuts are at the
  offset of the video. A window with few cuts (end credits, black) is tried
  again a little further and then stops the boundary there; a window at
  another offset counts as the film continuing elsewhere. The windows are in
  `measurement.video.edges`. It costs a few more video windows per side.

## Dolby Vision from another file

`dyadrr dovi <video.mkv> <dv.mkv> --output <file>` puts the Dolby Vision of the
second file into the video of the first, without re-encoding. Since 0.42.0.

It is for two versions **from the same streaming service**: one in HDR10 or
HDR10+, with the better video or the tracks you need, and one in Dolby Vision
profile 5, which many players show with the wrong colors. The result is Dolby
Vision **8.1**: on a compatible TV it is Dolby Vision, on the others it stays
the HDR10 or HDR10+ of the first file. A second file in profile 8 is fine too.

```bash
dyadrr dovi "Faro di Velmora S01E01 [HDR10].mkv" "Faro di Velmora S01E01 [DV].mkv" \
  --output "Faro di Velmora S01E01.mkv"
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../img/diagrams/dovi.en-dark.svg">
  <img alt="The dovi command: check of the two files, reading of the Dolby Vision, alignment on the scene changes, refusal or adapted metadata, injection, merge, checks and final file" src="../img/diagrams/dovi.en-light.svg">
</picture>

- **The order matters:** the first file is the one to keep (video, audio,
  subtitles, chapters, title), the second gives only the Dolby Vision. If you
  swap them, `DOVI_BASE_NOT_HDR10` says so.
- **The tracks of the second aren't taken.** If it has audio or subtitles the
  first doesn't have, the `DOVI_TRACKS_LEFT_OUT` warning lists them.
- **The alignment is measured on the video.** The Dolby Vision has the scene
  changes written in it: in eight stretches they are compared with the cuts of
  the other video. The offset, in frames, must be the same everywhere. A logo
  or a few extra frames at the start or at the end are fine (the Dolby Vision
  is shortened, or added to the frames that don't have it); one frame more or
  less in the middle isn't: `DOVI_FRAMES_DIFFER`.
- **A different master can't be recognized for sure.** If the declared
  brightness is far from that of the video there is the `DOVI_MASTER_DIFFERS`
  warning, but the file is written: look at it on the TV. The thresholds are
  provisional. That's why, for now, use files from the same service: a disc
  and a WEB-DL can have different masters.
- **Checks before delivery**, all blocking (`dovi.checks` in the report):
  tracks, title and chapters of the first file (`layout`); picture, timestamps
  and HDR10+ identical bit by bit (`video`); the Dolby Vision read back equal to
  the one written (`rpu`); same packets in the other tracks (`other-tracks`);
  duration (`duration`).
- **Options:** only `--output`, `--report`, `--temp-dir` and `--progress`. The
  choices and their variables are about the Italian audio and don't count here.
  The two inputs are never touched.
- **Space:** in the temporary files up to twice the video, plus 2 GiB. **Time:**
  a half-hour 4K episode took about 4 minutes.
- **dovi_tool** at least 2.3.4: it is in the Docker image, from source it is
  installed separately ([Installation](installation.md#requirements)).
  `analyze` and `merge` don't look for it.

The Dolby Vision profile 7 of discs isn't converted yet
([study](../STUDIO-DOLBY-VISION.md), in Italian).

## Confirmed analysis (`--expect`)

`merge --expect <report>` runs exactly the plan approved with `analyze` (study
§10). The report must be of the same format version and of an eligible pair,
otherwise `BAD_ARGUMENTS`. Then, as soon as each piece is known:

1. **fingerprints** (size, modification date, hash of the first and last MiB)
   of the two inputs equal to those of the report, in any order and without
   looking at the paths, and the same `--credits-start` (since 0.35.0),
   `--common-start` and `--common-end` (since 0.36.0); before measuring;
2. **roles** and final **S** equal, after the analysis;
3. **plan** equal, after the choices: same choices needed (except one pending
   in the report that the value given now to another pending one makes
   useless: with different endings and `--edge-mismatch drop`, `--tail`), a
   choice decided in the report with the same value, every value that wasn't
   pending in the report equal, and the ones that were equal to the effect,
   in the report, of the value chosen now.

Every difference is `INPUT_CHANGED`; the report lists them all (`expect`).
Dyadrr version and calibration aren't compared.

With `--expect-scope inputs` (since 0.38.0) only the fingerprints of point 1
are compared, without `--credits-start`, `--common-start` and `--common-end`:
the marks by hand, roles, S and plan come from the analysis the merge makes
anyway. It is for a caller that changed the marks after the confirmed
analysis and lets the merge decide, which refuses as `analyze` does
(TehMaat/dyadrr#89). The default is `all`, everything as above. Without
`--expect` it is `BAD_ARGUMENTS`; the report writes it in
`arguments.expectScope` and in `expect.scope`.

With `--donor-tracks` or `--reference-tracks` (since 0.41.0,
[above](#tracks-chosen-one-by-one)) point 3 always compares film, common
material and the decided choices that are still needed. With `--donor-tracks` it
doesn't compare start, end, Italian tracks and subtitles, nor whether
`--italian`, `--tail` and `--edge-mismatch` are needed; with
`--reference-tracks` it doesn't compare `--reference-italian-subs` and the PGS
kept.

## Cancellation

SIGINT, SIGTERM or SIGHUP stop every command: mkvmerge, ffmpeg, ffprobe
and the other programs receive SIGTERM, the work folder is deleted, the final file isn't
delivered, the report says `cancelled` (`CANCELLED`) and the exit is 50. A
second signal exits right away with 50, without cleanup or report (the
leftovers are deleted at the next merge). A signal after the file is delivered
arrives too late: the report says `eligible`. In the container the signals
arrive through the image's init and the runner ([Container](container.md#a-job)).

## Output

- **stdout:** only the report path (or usage and version with `--help` and
  `--version`).
- **stderr:** with `--progress json`, one JSON line per event, nothing else;
  without it, the question of the choices and at the end a readable line with
  the decision and the reason. Since 0.39.0 below it, indented, the summary of
  an eligible pair or the explanation of the reason with the advice (after
  `->`), then the explanation of each warning ([Codes](codes.md#explanations)):

  ```text
  dyadrr: refused: CHECKPOINT_CONTRADICTION: 3 checkpoint(s) match at another offset, …
    Between 1:02:10 and 1:04:30 the Italian file has 1 min more: from there the same frame comes 1 min later in it. Probably another edition (a longer or added scene).
    -> Look for the same edition of the film as the better video.
  ```
- **Exit code:** see [Codes](codes.md#exit-codes). The caller decides only from
  the `decision` field of the report.
