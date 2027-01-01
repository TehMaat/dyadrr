# Frequently asked questions and problems

[Italiano](../it/faq.md)

What to do with the most frequent outcomes. Every code is fully explained in
[Codes](codes.md); the exact reason is always in the report, in `reasons`:

```bash
jq '{decision, reasons, warnings: [.warnings[] | {code, message}]}' analisi.json
```

## The merge

**The final file isn't there.** It appears only if all the checks pass: with a
refusal (exit 20), an error (30 or 40) or a cancellation (50) it isn't there,
and the rips aren't touched. The reason is in the report.

**Does Dyadrr re-encode anything?** No, never (premise P1): it moves and cuts
packets with mkvmerge. ffmpeg reads the audio for the measurement and, in the
merge, only writes the end of FLAC tracks by copying the packets.

**Can I change a threshold to let a pair through?** No. The thresholds are in
the versioned calibration file and change only with a new version of Dyadrr,
after a measurement on the real pairs ([Calibration](calibration.md)).

**The merge stops with `CHOICE_REQUIRED`.** The pair needs a choice (endings,
Italian tracks, subtitles, different intros) and there is no terminal to ask
it. The report says which choices are missing and the effect of each value
(`choices`): they are passed with the option or with the variable
([CLI](cli.md#choices)).

**`OUTPUT_EXISTS`.** The final file is already there. In a terminal Dyadrr asks
whether to delete it (it deletes it only after the checks of the new one);
without a terminal it stops. There is no option to overwrite.

**`INPUT_CHANGED` with `--expect`.** Since the confirmed analysis the files,
the roles, the offset or the plan have changed: run `analyze` again and confirm
the new report. It also happens after a Dyadrr update that changes the
analysis.

**I have a Dolby Vision file with the wrong colors (purple and green).** It is
profile 5: it looks right only where Dolby Vision works. If the same service
also has the HDR10 or HDR10+ version, `dyadrr dovi` joins them into an 8.1 file,
which looks right everywhere ([CLI](cli.md#dolby-vision-from-another-file)).

## The refusals

**`NO_ITALIAN_AUDIO` or `BOTH_ITALIAN_AUDIO`.** Dyadrr recognizes Italian from
the language tag of the tracks. If a tag is wrong, the refusal lists the tracks
found and suggests how to fix it with mkvpropedit, for example:

```bash
mkvpropedit "Faro di Velmora (2011) [BD ITA].mkv" --edit track:a1 --set language=ita
```

**`NO_COMMON_LANGUAGE`.** To measure, the same non-Italian language is needed
in both files. Rip the Italian disc again keeping English too, or the original
language.

**`DONOR_BETTER_VIDEO`.** The file with the Italian also has the better video:
the merge isn't needed.

**`FPS_MISMATCH` or `PAL_SPEEDUP`.** The two videos run at different speeds
(23.976 against 24, or PAL's 25): aligning the audio would mean re-encoding
it, and Dyadrr doesn't do that.

**`NO_MATCH`.** No stretch of the two files is similar enough: different
films, very different versions, or a redone audio. Check that you chose the
right version of the film.

**`CHECKPOINT_CONTRADICTION`, `CHECKPOINT_UNMATCHED`, `DRIFT`.** The offset
changes along the film, a stretch has no match, or it grows over time: usually
different cuts or masters. The report says where (`measurement.checkpoints`,
with the position of each point). Merging anyway would bring the Italian out
of sync in those stretches.

**`CHECKPOINT_CONTRADICTION` with jumps of a few frames, but the film is the
same.** Sometimes it's the measure tracks that are out of step with each
other, not the video: for example two English tracks edited apart by a few
frames in some stretches. Running the analysis again doesn't help, the audio
measures the same. With `--video-check diagnose` Dyadrr also reads the scene
cuts of the two videos and says in the message whether the video is at a
constant offset; with `--video-check merge` and a constant video it can take
the offset from the video, after your confirmation (`--video-offset accept`).
It costs a decode of the video in one window of one minute for each step of
the audio (plus one every 30 min without windows): slow on a machine with few
CPUs ([CLI](cli.md#video-check)).

**`LOW_COVERAGE`.** The material in common covers too little of the film: for
example an extended version against the theatrical one. If instead the film
is the same and it's the audio of the last part that doesn't match (a
different remix), with `--video-check merge` and a constant video Dyadrr also
searches the boundary with the scene cuts (since 0.31.0,
[CLI](cli.md#video-check)). Since 0.33.0, when Dyadrr recognizes the end
credits, the coverage is counted on the film without the credits
(`measurement.commonMaterial.creditsExcluded`).

**`ENDING_WITHOUT_ITALIAN`.** The Italian stops more than one minute before
the end credits start: the film would end without Italian. Usually the Italian
disc has a different or shorter ending, or the audio of the end doesn't match.
The report says where the Italian stops and where the credits start
(`measurement.credits`, with the four signals: subtitles, chapters, audio and
video). There is no way to accept it anyway. If the recognition looks wrong,
the signals in the report say which one decided.

**`DOVI_BASE_NOT_HDR10` or `DOVI_MISSING`.** With `dovi` the order matters:
first the HDR10 or HDR10+ file, then the Dolby Vision one.

**`DOVI_NOT_ALIGNED` or `DOVI_FRAMES_DIFFER`.** The two videos don't have the
same frames: another episode, another edit, or a version with a few frames lost
in the middle. Look for two files from the same service.

## The errors

**`INPUT_BUSY`.** A file was modified less than 30 seconds ago: it is still
being copied or written. Try again when it's done.

**`INPUT_TRUNCATED` or `INPUT_UNREADABLE`.** The file is incomplete, isn't an
MKV or can't be read. Redo the rip or the copy.

**`INPUT_UNREADABLE` with `… is not mounted in this container`.** In the
container the file is in a folder Dyadrr doesn't see, for example
`/data/seeding` for films being seeded: Wayfinderr's backend mounts it, the
`dyadrr` service doesn't. Add the mount in the Compose, with the same name, and
restart the container ([Container](container.md#in-wayfinderrs-compose)):

```yaml
      - ${SEEDING_DIR:-./seeding}:/data/seeding:ro
```

At startup the runner writes the folders it sees (`mounted: watch (rw),
downloads (ro), seeding (ro)`), in Wayfinderr's **Logs** page (source
*dyadrr*) and in `docker compose logs dyadrr`.

**The runner doesn't start: `/data/watch is not writable`.** The watched folder
is mounted read-only (`:ro`): the runner writes jobs, temporary files and the
final file there. Remove `:ro` from the `/data/watch` mount.

**`INPUT_UNREADABLE` with `there is no folder … in /data`.** With [a single
folder](container.md#a-single-folder) mounted as `/data`, the file is in a
subfolder that isn't there: usually Dyadrr and Wayfinderr mount two different
folders of the host.

**`TOOL_MISSING` or `TOOL_TOO_OLD`.** mkvmerge, ffprobe or ffmpeg are missing,
or too old ([Installation](installation.md#requirements)). `dovi` also needs
dovi_tool. It doesn't happen with the Docker image.

**`NO_SPACE`.** There isn't enough space for the final file and the temporary
files: Dyadrr stops before writing.

**`MERGE_FAILED`, `VERIFY_FAILED` or `INTERNAL` (exit 40).** It doesn't depend
on the pair: it is a problem of Dyadrr or of the environment. Open an issue
with the report attached (without the personal paths, if you prefer).

## Wayfinderr and Docker

**The runner doesn't take the jobs.** The watched folder must be mounted on
`/data/watch`, or with [a single folder](container.md#a-single-folder)
`DYADRR_JOBS_DIR` must be the folder Wayfinderr writes the jobs in; the runner rewrites `dyadrr.alive` every 5 seconds in the job
folder, and its lines are in `dyadrr.runner.jsonl` ([Container](container.md)).

**The files written belong to root.** The container runs as root: with the
command line add `--user "$(id -u):$(id -g)"`, in the Compose `user:` with the
user of Wayfinderr's backend ([Installation](installation.md#docker)).
