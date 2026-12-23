# Riga di comando

[English](../en/cli.md)

> **Stato:** implementata dalla 0.9.0 (studio §10–11). La forma del report e
> gli eventi di `--progress json` sono in [Report](report.md). Nel
> container la lancia il runner dei file job ([Container](container.md)).
> Per le coppie reali della fase 1, `dyadrr-pairs` lancia `analyze` su un
> elenco di coppie ([Coppie](pairs.md)).

## Comandi

```
dyadrr analyze <a.mkv> <b.mkv> [opzioni]
dyadrr merge   <a.mkv> <b.mkv> --output <file> [opzioni]
dyadrr dovi    <video.mkv> <dv.mkv> --output <file> [opzioni]
dyadrr --help
dyadrr --version
```

In `analyze` e `merge` i due file si passano senza ruoli: Dyadrr decide quale è
il **donatore** (l'unico con audio italiano) e quale il **riferimento** (studio
§3.2). In `dovi` l'ordine conta: prima il video da tenere.

| Comando | Cosa fa | Stato |
|---|---|---|
| `analyze` | Misura e controlli. Scrive solo il report, nessun MKV. Non chiede mai le scelte: le elenca, con l'effetto di ogni valore | implementato |
| `merge` | Analisi, scelte, scrittura del file finale, verifiche, consegna. Il file finale compare solo se tutte le verifiche bloccanti passano | implementato |
| `dovi` | Il Dolby Vision del secondo file nel video HDR10 o HDR10+ del primo, come profilo 8.1 ([sotto](#dolby-vision-da-un-altro-file)) | implementato |
| `--help`, `--version` | Uso e versione su stdout, uscita 0, nessun report | implementato |

![Terminale: dyadrr --help con i comandi analyze, merge e dovi, le opzioni, le scelte e i codici di uscita](../img/screens/help.svg)

Il merge, dall'inizio alla consegna (le sezioni sotto spiegano ogni passo):

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../img/diagrams/merge.it-dark.svg">
  <img alt="Il merge: file finale già presente, --expect, scelte necessarie, intermedio con le tracce italiane, unione, verifiche, consegna e ingressi tenuti o cancellati" src="../img/diagrams/merge.it-light.svg">
</picture>

## Opzioni

| Opzione | Comandi | Significato | Stato |
|---|---|---|---|
| `--output <file>` | merge, dovi, obbligatoria | File finale. Se esiste già, in un terminale si chiede se cancellarlo e andare avanti ([sotto](#file-finale-che-cè-già)); altrimenti, o se coincide con un ingresso, o se compare durante il merge: `OUTPUT_EXISTS`. Nessuna opzione di sovrascrittura. Cartella mancante o non scrivibile: `OUTPUT_NOT_WRITABLE`. Si controlla prima di leggere gli ingressi | implementato |
| `--report <file>` | tutti | Percorso del report JSON (sotto) | implementato |
| `--original-language <codice>` | analyze, merge | Lingua originale del film (sotto) | implementato |
| `--temp-dir <cartella>` | merge, dovi | Cartella dei temporanei. Default `.dyadrr/` accanto al file finale, che si toglie quando resta vuota; deve stare sullo stesso disco e in una cartella che inizia con un punto, altrimenti `BAD_ARGUMENTS` | implementato |
| `--expect <report>` | merge | Report di un'analisi confermata: se ingressi, ruoli, spostamento o piano sono cambiati, `INPUT_CHANGED` (sotto) | implementato |
| `--expect-scope all\|inputs` | merge | Che cosa confronta `--expect`: tutto (default) o solo gli ingressi ([sotto](#analisi-confermata---expect)) | implementato |
| `--progress json` | tutti | Avanzamento su stderr, una riga JSON per evento ([Report](report.md#avanzamento)) | implementato |
| `--inputs keep\|delete` | merge | Cosa fare dei due ingressi dopo un merge riuscito ([sotto](#ingressi-dopo-il-merge)) | implementato |
| `--donor-tracks <id,id,…>` | merge | Elenco completo delle tracce audio e dei sottotitoli da prendere dal donatore ([sotto](#tracce-scelte-una-per-una)) | implementato |
| `--reference-tracks <id,id,…>\|none` | merge | Elenco completo delle tracce audio e dei sottotitoli da tenere del riferimento ([sotto](#tracce-scelte-una-per-una)) | implementato |
| `--video-check off\|diagnose\|merge` | analyze, merge | Leggere lo spostamento del video quando i punti di conferma si contraddicono ([sotto](#controllo-del-video)) | implementato |
| `--credits-start <h:mm:ss>` | analyze, merge | Dove cominciano i titoli di coda del video del riferimento, al posto dell'inizio misurato ([sotto](#inizio-dei-titoli-di-coda)) | implementato |
| `--common-start <h:mm:ss>`, `--common-end <h:mm:ss>` | analyze, merge | Dove comincia e dove finisce il materiale in comune, dentro quello misurato ([sotto](#confini-del-materiale-in-comune)) | implementato |

Le opzioni delle scelte sono nella sezione [Scelte](#scelte). Le opzioni si
scrivono `--nome valore` o `--nome=valore`. Sono `BAD_ARGUMENTS`: un comando
sconosciuto, un numero di file diverso da due, un'opzione sconosciuta, senza
valore o ripetuta, `--output`, `--temp-dir`, `--expect`, `--inputs`,
`--donor-tracks` o `--reference-tracks` con `analyze`, `merge` o `dovi`
senza `--output`, con `dovi` un'opzione che non è tra le sue quattro, `--progress` con un valore diverso da `json`.

## Report

- **Percorso:** `--report`; senza, `dyadrr-<modalità>-<AAAAMMGG>T<HHMMSS>Z.json`
  nella cartella corrente, con l'ora UTC.
- **Sempre scritto**, anche per `BAD_ARGUMENTS`, con un nome temporaneo che
  inizia con un punto e poi rinominato. Un report che esiste già si
  sostituisce, salvo il caso sotto.
- **Un annullamento o un errore non cancellano un report finito:** se c'è già
  un report `eligible` o `refused`, il report `cancelled` o `error` va
  accanto, `<nome>-<decisione>-<AAAAMMGG>T<HHMMSS>Z.json` (con `-2`, `-3`… se
  serve). Su stdout il percorso scritto; senza `--progress json` anche una
  riga su stderr. Dalla 0.18.1.
- **Mai al posto di un altro file:** se `--report` coincide con un ingresso,
  con il file finale o con il report di `--expect`, nessun report: messaggio
  `BAD_ARGUMENTS` su stderr e uscita 30.
- **Cartella del report mancante o non scrivibile:** nessun report, messaggio
  `OUTPUT_NOT_WRITABLE` su stderr e uscita 30, prima di leggere gli ingressi.

## Lingua originale

`--original-language` indica la lingua originale del film. Serve a scegliere
la lingua con cui si misura la sincronia (studio §3.3): dai file non si può
ricavare. In Wayfinderr la passa Wayfinderr, che la conosce da TMDB.

- Accetta codici ISO 639-1 e 639-2 e tag IETF, in maiuscolo o minuscolo:
  `ITA`, `ENG`, `jpn`, `fr`, `pt-BR`. `fra`, `fre` e `fr` sono la stessa
  lingua. Un valore non riconoscibile, o `und`, è `BAD_ARGUMENTS`.
- La lingua di misura è, in quest'ordine: la lingua originale, l'inglese, la
  prima altra lingua presente in entrambi i file. Mai l'italiano.
- Se la lingua originale è l'italiano, non conta per la lingua di misura.
- Se la lingua originale non è presente in entrambi i file, si passa
  all'inglese con l'avviso `ORIGINAL_LANGUAGE_NOT_COMMON`.
- Non ha una variabile d'ambiente: cambia da film a film.

## Inizio dei titoli di coda

`--credits-start` dice dove cominciano i titoli di coda del video del
riferimento (quello con il video migliore), sulla sua linea del tempo, quando
Dyadrr non li riconosce o li riconosce nel punto sbagliato (studio §4.11). Per
esempio su un rip di MakeMKV, o con i titoli sopra le immagini del film. Dalla
0.35.0.

- Accetta `h:mm:ss`, `mm:ss`, con i decimali dei secondi se servono
  (`1:58:30.5`), o i millisecondi (`7110000`). Un altro valore è
  `BAD_ARGUMENTS`, prima di leggere gli ingressi; un inizio fuori dal video
  del riferimento è `BAD_ARGUMENTS` dopo averli letti, prima di misurare.
- Prende il posto dell'inizio misurato per la copertura (sul film senza i
  titoli) e per il controllo del finale (`ENDING_WITHOUT_ITALIAN`).
- I quattro segnali si misurano lo stesso e restano nel report: in
  `measurement.credits`, `origin` è `option` e `measuredStartMs` è l'inizio su
  cui concordano i segnali. Se concordano a più di
  [`creditsAgreementMs`](calibration.md) dal valore dato, l'avviso
  `CREDITS_START_DIFFERS`.
- Nel report è `arguments.creditsStartMs`. Con `--expect`, un valore diverso
  da quello dell'analisi confermata è `INPUT_CHANGED`.
- Non ha una variabile d'ambiente: cambia da film a film. In Wayfinderr la
  passa Wayfinderr, quando l'inizio si segna sui fotogrammi del report.

## Confini del materiale in comune

`--common-start` e `--common-end` dicono dove comincia e dove finisce il
materiale in comune dei due file, sulla linea del tempo del video del
riferimento (quello con il video migliore), quando vedi dai fotogrammi dove
le due edizioni smettono di essere uguali: un outro diverso, una scena in più
alla fine, un logo (studio §4.6). Dalla 0.36.0.

- Accettano gli stessi valori di `--credits-start`. Un altro valore è
  `BAD_ARGUMENTS`, prima di leggere gli ingressi; un valore fuori dal video
  del riferimento, o un inizio non prima della fine, è `BAD_ARGUMENTS` dopo
  averli letti, prima di misurare.
- **Restringere.** Un confine dentro quello trovato dalla ricerca vale prima
  dei punti di conferma: i punti si mettono tra i confini dati, oltre non si
  prova niente, e un tratto diverso oltre non li contraddice. Un confine oltre
  quello della ricerca ma dentro quello spostato dalle prove (il film ancora a
  S) ferma lo spostamento lì.
- **Allargare** (dalla 0.37.0). Un confine oltre il materiale in comune
  misurato lo allarga fin lì: tu sai dove finiscono le scene e cominciano i
  titoli anche dove Dyadrr non ha più niente da confrontare (titoli su nero,
  un altro mix). Vale fin dove i due file hanno film in comune, e c'è
  l'avviso `COMMON_BOUNDARY_EXTENDED` con i ms presi senza una verifica. Non
  vale se in mezzo una prova dice che il film continua a un altro spostamento,
  o se oltre il confine misurato i due file non hanno film in comune: resta
  quello misurato, con l'avviso `COMMON_BOUNDARY_IGNORED` che dice perché.
  Prima della 0.37.0 un confine fuori non valeva mai.
- Sul lato di un confine dato l'italiano si taglia sempre al confine, come con
  `--edge-mismatch drop`, senza chiedere; oltre, il film non conta (non
  «continua altrove»).
- Le soglie non cambiano: copertura, distribuzione dei punti e controllo del
  finale restano gli stessi. Una fine lontana dalla fine del film, o più di
  [`endingToleranceMs`](calibration.md) prima dei titoli di coda, fa rifiutare
  la coppia (`LOW_COVERAGE`, `ENDING_WITHOUT_ITALIAN`).
- Nel report: `arguments.commonStartMs` e `commonEndMs`; in
  `measurement.commonMaterial`, `given`, `manual` (i lati in cui valgono),
  `extendedByHand` (quelli in cui allargano) e `measuredStartMs`,
  `measuredEndMs`. Con `--expect`, un valore diverso da
  quello dell'analisi confermata è `INPUT_CHANGED`.
- Non hanno una variabile d'ambiente: cambiano da film a film. In Wayfinderr
  le passa Wayfinderr, quando si segnano sulla timeline del report.

## Scelte

Alcuni comportamenti li decide chi usa Dyadrr (studio §10.1). Ogni scelta si
fa in uno di questi modi, in ordine di precedenza:

1. **opzione** da riga di comando, per il singolo film;
2. **variabile d'ambiente**, come preimpostazione (per esempio in
   `docker-compose.yml`);
3. altrimenti la fa **l'utente al momento del merge**.

| Scelta | Opzione | Variabile d'ambiente | Valori | Serve solo se |
|---|---|---|---|---|
| Eccesso italiano in coda | `--tail` | `DYADRR_TAIL` | `trim` (togli), `keep` (lascia) | il donatore ha più coda del riferimento |
| Tracce audio italiane | `--italian` | `DYADRR_ITALIAN` | `all` (tutte), `main` (solo la principale) | il donatore ha più di una traccia audio italiana |
| PGS italiani già nel riferimento | `--reference-italian-subs` | `DYADRR_REFERENCE_ITALIAN_SUBS` | `keep` (tieni, mai predefiniti), `drop` (scarta) | il riferimento ha PGS italiani |
| Audio italiano su intro o code diverse | `--edge-mismatch` | `DYADRR_EDGE_MISMATCH` | `drop` (scarta), `keep` (tieni, con avviso) | intro o code diverse |
| Merge allo spostamento del video | `--video-offset` | — | `accept` (conferma) | lo spostamento viene dal video ([sotto](#controllo-del-video)) |

**Regole**

- Una scelta si chiede solo se serve per quella coppia. Il report di
  `analyze` elenca le scelte necessarie con l'effetto di ogni valore, e per
  ognuna il valore deciso e la sua origine (`option`, `env`, `prompt`, o
  `default` per una scelta nata solo da
  [`--donor-tracks`](#tracce-scelte-una-per-una)) oppure "in sospeso".
- L'effetto di un valore è l'intervallo in cui l'italiano è presente, le
  tracce audio italiane prese, i PGS italiani del riferimento tenuti e gli
  avvisi che scatterebbero. Quello che dipende da un'altra scelta in sospeso
  resta in sospeso.
- `--tail` non serve con code diverse e `--edge-mismatch drop`: il taglio
  cade già sul confine del materiale in comune, prima della fine del video.
- Un'intro o una coda diversa, o un eccesso in coda, più corti di 1 s non
  contano: nessuna scelta. È la precisione con cui si trovano i confini.
- `--edge-mismatch` non si chiede per un lato in cui il film oltre il confine
  continua a un altro spostamento, né, dalla 0.30.0, per un lato in cui il
  riferimento oltre il confine è muto (sotto −70 dBFS): lì l'italiano si
  taglia sempre al confine.
- Dalla 0.33.0, con i titoli di coda riconosciuti, un valore di
  `--edge-mismatch` o `--tail` che fermerebbe l'italiano più di un minuto
  prima dei titoli è rifiutato al merge con `ENDING_WITHOUT_ITALIAN`
  ([Codici](codes.md)); se lo fa ogni valore, la coppia è rifiutata già in
  `analyze`. L'effetto di ogni valore nel report lo dice.
- `merge` con una scelta necessaria in sospeso:
  - se stdin e stderr sono un terminale e non c'è `--progress json`, la
    chiede su stderr, con l'effetto di ogni valore: prima `--video-offset`, poi
    `--edge-mismatch`, `--tail`, `--italian` e `--reference-italian-subs`, ricalcolando il
    piano dopo ogni risposta. Una risposta non valida si richiede; la fine
    dell'ingresso (Ctrl-D) è `CHOICE_REQUIRED`;
  - altrimenti si ferma prima di scrivere con `CHOICE_REQUIRED`.
- Una scelta indicata ma non necessaria si ignora, e il report lo dice.
- Un valore non valido è `BAD_ARGUMENTS`, anche se viene da una variabile
  d'ambiente sovrascritta da un'opzione valida.
- Una variabile d'ambiente vuota vale come non impostata.
- `--video-offset` non ha variabile d'ambiente e ha un solo valore: è una
  conferma, mai una preimpostazione. In un terminale si risponde `accept` o
  `no`; `no` è `CHOICE_REQUIRED`.

**Stato:** implementato.

## Tracce scelte una per una

Dopo `analyze`, il merge può prendere altre tracce del donatore o tenerne meno
del riferimento (studio §8.1, dalla 0.41.0). Gli ID sono quelli del report,
`inputs[].tracks[].id` (gli stessi di `mkvmerge -J`), separati da virgole.

```bash
dyadrr merge a.mkv b.mkv --output film.mkv --expect analisi.json --donor-tracks 1,3,6 --reference-tracks 1
```

| Opzione | Elenco completo di | Senza l'opzione |
|---|---|---|
| `--donor-tracks` | tracce audio e sottotitoli da prendere dal donatore | le tracce italiane, con [`--italian`](#scelte) |
| `--reference-tracks` | tracce audio e sottotitoli da tenere del riferimento; `none` per non tenerne | tutte, con [`--reference-italian-subs`](#scelte) |

- Le due opzioni sono facoltative e indipendenti, e valgono solo per `merge`.
  Quello che non è nell'elenco non va nel file finale. Il video del
  riferimento resta sempre e non si elenca.
- Dal donatore serve **almeno un audio italiano**. I sottotitoli del donatore
  devono essere PGS o di testo.
- Un elenco vuoto, con un ID ripetuto o che non è un numero è
  `BAD_ARGUMENTS` prima di leggere gli ingressi. Un ID che nel file non c'è,
  una traccia video, un sottotitolo del donatore di un altro formato o nessun
  audio italiano sono `BAD_ARGUMENTS` dopo averli letti, prima di misurare.
- **Il piano resta quello dell'italiano scelto**: inizio, fine, tagli e scelte
  si calcolano sulle tracce audio italiane dell'elenco. `--italian` con
  `--donor-tracks` e `--reference-italian-subs` con `--reference-tracks` non
  servono: se ci sono si ignorano, e il report lo dice.
- **Le altre tracce del donatore** vanno allo stesso S e agli stessi tagli
  dell'italiano, senza altre scelte. Se vanno oltre l'italiano si tagliano dove
  finisce il materiale in comune (salvo `--edge-mismatch keep`) o alla fine del
  video (salvo `--tail keep`).
- Non sono **mai predefinite** e stanno in coda al loro tipo: l'audio dopo
  quello del riferimento, i sottotitoli dopo quelli del riferimento.
- **Con `--expect`** si confrontano ancora ingressi, ruoli, S e materiale in
  comune, ma non quello che dipende dalle tracce scelte
  ([sotto](#analisi-confermata---expect)). Se `--tail` o `--edge-mismatch`
  diventa necessaria solo per l'elenco (per esempio perché prende un commento
  italiano più lungo), il merge non si ferma: vale il valore prudente, `trim` o
  `drop`, con origine `default` nel report. Senza `--expect` la scelta va fatta
  come le altre.
- Le verifiche dopo il merge controllano inizio e fine anche dell'audio in più,
  e che del riferimento ci siano proprio le tracce dell'elenco. Se l'elenco
  toglie tutto l'audio nella lingua di misura, il controllo di trasferimento
  sul file finale si salta: non blocca, e il report lo dice.
- Il report scrive gli elenchi in `arguments.donorTracks` e
  `arguments.referenceTracks`, e le tracce in `plan.selection`
  ([Report](report.md#campi)).

**Stato:** implementato.

## File finale che c'è già

Se `--output` esiste già e stdin e stderr sono un terminale (senza
`--progress json`), `merge` chiede, prima di leggere gli ingressi:

```
/film/Titolo (2020).mkv already exists.
Delete it and continue? It is deleted only after the new file is built and verified.
Choose yes or no:
```

- **`yes`:** il file si cancella solo dopo che il nuovo file è costruito e
  verificato, subito prima della consegna, e solo se è ancora lo stesso file.
  Se il merge fallisce, è rifiutato o annullato, il file vecchio resta.
- **`no`**, la fine dell'ingresso o nessun terminale: `OUTPUT_EXISTS`.
- Un file che è anche un ingresso, il report di `--expect` o il report non si
  cancella mai, e non si chiede nemmeno; lo stesso per una cartella o un link.
- Il report lo dice in `output.build.replace` e `output.build.replaced`.

## Ingressi dopo il merge

Cosa fare dei due rip di partenza (studio §10.2, decisione 6). In Wayfinderr è
un'impostazione del pannello Dyadrr (tenerli o cancellarli): li cancella
Wayfinderr, che passa sempre `--inputs keep`.

| Opzione | Variabile d'ambiente | Valori |
|---|---|---|
| `--inputs` | `DYADRR_INPUTS` | `keep` (tienili), `delete` (cancellali) |

- Vale solo per `merge`, e solo dopo un merge riuscito, verificato e
  consegnato: un rifiuto, un errore o un annullamento non toccano mai gli
  ingressi.
- L'opzione vince sulla variabile; un valore non valido è `BAD_ARGUMENTS`,
  una variabile vuota vale come non impostata. Con `analyze` l'opzione è
  `BAD_ARGUMENTS`, la variabile si ignora.
- Senza opzione né variabile: in un terminale (stdin e stderr, senza
  `--progress json`) si chiede, con i due percorsi; altrimenti, o alla fine
  dell'ingresso, gli ingressi **si tengono**. Non dà mai `CHOICE_REQUIRED`.
- Un ingresso si cancella solo se dimensione e data di modifica sono ancora
  quelle lette all'inizio; se è cambiato o non si può cancellare resta dov'è,
  con l'avviso `INPUT_NOT_DELETED`. La decisione resta `eligible`.
- Il report lo dice in `output.inputs` ([Report](report.md#campi)).

## Controllo del video

Quando i punti di conferma si contraddicono, l'audio da solo non sa dire se il
video salta (un master diverso) o se sono le due tracce di misura a non andare
a tempo tra loro, con il video identico. Con il controllo del video Dyadrr
legge i tagli di scena dei due file e lo misura (studio §4.10).

| Opzione | Variabile d'ambiente | Valori |
|---|---|---|
| `--video-check` | `DYADRR_VIDEO_CHECK` | `off` (predefinito: il video non si legge), `diagnose` (il rifiuto resta e dice che cosa fa il video), `merge` (con il video costante la coppia passa allo spostamento del video, con la tua conferma) |

- Vale per `analyze` e per `merge`. L'opzione vince sulla variabile; un
  valore non valido è `BAD_ARGUMENTS`, una variabile vuota vale come non
  impostata. Il report lo registra in `arguments.videoCheck`.
- Il video si legge **solo** quando c'è un punto di conferma contraddittorio o
  senza corrispondenza. Decodificare il video 4K costa: su una macchina lenta
  l'analisi può durare decine di minuti in più ([Installazione](installation.md#variabili-della-riga-di-comando)).
- **Finestre** (dalla 0.32.0): i punti di conferma si dividono in tratti, uno
  per ogni gradino dell'audio (punti allo stesso spostamento, o punti senza
  corrispondenza; i non conclusivi non contano). Si legge una finestra di 60 s
  per tratto, sul punto più vicino al suo centro, riprovata una volta se ha
  pochi tagli; in più una finestra a metà di ogni tratto del materiale in comune
  rimasto senza finestre per più di 30 min. Con un salto solo sono di solito 2–4
  finestre (prima erano sempre 12). I tratti sono in
  `measurement.video.stretches`, e ogni finestra dice il suo (`stretch`).
- **Esito** (`measurement.video.result`): `constant` (le finestre concordano
  entro mezzo fotogramma, ogni tratto con punti contraddittori o senza
  corrispondenza ha una finestra valida e nessun buco supera 30 min),
  `changes` (il video cambia: la contraddizione è vera), `insufficient`
  (tagli troppo pochi, o un tratto così senza finestra valida). Dalla 0.40.0
  un tratto con tutti i punti coerenti o spostati sotto il fotogramma
  (`blocking` `false`) non ha bisogno di una finestra valida: lì l'audio
  conferma già lo spostamento, e i titoli di coda senza tagli di scena non
  lasciano più il video `insufficient` (TehMaat/dyadrr#93). Con `changes` o `insufficient` il rifiuto resta in ogni modo.
- **`diagnose`:** il codice resta `CHECKPOINT_CONTRADICTION` o
  `CHECKPOINT_UNMATCHED`, e il messaggio aggiunge il video, per esempio
  `…: noise; the video is at a constant 3253 ms (78 frames) in 10 windows: the measure tracks are between -16 and +121 ms from it`.
- **`merge`:** con il video costante e ogni punto con un picco entro ±200 ms
  da lui (`videoAudioBandMs`), la coppia è idonea allo spostamento del video
  (`measurement.offset.source` `video`), con l'avviso `VIDEO_OFFSET`. Il
  merge chiede sempre la conferma `--video-offset accept` ([Scelte](#scelte)):
  l'italiano mantiene rispetto alle immagini il sincrono che ha sul disco
  del donatore.
- **Confini con `merge`** (dalla 0.31.0): con il video costante, le ricerche
  oltre i confini del materiale in comune li spostano se sono entro ±200 ms
  dallo spostamento del video, e dove l'audio non basta (per esempio un remix
  che nell'ultima parte del film non corrisponde più) i confini si cercano con
  il video: finestre oltre il confine, a metà per volta, sono in comune se i
  loro tagli sono allo spostamento del video. Una finestra con pochi tagli
  (titoli di coda, nero) si riprova poco più in là, poi ferma il confine lì;
  una finestra a un altro spostamento vale come il film che continua altrove.
  Le finestre sono in `measurement.video.edges`. Costa qualche finestra di
  video in più per lato.

## Dolby Vision da un altro file

`dyadrr dovi <video.mkv> <dv.mkv> --output <file>` mette il Dolby Vision del
secondo file nel video del primo, senza ricodificare. Dalla 0.42.0.

Serve per due versioni **dello stesso servizio di streaming**: una in HDR10 o
HDR10+, con il video migliore o le tracce che ti servono, e una in Dolby Vision
profilo 5, che molti lettori mostrano con i colori sbagliati. Il risultato è un
Dolby Vision **8.1**: su un televisore compatibile è Dolby Vision, sugli altri
resta l'HDR10 o l'HDR10+ del primo file. Va bene anche un secondo file in
profilo 8.

```bash
dyadrr dovi "Faro di Velmora S01E01 [HDR10].mkv" "Faro di Velmora S01E01 [DV].mkv" \
  --output "Faro di Velmora S01E01.mkv"
```

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../img/diagrams/dovi.it-dark.svg">
  <img alt="Il comando dovi: controllo dei due file, lettura del Dolby Vision, allineamento sui cambi di scena, rifiuto oppure metadati adattati, iniezione, unione, verifiche e file finale" src="../img/diagrams/dovi.it-light.svg">
</picture>

- **L'ordine conta:** il primo file è quello da tenere (video, audio,
  sottotitoli, capitoli, titolo), il secondo dà solo il Dolby Vision. Se li
  scambi, `DOVI_BASE_NOT_HDR10` lo dice.
- **Le tracce del secondo non si prendono.** Se ha audio o sottotitoli che il
  primo non ha, l'avviso `DOVI_TRACKS_LEFT_OUT` li elenca.
- **L'allineamento si misura sul video.** Il Dolby Vision ha scritto dove
  cambia scena: in otto tratti si confronta con i tagli dell'altro video. Lo
  spostamento, in fotogrammi, deve essere lo stesso ovunque. Un logo o qualche
  fotogramma in più all'inizio o alla fine va bene (il Dolby Vision si
  accorcia, o si aggiunge ai fotogrammi che non ce l'hanno); un fotogramma in
  più o in meno in mezzo no: `DOVI_FRAMES_DIFFER`.
- **Un master diverso non si riconosce con certezza.** Se la luminosità
  dichiarata è lontana da quella del video c'è l'avviso
  `DOVI_MASTER_DIFFERS`, ma il file si scrive: guardalo sul televisore. Le
  soglie sono provvisorie. Per questo, per ora, usa file dello stesso servizio:
  un disco e un WEB-DL possono avere master diversi.
- **Verifiche prima della consegna**, tutte bloccanti (`dovi.checks` nel
  report): tracce, titolo e capitoli del primo file (`layout`); immagine, tempi
  e HDR10+ identici bit per bit (`video`); il Dolby Vision riletto uguale a
  quello scritto (`rpu`); stessi pacchetti nelle altre tracce (`other-tracks`);
  durata (`duration`).
- **Opzioni:** solo `--output`, `--report`, `--temp-dir` e `--progress`. Le
  scelte e le loro variabili riguardano l'audio italiano e qui non contano. I
  due ingressi non si toccano mai.
- **Spazio:** nei temporanei fino a due volte il video, più 2 GiB. **Tempo:** un
  episodio di mezz'ora in 4K ha richiesto circa 4 minuti.
- **dovi_tool** almeno 2.3.4: è nell'immagine Docker, da sorgente si installa a
  parte ([Installazione](installation.md#requisiti)). `analyze` e `merge` non
  lo cercano.

Il Dolby Vision profilo 7 dei dischi non si converte ancora
([studio](../STUDIO-DOLBY-VISION.md)).

## Analisi confermata (`--expect`)

`merge --expect <report>` esegue esattamente il piano approvato con `analyze`
(studio §10). Il report deve essere della stessa versione del formato e di una
coppia idonea, altrimenti `BAD_ARGUMENTS`. Poi, appena ogni pezzo si conosce:

1. **impronte** (dimensione, data di modifica, hash del primo e dell'ultimo
   MiB) dei due ingressi uguali a quelle del report, in qualsiasi ordine e
   senza guardare i percorsi, e gli stessi `--credits-start` (dalla 0.35.0),
   `--common-start` e `--common-end` (dalla 0.36.0); prima di misurare;
2. **ruoli** e **S** definitivo uguali, dopo l'analisi;
3. **piano** uguale, dopo le scelte: stesse scelte necessarie (salvo una in
   sospeso nel report che il valore dato ora a un'altra in sospeso rende
   inutile: con code diverse e `--edge-mismatch drop`, `--tail`), una scelta
   decisa nel report con lo stesso valore, ogni valore che nel report non era
   in sospeso uguale, e quello che lo era uguale all'effetto, nel report, del
   valore scelto ora.

Ogni differenza è `INPUT_CHANGED`; il report le elenca tutte (`expect`).
Versione di Dyadrr e taratura non si confrontano.

Con `--expect-scope inputs` (dalla 0.38.0) si confrontano solo le impronte
del punto 1, senza `--credits-start`, `--common-start` e `--common-end`:
segni a mano, ruoli, S e piano vengono dall'analisi che il merge fa comunque.
Serve a chi ha cambiato i segni dopo l'analisi confermata e lascia decidere
al merge, che rifiuta come `analyze` (TehMaat/dyadrr#89). Il default è `all`,
tutto come sopra. Senza `--expect` è `BAD_ARGUMENTS`; il report lo scrive in
`arguments.expectScope` e in `expect.scope`.

Con `--donor-tracks` o `--reference-tracks` (dalla 0.41.0,
[sopra](#tracce-scelte-una-per-una)) il punto 3 confronta sempre film,
materiale in comune e scelte decise che servono ancora. Con `--donor-tracks`
non confronta inizio, fine, tracce e sottotitoli italiani, né se `--italian`,
`--tail` e `--edge-mismatch` servono; con `--reference-tracks` non confronta
`--reference-italian-subs` e i PGS tenuti.

## Annullamento

SIGINT, SIGTERM o SIGHUP fermano ogni comando: mkvmerge, ffmpeg, ffprobe e gli altri programmi
ricevono SIGTERM, la cartella di lavoro si elimina, il file finale non si
consegna, il report dice `cancelled` (`CANCELLED`) e si esce con 50. Un
secondo segnale fa uscire subito con 50, senza pulizia né report (gli avanzi
si eliminano al merge successivo). Un segnale dopo la consegna del file arriva
tardi: il report dice `eligible`. Nel container i segnali arrivano attraverso
l'init dell'immagine e il runner ([Container](container.md#un-lavoro)).

## Uscita

- **stdout:** solo il percorso del report (o l'uso e la versione con
  `--help` e `--version`).
- **stderr:** con `--progress json`, una riga JSON per evento, nient'altro;
  senza, la domanda delle scelte e alla fine una riga leggibile con la
  decisione e il motivo. Dalla 0.39.0 sotto, rientrati, il riepilogo di una
  coppia idonea o la spiegazione del motivo con il consiglio (dopo `->`), poi
  la spiegazione di ogni avviso, in inglese ([Codici](codes.md#spiegazioni)):

  ```text
  dyadrr: refused: CHECKPOINT_CONTRADICTION: 3 checkpoint(s) match at another offset, …
    Between 1:02:10 and 1:04:30 the Italian file has 1 min more: from there the same frame comes 1 min later in it. Probably another edition (a longer or added scene).
    -> Look for the same edition of the film as the better video.
  ```
- **Codice di uscita:** vedi [Codici](codes.md#codici-di-uscita). Chi
  chiama decide solo dal campo `decision` del report.
