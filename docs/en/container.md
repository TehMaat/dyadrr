# Container

[Italiano](../it/container.md)

> **Status:** implemented since 0.12.0 (study §14.1–14.2). The Wayfinderr side
> (service in the Compose, volumes, writing of the jobs) is there since
> Wayfinderr 0.19.0 (TehMaat/wayfinderr#48); the held files, the matching, the
> analysis and the merge come later (study §15, phase 2).

In Wayfinderr Dyadrr runs in a separate container, with its own image built in
this repo. Wayfinderr passes it the jobs with job files on a shared folder; the
**runner** in the container takes them one at a time and launches the
[command line](cli.md). The contract stays the [report](report.md).

## Image

`ghcr.io/tehmaat/dyadrr`, for amd64 and arm64.

| Tag | What it is |
|---|---|
| `latest` | The latest commit of `main` |
| `sha-<7 characters>` | A commit of `main` |
| `<version>` (for example `0.12.0`) | The version of `package.json` |

| Component | Version | From |
|---|---|---|
| Alpine | 3.22 | `alpine:3.22` |
| Node | 22 | `nodejs` package |
| ffmpeg and ffprobe | 6.1.2 | `ffmpeg` package |
| mkvtoolnix | 92.0 | `mkvtoolnix` package |
| tini | 0.19 | `tini` package, as `ENTRYPOINT` |
| dovi_tool | 2.3.4 | the binary of the [release](https://github.com/quietvoid/dovi_tool/releases/tag/2.3.4), with the checksum verified (`scripts/install-dovi-tool.sh`); MIT license in `/usr/share/licenses/dovi_tool/` |

Why exactly these versions is in the study (§14.2): in short, ffmpeg 6.1 is the
one the audio reading method is tried with.

- **Default command:** `dyadrr-runner` (below). `dyadrr` is in the `PATH`:
  `docker run --rm -v /film:/data/watch ghcr.io/tehmaat/dyadrr dyadrr analyze watch/a.mkv watch/b.mkv --report watch/a.json`
  (the working folder is `/data`).
- **Init:** tini forwards the signals to the runner: `docker stop` stops the
  runner cleanly, and `init: true` isn't needed.
- **User:** root, unless `user:` in the Compose (below).
- **Real pairs:** `dyadrr-pairs` is in the `PATH`, to measure the pairs of
  phase 1 with the versions of the image ([Pairs](pairs.md)).

The **Image** workflow (`.github/workflows/image.yml`) on every PR and every
push to `main` builds the image for the two architectures, runs the whole suite
(`npm test`) inside the amd64 image, checks the versions of Node, ffmpeg,
mkvmerge and dovi_tool on both, runs a real job with the runner and `docker stop` and a list
of one pair with `dyadrr-pairs`; on `main` it publishes the three tags. Locally:

```bash
docker build --target runtime -t dyadrr .     # the image
docker build --target test -t dyadrr:test . && docker run --rm dyadrr:test   # the suite on the image
```

## Folders

| In the container | What it is | Mounted |
|---|---|---|
| `/data` | Working folder: every folder shared with Wayfinderr is a subfolder of it, with a name | — |
| `/data/watch` | Wayfinderr's watched folder (`MAKEMKV_OUTPUT_DIR`): held inputs, final file, `.dyadrr/` temporary files, jobs. Required and writable: without it, or read-only, the runner doesn't start (except with [a single folder](#a-single-folder)) | writable |
| `/data/<name>` | Other folders with possible inputs, for example the downloads (`downloads`) or the films being seeded (`seeding`) | usually read-only; the series (`series`) writable, because `dovi` puts the joined file there |
| `/data/watch/.wayfinderr/dyadrr/jobs/` | The job folder; the runner creates it if missing. Another one with `DYADRR_JOBS_DIR` ([below](#a-single-folder)) | — |

The paths in the job are **relative to `/data`**, with `/`, and start with the
name of the mounted folder: `watch/Film (2).mkv`, `downloads/Film/Film.mkv`.
Absolute, empty or with an empty element, `.` or `..` are `BAD_ARGUMENTS`. The
report shows the container paths (`/data/watch/…`).

**Folder not mounted.** If the first element of an input isn't a folder under
`/data` (for example `seeding/…` without the `/data/seeding` mount), the runner
doesn't launch Dyadrr and writes the report itself: `INPUT_UNREADABLE`, exit
30, with the message

```
/data/seeding/Film/Film.mkv: seeding is not mounted in this container (/data/seeding)
```

The same text goes into the `exit code` line of the [runner log](#runner-log).
With the folder mounted and the file missing, Dyadrr decides (`cannot be read
(ENOENT)`). The [FAQ](faq.md) says how to add the mount.

### A single folder

Since 0.44.0 you can mount **a single folder** of the host as `/data`, holding
all the working folders, with any names. The `DYADRR_JOBS_DIR` variable says
where the jobs are, and `/data/watch` is no longer needed:

```yaml
    environment:
      - DYADRR_JOBS_DIR=/data/.wayfinderr/dyadrr/jobs
    volumes:
      - /mnt/data:/data
```

- It is an absolute path, or relative to `/data`. Empty counts as not set.
- The runner creates the job folder if missing. If it can't, or can't write in
  it, it doesn't start.
- The paths in the jobs stay relative to `/data` and start with the name of one
  of its subfolders: `rip/Film.mkv`, `merge/Film (2001).mkv`.
- The `mounted:` line lists only the mounted folder: `mounted: /data (rw)`.
- An input in a subfolder that isn't there is `INPUT_UNREADABLE`, with `there is
  no folder seeding in /data`.

Wayfinderr will use it with TehMaat/wayfinderr#284. Without the variable nothing
changes.

### Without Docker

The runner also works directly on the system, for example on Windows. Each
shared folder then has its own path, with `--folder`:

```powershell
dyadrr-runner --folder watch=D:\Films --folder downloads=E:\Downloads
```

- `watch` is Wayfinderr's watched folder and is always needed; the jobs are in
  there, in `.wayfinderr/dyadrr/jobs/`. The paths are absolute.
- The names are those of the paths in the jobs (`downloads/Film/Film.mkv`): the
  jobs don't change. A name that isn't there is `BAD_ARGUMENTS`.
- `--data` can't be used with it, and `DYADRR_JOBS_DIR` doesn't apply.
- The report gives the real paths (`D:\Films\…`).
- Windows has no signals: the runner asks Dyadrr to stop with a message, with
  the same effect (`cancelled`, exit code 50, no temporary files). If the runner
  is closed by force, Dyadrr stops by itself.

## Files of the job folder

| File | Who writes it | What it contains |
|---|---|---|
| `<id>.job` | Wayfinderr, with a name starting with a dot and then renamed | The job (below) |
| `<id>.run` | The runner, renaming the `.job` | The job taken |
| `<id>.log` | The runner, right away | Dyadrr's stderr as it goes: the lines of `--progress json` ([Report](report.md#progress)); a non-JSON message only if Dyadrr doesn't write a report |
| `<id>.json` | Dyadrr, or the runner if Dyadrr doesn't write it | The report |
| `<id>.exit` | The runner, last | The exit code ([Codes](codes.md#exit-codes)) and a newline |
| `<id>.cancel` | Wayfinderr | Stops the job: Dyadrr receives SIGTERM, once only. The content doesn't matter |
| `dyadrr.alive` | The runner, at startup and every 5 s | The seconds since the epoch and a newline. Older than 30 s: container off |
| `dyadrr.runner.jsonl` | The runner, as it goes | The [runner log](#runner-log), in JSON Lines |
| `dyadrr.runner.1.jsonl` | The runner, at rotation | The previous log, beyond 1 MiB |

`<id>`: from 1 to 64 among ASCII letters, digits, `-` and `_`, starting with a
letter or a digit, never reused (a UUID is fine). A `.job` with a different
name is ignored; one with an id already used isn't taken. The runner never
deletes the files of a job: Wayfinderr deletes them after reading `.exit`.
**When there is `.exit`, there is also `.json`.**

## The job file

One `key=value` line per line, in UTF-8: the key is what comes before the first
`=`, the value all the rest, spaces included. Empty lines ignored, a CR at the
end of the line removed.

```
command=merge
input=watch/Film (2).mkv
input=downloads/Film/Film.mkv
output=watch/Film (2001).mkv
expect=watch/.wayfinderr/dyadrr/jobs/3f2a….json
original-language=eng
tail=trim
italian=main
reference-italian-subs=drop
edge-mismatch=drop
inputs=keep
```

| Key | Value | Option |
|---|---|---|
| `command` | `analyze`, `merge` or, since 0.42.0, `dovi`, required | the command |
| `input` | a path; two lines | the two files; with `dovi` in order, the video to keep first |
| `output` | a path | `--output` |
| `temp-dir` | a path | `--temp-dir` |
| `expect` | a path | `--expect` |
| `expect-scope` | `all` or `inputs` | `--expect-scope` |
| `original-language` | a language code | `--original-language` |
| `tail`, `italian`, `reference-italian-subs`, `edge-mismatch`, `video-offset` | a value of the choice | the [choices](cli.md#choices) |
| `video-check` | `off`, `diagnose` or `merge` | `--video-check` ([video check](cli.md#video-check)) |
| `donor-tracks` | IDs separated by commas | `--donor-tracks` ([tracks chosen one by one](cli.md#tracks-chosen-one-by-one)) |
| `reference-tracks` | IDs separated by commas, or `none` | `--reference-tracks` ([tracks chosen one by one](cli.md#tracks-chosen-one-by-one)) |
| `credits-start` | `h:mm:ss` or milliseconds | `--credits-start` ([end credits start](cli.md#end-credits-start)) |
| `common-start`, `common-end` | `h:mm:ss` or milliseconds | `--common-start`, `--common-end` ([common material boundaries](cli.md#common-material-boundaries)) |
| `inputs` | `keep` or `delete` | `--inputs` |

With `dovi` ([Dolby Vision](cli.md#dolby-vision-from-another-file)) only `input`,
`output` and `temp-dir` apply.

The runner launches, in the `/data` folder:

```
dyadrr <command> <input> <input> --<key>=<value>… --report=<jobs>/<id>.json --progress=json
```

These are `BAD_ARGUMENTS` decided by the runner, with a report it writes itself
and without launching Dyadrr: a line without `=`, an unknown key (also `report`
and `progress`, which the runner decides), a repeated key except `input`,
`command` missing or other than `analyze`, `merge` and `dovi`, an invalid path. The
rest is checked by the command line.

## A job

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../img/diagrams/wayfinderr.en-dark.svg">
  <img alt="Sequence of a job: Wayfinderr writes the job, the runner takes it, launches dyadrr, reports the progress in id.log, writes id.json and finally id.exit" src="../img/diagrams/wayfinderr.en-light.svg">
</picture>

1. The runner looks at the folder every second and takes one `.job` at a time,
   the oldest first (modification date, then name), renaming it to `.run`.
2. It creates `<id>.log`. If `<id>.cancel` is already there, it closes the job
   as cancelled without launching Dyadrr; if an input is in a folder not
   mounted, as `INPUT_UNREADABLE` (above).
3. It launches Dyadrr; stderr goes into `<id>.log`. An `<id>.cancel`, checked
   every second, sends it SIGTERM: report `cancelled`, exit 50.
4. At the end, if Dyadrr didn't write the report, the runner writes it with
   only the outcome: `INTERRUPTED` if Dyadrr was killed by a signal,
   `INTERNAL` otherwise. Then it writes `<id>.exit`.

A report written by the runner has the usual shape, with `mode` and
`arguments.files` if the job says them and everything else `null` or empty.

**Container stopped** (`docker stop`): with a job in progress, the runner sends
SIGTERM to Dyadrr, waits for the `cancelled` report, writes `.exit` and exits.

**At startup**, a `.run` without `.exit` is a job interrupted abruptly
(SIGKILL, out of memory, power). It isn't launched again: `.exit` is taken from
the report if there is one, otherwise the runner writes an `INTERRUPTED` report
(exit 40, retryable).

## Runner log

The runner's lines go to stderr, for `docker logs`, and also into
`dyadrr.runner.jsonl` in the job folder (study §14.1). Wayfinderr collects them
in its log history, with its retention (TehMaat/wayfinderr#54): the runner
keeps only the last MiB or a little more.

One JSON line per event, with the newline:

```json
{"time":"2026-11-06T14:03:12.481Z","level":"warn","msg":"exit code 20","job":"3f2a…","code":"NO_MATCH","version":"0.23.0"}
```

A startup and a job with an input in a folder not mounted, on stderr:

```
dyadrr-runner: dyadrr 0.26.0, jobs in /data/watch/.wayfinderr/dyadrr/jobs
dyadrr-runner: mounted: watch (rw), downloads (ro)
dyadrr-runner: 3f2a…: merge "watch/Film (2).mkv" "seeding/Film/Film.mkv"
dyadrr-runner: 3f2a…: exit code 30: /data/seeding/Film/Film.mkv: seeding is not mounted in this container (/data/seeding)
```

| Field | What it contains |
|---|---|
| `time` | Time in UTC, ISO 8601 with milliseconds |
| `level` | `info`, `warn` or `error` |
| `msg` | The stderr text, in English, without `dyadrr-runner:` and without the id |
| `job` | The id of the job, only for the lines of a job |
| `code` | The code of the report, when there is one ([Codes](codes.md)) |
| `version` | The version of Dyadrr |

| Line (`msg`) | `level` |
|---|---|
| `dyadrr <version>, jobs in <folder>` (startup) | `info` |
| `mounted: <folder> (rw\|ro), …` (startup): the folders under `/data`, the watched one first and then by name; `mounted: none` if there are none. With `DYADRR_JOBS_DIR`, only `/data` | `info` |
| `<command> "<input>" "<input>"` (job taken): `analyze`, `merge` or `dovi` and the inputs as in the job, in quotes (JSON) | `info` |
| `exit code 0` | `info` |
| `exit code <n>` with `n` other than 0, with `code`; for an error (`decision` `error`) `exit code <n>: <message>`, with the first line of the report message | `warn` |
| `not taken: the id was already used` | `warn` |
| `interrupted, closed with exit code <n>` (at startup), with `code` | `warn` |
| `<signal>: stopping`, `stopped` | `info` |
| `dyadrr.alive cannot be written: <error>` | `error` |
| `error: <message>` (the runner stops) | `error` |

- **Reading:** lines are appended at the end, whole. A line without a newline
  at the end of the file is still being written: skip it and read it again
  later.
- **Rotation:** if the new lines would bring the file beyond 1 MiB, the file is
  first renamed to `dyadrr.runner.1.jsonl` (in place of the previous one) and a
  new file starts. Whoever reads by offset, finding the file shorter than the
  last offset, first finishes `dyadrr.runner.1.jsonl`.
- **Errors:** a file that can't be written (full disk, permissions) stops
  neither the runner nor a job. The lines of that moment go only to stderr,
  with `dyadrr-runner: dyadrr.runner.jsonl cannot be written: <error>` once
  only, until the file is writable again.
- **Without the watched folder**, or with the folder read-only, the runner
  doesn't start (`error: /data/watch is missing: …` or `… is not writable:
  mount the watched folder read-write`) and the lines go only to stderr: the
  job folder isn't written. The same with `DYADRR_JOBS_DIR`, if the job folder
  can't be created or written (`error: <folder> is not writable (<error>): …`).

## In Wayfinderr's Compose

```yaml
  dyadrr:
    image: ghcr.io/tehmaat/dyadrr:${DYADRR_TAG:-latest}
    profiles: ["merge"]
    hostname: dyadrr            # fixed: the leftovers of an interrupted job are deleted at the next one
    stop_grace_period: 30s
    restart: unless-stopped
    volumes:
      - ${MAKEMKV_OUTPUT_DIR:-./makemkv-output}:/data/watch
      - ${DOWNLOADS_DIR:-./downloads}:/data/downloads:ro
      - ${SERIES_DIR:-./series}:/data/series
      - ${SEEDING_DIR:-./seeding}:/data/seeding:ro
```

Every folder Wayfinderr can pass an input from must be mounted with the same
name it uses in the job (`seeding` for the films being seeded,
TehMaat/wayfinderr#86); the `mounted:` line at startup says which ones are
there.

- **Fixed `hostname`:** Dyadrr recognizes its own temporary files by the host
  name ([CLI](cli.md#cancellation)); with the random name Docker gives every
  container, those of a previous container would stay.
- **User:** the same as the backend, so the files written by one can be deleted
  by the other. Wayfinderr's backend runs as root, like the image, so `user:`
  isn't needed; with a backend running as another user, add `user:` with that
  one.
- **One runner only** per job folder.
