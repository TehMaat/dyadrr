# Documentazione

[English](../en/README.md)

[![Full Vibe Coded](https://img.shields.io/badge/Full-Vibe%20Coded-8a2be2)](how-its-made.md)

**Full Vibe Coded:** come il codice, anche questa documentazione è scritta con
un assistente AI, guidato e rivisto dal maintainer, e controllata da
`npm test` contro il codice.

## Per chi usa Dyadrr

| Documento | Contenuto |
|---|---|
| [Installazione](installation.md) | Requisiti, Docker, Docker Compose con Wayfinderr, da sorgente; variabili; aggiornare e disinstallare |
| [CLI](cli.md) | Riga di comando: comandi, opzioni, lingua originale, scelte, variabili d'ambiente |
| [Codici](codes.md) | Rifiuti, errori, avvisi e codici di uscita, con dove nasce ogni rifiuto e il test che produce ogni codice |
| [FAQ](faq.md) | Domande frequenti e cosa fare con i rifiuti e gli errori più comuni |
| [Glossario](glossary.md) | Le parole del progetto: donatore, riferimento, S, ancore, punti di conferma… |

## Per chi integra Dyadrr

| Documento | Contenuto |
|---|---|
| [Report](report.md) | Il report JSON: versione del formato, campi, eventi di `--progress json` |
| [Container](container.md) | L'immagine Docker e il runner dei file job per Wayfinderr: tag, versioni, cartelle, file job |
| [Coppie](pairs.md) | Le coppie reali della fase 1: `dyadrr-pairs`, l'elenco delle coppie, i risultati, il riassunto per la taratura |
| [fase1/summary.md](../fase1/summary.md) | Il riassunto di `dyadrr-pairs` sulle 25 coppie reali che chiudono la fase 1 (31 ottobre 2026) |
| [Taratura](calibration.md) | Parametri di taratura: valori, limiti, quali sono provvisori |

## Per chi contribuisce

| Documento | Contenuto |
|---|---|
| [STUDIO-DI-FATTIBILITA.md](../STUDIO-DI-FATTIBILITA.md) | Il progetto: obiettivo, metodo, regole, decisioni prese e aperte, piano. È la fonte delle decisioni (solo in italiano) |
| [STUDIO-DOLBY-VISION.md](../STUDIO-DOLBY-VISION.md) | Il Dolby Vision senza ricodifica: metodo, prove e comandi per provarlo su file veri. L'unione di due WEB-DL c'è dalla 0.42.0 (`dyadrr dovi`), il resto è previsto (solo in italiano) |
| [Architettura](architecture.md) | Moduli del codice e moduli previsti, immagine, test |
| [Workflow](workflow.md) | I workflow di GitHub Actions, la pulizia dei branch, diagrammi e schermate sempre aggiornati |
| [Come è fatto](how-its-made.md) | Full Vibe Coded: chi scrive il codice e la documentazione, e cosa li tiene affidabili |
| [CONTRIBUTING.md](../../CONTRIBUTING.md) | Sviluppo, versioning e regole per tenere aggiornata la documentazione |
| [CHANGELOG.md](../../CHANGELOG.md) | Modifiche per versione, in inglese |

## Immagini

- **Diagrammi:** sorgenti Mermaid in [diagrams/](../diagrams), uno per lingua,
  immagini in `img/diagrams/`, chiara e scura ([Workflow](workflow.md#diagrammi)).
- **Schermate:** `img/screens/`, generate con i veri comandi su film sintetici
  ([Workflow](workflow.md#schermate)); le stesse nelle due lingue, perché
  l'uscita della riga di comando è in inglese.

## Nomi

Tutti i nomi negli esempi sono **inventati**: titoli dei film ("Faro di
Velmora", "Isola Chiusa"…), nomi dei file, cartelle e percorsi. Anche i film
delle prove reali della fase 1 e della fase 2, citati nello studio, nel
CHANGELOG, nei commenti e nei test, hanno un **titolo di fantasia** al posto
di quello vero; le misure (spostamenti, NCC, posizioni, codec) sono quelle
reali. `npm test` controlla che i titoli veri non tornino.

## Sempre aggiornata

La documentazione descrive sempre il codice di `main`. Ogni PR aggiorna i
documenti che tocca (vedi [CONTRIBUTING.md](../../CONTRIBUTING.md#documentazione)),
e i test falliscono se codici, test dei codici, scelte, variabili, taratura,
campi del report, fasi dell'avanzamento, moduli, versione, link, immagini o
diagrammi non corrispondono; la CI rigenera le schermate e fallisce se sono
cambiate ([Workflow](workflow.md#documentazione-sempre-aggiornata)).
