# Installation

[Italiano](../it/installation.md)

Three ways to install Dyadrr. All of them give the same three commands:

| Command | What it does | Documentation |
|---|---|---|
| `dyadrr` | Analysis and merge of a pair | [CLI](cli.md) |
| `dyadrr-runner` | The job-file runner, for Wayfinderr | [Container](container.md) |
| `dyadrr-pairs` | Analysis of a list of pairs, with a summary for the calibration | [Pairs](pairs.md) |

In the examples the rips are in `/media/film` and the film names are invented.

## Requirements

| Program | Version | Why | Check |
|---|---|---|---|
| Node | 22 | Dyadrr is compiled TypeScript | `node --version` |
| mkvtoolnix | at least v57 | `mkvmerge` reads the tracks and merges the files; with `dovi` also `mkvextract` and `mkvpropedit`; `mkvpropedit` is also needed by `merge` if the reference declares the video progressive or interlaced, like files written by ffmpeg; `mkvinfo` is needed by the tests | `mkvmerge --version` |
| ffmpeg and ffprobe | at least 6.1 | Reads the audio windows for the measurement; in the merge only the cut points and the end of FLAC tracks, always without re-encoding | `ffmpeg -version` |
| [dovi_tool](https://github.com/quietvoid/dovi_tool) | at least 2.3.4 | Only for [`dyadrr dovi`](cli.md#dolby-vision-from-another-file): it reads and writes the Dolby Vision metadata. `analyze` and `merge` work without it | `dovi_tool --version` |

A version too old or missing is an error with its code (`TOOL_TOO_OLD`,
`TOOL_MISSING`, exit 30), before reading the files. The audio reading method is
tried on ffmpeg 6.1 (study §13, §14.2): the Docker image uses 6.1.2. No
graphics card: the video is never encoded, and decoded only with
`--video-check` on, in the windows of the [video check](cli.md#video-check),
and in those of `dovi`.
There the CPU counts: on 2 vCPU without hardware decoding, the analysis of a
4K pair that the video check reads can take tens of minutes more.

## Docker

The `ghcr.io/tehmaat/dyadrr` image already has Node, ffmpeg 6.1.2, mkvtoolnix
92.0, dovi_tool 2.3.4 and the three commands, for amd64 and arm64. It is the simplest way.

```bash
docker pull ghcr.io/tehmaat/dyadrr
```

| Tag | What it is |
|---|---|
| `latest` | The latest commit of `main` |
| `<version>`, for example `0.24.0` | A version, from the [releases](https://github.com/TehMaat/dyadrr/releases) |
| `sha-<7 characters>` | A commit of `main` |

For stable use it is better to pin the version. The default command is the
runner; for the command line write `dyadrr` after the image. The working folder
in the container is `/data`: mount the rips folder there and use relative
paths.

```bash
docker run --rm -v /media/film:/data/film ghcr.io/tehmaat/dyadrr:latest \
  dyadrr analyze "film/Faro di Velmora (2011) [BD ITA].mkv" "film/Faro di Velmora (2011) [UHD].mkv" \
  --report film/analisi.json
```

With the [environment variables](#command-line-variables) and with your own
system user, so the files written don't belong to root:

```bash
docker run --rm --user "$(id -u):$(id -g)" -e DYADRR_TAIL=trim -e DYADRR_INPUTS=keep \
  -v /media/film:/data/film ghcr.io/tehmaat/dyadrr:latest \
  dyadrr merge "film/Faro di Velmora (2011) [BD ITA].mkv" "film/Faro di Velmora (2011) [UHD].mkv" \
  --output "film/Faro di Velmora (2011).mkv" --expect film/analisi.json
```

Handy as an alias:

```bash
alias dyadrr='docker run --rm --user "$(id -u):$(id -g)" -v "$PWD":/data/film -w /data/film ghcr.io/tehmaat/dyadrr:latest dyadrr'
```

## Docker Compose with Wayfinderr

In Wayfinderr Dyadrr runs as a separate service: Wayfinderr writes the jobs as
job files in a shared folder and the runner runs them one at a time
([Container](container.md)).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../img/diagrams/wayfinderr.en-dark.svg">
  <img alt="Sequence of a job: Wayfinderr writes the job, the runner takes it, launches dyadrr, reports the progress in id.log, writes id.json and finally id.exit" src="../img/diagrams/wayfinderr.en-light.svg">
</picture>

The service in Wayfinderr's `docker-compose.yml` (since Wayfinderr 0.19.0), in
the `merge` profile:

```yaml
  dyadrr:
    image: ghcr.io/tehmaat/dyadrr:${DYADRR_TAG:-latest}
    profiles: ["merge"]
    hostname: dyadrr
    stop_grace_period: 30s
    restart: unless-stopped
    volumes:
      - ${MAKEMKV_OUTPUT_DIR:-./makemkv-output}:/data/watch
      - ${DOWNLOADS_DIR:-./downloads}:/data/downloads:ro
      - ${SERIES_DIR:-./series}:/data/series
      - ${SEEDING_DIR:-./seeding}:/data/seeding:ro
```

```bash
docker compose --profile merge up -d dyadrr
```

To check that it runs: the runner rewrites `dyadrr.alive` every 5 seconds in
the job folder, and its lines are in `docker compose logs dyadrr` and in
`dyadrr.runner.jsonl`. The second line lists the mounted folders, for example
`mounted: watch (rw), downloads (ro), seeding (ro), series (rw)`: every folder Wayfinderr
passes files from must be there ([FAQ](faq.md)).

### Compose variables

They go in the `.env` file next to the Compose.

| Variable | Default | What it decides |
|---|---|---|
| `DYADRR_TAG` | `latest` | The image tag: a version to stay put |
| `MAKEMKV_OUTPUT_DIR` | `./makemkv-output` | Wayfinderr's watched folder, mounted writable on `/data/watch`: held rips, final files, jobs |
| `DOWNLOADS_DIR` | `./downloads` | The downloads, mounted read-only on `/data/downloads` |
| `SERIES_DIR` | `./series` | The WEB-DL episodes, mounted writable on `/data/series`: `dovi` joins the two versions of an episode there (TehMaat/wayfinderr#238) |
| `SEEDING_DIR` | `./seeding` | The films published locally, where they are being seeded, mounted read-only on `/data/seeding` (TehMaat/wayfinderr#86) |

The merge choices and the rips after the merge are passed by Wayfinderr in
every job file, from its settings: the `DYADRR_*` variables of the command line
aren't needed in the Compose. `DYADRR_JOBS_DIR` belongs to the runner: it is only
needed when mounting [a single folder](container.md#a-single-folder).

## From source

To develop, or to use Dyadrr without Docker. You need the
[requirements](#requirements), for example on Debian and Ubuntu:

```bash
sudo apt-get install ffmpeg mkvtoolnix
```

On macOS with Homebrew:

```bash
brew install node@22 ffmpeg mkvtoolnix
```

On Windows, the `.exe` files of ffmpeg 6.1, MKVToolNix and dovi_tool must be in
the `PATH`. This script downloads them, at the tested versions and with the
checksum verified:

```powershell
powershell -File scripts\install-windows-tools.ps1 C:\dyadrr-tools
```

Without Docker the runner needs the path of each folder: [Without
Docker](container.md#without-docker).

Then:

```bash
git clone https://github.com/TehMaat/dyadrr.git && cd dyadrr
```

```bash
npm ci && npm run build
```

```bash
npm link    # puts dyadrr, dyadrr-runner and dyadrr-pairs in the PATH
```

The `dovi` command also needs dovi_tool, which isn't in the packages. On Linux
this script downloads it, at the version of the image and with the checksum
verified; for the other systems there are the
[releases](https://github.com/quietvoid/dovi_tool/releases).

```bash
sudo sh scripts/install-dovi-tool.sh /usr/local/bin
```

Without `npm link` run `node dist/bin.js` (and `dist/runner-bin.js`,
`dist/pairs-bin.js`). To check the installation:

```bash
dyadrr --version && mkvmerge --version && ffmpeg -version | head -n 1
```

## Command-line variables

They preset the merge choices, what to do with the rips afterwards and the
video check; an
option on the command line always wins. They are the same with Docker (`-e`)
and from source (`export`).

| Variable | Option | Values |
|---|---|---|
| `DYADRR_TAIL` | `--tail` | `trim`, `keep` |
| `DYADRR_ITALIAN` | `--italian` | `all`, `main` |
| `DYADRR_REFERENCE_ITALIAN_SUBS` | `--reference-italian-subs` | `keep`, `drop` |
| `DYADRR_EDGE_MISMATCH` | `--edge-mismatch` | `drop`, `keep` |
| `DYADRR_INPUTS` | `--inputs` | `keep`, `delete` |
| `DYADRR_VIDEO_CHECK` | `--video-check` | `off`, `diagnose`, `merge` |

The meaning of each value is in [CLI](cli.md#choices),
[CLI](cli.md#inputs-after-the-merge) and [CLI](cli.md#video-check).
`--video-offset` has no variable: the merge at the offset of the video is
always confirmed by you.

## Updating

- **Docker:** `docker pull ghcr.io/tehmaat/dyadrr:<version>`, or the new
  `DYADRR_TAG` and `docker compose --profile merge up -d dyadrr`.
- **From source:** `git pull && npm ci && npm run build`; with `npm link` the
  commands already point to the new build.

Before updating, read the [CHANGELOG](../../CHANGELOG.md): a version that
changes the analysis makes old reports outdated for `merge --expect` and for
`dyadrr-pairs` ([Pairs](pairs.md#imported-reports)).

## Uninstalling

- **Docker:** `docker image rm ghcr.io/tehmaat/dyadrr:<version>`; in the
  Compose remove the `dyadrr` service.
- **From source:** `npm unlink -g dyadrr` and delete the repository folder.

Dyadrr leaves nothing outside the file folders: the temporary files of a merge
are in `.dyadrr/` next to the final file and are removed at the end.
