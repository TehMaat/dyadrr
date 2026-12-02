# Come è fatto

[English](../en/how-its-made.md)

[![Full Vibe Coded](https://img.shields.io/badge/Full-Vibe%20Coded-8a2be2)](#full-vibe-coded)

## Full Vibe Coded

Dyadrr è un progetto **Full Vibe Coded**: il codice, i test e la
documentazione sono scritti con un assistente AI (Claude Code), guidato e
rivisto dal maintainer. Per chi lo usa o contribuisce significa:

- le decisioni non stanno nel codice ma nello
  [studio di fattibilità](../STUDIO-DI-FATTIBILITA.md), che si aggiorna
  prima del codice;
- la rete di sicurezza sono `npm test` (con file MKV veri e i controlli sulla
  documentazione) e le verifiche sul file finale prima di consegnarlo;
- la regola che non cambia mai: **nessuna ricodifica** (premessa P1).

## Come si lavora

- Ogni proposta diventa una issue, e il lavoro parte dopo l'okay del
  maintainer. Le regole per l'AI sono in [`CLAUDE.md`](../../CLAUDE.md): in cima
  quelle comuni a tutti i progetti, dallo
  [standard comune](https://github.com/TehMaat/unified-docs), sotto quelle di
  Dyadrr.
- Ogni PR che cambia Dyadrr alza la versione e la descrive nel
  [CHANGELOG](../../CHANGELOG.md); al merge vengono create la release `vX.Y.Z` e
  l'immagine Docker ([Workflow](workflow.md)).
- La documentazione cambia nella stessa PR, in italiano e in inglese, e
  `npm test` la confronta con il codice.
- Anche i contributi seguono le stesse regole ([CONTRIBUTING.md](../../CONTRIBUTING.md)).
