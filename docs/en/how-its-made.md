# How it's made

[Italiano](../it/how-its-made.md)

[![Full Vibe Coded](https://img.shields.io/badge/Full-Vibe%20Coded-8a2be2)](#full-vibe-coded)

## Full Vibe Coded

Dyadrr is a **Full Vibe Coded** project: the code, the tests and the
documentation are written with an AI coding assistant (Claude Code), directed
and reviewed by the maintainer. For those who use it or contribute it means:

- the decisions aren't in the code but in the
  [feasibility study](../STUDIO-DI-FATTIBILITA.md) (in Italian), which is
  updated before the code;
- the safety net is `npm test` (with real MKV files and the checks on the
  documentation) and the checks on the final file before handing it over;
- the rule that never changes: **no re-encoding** (premise P1).

## How the work is done

- Every proposal becomes an issue, and the work starts after the maintainer's
  okay. The rules for the AI are in [`CLAUDE.md`](../../CLAUDE.md): at the top
  the ones shared by all the projects, from the
  [shared standard](https://github.com/TehMaat/unified-docs), below those of
  Dyadrr.
- Every PR that changes Dyadrr raises the version and describes it in the
  [CHANGELOG](../../CHANGELOG.md); on merge the `vX.Y.Z` release and the Docker
  image are created ([Workflow](workflow.md)).
- The documentation changes in the same PR, in English and Italian, and
  `npm test` compares it with the code.
- Contributions follow the same rules too ([CONTRIBUTING.md](../../CONTRIBUTING.md)).
