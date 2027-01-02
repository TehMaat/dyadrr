# Architecture

[Italiano](../it/architecture.md)

Dyadrr is a **TypeScript library with a command line** (study §14). The logic
lives in the library; the contract is the command line with the JSON report.
In Wayfinderr (phase 2) Dyadrr runs in a separate container, with its own image
(`Dockerfile`): Wayfinderr passes it the jobs with job files on a shared
folder, and the runner in the container launches the command line (study §14,
decision 7; [Container](container.md)).

- **Build:** CommonJS, without top-level `await`, so Wayfinderr's backend
  (which compiles to CommonJS) can also import the library.
- **Dependencies:** none at runtime. ffmpeg (≥ 6.1), ffprobe and mkvtoolnix
  (≥ v57) are launched as external programs; in the build ffmpeg is needed
  only for the end of FLAC tracks.
- **Node:** 22.
- **Executables** (`bin` in `package.json`): `dyadrr` is `dist/bin.js`,
  `dyadrr-runner` is `dist/runner-bin.js`, `dyadrr-pairs` is
  `dist/pairs-bin.js`.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../img/diagrams/architecture.en-dark.svg">
  <img alt="The modules of src in layers: the dyadrr, dyadrr-runner and dyadrr-pairs processes; the orchestration with cli, runner and pairs; the phases from inputs to report; the foundations like audio, correlation, tools and codes" src="../img/diagrams/architecture.en-light.svg">
</picture>

## Modules

The test `test/docs.test.ts` checks that this table lists all the `.ts` and
`.json` files of `src/`, and only those.

