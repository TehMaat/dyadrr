<p align="right"><a href="README.md">English</a> · <b>Italiano</b></p>

<p align="center"><img src="docs/img/banner.it.jpg" alt="Dyadrr: unisce l'audio italiano di un rip al video migliore di un altro, sincronizzato e senza ricodificare"></p>

<p align="center">
  <a href="https://github.com/TehMaat/dyadrr/releases"><img src="https://img.shields.io/github/v/release/TehMaat/dyadrr?label=versione&color=be123c" alt="Versione"></a>
  <a href="https://github.com/TehMaat/dyadrr/actions/workflows/ci.yml"><img src="https://github.com/TehMaat/dyadrr/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="docs/it/installation.md#docker"><img src="https://img.shields.io/badge/ghcr.io-dyadrr-2496ED?logo=docker&logoColor=white" alt="Immagine Docker"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/licenza-AGPL--3.0-blue" alt="Licenza AGPL-3.0"></a>
  <a href="docs/it/how-its-made.md"><img src="https://img.shields.io/badge/Full-Vibe%20Coded-8a2be2" alt="Full Vibe Coded"></a>
</p>

> [!NOTE]
> **Full Vibe Coded.** Dyadrr è scritto interamente con un assistente AI, guidato e controllato dal maintainer. [Come è fatto](docs/it/how-its-made.md).

<p align="center"><img src="docs/img/screens/analyze.svg" alt="Terminale: dyadrr analyze su due rip di Faro di Velmora, uscita 0, decisione eligible con uno spostamento di 1500 ms confermato da 30 punti"></p>

<sub>Schermate con film sintetici e nomi inventati.</sub>

## Cosa fa

Unisce due rip dello **stesso film nella stessa versione** in un unico MKV:
il video, i capitoli e le tracce del rip migliore, più l'audio e i sottotitoli
italiani dell'altro, sincronizzati. **Niente viene ricodificato**: si spostano
solo i pacchetti, con mkvmerge. Il nome viene da *diade*: due elementi che
formano una coppia.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/img/diagrams/flow.it-dark.svg">
  <img alt="Il flusso di Dyadrr: due rip, ruoli, misura dello spostamento, controlli, rifiuto con un codice oppure piano, merge senza ricodifica, verifiche e MKV finale" src="docs/img/diagrams/flow.it-light.svg">
</picture>

1. **Ruoli.** Il file con l'audio italiano è il **donatore**, l'altro il
   **riferimento** (di norma il video migliore). Li decide Dyadrr.
