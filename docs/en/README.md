# Documentation

[Italiano](../it/README.md)

[![Full Vibe Coded](https://img.shields.io/badge/Full-Vibe%20Coded-8a2be2)](how-its-made.md)

**Full Vibe Coded:** like the code, this documentation too is written with an
AI coding assistant, directed and reviewed by the maintainer, and checked by
`npm test` against the code.

## For those who use Dyadrr

| Document | Content |
|---|---|
| [Installation](installation.md) | Requirements, Docker, Docker Compose with Wayfinderr, from source; variables; updating and uninstalling |
| [CLI](cli.md) | Command line: commands, options, original language, choices, environment variables |
| [Codes](codes.md) | Refusals, errors, warnings and exit codes, with where each refusal comes from and the test that produces each code |
| [FAQ](faq.md) | Frequently asked questions and what to do with the most common refusals and errors |
| [Glossary](glossary.md) | The words of the project: donor, reference, S, anchors, checkpoints… |

## For those who integrate Dyadrr

| Document | Content |
|---|---|
| [Report](report.md) | The JSON report: format version, fields, events of `--progress json` |
| [Container](container.md) | The Docker image and the job-file runner for Wayfinderr: tags, versions, folders, job files |
| [Pairs](pairs.md) | The real pairs of phase 1: `dyadrr-pairs`, the pair list, the results, the summary for the calibration |
| [fase1/summary.md](../fase1/summary.md) | The `dyadrr-pairs` summary on the 25 real pairs that close phase 1 (31 October 2026) |
| [Calibration](calibration.md) | Calibration parameters: values, limits, which ones are provisional |

## For those who contribute

| Document | Content |
|---|---|
| [STUDIO-DI-FATTIBILITA.md](../STUDIO-DI-FATTIBILITA.md) | The project: goal, method, rules, decisions taken and open, plan. It is the source of the decisions (in Italian only) |
| [STUDIO-DOLBY-VISION.md](../STUDIO-DOLBY-VISION.md) | Dolby Vision without re-encoding: method, trials and the commands to try it on real files. Joining two WEB-DLs is there since 0.42.0 (`dyadrr dovi`), the rest is planned (in Italian only) |
| [Architecture](architecture.md) | Code modules and planned modules, image, tests |
| [Workflow](workflow.md) | The GitHub Actions workflows, the branch cleanup, always up-to-date diagrams and screens |
| [How it's made](how-its-made.md) | Full Vibe Coded: who writes the code and the documentation, and what keeps them reliable |
| [CONTRIBUTING.md](../../CONTRIBUTING.md) | Development, versioning and rules to keep the documentation up to date (in Italian) |
| [CHANGELOG.md](../../CHANGELOG.md) | Changes by version |

## Images

- **Diagrams:** Mermaid sources in [diagrams/](../diagrams), one per language,
  images in `img/diagrams/`, light and dark ([Workflow](workflow.md#diagrams)).
- **Screens:** `img/screens/`, generated with the real commands on synthetic
  films ([Workflow](workflow.md#screens)); the same in both languages, because
  the command-line output is in English.

## Names

All the names in the examples are **invented**: film titles ("Faro di
Velmora", "Isola Chiusa"…), file names, folders and paths. The films of the
real trials of phase 1 and phase 2 too, cited in the study, the CHANGELOG, the
comments and the tests, have an **invented title** instead of the real one; the
measurements (offsets, NCC, positions, codecs) are the real ones. `npm test`
checks that the real titles don't come back.

## Always up to date

The documentation always describes the code of `main`. Every PR updates the
documents it touches (see [CONTRIBUTING.md](../../CONTRIBUTING.md#documentazione)),
and the tests fail if codes, tests of the codes, choices, variables,
calibration, report fields, progress phases, modules, version, links, images or
diagrams don't match; the CI takes the screens again and fails if they changed
([Workflow](workflow.md#always-up-to-date-documentation)).