| File | What it contains | Study |
|---|---|---|
| `src/index.ts` | Entry point of the library: re-exports the modules | §14 |
| `src/codes.ts` | Refusal, error and warning codes; exit codes; `DyadrrError` | §11–12 |
| `src/languages.ts` | Normalization of language codes, recognition of Italian, `--original-language`, choice of the measurement language | §3.1, §3.3 |
| `src/choices.ts` | User choices: option, environment variable, pending; `CHOICE_REQUIRED` | §10.1 |
| `src/calibration.json` | Versioned calibration values ([Calibration](calibration.md)) | §9.2 |
| `src/calibration.ts` | Fixed limits of the calibration parameters; reading and validation of the file (`BAD_ARGUMENTS`) | §9.1–9.2 |
| `src/tools.ts` | External programs: launch (also with several outputs on separate pipes, or line by line), always interruptible with an `AbortSignal`, versions for the report, `TOOL_MISSING` and `TOOL_TOO_OLD` (mkvmerge at least v57, ffmpeg at least 6.1; for `dovi`, `checkDoviTools` with dovi_tool at least 2.3.4); a track read by mkvextract into another program, without writing it (`runToolOnTrack`) | §13 |
| `src/matroska.ts` | Reading of an MKV without external programs: the end (clusters, blocks, end of each track, in windows from 8 to 256 MiB) and the index (`readCueEnds`: end of the last indexed block of each track, with its duration); for the tracks the index lacks, the block headers from an instant to the end of the file (`scanBlockEnds`), skipping their content | §4.8, §4.11 |
| `src/inputs.ts` | Inputs: tracks from mkvmerge -J, framerate, HDR and statistics tags from ffprobe, fingerprint, integrity; `INPUT_UNREADABLE` and `INPUT_BUSY`. They give the decision the facts of each file (`FileFacts`) and the report the data of §11.2, point 2. Commentaries and audio descriptions, main Italian track | §3.1–3.2, §4.2, §4.8, §8, §10, §11.2 |
| `src/audio.ts` | Reading of the audio windows with ffmpeg: timestamps not rebased, 2 s pre-roll without ffmpeg's cut after `-ss`, cut on the decoded timestamps, real start from `ashowinfo`, gaps over 2 ms filled; 8 kHz signal with 3 kHz low-pass, center, L+R (`analysisMix`) or (L − R)/2, without DRC; several tracks in the same read; energy in dBFS and bytes read. A window with less than 90% of the expected samples is `INPUT_UNREADABLE` | §4.2–4.3, §4.8, §11.2 |
| `src/correlation.ts` | Correlation on samples, pure functions: FFT, block search with GCC-PHAT in the analysis band, NCC refinement with a parabola, similarity with sinc interpolation, uniqueness on the NCC outside the exclusion zone; stretching for the speed diagnosis | §4.2, §4.4 |
| `src/measure.ts` | Measurement: track pairs (`candidatePairs`), anchors with speed diagnosis, edges of the material in common, checkpoints with a shift onto content, second try on the other pairs and added points, searches beyond the edges, transfer check, end credits, also on the final file (`measureTransfer`); progress by phase (`MeasureProgress`) and cancellation; it gives the decision `AnchorMeasure`, `CheckpointMeasure`, `EdgeProbe` and `TransferProbe` (`decisionMeasures`). `analyzePair` joins structural checks, measurement, decision and, for an eligible pair, the plan and the ending check (`endingInput`) | §4.2–4.7, §4.11, §9.2, §11.2 |
| `src/bounds.ts` | Common material boundaries given by hand (`--common-start`, `--common-end`): check against the reference video (`checkGivenBounds`, `BAD_ARGUMENTS`) narrowing of the measured boundaries (`restrictBounds`) and, since 0.37.0, widening beyond them if no probe in between says the film continues at another offset (`extendToGiven`) | §4.6 |
| `src/credits.ts` | End credits of the reference (`measureCredits`): end of the last subtitle of each track from the MKV index or, when the index lacks it, from the block headers, last chapter, samples of the center and of L+R, dark keyframes and cuts with ffmpeg, read further back while the stretch read is all dark (`readVideoBackwards`), probes up to the end; the signals (`subtitleSignal`, `chapterSignal`, `audioSignal`, `videoSignal`) and the agreement (`creditsAgreement`) are pure functions; ending verdict (`endingVerdict`) | §4.11, §9.7 |
| `src/credits-check.ts` | Check of the end credits from the end boundary to the end of the film (`checkCredits`, since 0.37.0): music windows on L+R and, if inconclusive, picture probes, every frame in grayscale at 256×144 read with ffmpeg (`readGrayFrames`); positions (`checkPositions`), walk of the probes (`walkProbes`) and picture comparison (`compareFrames`) are pure functions | §4.6 |
| `src/video.ts` | Video check (`--video-check`): scene cuts with ffmpeg (`select` and `showinfo` on a 320 px frame, timestamps not rebased), only in the requested windows and only when the checkpoints contradict each other; stretches of the audio and one window for each, plus those of the maximum gap (`videoStretches`, `stretchWindowPositions`, `videoGap`); matching of the cuts near the offset of the stretch, valid windows, result `constant`, `changes` or `insufficient` (`VideoMeasure`) | §4.10, §9.6 |
| `src/plan.ts` | Start and end plan: cases at the start and the end, different intros and endings, cut points, range of the Italian; choices needed with the effect of each value; Italian audio tracks taken with the estimated role, PGS taken and forced (`classifySubtitles`); warnings of the plan. `planMerge` is a pure function; `planPair` adds the level of the Italian at the initial cut points (`ABRUPT_START`) | §5, §7, §8, §10.1, §11.2 |
| `src/selection.ts` | Tracks chosen one by one (`--donor-tracks`, `--reference-tracks`, study §8.1): reading of the lists (`parseTrackList`), check of the IDs against the two files (`checkSelection`, `BAD_ARGUMENTS`), reference tracks removed (`droppedReference`), used by build and checks |
| `src/build.ts` | Build: from the plan to the commands (`planBuild`, pure function), with the facts read at the cut points (`readCutFacts`: TrueHD sync points, on-screen subtitles); intermediate with two `--sync` passes for the initial cut, `--split` or ffmpeg for FLAC at the end; final merge with explicit order, flags and compression; mkvmerge outcome, free space, work folder, leftovers, rename with a hard link (`commitBuild`), also in place of a final file that was already there, with the user's consent (`existingOutput`, `BuildRequest.replace`); `SUBTITLES_DROPPED_AT_CUT`, `MKVMERGE_WARNING`, `MERGE_FAILED`, `NO_SPACE`, `OUTPUT_EXISTS`, `OUTPUT_NOT_WRITABLE` | §6, §7, §13 |
| `src/verify.ts` | Checks after the merge, between `buildMerge` and `commitBuild` (`verifyBuild`): the final file read like an input and compared with the reference and with `Build.tracks` (tracks, title and chapters; video with codec data, HDR and Dolby Vision metadata, frames and timestamps; packets of the reference tracks; start and end of the Italian within one codec packet; duration); transfer check on the final file (`OUTPUT_TRANSFER_OFFSET`, `OUTPUT_TRANSFER_UNVERIFIED`). A failed blocking check deletes the work folder: `VERIFY_FAILED` (`VerifyFailedError`, with the outcome of each check) | §4.7, §9.5 |
| `src/dovi.ts` | The `dovi` command, first part: check of the two files (`checkDoviInputs`), tracks only the second has (`tracksOnlyInSource`), reading of the RPU with mkvextract and dovi_tool, windows of the video with ffmpeg (cuts, bars, brightness), offset in frames from the scene changes (`matchCuts`, `decideOffset`), bars and brightness against the declared ones; refusals (`DoviRefusedError`) | [Dolby Vision](../STUDIO-DOLBY-VISION.md) §4–5 |
| `src/dovi-build.ts` | The `dovi` command, second part (`joinDovi`): RPU adapted to the video to keep, injection with dovi_tool, merge with mkvmerge (timestamps, colors, flags and track order as before), blocking checks (tracks, slices and timestamps, HDR10+, RPU read back, packets, duration), delivery | [Dolby Vision](../STUDIO-DOLBY-VISION.md) §4, §6–7 |
| `src/report.ts` | The report (§11.3): shape (`Report`, `REPORT_FIELDS`), format version (`REPORT_FORMAT`), progress phases (`PROGRESS_PHASES`), writing with a temporary name and rename, default name; reading of the `--expect` report and comparison of fingerprints, roles, S and plan | §10–11 |
| `src/cli.ts` | Command line (`runCli`): arguments, order of analyze, merge and dovi (`analyzePair`, choices, `buildMerge`, `verifyBuild`, `commitBuild`), choices asked in a terminal, `--expect` (`INPUT_CHANGED`), inputs after the merge (`--inputs`, `INPUT_NOT_DELETED`), `--progress json`, cancellation (`CANCELLED`), report always written and exit code from `exitCodeFor`. It doesn't touch the process: everything comes from `CliEnvironment` | §9.4, §10–11 |
| `src/bin.ts` | The `dyadrr` process: stop signals (SIGINT, SIGTERM, SIGHUP) on an `AbortController`, second signal, questions in a terminal with readline, exit code | §10 |
| `src/launch.ts` | The `dyadrr` process launched by the runner and by `dyadrr-pairs`, and its stop: SIGTERM, or on Windows a message on the channel between the two processes (`launchDyadrr`, `onStopMessage`) |
| `src/files.ts` | Deletions and renames that on Windows try again while the file is in use (`removeAll`, `replaceFile`) |
| `src/runner.ts` | Job-file runner (`runRunner`): folders in the container and intervals (`RUNNER`), reading of the job (`parseJob`, `BAD_ARGUMENTS`), paths relative to `/data`, command-line arguments (`jobArguments`), one job at a time from `.job` to `.exit`, `.cancel` with a single SIGTERM, report written by the runner (`writeOutcomeReport`) when Dyadrr doesn't write it, jobs interrupted at startup (`INTERRUPTED`), `dyadrr.alive`, runner log on stderr (`logLine`) and in `dyadrr.runner.jsonl`, with rotation | §14.1 |
| `src/runner-bin.ts` | The `dyadrr-runner` process, default command of the image: `--data`, stop signals, second signal, log lines on stderr | §14.1 |
| `src/pairs.ts` | The real pairs of phase 1 (`runPairs`): reading of the list (`parsePairList`, `BAD_ARGUMENTS`), arguments of `analyze` (`pairArguments`), reusable reports (`reusable`), one pair at a time in its own process, with the report written here if Dyadrr doesn't write it; summary of a pair (`summarizePair`: verdict, S, points, margins of the peaks against the thresholds) and of the series (`summarizeSeries`: exit criterion of phase 1, margins of the thresholds), `summary.json` and `summary.md` ([Pairs](pairs.md)) | §15 |
| `src/pairs-bin.ts` | The `dyadrr-pairs` process: arguments, stop signals, second signal | §15 |
| `src/decision.ts` | Decision: pure function from the measurements and the calibration to decision, checks, reasons, warnings, final S, drift, shape of the contradiction and coverage, on the film without the end credits when recognized; ending check after the plan (`applyEndingCheck`, `ENDING_WITHOUT_ITALIAN`); `checkStructure` for the structural checks only, before measuring | §4.4–4.7, §9.3–9.4, §9.6–9.7 |
| `src/explain.ts` | Explanations (since 0.39.0): for every refusal and warning, what it means for the film, with an advice, and the summary of an eligible pair; pure functions called where the code is given (decision, plan, build, checks, command line), with the fixed values `EXPLANATION_KINDS`, `ADVICE_CODES`, `SUMMARY_KINDS` and the lip-sync judgement (`lipSync`) | §12.1 |

