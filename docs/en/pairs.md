# Real pairs

[Italiano](../it/pairs.md)

> **Status:** implemented since 0.13.0 (study §15, phase 1, point 3); imported
> reports since 0.15.0. Phase 1 closed in 0.17.0 on 25 real pairs: the summary
> is in [fase1/summary.md](../fase1/summary.md), the conclusions in the study
> (§15, §18). Decision 12 left the calibration as it was; new pairs are added
> to the list in phase 2 too.

The provisional thresholds ([Calibration](calibration.md)) are calibrated on
real pairs: at least 15–20, covering the categories of the study (§15, point
3). `dyadrr-pairs` runs `dyadrr analyze` on a list of pairs, one at a time, and
summarizes their reports: verdict of each pair, margins against the
thresholds, exit criterion of phase 1. **It doesn't decide the thresholds:**
whoever reads the summary proposes them, in the PR that closes decision 12.

**MakeMKV rips only** (since 0.21.0, decision 6): for the calibration, rips
made from the disc with MakeMKV are used, not remuxes made by others. The
thresholds must describe the discs, not the mistakes of whoever made the
remux: Robottino R-7, with the Italian from a remux, has jumps a rip shouldn't
have (study §18). In phase 2 the files come from Wayfinderr's rips, and the
case doesn't arise.

## Usage

