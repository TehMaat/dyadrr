# Workflow

[English](../en/workflow.md)

I workflow di GitHub Actions in `.github/workflows/`, e gli script che
tengono aggiornate la documentazione e i branch.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../img/diagrams/workflow.it-dark.svg">
  <img alt="I workflow: a ogni pull request CI, Image e il controllo dello standard, al merge la pulizia del branch; a ogni push su main CI, Image con la pubblicazione su GHCR, Release ed etichette; ogni settimana o a mano l'aggiornamento dello standard e la pulizia di tutti i branch" src="../img/diagrams/workflow.it-light.svg">
</picture>

| Workflow | File | Quando | Cosa fa |
|---|---|---|---|
| **CI** | `ci.yml` | Ogni PR e ogni push su `main` | `npm test` e `npm run build` su Ubuntu 24.04 con ffmpeg, mkvtoolnix e dovi_tool; rigenera le [schermate](#schermate) e fallisce se sono diverse da quelle nel repository. Nelle PR controlla anche versione e CHANGELOG (`npm run check:version`) |
| **Image** | `image.yml` | Ogni PR e ogni push su `main` | Costruisce l'immagine Docker per amd64 e arm64, ci ripete la suite, controlla le versioni, prova il runner e `dyadrr-pairs`; su `main` la pubblica su GHCR ([Container](container.md#immagine)) |
| **Release** | `release.yml` | Ogni push su `main` | Se la versione di `package.json` non ha ancora un tag, crea `vX.Y.Z` e la release con le note del CHANGELOG |
| **Standard** | `standard.yml` | Ogni PR, ogni push su `main`, ogni lunedì, a mano | Il workflow comune a tutti i progetti ([standard comune](https://github.com/TehMaat/unified-docs)): controlla i file comuni, tiene allineate le etichette, apre una PR quando esce una versione nuova dello standard e cancella i branch secondo le [regole](#pulizia-dei-branch) |

## Pulizia dei branch

Ogni sessione di lavoro apre un branch; senza pulizia restano tutti. Li
cancella il workflow **Standard**, comune a tutti i progetti del maintainer:
le regole stanno nello [standard comune](https://github.com/TehMaat/unified-docs)
(`.github/standard/README.md`) e si cambiano lì.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../img/diagrams/branch-cleanup.it-dark.svg">
  <img alt="Le regole: si tengono default, protetti, keep/…, branch con una PR aperta o con commit negli ultimi 7 giorni; si cancellano i branch con l'ultima PR mergiata, già contenuti in main, con una PR chiusa da più di 14 giorni o da lavoro abbandonati da più di 30 giorni" src="../img/diagrams/branch-cleanup.it-light.svg">
</picture>

**Non si cancella mai:** il branch di default, un branch protetto, un branch
`keep/…`, un branch con una PR aperta (anche draft) o con un commit negli
ultimi 7 giorni.

**Si cancella:**

| Caso | Quando |
|---|---|
| PR mergiata | Subito, al merge, se dopo il merge il branch non ha commit nuovi |
| Già in `main` | L'ultimo commit del branch è già contenuto in `main` |
| PR chiusa senza merge | Dopo 14 giorni dalla chiusura |
| Abbandonato | Nessuna PR e ultimo commit di più di 30 giorni fa, solo per i branch da lavoro (`claude/`, `feature/`, `fix/`, `docs/`, `chore/`, `standard/`) |

**Quando gira:** al merge di una PR (solo quel branch), ogni lunedì notte
(tutti i branch) e a mano da *Actions → Standard → Run workflow*, per default
in **prova**: il riepilogo del job elenca cosa cancellerebbe e perché, senza
cancellare.

## Documentazione sempre aggiornata

La documentazione descrive sempre il codice di `main`
([CONTRIBUTING.md](../../CONTRIBUTING.md#documentazione)). Oltre alle tabelle
confrontate con il codice, `npm test` (`test/docs.test.ts`) controlla:

- **Diagrammi:** ogni `docs/diagrams/<nome>.<lingua>.mmd` ha `docs/img/diagrams/<nome>.<lingua>-light.svg`
  e `-dark.svg` generati da quel sorgente (lo SHA-256 del sorgente è in
  testa all'SVG), e ogni immagine è usata in un documento;
- **Immagini e link:** ogni immagine e ogni link relativo dei documenti porta a
  un file che esiste, e ogni `#ancora` a un titolo che esiste;
- **Niente diagrammi ASCII:** nei `.md` non ci sono i caratteri per disegnare
  riquadri (Unicode da U+2500 a U+257F): i diagrammi sono immagini;
- **Variabili:** la tabella delle variabili di [Installazione](installation.md#variabili-della-riga-di-comando),
  in italiano e in inglese, elenca esattamente le variabili `DYADRR_*` del
  codice, e nei documenti non compaiono variabili che non esistono;
- **Full Vibe Coded:** la dicitura è nei due README e nei due indici dei documenti;
- **Due lingue:** le tabelle confrontate con il codice si controllano nelle
  pagine italiane e in quelle inglesi;
- **Nomi inventati:** nei documenti, nei sorgenti e nei test non tornano i
  titoli veri dei film delle prove né percorsi personali
  ([README.md](README.md#nomi)).

### Diagrammi

I sorgenti sono in `docs/diagrams/`, in [Mermaid](https://mermaid.js.org), uno
per lingua (`<nome>.it.mmd` e `<nome>.en.mmd`); le immagini in
`docs/img/diagrams/`, una per il tema chiaro e una per quello scuro, mostrate
con `<picture>`:

```html
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../img/diagrams/flow.it-dark.svg">
  <img alt="Descrizione del diagramma" src="../img/diagrams/flow.it-light.svg">
</picture>
```

Dopo aver cambiato o aggiunto un `.mmd`:

```bash
npm run docs:diagrams
```

Usa `@mermaid-js/mermaid-cli` con npx (la versione è fissata nello script) e
un Chromium: quello di Puppeteer, uno di sistema o `CHROME_PATH`. Rigenera
solo i diagrammi cambiati; `-- --all` li rigenera tutti, `-- --check`
controlla soltanto.

### Schermate

Le schermate del terminale in `docs/img/screens/` le genera
`scripts/docs-screens.mjs`: crea due film sintetici con nomi inventati (rumore
rosa in 5.1 e un video di prova, come i test), lancia i veri `dyadrr` e
`dyadrr-pairs` e salva comandi e uscite come SVG. Sono le stesse nelle due
lingue: l'uscita della riga di comando è in inglese. Ore, durate e cartelle
temporanee si normalizzano, così l'uscita è la stessa a ogni esecuzione.

```bash
npm run build && npm run docs:screens
```

Servono ffmpeg e mkvtoolnix, come per i test. La CI le rigenera e fallisce se
sono diverse: una PR che cambia l'uscita della riga di comando, il report o
`dyadrr-pairs` le rigenera e le committa.
