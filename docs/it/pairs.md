# Coppie reali

[English](../en/pairs.md)

> **Stato:** implementato dalla 0.13.0 (studio §15, fase 1, punto 3); report
> importati dalla 0.15.0. Fase 1 chiusa nella 0.17.0 su 25 coppie reali: il
> riassunto è in [fase1/summary.md](../fase1/summary.md), le conclusioni nello
> studio (§15, §18). La decisione 12 ha lasciato la taratura com'era; le
> coppie nuove si aggiungono all'elenco anche in fase 2.

Le soglie provvisorie ([Taratura](calibration.md)) si tarano su coppie reali:
almeno 15–20, che coprano le categorie dello studio (§15, punto 3).
`dyadrr-pairs` lancia `dyadrr analyze` su un elenco di coppie, una alla volta,
e ne riassume i report: verdetto di ogni coppia, margini rispetto alle soglie,
criterio di uscita della fase 1. **Non decide le soglie:** le propone chi
legge il riassunto, nella PR che chiude la decisione 12.

**Solo rip di MakeMKV** (dalla 0.21.0, decisione 6): per la taratura si usano
rip fatti dal disco con MakeMKV, non remux già fatti da altri. Le soglie devono
descrivere i dischi, non gli errori di chi ha fatto il remux: Robottino R-7, con
l'italiano da un remux, ha salti che un rip non dovrebbe avere (studio §18).
In fase 2 i file arrivano dai rip di Wayfinderr, e il caso non si pone.

## Uso