## Image

- `Dockerfile`, in four stages: `build` compiles the TypeScript on the build
  platform; `dovi-tool` downloads dovi_tool; `runtime` is the published image
  (Alpine 3.22 with Node 22, ffmpeg 6.1.2, mkvtoolnix 92.0, tini and dovi_tool
  2.3.4, `dist/` and `package.json`); `test` adds
  npm, the sources and the tests to `runtime`, to run the suite on the image
  (study §14.2). The `PATH` has `dyadrr`, `dyadrr-runner` and `dyadrr-pairs`.
- `.github/workflows/image.yml` (**Image** workflow): build for amd64 and
  arm64, suite on the image, versions, a job with the runner, a list of pairs
  with `dyadrr-pairs`, publication on GHCR from `main`
  ([Container](container.md#image)).

## Planned modules

None: the container (study §14, decision 7) is done since 0.12.0.

## Tests

- `node:test`, files in `test/*.test.ts`, compiled into `build/` and run with
  `npm test`.
- `test/docs.test.ts` keeps the documentation aligned with the code (see
  [CONTRIBUTING.md](../../CONTRIBUTING.md#documentazione)): tables, variables,
  links, images, diagrams and invented names.
- `test/inputs.test.ts`, `test/audio.test.ts`, `test/measure.test.ts`,
  `test/build.test.ts`, `test/verify.test.ts`, `test/cli.test.ts`,
  `test/credits.test.ts`, `test/selection.test.ts` and `test/tools.test.ts` use real ffmpeg, ffprobe and mkvtoolnix: they generate
  small MKVs in a temporary folder (`test/helpers/mkv.ts`) and delete it at the
  end. The CI installs them.
- `test/audio.test.ts` measures where each window falls by comparing it with a
  reference read (`test/helpers/correlate.ts`): known offsets with
  `mkvmerge --sync`, windows after keyframes, AC3, E-AC3, FLAC, TrueHD and DTS
  (study §15, 1d).
- `test/correlation.test.ts` tries the correlation on synthetic signals,
  without files: fractional delays, repetitive content, silence, stretching.
- `test/explain.test.ts` tries the explanations without files: times, the
  lip-sync thresholds, the sign of the jumps (which file has more film) and an
  explanation on every refusal and warning of the decision.
- `test/measure.test.ts` measures pairs of 120 s MKVs generated on the fly
  (study §15, 1a and 1b): offsets with `--sync`, endings and cuts with
  `--split` on intermediates without video, different intros, silences,
  remixes, different speeds, repetitive content. It uses a calibration with
  shorter windows and search range, because the files last two minutes. On the
  same files it also tries the plan: cuts, different intro, longer ending,
  level at the cut point.
- `test/plan.test.ts` tries the plan on synthetic inputs, without files: start
  and end cases, choices and their effect, tracks taken, forced, warnings.
- `test/selection.test.ts` tries the tracks chosen one by one: wrong lists, plan,
  comparison with `--expect` and real merges with added tracks of different
  lengths and reference tracks removed.
- `test/build.test.ts` builds real files from 30 s MKVs with Italian AC3,
  TrueHD and FLAC audio and hand-written PGS (`test/helpers/pgs.ts`, .sup
  format): positive and negative S, cuts at the start of the film and on the
  edges, end with `--split` and with ffmpeg, and checks order, flags,
  compression, chapters and cuts on the file produced. The mkvmerge outcomes
  (codes 1 and 2, full disk) are tried with a fake mkvmerge, missing space with
  a simulated free space (`freeSpace`). On the same builds it also runs the
  checks after the merge, which check the AC3, TrueHD and FLAC tolerances at
  the cuts.
- `test/verify.test.ts` verifies files built from 30 s MKVs of 5.1 pink noise,
  with the Italian sharing the non-center channels of the English: HEVC HDR10+
  reference, also without statistics tags or written by ffmpeg; zero transfer on the final file
  and with an S wrong by 40 ms; `VERIFY_FAILED` with injected errors
  (`Build.tracks` altered, file changed with mkvpropedit or truncated).
- `test/cli.test.ts` runs the command line (`runCli`) on 60 s MKVs of 5.1 pink
  noise, with two Italian tracks, and reads the reports written: `analyze`
  with the choices pending and the progress, `merge --expect` up to the
  delivered file, choices from environment variables and asked in a fake
  terminal, `INPUT_CHANGED` with altered reports and a copied input,
  `CANCELLED` with an `AbortSignal`, wrong arguments, `--inputs` on copies of
  the inputs. The last test launches the real process (`build/src/bin.js`) and
  stops it with SIGTERM.
- `test/dovi.test.ts` tries `dyadrr dovi` on half-minute synthetic pairs
  (`test/helpers/dovi.ts`): gray scenes in HDR10 and the same in P5, with an RPU
  generated by dovi_tool. Same film, extra frames in one or the other, a lost
  frame, another episode, different bars and brightness, an mkvmerge that alters
  the file, the cancellation. Without dovi_tool the trials on files are skipped;
  in CI they must run.
- `test/runner.test.ts` tries the runner on a folder shaped like `/data`: job
  files read and turned into arguments, the real Dyadrr on 60 s MKVs (wrong
  jobs, a wrong value, `.cancel` during the analysis and before starting,
  reused ids, `dyadrr.alive`, the runner log), a fake Dyadrr for crashes,
  killed processes, `.run` files left at startup and the stop of the runner;
  the runner log beyond the limit and on a file that can't be written; finally
  the `dyadrr-runner` process.
- `test/pairs.test.ts` tries the real pairs: the list and its errors, the
  reusable reports, the summary of a pair on the real report of an eligible
  analysis (60 s MKVs of pink noise) and on its variants (refusals for jumps,
  errors, weak peaks), the summary of the series and the exit criterion; the
  series with a fake Dyadrr (reuse, `--only`, `--again`, crash, killed process,
  cancellation with a single SIGTERM); finally the `dyadrr-pairs` process with
  the real Dyadrr.
- The **Image** workflow repeats the whole suite inside the image (above).

## Scripts

Outside `src/`, in `scripts/`; they aren't part of the library
([Workflow](workflow.md)).

| File | What it does |
|---|---|
| `scripts/check-version.mjs` | Version and CHANGELOG check in PRs (`npm run check:version`) |
| `scripts/changelog.mjs` | The release notes from the CHANGELOG section (**Release** workflow) |
| `scripts/docs-diagrams.mjs` | The documentation diagrams, from Mermaid to SVG (`npm run docs:diagrams`) |
| `scripts/install-dovi-tool.sh` | Downloads dovi_tool at the pinned version, with the checksum verified: used by the `Dockerfile` and the CI |
| `scripts/docs-screens.mjs` | The terminal screens of the documentation (`npm run docs:screens`) |
