# Contribuire a Dyadrr

Dyadrr è **Full Vibe Coded** ([Come è fatto](docs/it/how-its-made.md#full-vibe-coded)): codice,
test e documentazione si scrivono con un assistente AI, e i contributi sono
benvenuti nello stesso modo, con le stesse regole di questa pagina (versione,
CHANGELOG, documentazione, test).

## Sviluppo

Requisiti: Node 22, ffmpeg (almeno 6.1) con ffprobe e mkvtoolnix (almeno
v57). Servono anche per `npm test`: i test degli ingressi, delle finestre
audio, della misura, della costruzione, delle verifiche e della riga di comando
generano piccoli MKV veri (la costruzione usa anche mkvinfo, le verifiche
mkvpropedit, che sono in mkvtoolnix).

```bash
sudo apt-get install ffmpeg mkvtoolnix   # Debian e Ubuntu
```

```bash
npm ci          # dipendenze
npm test        # compila e lancia tutti i test, compresi quelli sulla documentazione
npm run build   # compila la libreria in dist/
npm run docs:screens    # rigenera le schermate della documentazione (dopo build)
npm run docs:diagrams   # rigenera i diagrammi cambiati in docs/diagrams/
```

Con Docker si può lanciare la suite anche sull'immagine, con le sue versioni
di Node, ffmpeg e mkvtoolnix, come fa il workflow **Image**
([docs/it/container.md](docs/it/container.md#immagine)):

```bash
docker build --target test -t dyadrr:test . && docker run --rm dyadrr:test
```

La struttura del codice è in [docs/it/architecture.md](docs/it/architecture.md).

**Lingue:** documentazione e commenti in italiano; codici, messaggi d'errore e
valori del report in inglese, come Wayfinderr.

**Messaggi di commit:** prima riga all'imperativo e al massimo 72 caratteri,
poi un elenco puntato se serve:

```
Aggiungi la scelta della lingua di misura

- Lingua originale, poi inglese, poi un'altra lingua in comune
- Avviso ORIGINAL_LANGUAGE_NOT_COMMON
```

## Versioning

Dyadrr usa il [semantic versioning](https://semver.org), con le regole dello
[standard comune](https://github.com/TehMaat/unified-docs) di tutti i progetti
del maintainer (`.github/standard/versioni.md`). La versione sta in `VERSION`,
`package.json` e `package-lock.json`, allineati da `bump.py`.

**Ogni pull request che cambia Dyadrr** (`src/`, `Dockerfile`, `package.json`)
alza la versione, mai la abbassa; le PR di sole docs, test, CI o Dependabot no:

- **patch** (`0.1.0` → `0.1.1`): solo correzioni;
- **minor** (`0.1.1` → `0.2.0`): nuove funzioni o comportamenti diversi;
- **major** (`0.x` → `1.0.0`): solo quando lo decide il maintainer. Il
  candidato naturale per la 1.0.0 è la chiusura della fase 1, con il
  contratto del report stabile.

Le voci si scrivono, in inglese e per chi usa Dyadrr, nella sezione
`## [Unreleased]` in cima a [CHANGELOG.md](CHANGELOG.md), sotto `### New`,
`### Fixed` e `### Upgrade notes` (solo quelle che servono). Poi:

```bash
python3 .github/standard/bump.py patch   # solo correzioni
python3 .github/standard/bump.py minor   # funzioni o comportamenti nuovi
```

trasforma `Unreleased` nella sezione della nuova versione e aggiorna
`VERSION`, `package.json` e `package-lock.json`.

**Controlli automatici**
- In ogni PR la CI verifica che la versione sia più alta di quella di `main`
  se la PR cambia Dyadrr, che `package-lock.json` sia allineato e che il
  CHANGELOG abbia la sezione della versione (`npm run check:version --
  origin/main` la lancia in locale). Le PR di Dependabot sono escluse.
- Al merge su `main` il workflow **Release** crea il tag `vX.Y.Z` e la release
  GitHub, con le note prese dalla sezione del CHANGELOG. Non serve creare il
  tag a mano.
- In ogni PR il workflow **Image** costruisce l'immagine Docker e ci ripete la
  suite; al merge su `main` la pubblica su GHCR con i tag `latest`, `sha-…` e
  la versione.

**Versione del formato del report.** È separata dalla versione di Dyadrr ed è
un intero (`REPORT_FORMAT` in `src/report.ts`, oggi 1): si alza solo con
modifiche incompatibili del report o delle righe di `--progress json` (un
campo tolto o cambiato di significato), mai per un campo nuovo. Wayfinderr la
controlla prima di leggere un report, `merge --expect` accetta solo report
della stessa versione (studio §11.3, [docs/it/report.md](docs/it/report.md)).

## Documentazione

La documentazione descrive sempre il codice di `main`: **ogni PR aggiorna i
documenti che tocca**, nella stessa PR.

| Cosa cambia | Cosa aggiornare |
|---|---|
| Qualsiasi PR che cambia Dyadrr | versione e [CHANGELOG.md](CHANGELOG.md) |
| Comandi, opzioni, variabili d'ambiente, scelte | [docs/it/cli.md](docs/it/cli.md), e i due README ([README.md](README.md), [README.it.md](README.it.md)) se è nell'avvio rapido |
| Codici di rifiuto, errore o avviso, codici di uscita | [docs/it/codes.md](docs/it/codes.md) |
| Campi del report, eventi o fasi di `--progress json` | [docs/it/report.md](docs/it/report.md); per una modifica incompatibile anche `REPORT_FORMAT` |
| Un codice che un test produce per la prima volta | la sezione **Test** di [docs/it/codes.md](docs/it/codes.md) |
| Valori o limiti di taratura (`src/calibration.json`, `src/calibration.ts`) | [docs/it/calibration.md](docs/it/calibration.md); per i limiti e per i valori che smettono di essere provvisori anche lo studio (§9.2) |
| File in `src/` aggiunti, rinominati o tolti | [docs/it/architecture.md](docs/it/architecture.md) |
| Runner, file job, `Dockerfile`, versioni nell'immagine, workflow **Image** | [docs/it/container.md](docs/it/container.md); per le versioni e il protocollo anche lo studio (§14.1–14.2) |
| `dyadrr-pairs`: elenco delle coppie, categorie, verdetti, riassunto | [docs/it/pairs.md](docs/it/pairs.md); per una regola nuova anche lo studio (§15) |
| Cosa scrive `dyadrr analyze` sugli stessi file: misure, decisione, avvisi | una voce in `ANALYSIS_CHANGES` (`src/pairs.ts`) con la nuova versione, e la tabella dei report superati in [docs/it/pairs.md](docs/it/pairs.md#report-importati): così `dyadrr-pairs` riconosce i report importati superati |
| Una voce passa da "previsto" a implementata | la colonna o la riga **Stato** in [docs/it/cli.md](docs/it/cli.md) |
| Una decisione di progetto o una regola del metodo | [docs/STUDIO-DI-FATTIBILITA.md](docs/STUDIO-DI-FATTIBILITA.md), con una voce nella cronologia (§20) |
| Uscita di `dyadrr`, del report o di `dyadrr-pairs` | le schermate: `npm run build && npm run docs:screens`, e si committano (la CI le rigenera e fallisce se sono diverse) |
| Un flusso, una fase, un modulo, un workflow o una regola dei branch | il diagramma in [docs/diagrams/](docs/diagrams) e `npm run docs:diagrams` ([docs/it/workflow.md](docs/it/workflow.md#diagrammi)) |
| Installazione, requisiti, versioni dell'immagine, variabili del Compose | [docs/it/installation.md](docs/it/installation.md) e [docs/en/installation.md](docs/en/installation.md); l'avvio rapido dei due README |
| Una variabile `DYADRR_*` nuova o tolta | la tabella delle variabili di [docs/it/installation.md](docs/it/installation.md) e [docs/it/cli.md](docs/it/cli.md), e le pagine inglesi |
| Un rifiuto o un errore che gli utenti incontrano spesso | [docs/it/faq.md](docs/it/faq.md) |
| Una parola nuova del metodo | [docs/it/glossary.md](docs/it/glossary.md) |
| Workflow | [docs/it/workflow.md](docs/it/workflow.md) |
| Un nuovo documento in `docs/` | la pagina in `docs/it/` e in `docs/en/` con lo stesso nome, e i due indici [docs/it/README.md](docs/it/README.md) e [docs/en/README.md](docs/en/README.md) |
| Esempi, prove, film o percorsi citati | **nomi inventati** ([docs/it/README.md](docs/it/README.md#nomi)): mai titoli veri, utenti, host o percorsi personali |

Lo studio di fattibilità è la fonte delle decisioni: se il codice deve
scostarsene, si aggiorna prima lo studio.

Ogni pagina di `docs/it/` ha la sua gemella in `docs/en/`, con lo stesso nome:
una modifica si fa nelle due lingue nella stessa PR (`python3 .github/standard/lingue.py`
controlla che ci siano tutte). I controlli qui sotto valgono per le due lingue.

`test/docs.test.ts` fa fallire `npm test` se:
- [docs/it/codes.md](docs/it/codes.md) non elenca esattamente i codici di
  `src/codes.ts`, con i codici di uscita giusti;
- [docs/it/cli.md](docs/it/cli.md) non riporta ogni scelta con la sua opzione, la
  sua variabile d'ambiente e i suoi valori, o cita una variabile `DYADRR_*`
  che non esiste;
- la sezione **Test** di [docs/it/codes.md](docs/it/codes.md) non collega ogni
  codice a un test che esiste e usa quel codice, o a un modulo previsto;
- [docs/it/calibration.md](docs/it/calibration.md) non riporta ogni parametro di taratura
  con il valore del file, i limiti del codice e lo stato (provvisorio o no);
- [docs/it/report.md](docs/it/report.md) non riporta la versione del formato, i
  campi del report e le fasi dell'avanzamento di `src/report.ts`, in ordine;
- [docs/it/architecture.md](docs/it/architecture.md) non elenca esattamente i file
  `.ts` e `.json` di `src/`;
- [docs/it/pairs.md](docs/it/pairs.md) non riporta le chiavi dell'elenco, le
  categorie, i verdetti e i campi del riassunto di `src/pairs.ts`;
- [CHANGELOG.md](CHANGELOG.md) non ha `Unreleased` in cima e poi la sezione
  della versione di `package.json`;
- la tabella delle variabili di [docs/it/installation.md](docs/it/installation.md) non
  elenca esattamente le variabili `DYADRR_*` del codice, o un documento cita
  una variabile che non esiste (né nel codice né nel Compose);
- un link relativo, un'`#ancora` o un'immagine dei documenti non esiste, o
  un'immagine in `docs/img/` non è usata (tranne logo e anteprima del link);
- un diagramma in `docs/img/diagrams/` non è stato rigenerato dal suo sorgente
  in `docs/diagrams/`, o un `.md` contiene un diagramma ASCII;
- i due README, i due indici delle docs o questa pagina non dicono "Full Vibe Coded";
- tornano i titoli veri dei film delle prove o un percorso personale.

Le regole complete, e cosa controlla la CI, sono in
[docs/it/workflow.md](docs/it/workflow.md#documentazione-sempre-aggiornata).

## Branch

Un branch per modifica, cancellato dopo il merge. Lo fa il workflow
**Standard**, comune a tutti i progetti, con regole fisse: si cancellano i
branch con la PR mergiata, quelli già in `main`, quelli con una PR chiusa da
più di 14 giorni e quelli da lavoro senza PR né commit da più di 30; mai il
branch di default, quelli protetti, quelli con una PR aperta o un commit negli
ultimi 7 giorni e quelli `keep/…`. I dettagli sono in
[docs/it/workflow.md](docs/it/workflow.md#pulizia-dei-branch).

## Proposte

Ogni proposta diventa prima una issue: chi la riceve (anche l'assistente AI)
la analizza sul codice e sui documenti e apre una issue con contesto,
proposta, cosa cambia, criteri di accettazione e domande aperte. Il lavoro
comincia solo quando il maintainer dà il via, e la PR chiude la issue con
`Closes #N`.

## Pull request

1. Un branch per modifica, PR verso `main`, collegata alla sua issue
   (`Closes #N`).
2. Versione alzata e CHANGELOG aggiornato.
3. Documentazione aggiornata (tabella sopra), con schermate e diagrammi
   rigenerati se sono cambiati.
4. Test per il codice nuovo; `npm test` verde.