Con l'immagine, perché la taratura vale per le sue versioni di ffmpeg e
mkvtoolnix, quelle con cui Dyadrr gira in Wayfinderr
([Container](container.md#immagine)):

```bash
docker run --rm --user "$(id -u):$(id -g)" \
  -v /media/film:/data/film:ro -v ~/taratura:/data/taratura \
  ghcr.io/tehmaat/dyadrr:0.15.0 dyadrr-pairs taratura/coppie.txt
```

La cartella di lavoro del container è `/data`: i percorsi dell'elenco sono
relativi a lei. `--user` fa scrivere i risultati con il proprio utente invece
che con root. Fuori dall'immagine funziona lo stesso
(`node dist/pairs-bin.js coppie.txt`), ma le misure valgono per altre versioni.

```
dyadrr-pairs <elenco> [--results <cartella>] [--only <id>]... [--again]
```

![Terminale: dyadrr-pairs su un elenco di due coppie, una idonea e una di film diversi rifiutata con NO_MATCH, entrambe con il verdetto ok](../img/screens/pairs.svg)

| Opzione | Significato |
|---|---|
| `--results <cartella>` | Dove vanno i risultati; per default `<nome dell'elenco senza estensione>-results` accanto all'elenco |
| `--only <id>` | Lancia solo questa coppia (ripetibile); le altre entrano nel riassunto con il report che hanno già |
| `--again` | Rimisura anche le coppie con un report riusabile |

Su stderr una riga all'inizio e una alla fine di ogni coppia, su stdout i
percorsi di `summary.json` e `summary.md`. Un segnale di stop (Ctrl-C,
`docker stop`) annulla la coppia in corso, con un solo SIGTERM a Dyadrr, e
ferma la serie; il riassunto si scrive con le coppie fatte. Un secondo
segnale esce subito.

| Uscita | Quando |
|---|---|
| 0 | Serie finita e riassunto scritto, qualunque sia la decisione delle coppie |
| 30 | Elenco o argomenti sbagliati (`BAD_ARGUMENTS`), o cartella dei risultati che non si crea (`OUTPUT_NOT_WRITABLE`): niente si misura |
| 40 | Il riassunto non si scrive |
| 50 | Serie annullata |

## Elenco delle coppie

Un file di testo UTF-8, una sezione per coppia:

```
# Coppie per la taratura
[faro-di-velmora]
input=film/Faro di Velmora (UHD).mkv
input=film/Faro di Velmora (BD).mkv
expected=eligible
original-language=eng
category=uhd-bd
category=dubbing-card
offset-ms=-1234
note=S controllato a mano sul labiale a 1:02:00

[faro-di-velmora-montaggio-finale]
input=film/Faro di Velmora (UHD).mkv
input=film/Faro di Velmora Montaggio finale (BD).mkv
expected=refused
category=different-cut
```

- `[<id>]` apre una coppia: da 1 a 64 tra lettere ASCII, cifre, `-` e `_`,
  che comincia con una lettera o una cifra, unico nell'elenco. Dà il nome ai
  file dei risultati ed è l'unico nome della coppia in `summary.md`.
- Sotto, righe `chiave=valore` come nel [file job](container.md#il-file-job):
  la chiave è quello che precede il primo `=`, il valore tutto il resto, spazi
  compresi. Righe vuote ignorate, un CR in fondo tolto, righe che cominciano
  con `#` commenti.

Il test `test/docs.test.ts` controlla che questa tabella elenchi le chiavi del
codice.

| Chiave | Valore |
|---|---|
| `input` | Un percorso, due righe, obbligatorie. Relativo alla cartella corrente (nel container `/data`) |
| `report` | Un report di `dyadrr analyze` già fatto, relativo come `input`: la coppia non si misura ([sotto](#report-importati)) |
| `expected` | Obbligatoria: `eligible` per una coppia buona (lo stesso film nella stessa versione), `refused` per una da rifiutare |
| `original-language` | Un codice di lingua, passato con `--original-language` ([CLI](cli.md)) |
| `category` | Una categoria (sotto); ripetibile |
| `offset-ms` | S controllato a mano, in ms |
| `cause` | Per una coppia buona rifiutata, la causa trovata guardandola: si aggiunge dopo la misura |
| `note` | Testo libero |

Le scelte e `--expect` non ci sono: in `analyze` non cambiano la decisione, e
restano in sospeso nel report.

**Errori** (`BAD_ARGUMENTS`, prima di misurare qualsiasi coppia): una riga che
non è una sezione, un commento o `chiave=valore`; una chiave prima della prima
sezione; un id non valido o ripetuto; una chiave sconosciuta o ripetuta (salvo
`input` e `category`); una coppia senza due `input` o senza `expected`; un
ingresso vuoto; un valore non valido di `expected`, `category`, `offset-ms` o
`original-language`.

## Report importati

Con `report` la coppia non si misura mai, nemmeno con `--again`: entra nel
riassunto con quel report, così com'è, anche se gli ingressi non ci sono più.
Serve a non tenere i rip: dopo `dyadrr analyze` (e il merge) si tengono il
report e l'elenco, e i file si possono cancellare. Gli `input` restano
obbligatori, perché dicono di quali file è il report.

```
[gina-contro-tutti]
input=c/Arrivi/Gina contro tutti.mkv
input=c/Arrivi/Gina contro tutti!.mkv
report=c/Arrivi/gina-contro-tutti.analyze.json
expected=eligible
original-language=eng
category=uhd-bd
```

**Prima di misurare** si leggono tutti i report importati. Sono errori
dell'elenco (`BAD_ARGUMENTS`, uscita 30): un report che non si legge o non è
di Dyadrr, un report che non è di un'analisi, una decisione diversa da
`eligible` o `refused` (un errore o un annullamento non hanno misurato),
ingressi con altri nomi di file (si confronta il nome, non il percorso, in
qualsiasi ordine), un'altra lingua originale.

**Report superati** (verdetto `stale`): un report di un altro formato, di una
taratura di prima della 4 o che una taratura successiva rende superato, di
prima della 0.13.0, o che una modifica successiva dell'analisi rende
superato. Non conta tra le coppie misurate: va
rimisurata, con i file. Le versioni che hanno cambiato cosa scrive `analyze`
sugli stessi file sono elencate nel codice (`ANALYSIS_CHANGES` in
`src/pairs.ts`), ognuna con quello che cambia e quando rende superato un
report di prima:

| Versione | Cosa cambia | Report di prima superato se |
|---|---|---|
| 0.14.0 | Forma della contraddizione: un tratto di un punto solo a un bordo del film è un salto | ha una contraddizione |
| 0.14.0 | Avviso `MAIN_TRACKS_DISAGREE` | mai: è solo un avviso in più |
| 0.14.0 | Controllo di trasferimento su ogni traccia della lingua di misura | mai: cambiano solo trasferimento e avvisi |
| 0.16.0 | Sottotitoli italiani di testo presi; forced dai blocchi confrontati nello stesso formato | mai: cambiano solo i sottotitoli del piano e i loro avvisi |
| 0.18.0 | Salti sotto il fotogramma: avviso `SUBFRAME_JUMPS` invece di `CHECKPOINT_CONTRADICTION`; i punti spostati contano per la distribuzione | ha una contraddizione |
| 0.19.0 | Un picco a S somigliante ma poco netto rende il punto non conclusivo, non senza corrispondenza | ha un punto senza corrispondenza |
| 0.20.0 | Un altro spostamento oltre un confine vicino al bordo: avviso `EDGE_CONTINUES_ELSEWHERE`, italiano tagliato al confine | ha il controllo dei confini fallito |
| 0.21.0 | `MAIN_TRACKS_DISAGREE` solo tra tracce principali dello stesso formato | mai: cambia solo un avviso |
| 0.21.0 | Coppia di misura: alla pari, le tracce principali prima dell'ordine del file | la scelta, rifatta sui picchi delle coppie provate che il report conserva, dà un'altra coppia |
| 0.21.2 | Integrità: un file i cui ultimi cluster finiscono dopo la durata dichiarata non è troncato | un ingresso è risultato troncato con la fine letta oltre la durata dichiarata |
| 0.22.0 | Un punto di conferma muto si sposta sul contenuto almeno 10 dB sopra E_min, se c'è | un punto si è spostato su un tratto sotto E_min + 10 dB |
| 0.24.0 | Un punto senza corrispondenza si riprova sulle altre coppie di tracce, ognuna al suo spostamento sull'ancora | ha un punto senza corrispondenza |
| 0.27.0 | Una prova dei confini con un picco a S somigliante ma poco netto si riprova poco più in là, invece di spostare il confine | ha ricerche oltre i confini (`edgeProbes`): un confine non è all'estremo |
| 0.28.0 | Spostamento del video dai tagli di scena con `--video-check` (spento se non indicato): una diagnosi, o lo spostamento del merge dopo una conferma | mai: senza `--video-check` l'analisi non cambia |
| 0.29.0 | Un picco netto proprio a S, con la somiglianza sotto θ_ncc ma almeno `weakPeakNccMin`, rende il punto non conclusivo, non senza corrispondenza | ha un punto senza corrispondenza |
| 0.30.0 | Confini fin dove il film è a S: una finestra sotto E_min con un picco sicuro è in comune, le ricerche a S oltre il confine lo spostano; oltre un confine con il riferimento muto l'italiano si taglia senza chiedere | ha ricerche oltre i confini (`edgeProbes`): un confine non è all'estremo |
| 0.31.0 | Con `--video-check merge` e il video costante: le ricerche oltre i confini entro la fascia dallo spostamento del video, e i confini cercati con il video dove l'audio non basta | ha il video costante in `merge` |
| 0.32.0 | Controllo del video: una finestra per ogni tratto dell'audio a uno spostamento, e altre solo dove un buco supererebbe `videoMaxGapMs` (prima 12 uniformi) | ha il video letto |
| 0.33.0 | Titoli di coda riconosciuti da sottotitoli, capitoli, audio e video: la copertura sul film senza i titoli, `ENDING_WITHOUT_ITALIAN` se l'italiano si ferma prima | ha la misura (senza i titoli di coda) |
| 0.34.0 | Titoli di coda: la fine dei sottotitoli dalle intestazioni dei blocchi quando l'indice non la ha (MakeMKV), almeno due campioni senza dialogo dopo l'ultimo dialogo, video letto più indietro finché è tutto scuro | i titoli non sono riconosciuti, o non è stata letta la fine di nessun sottotitolo |
| 0.37.0 | Con il confine finale vicino ai titoli di coda, i titoli si verificano con la musica e, se non basta, con le immagini: confermati, il materiale in comune arriva alla fine del film | i titoli sono riconosciuti, il report non ha la verifica (`creditsCheck`) e il materiale in comune finisce più di 2 s prima della fine del film |
| 0.40.0 | Controllo del video: una finestra valida serve solo nei tratti dell'audio con punti contraddittori o senza corrispondenza | il video è `insufficient` |
| 0.42.1 | L'HDR10+ si riconosce: prima si leggeva come HDR10. Può cambiare quale file ha il video migliore | a parità di risoluzione, il donatore è HDR10 e il riferimento HDR10 o HLG, oppure il riferimento è HDR10 e il donatore Dolby Vision |

Lo stesso vale per la taratura (`CALIBRATION_CHANGES` in `src/pairs.ts`, dalla
0.21.0): una versione che cambia solo avvisi non rende superati i report della
precedente, che entrano con la differenza. Una versione non elencata, o di
prima della 4, li rende superati.

| Taratura | Cosa cambia | Report di prima superato se |
|---|---|---|
| 5 | `ABRUPT_START` a −25 dBFS invece di −40; tolleranza del trasferimento tra formati diversi 40 ms | mai: cambiano solo avvisi |
| 6 | Valori del controllo del video (`video…`, [Taratura](calibration.md)) | mai: contano solo con `--video-check` |
| 7 | `weakPeakNccMin` 0,2: somiglianza minima di un picco netto a S per un punto non conclusivo | ha un punto senza corrispondenza |
| 8 | Escono `videoWindowCount` e `videoMinWindows`: le finestre del video seguono i tratti dell'audio (una valida per ognuno) | nessuno (lo rende superato la 0.32.0) |
| 9 | I valori dei titoli di coda e del controllo del finale (`credits…`, `endingToleranceMs`) | nessuno (lo rende superato la 0.33.0) |
| 10 | Soglie delle immagini nella verifica dei titoli (`creditsImageNccMin`, `creditsImageMargin`) | nessuno (lo rende superato la 0.37.0) |

Un report importato più vecchio ma valido entra con le sue differenze da oggi
(`imported.differences`). Se le versioni delle coppie non sono tutte uguali,
il riassunto lo segnala (`versions.mixed`).

## Categorie

Il test `test/docs.test.ts` controlla che questa tabella elenchi le categorie
del codice. Le prime sette sono quelle che il criterio di uscita chiede di
coprire.

| Categoria | Coppia | Studio |
|---|---|---|
| `uhd-bd` | UHD Atmos contro vecchio BD 5.1 | §15, punto 3 |
| `long-silences` | Film con lunghi silenzi | §15, punto 3 |
| `disney-pixar` | Un Disney o Pixar | §15, punto 3 |
| `distributor-logos` | Loghi di distributori diversi | §15, punto 3 |
| `dubbing-card` | Cartello del doppiaggio a fine film | §15, punto 3 |
| `non-english` | Un film non in lingua inglese | §15, punto 3 |
| `two-discs` | Un film su due dischi | §15, punto 3 |
| `different-cut` | Theatrical contro extended | §15, punto 2 |
| `different-speed` | Framerate o velocità diversi | §15, punto 2 |
| `different-film` | Due film diversi | §15, punto 2 |
| `other` | Altro | — |

## Risultati

| File | Cosa contiene |
|---|---|
| `<id>.json` | Il report di `dyadrr analyze` ([Report](report.md)), intero; se Dyadrr finisce senza report lo scrive `dyadrr-pairs`, con `INTERRUPTED` (ucciso da un segnale) o `INTERNAL` |
| `<id>.log` | Lo stderr di Dyadrr: le righe di `--progress json`, con i tempi di ogni fase |
| `summary.json` | Il riassunto della serie (sotto) |
| `summary.md` | Lo stesso, da leggere e da portare nella PR della decisione 12 |

`summary.json` e `summary.md` si riscrivono alla fine di ogni lancio, anche
annullato, e coprono sempre tutto l'elenco.

**Ripresa.** Un report che c'è già si riusa se ha la stessa versione del
formato, di Dyadrr e della taratura, gli stessi ingressi e la stessa lingua
originale, e una decisione `eligible` o `refused`. Altrimenti (un errore, un
annullamento, un'altra versione) la coppia si rimisura, e i suoi file vecchi si
cancellano prima. Le impronte non si confrontano: un file sostituito con lo
stesso nome va rimisurato con `--again`. Così una serie interrotta riprende
dalla coppia a cui era arrivata, e una `cause` aggiunta dopo la misura entra
nel riassunto senza rimisurare. Un report importato con `report` non si copia
nella cartella dei risultati: si legge a ogni lancio dal suo percorso.

**Cosa entra nel repo.** I report contengono percorsi e nomi dei file e
restano a chi misura. Nel repo entrano `summary.md`, nella PR della decisione
12 ([fase1/summary.md](../fase1/summary.md)), e le conclusioni, nello studio
(§18).

## Verdetti

Il test `test/docs.test.ts` controlla che questa tabella elenchi i verdetti del
codice.

| Verdetto | Quando |
|---|---|
| `ok` | Idonea e attesa idonea, con S entro la tolleranza per punto da `offset-ms` se c'è; oppure rifiutata e attesa rifiutata |
| `good-refused` | Una coppia buona rifiutata: ammesso, da documentare con `cause` |
| `wrong-merge` | Idonea ma attesa rifiutata, oppure S oltre la tolleranza per punto da `offset-ms`: sarebbe un merge sbagliato |
| `stale` | Un report importato superato ([sopra](#report-importati)): da rimisurare con i file |
| `error` | Un errore: da capire e rimisurare |
| `cancelled` | Annullata |
| `missing` | Ancora senza report |

## Riassunto

Il test `test/docs.test.ts` controlla che questa tabella elenchi i campi di
`summary.json`, nell'ordine in cui si scrivono. I valori sono in inglese, come
nel report.

| Campo | Contenuto |
|---|---|
| `dyadrr` | Versione di `dyadrr-pairs` |
| `writtenAt` | Quando, ISO 8601 in UTC |
| `list` | L'elenco, percorso assoluto |
| `results` | La cartella dei risultati |
| `versions` | Versioni di Dyadrr, della taratura e dei programmi nelle coppie con un report; `mixed` se non sono tutte uguali |
| `criterion` | Il criterio di uscita della fase 1 (sotto), con `met` |
| `thresholds` | Per ogni soglia provvisoria il valore della taratura e i margini (sotto) |
| `verdicts` | Quante coppie per verdetto |
| `pairs` | Il riassunto di ogni coppia, nell'ordine dell'elenco (sotto) |

**Ogni coppia** (`pairs`): id, categorie, `expected`, S a mano, `cause` e
`note`; il report, se è stato riusato e, se è importato, la sua versione e
le differenze da oggi (`imported`); verdetto con il dettaglio; decisione,
codice e messaggio; versioni di Dyadrr, dei programmi e della taratura; durata
e byte letti; lingua e tracce di misura; S dell'ancora e definitivo,
dispersione e differenza da `offset-ms`; ancore con spostamento, NCC, rapporto
ed esito; punti di conferma per esito e quelli aggiunti; deriva, forma della
contraddizione, copertura, trasferimento; codici degli avvisi. E i **margini**
(`margins`):

- **picchi dei punti di conferma** con energia almeno E_min (`silenceDbfs`),
  dai picchi misurati del report (`local` e `wide`), in quattro gruppi:
  `secureAtS` (sicuri ed entro la tolleranza per punto dallo S dell'ancora),
  `unsureAtS`, `secureElsewhere`, `unsureElsewhere`. Ognuno con `count`; per
  `secureAtS` il minimo di `ncc`, `ratio` ed `energyDbfs`, per gli altri il
  massimo di `ncc` e `ratio`;
- `silent`: i punti sotto E_min, e quanti avevano comunque un picco sicuro a S;
- `integrityGapMs`: la differenza più grande nei due ingressi tra la fine di
  una traccia e i suoi tag statistici, o tra la fine dei cluster e la durata
  dichiarata (studio §4.8);
- `startGapMs`, `endGapMs`, `cutLevelDbfs`: dal piano, i buchi senza italiano
  e il livello dopo il taglio iniziale.

**Il criterio di uscita** (`criterion`, studio §15):

| Campo | Criterio |
|---|---|
| `measured` | Coppie con una decisione `eligible` o `refused`: almeno 15 |
| `categories` | Coppie misurate per categoria; le sette del punto 3 senza coppie (`missing`) |
| `wrongMerges` | Coppie `wrong-merge`: nessuna |
| `goodRefused` | Coppie `good-refused` con e senza `cause`: tutte con |
| `uhdBdSmallJumps` | Coppie `uhd-bd` buone misurate, e quante rifiutate per salti di 1–2 fotogrammi (`CHECKPOINT_CONTRADICTION` con uno o più salti, tutti di al più 2 fotogrammi arrotondati): almeno una coppia, perché la quota va misurata |

**Le soglie** (`thresholds`), ognuna con `value`, `provisional` e i margini
della serie, ciascuno con il valore e la coppia che lo dà:

| Soglia | Margini |
|---|---|
| `nccMin`, `peakRatioMin` | `secureAtSMin`: il minimo dei picchi sicuri a S nelle coppie buone (quanto si può alzare la soglia); `unsureAtSMax`: il massimo dei non sicuri a S nelle coppie buone (quanto andrebbe abbassata per recuperarli); `unsureElsewhereMax`: il massimo dei non sicuri altrove in tutte le coppie (sotto quanto non si può scendere) |
| `silenceDbfs` | `secureAtSEnergyMin`: l'energia più bassa di un picco sicuro a S |
| `integrityToleranceMs` | `gapMax`: la differenza più grande nel controllo di integrità |
| `longGapWithoutItalianMs` | `gapMax`: il buco senza italiano più lungo |
| `abruptStartDbfs` | `cutLevelMax`: il livello più alto dopo un taglio iniziale |

`summary.md` ha le stesse cose in quattro tabelle: criterio di uscita,
coppie, soglie, rifiuti ed errori con la causa.