2. **Misura.** La sincronia si misura confrontando la stessa lingua nei due
   file (di norma l'inglese, o la lingua originale del film). Il risultato è
   un solo spostamento per tutto il film, verificato in decine di punti.
3. **Controlli.** Se lo spostamento cambia a metà film (montaggio o master
   diversi), se le velocità sono diverse o se qualcosa non torna, la coppia
   si rifiuta con un codice preciso.
4. **Merge.** Le tracce italiane vengono spostate e tagliate solo all'inizio
   o alla fine, unite al riferimento e verificate prima di consegnare il file.

**Dolby Vision.** Un secondo comando, `dyadrr dovi`, mette il Dolby Vision di un
WEB-DL nel video HDR10 o HDR10+ di un altro dello stesso servizio, sempre senza
ricodificare: il risultato è un profilo 8.1, che si vede bene anche dove il
Dolby Vision non c'è ([come funziona](docs/it/cli.md#dolby-vision-da-un-altro-file)).

> [!NOTE]
> **Stato:** fase 1 chiusa nella 0.17.0, su 25 coppie reali e senza merge
> sbagliati ([riassunto](docs/fase1/summary.md)); in corso la fase 2,
> l'integrazione in Wayfinderr spenta di default. Le soglie sono quelle della
> taratura 5, in parte ancora provvisorie ([Taratura](docs/it/calibration.md)).

## Schermate

Il merge con l'analisi confermata, e una coppia che non va unita, rifiutata con
un codice e uscita 20:

<p align="center"><img src="docs/img/screens/merge.svg" alt="Terminale: dyadrr merge con --expect, uscita 0, e mkvmerge --identify sul file finale con il video e le due tracce audio"></p>

<p align="center"><img src="docs/img/screens/refused.svg" alt="Terminale: dyadrr analyze su due film diversi, uscita 20, decisione refused con il codice NO_MATCH"></p>

Le schermate le generano i veri `dyadrr` e `dyadrr-pairs` su film sintetici; la
CI controlla che siano aggiornate. Sono in inglese, come l'uscita della riga di
comando.

## Avvio rapido

Con Docker non serve installare altro. Due rip nella stessa cartella, per
esempio `/media/film`:

1. Analisi: uscita 0 se la coppia è idonea, con lo spostamento e le scelte
   ancora da fare nel report.

   ```bash
   docker run --rm -v /media/film:/data/film ghcr.io/tehmaat/dyadrr \
     dyadrr analyze "film/Faro di Velmora (2011) [BD ITA].mkv" "film/Faro di Velmora (2011) [UHD].mkv" \
     --report film/analisi.json
   ```

2. Merge, con l'analisi appena confermata:

   ```bash
   docker run --rm -v /media/film:/data/film ghcr.io/tehmaat/dyadrr \
     dyadrr merge "film/Faro di Velmora (2011) [BD ITA].mkv" "film/Faro di Velmora (2011) [UHD].mkv" \
     --output "film/Faro di Velmora (2011).mkv" --expect film/analisi.json --report film/merge.json
   ```

3. Il file finale compare solo se tutte le verifiche passano.

Da sorgente, con Docker Compose e Wayfinderr, o con le variabili d'ambiente:
[Installazione](docs/it/installation.md).

## Documentazione

| Cerchi | Pagina |
|---|---|
| Requisiti, Docker, Compose con Wayfinderr, da sorgente, variabili | [Installazione](docs/it/installation.md) |
| Comandi, opzioni, scelte, report e uscita | [CLI](docs/it/cli.md) |
| Rifiuti, errori, avvisi e codici di uscita | [Codici](docs/it/codes.md) |
| Cosa fare con i rifiuti e gli errori più comuni | [FAQ](docs/it/faq.md) |
| Il report JSON e `--progress json` | [Report](docs/it/report.md) |
| Il container e il runner per Wayfinderr | [Container](docs/it/container.md) |
| Le coppie reali e la taratura | [Coppie](docs/it/pairs.md) · [Taratura](docs/it/calibration.md) |
| Moduli, test e workflow | [Architettura](docs/it/architecture.md) · [Workflow](docs/it/workflow.md) |
| Il progetto e le sue decisioni | [Studio di fattibilità](docs/STUDIO-DI-FATTIBILITA.md) |
| Le novità di ogni versione | [CHANGELOG.md](CHANGELOG.md) |

L'indice completo è in [docs/it/README.md](docs/it/README.md). I titoli dei
film negli esempi sono **inventati** ([Nomi](docs/it/README.md#nomi)).

## Come è fatto

Dyadrr è **Full Vibe Coded**: codice, test e documentazione li scrive un
assistente AI (Claude Code), mentre il maintainer decide, controlla e approva.
Le decisioni stanno nello [studio di fattibilità](docs/STUDIO-DI-FATTIBILITA.md),
la rete di sicurezza è `npm test`, e la regola che non cambia mai è **nessuna
ricodifica**. I dettagli sono in [Come è fatto](docs/it/how-its-made.md).

## Licenza

[AGPL-3.0](LICENSE): puoi usare, studiare, modificare e condividere Dyadrr; se
distribuisci una versione modificata, o la offri come servizio in rete, ne
condividi il codice con la stessa licenza. Le versioni fino alla 0.26.0 restano
sotto licenza MIT.