With the image, because the calibration applies to its versions of ffmpeg and
mkvtoolnix, those Dyadrr runs with in Wayfinderr
([Container](container.md#image)):

```bash
docker run --rm --user "$(id -u):$(id -g)" \
  -v /media/film:/data/film:ro -v ~/taratura:/data/taratura \
  ghcr.io/tehmaat/dyadrr:0.15.0 dyadrr-pairs taratura/coppie.txt
```

The working folder of the container is `/data`: the paths of the list are
relative to it. `--user` writes the results with your own user instead of
root. Outside the image it works the same (`node dist/pairs-bin.js
coppie.txt`), but the measurements apply to other versions.

```
dyadrr-pairs <list> [--results <folder>] [--only <id>]... [--again]
```

![Terminal: dyadrr-pairs on a list of two pairs, one eligible and one of different films refused with NO_MATCH, both with the ok verdict](../img/screens/pairs.svg)

| Option | Meaning |
|---|---|
| `--results <folder>` | Where the results go; by default `<name of the list without extension>-results` next to the list |
| `--only <id>` | Runs only this pair (repeatable); the others enter the summary with the report they already have |
| `--again` | Measures again also the pairs with a reusable report |

On stderr one line at the start and one at the end of each pair, on stdout the
paths of `summary.json` and `summary.md`. A stop signal (Ctrl-C, `docker
stop`) cancels the pair in progress, with a single SIGTERM to Dyadrr, and stops
the series; the summary is written with the pairs done. A second signal exits
right away.

| Exit | When |
|---|---|
| 0 | Series finished and summary written, whatever the decision of the pairs |
| 30 | Wrong list or arguments (`BAD_ARGUMENTS`), or results folder that can't be created (`OUTPUT_NOT_WRITABLE`): nothing is measured |
| 40 | The summary can't be written |
| 50 | Series cancelled |

## Pair list

A UTF-8 text file, one section per pair:

```
# Coppie per la taratura
[faro-di-velmora]
input=film/Faro di Velmora (UHD).mkv
input=film/Faro di Velmora (BD).mkv
expected=eligible
original-language=eng
category=uhd-bd
category=dubbing-card
offset-ms=-1234
note=S controllato a mano sul labiale a 1:02:00

[faro-di-velmora-montaggio-finale]
input=film/Faro di Velmora (UHD).mkv
input=film/Faro di Velmora Montaggio finale (BD).mkv
expected=refused
category=different-cut
```

- `[<id>]` opens a pair: from 1 to 64 among ASCII letters, digits, `-` and `_`,
  starting with a letter or a digit, unique in the list. It names the result
  files and is the only name of the pair in `summary.md`.
- Below, `key=value` lines as in the [job file](container.md#the-job-file): the
  key is what comes before the first `=`, the value all the rest, spaces
  included. Empty lines ignored, a CR at the end removed, lines starting with
  `#` are comments.

The test `test/docs.test.ts` checks that this table lists the keys of the code.

| Key | Value |
|---|---|
| `input` | A path, two lines, required. Relative to the current folder (in the container `/data`) |
| `report` | A report of `dyadrr analyze` already made, relative like `input`: the pair isn't measured ([below](#imported-reports)) |
| `expected` | Required: `eligible` for a good pair (the same film in the same version), `refused` for one to refuse |
| `original-language` | A language code, passed with `--original-language` ([CLI](cli.md)) |
| `category` | A category (below); repeatable |
| `offset-ms` | S checked by hand, in ms |
| `cause` | For a good pair refused, the cause found by looking at it: added after the measurement |
| `note` | Free text |

The choices and `--expect` aren't there: in `analyze` they don't change the
decision, and they stay pending in the report.

**Errors** (`BAD_ARGUMENTS`, before measuring any pair): a line that isn't a
section, a comment or `key=value`; a key before the first section; an invalid
or repeated id; an unknown or repeated key (except `input` and `category`); a
pair without two `input` or without `expected`; an empty input; an invalid
value of `expected`, `category`, `offset-ms` or `original-language`.

## Imported reports

With `report` the pair is never measured, not even with `--again`: it enters
the summary with that report, as it is, even if the inputs aren't there any
more. It is used to avoid keeping the rips: after `dyadrr analyze` (and the
merge) you keep the report and the list, and the files can be deleted. The
`input` lines stay required, because they say which files the report is of.

```
[gina-contro-tutti]
input=c/Arrivi/Gina contro tutti.mkv
input=c/Arrivi/Gina contro tutti!.mkv
report=c/Arrivi/gina-contro-tutti.analyze.json
expected=eligible
original-language=eng
category=uhd-bd
```

**Before measuring** all the imported reports are read. These are list errors
(`BAD_ARGUMENTS`, exit 30): a report that can't be read or isn't Dyadrr's, a
report that isn't of an analysis, a decision other than `eligible` or `refused`
(an error or a cancellation didn't measure), inputs with other file names (the
name is compared, not the path, in any order), another original language.

**Outdated reports** (`stale` verdict): a report of another format, of a
calibration before 4 or made outdated by a later calibration, from before
0.13.0, or made outdated by a later change of the analysis. It doesn't count
among the measured pairs: it must be measured again, with the files. The
versions that changed what `analyze` writes on the same files are listed in the
code (`ANALYSIS_CHANGES` in `src/pairs.ts`), each with what changes and when it
makes an earlier report outdated:

| Version | What changes | Earlier report outdated if |
|---|---|---|
| 0.14.0 | Shape of the contradiction: a stretch of a single point at an edge of the film is a jump | it has a contradiction |
| 0.14.0 | `MAIN_TRACKS_DISAGREE` warning | never: it's just one more warning |
| 0.14.0 | Transfer check on every track of the measurement language | never: only transfer and warnings change |
| 0.16.0 | Italian text subtitles taken; forced from the blocks compared in the same format | never: only the subtitles of the plan and their warnings change |
| 0.18.0 | Subframe jumps: `SUBFRAME_JUMPS` warning instead of `CHECKPOINT_CONTRADICTION`; the shifted points count for the spread | it has a contradiction |
| 0.19.0 | A similar but not sharp peak at S makes the point inconclusive, not unmatched | it has an unmatched point |
| 0.20.0 | Another offset beyond an edge near the border: `EDGE_CONTINUES_ELSEWHERE` warning, Italian cut at the edge | it has the edge check failed |
| 0.21.0 | `MAIN_TRACKS_DISAGREE` only between main tracks of the same format | never: only a warning changes |
| 0.21.0 | Measurement pair: on a tie, the main tracks before the order of the file | the choice, redone on the peaks of the pairs tried that the report keeps, gives another pair |
| 0.21.2 | Integrity: a file whose last clusters end after the declared duration isn't truncated | an input turned out truncated with the end read beyond the declared duration |
| 0.22.0 | A silent checkpoint is moved onto content at least 10 dB above E_min, if there is any | a point moved onto a stretch below E_min + 10 dB |
| 0.24.0 | A point without a match is tried again on the other track pairs, each at its offset on the anchor | it has an unmatched point |
| 0.27.0 | A boundary test with a similar but not unique peak at S is tried again nearby, instead of moving the boundary | it has searches beyond the boundaries (`edgeProbes`): a boundary is not at the edge |
| 0.28.0 | Video offset from scene cuts with `--video-check` (off unless given): a diagnosis, or the offset of the merge after a confirmation | never: without `--video-check` the analysis doesn't change |
| 0.29.0 | A unique peak right at S, with the similarity below θ_ncc but at least `weakPeakNccMin`, makes the point inconclusive, not unmatched | it has an unmatched point |
| 0.30.0 | Boundaries as far as the film is at S: a window below E_min with a confident peak is common material, the searches at S beyond the boundary move it; beyond a boundary with a silent reference the Italian is cut without asking | it has searches beyond the boundaries (`edgeProbes`): a boundary is not at the edge |
| 0.31.0 | With `--video-check merge` and a constant video: the searches beyond the boundaries within the band of the video offset, and the boundaries searched with the video where the audio is not enough | it has a constant video in `merge` |
| 0.32.0 | Video check: one window for each stretch of the audio at one offset, and more only where a gap would exceed `videoMaxGapMs` (was 12 even windows) | the video was read |
| 0.33.0 | End credits recognized from subtitles, chapters, audio and video: coverage on the film without the credits, `ENDING_WITHOUT_ITALIAN` when the Italian stops before them | it has the measurement (without the end credits) |
| 0.34.0 | End credits: subtitle ends from the block headers when the index lacks them (MakeMKV), at least two samples without dialogue after the last dialogue, video read further back while all dark | the end credits are not recognized, or no subtitle end was read |
| 0.37.0 | With the end boundary near the end credits, the credits are checked with the music and, if that is not enough, with the pictures: when confirmed, the common material reaches the end of the film | the credits are recognized, the report has no check (`creditsCheck`) and the common material ends more than 2 s before the end of the film |
| 0.40.0 | Video check: a valid window is needed only in the stretches of the audio with contradictory or unmatched points | the video is `insufficient` |
| 0.42.1 | HDR10+ is recognized: it was read as HDR10. It can change which file has the better video | at the same resolution, the donor is HDR10 and the reference HDR10 or HLG, or the reference is HDR10 and the donor Dolby Vision |

The same goes for the calibration (`CALIBRATION_CHANGES` in `src/pairs.ts`,
since 0.21.0): a version that changes only warnings doesn't make the reports of
the previous one outdated, which enter with the difference. A version not
listed, or before 4, makes them outdated.

| Calibration | What changes | Earlier report outdated if |
|---|---|---|
| 5 | `ABRUPT_START` at −25 dBFS instead of −40; transfer tolerance between different formats 40 ms | never: only warnings change |
| 6 | Values of the video check (`video…`, [Calibration](calibration.md)) | never: they count only with `--video-check` |
| 7 | `weakPeakNccMin` 0.2: minimum similarity of a unique peak at S for an inconclusive point | it has an unmatched point |
| 8 | `videoWindowCount` and `videoMinWindows` removed: the video windows follow the stretches of the audio (one valid for each) | none (0.32.0 makes it stale) |
| 9 | The values of the end credits and of the ending check (`credits…`, `endingToleranceMs`) | none (0.33.0 makes it stale) |
| 10 | Thresholds of the pictures in the credits check (`creditsImageNccMin`, `creditsImageMargin`) | none (0.37.0 makes it stale) |

An older but valid imported report enters with its differences from today
(`imported.differences`). If the versions of the pairs aren't all the same, the
summary says so (`versions.mixed`).

## Categories

The test `test/docs.test.ts` checks that this table lists the categories of the
code. The first seven are those the exit criterion asks to cover.

| Category | Pair | Study |
|---|---|---|
| `uhd-bd` | UHD Atmos against an old 5.1 BD | §15, point 3 |
| `long-silences` | Film with long silences | §15, point 3 |
| `disney-pixar` | A Disney or Pixar | §15, point 3 |
| `distributor-logos` | Different distributor logos | §15, point 3 |
| `dubbing-card` | Dubbing card at the end of the film | §15, point 3 |
| `non-english` | A film not in English | §15, point 3 |
| `two-discs` | A film on two discs | §15, point 3 |
| `different-cut` | Theatrical against extended | §15, point 2 |
| `different-speed` | Different framerate or speed | §15, point 2 |
| `different-film` | Two different films | §15, point 2 |
| `other` | Other | — |

## Results

| File | What it contains |
|---|---|
| `<id>.json` | The report of `dyadrr analyze` ([Report](report.md)), whole; if Dyadrr ends without a report `dyadrr-pairs` writes it, with `INTERRUPTED` (killed by a signal) or `INTERNAL` |
| `<id>.log` | Dyadrr's stderr: the lines of `--progress json`, with the times of each phase |
| `summary.json` | The summary of the series (below) |
| `summary.md` | The same, to read and to bring into the PR of decision 12 |

`summary.json` and `summary.md` are rewritten at the end of every run, even
cancelled, and always cover the whole list.

**Resuming.** A report that is already there is reused if it has the same
format, Dyadrr and calibration version, the same inputs and the same original
language, and an `eligible` or `refused` decision. Otherwise (an error, a
cancellation, another version) the pair is measured again, and its old files
are deleted first. Fingerprints aren't compared: a file replaced with the same
name must be measured again with `--again`. So an interrupted series resumes
from the pair it had reached, and a `cause` added after the measurement enters
the summary without measuring again. A report imported with `report` isn't
copied into the results folder: it is read at every run from its path.

**What goes into the repo.** The reports contain paths and file names and stay
with whoever measures. Into the repo go `summary.md`, in the PR of decision 12
([fase1/summary.md](../fase1/summary.md)), and the conclusions, in the study
(§18).

## Verdicts

The test `test/docs.test.ts` checks that this table lists the verdicts of the
code.

| Verdict | When |
|---|---|
| `ok` | Eligible and expected eligible, with S within the per-point tolerance from `offset-ms` if there is one; or refused and expected refused |
| `good-refused` | A good pair refused: allowed, to be documented with `cause` |
| `wrong-merge` | Eligible but expected refused, or S beyond the per-point tolerance from `offset-ms`: it would be a wrong merge |
| `stale` | An outdated imported report ([above](#imported-reports)): to be measured again with the files |
| `error` | An error: to be understood and measured again |
| `cancelled` | Cancelled |
| `missing` | Still without a report |

## Summary

The test `test/docs.test.ts` checks that this table lists the fields of
`summary.json`, in the order they are written. The values are in English, as in
the report.

| Field | Content |
|---|---|
| `dyadrr` | Version of `dyadrr-pairs` |
| `writtenAt` | When, ISO 8601 in UTC |
| `list` | The list, absolute path |
| `results` | The results folder |
| `versions` | Versions of Dyadrr, of the calibration and of the programs in the pairs with a report; `mixed` if they aren't all the same |
| `criterion` | The exit criterion of phase 1 (below), with `met` |
| `thresholds` | For each provisional threshold the value of the calibration and the margins (below) |
| `verdicts` | How many pairs per verdict |
| `pairs` | The summary of each pair, in the order of the list (below) |

**Each pair** (`pairs`): id, categories, `expected`, S by hand, `cause` and
`note`; the report, whether it was reused and, if imported, its version and the
differences from today (`imported`); verdict with the detail; decision, code
and message; versions of Dyadrr, of the programs and of the calibration;
duration and bytes read; measurement language and tracks; anchor and final S,
spread and difference from `offset-ms`; anchors with offset, NCC, ratio and
outcome; checkpoints by outcome and the added ones; drift, shape of the
contradiction, coverage, transfer; warning codes. And the **margins**
(`margins`):

- **checkpoint peaks** with energy at least E_min (`silenceDbfs`), from the
  measured peaks of the report (`local` and `wide`), in four groups:
  `secureAtS` (safe and within the per-point tolerance from the anchor S),
  `unsureAtS`, `secureElsewhere`, `unsureElsewhere`. Each with `count`; for
  `secureAtS` the minimum of `ncc`, `ratio` and `energyDbfs`, for the others the
  maximum of `ncc` and `ratio`;
- `silent`: the points below E_min, and how many had a safe peak at S anyway;
- `integrityGapMs`: the largest difference in the two inputs between the end of
  a track and its statistics tags, or between the end of the clusters and the
  declared duration (study §4.8);
- `startGapMs`, `endGapMs`, `cutLevelDbfs`: from the plan, the gaps without
  Italian and the level after the initial cut.

**The exit criterion** (`criterion`, study §15):

| Field | Criterion |
|---|---|
| `measured` | Pairs with an `eligible` or `refused` decision: at least 15 |
| `categories` | Pairs measured per category; the seven of point 3 without pairs (`missing`) |
| `wrongMerges` | `wrong-merge` pairs: none |
| `goodRefused` | `good-refused` pairs with and without `cause`: all with |
| `uhdBdSmallJumps` | Good `uhd-bd` pairs measured, and how many refused for jumps of 1–2 frames (`CHECKPOINT_CONTRADICTION` with one or more jumps, all of at most 2 rounded frames): at least one pair, because the share must be measured |

**The thresholds** (`thresholds`), each with `value`, `provisional` and the
margins of the series, each with the value and the pair that gives it:

| Threshold | Margins |
|---|---|
| `nccMin`, `peakRatioMin` | `secureAtSMin`: the minimum of the safe peaks at S in the good pairs (how far the threshold can be raised); `unsureAtSMax`: the maximum of the unsure ones at S in the good pairs (how far it would have to be lowered to recover them); `unsureElsewhereMax`: the maximum of the unsure ones elsewhere in all the pairs (below which it can't go) |
| `silenceDbfs` | `secureAtSEnergyMin`: the lowest energy of a safe peak at S |
| `integrityToleranceMs` | `gapMax`: the largest difference in the integrity check |
| `longGapWithoutItalianMs` | `gapMax`: the longest gap without Italian |
| `abruptStartDbfs` | `cutLevelMax`: the highest level after an initial cut |

`summary.md` has the same things in four tables: exit criterion, pairs,
thresholds, refusals and errors with the cause.
