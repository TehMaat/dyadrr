# Taratura

[English](../en/calibration.md)

Le soglie che decidono se una coppia è idonea (studio §9). Se si potessero
cambiare a ogni esecuzione sarebbero di fatto un'opzione "forza comunque": per
questo **non esiste un'opzione né una variabile d'ambiente per cambiarle**.

- **Valori:** nel file versionato [`src/calibration.json`](../../src/calibration.json),
  che ha un proprio numero di `version`. Si cambiano solo con una PR.
- **Limiti:** nel codice, in `src/calibration.ts` (`CALIBRATION_LIMITS`), e non
  superano mai le regole fisse di §9.1 (tolleranza per punto ≤ 30 ms,
  spostamento massimo ≤ 300 s). Un valore fuori dai limiti, mancante o
  sconosciuto è `BAD_ARGUMENTS`.
- **Report:** registra sempre la versione della taratura, tutti i valori usati
  e quali sono provvisori.
- **Provvisori:** valori fissati prima della taratura sulle coppie reali
  (studio §15, fase 1, punto 3). La decisione 12 (studio §17, 0.22) li ha
  lasciati come sono, ancora provvisori: si rivedono in fase 2, uno alla
  volta. Gli altri sono i valori iniziali dello studio. Le coppie reali si
  misurano con `dyadrr-pairs`, che riassume i margini di ogni soglia
  provvisoria ([Coppie](pairs.md)); il riassunto della fase 1 è in
  [fase1/summary.md](../fase1/summary.md).
- **Versione 5 (Dyadrr 0.21.0, decisioni 3 e 5 della fase 2):** `ABRUPT_START`
  da −40 a −25 dBFS e la tolleranza nuova del trasferimento tra formati
  diversi, 40 ms. Cambiano solo avvisi: per `dyadrr-pairs` un report della
  taratura 4 resta valido, con la differenza ([Coppie](pairs.md#report-importati)).
- **Versione 6 (Dyadrr 0.28.0, #59):** i valori del controllo del video
  (`video…`, studio §4.10), tutti provvisori. Contano solo con
  `--video-check` ([CLI](cli.md#controllo-del-video)): per `dyadrr-pairs` un
  report della taratura 5 resta valido.
- **Versione 7 (Dyadrr 0.29.0, #32):** `weakPeakNccMin`, la somiglianza minima
  di un picco netto proprio a S che rende il punto non conclusivo invece che
  senza corrispondenza (studio §4.5), provvisorio a 0,2. Per `dyadrr-pairs` un
  report della taratura 6 con un punto senza corrispondenza è superato.
- **Versione 8 (Dyadrr 0.32.0):** escono `videoWindowCount` e
  `videoMinWindows`: le finestre del video seguono i tratti dell'audio.
- **Versione 9 (Dyadrr 0.33.0, #69):** i valori dei titoli di coda (`credits…`,
  studio §4.11) e del controllo del finale (`endingToleranceMs`, studio §9.7),
  tutti provvisori. Per `dyadrr-pairs` un report di prima è superato: la
  0.33.0 misura i titoli e cambia la copertura ([Coppie](pairs.md)).
- **Versione 10 (Dyadrr 0.37.0, #87):** `creditsImageNccMin` e
  `creditsImageMargin`, le soglie delle immagini nella verifica dei titoli
  (studio §4.6), provvisori. Servono solo quando la musica non è conclusiva:
  da soli non rendono superato un report della taratura 9 (lo fa la 0.37.0
  dell'analisi, [Coppie](pairs.md)).
- **Versione 11 (Dyadrr 0.39.0, #91):** `lipSyncUnnoticedMs`,
  `lipSyncNoticedMs` e `sceneJumpMs`, le soglie delle spiegazioni
  ([Codici](codes.md#spiegazioni), studio §12.1). Cambiano solo le parole
  delle spiegazioni, mai la decisione: per `dyadrr-pairs` nessun report è
  superato.
- **Versione 12 (Dyadrr 0.42.0, #103):** i valori `dovi…` del comando
  [`dovi`](cli.md#dolby-vision-da-un-altro-file). L'analisi non li legge: per
  `dyadrr-pairs` nessun report è superato. Vengono dalle coppie sintetiche e
  da una sola coppia vera, quindi sono tutti provvisori.

## Parametri

Il test `test/docs.test.ts` controlla che questa tabella corrisponda al file di
taratura e ai limiti del codice.

| Parametro | Chiave | Valore | Limiti | Provvisorio | Studio |
|---|---|---|---|---|---|
| Tolleranza per punto (ms) | `toleranceMs` | `10` | `1` – `30` | no | §9.1, §9.2 |
| Spostamento massimo S_max (ms) | `maxOffsetMs` | `180000` | `1000` – `300000` | no | §4.4, §9.1 |
| Margine dell'intervallo di ricerca, ±(S_max + margine) (ms) | `searchMarginMs` | `60000` | `1000` – `120000` | no | §4.4 |
| θ_ncc: somiglianza minima del picco | `nccMin` | `0.5` | `0.2` – `0.99` | sì | §4.4 |
| θ_rapporto: unicità minima del picco | `peakRatioMin` | `1.5` | `1.05` – `10` | sì | §4.4 |
| θ_debole: somiglianza minima di un picco netto a S per un punto non conclusivo, mai sopra θ_ncc | `weakPeakNccMin` | `0.2` | `0.05` – `0.5` | sì | §4.5, §9.6 |
| Zona di esclusione intorno al picco, per lato (ms) | `exclusionZoneMs` | `25` | `5` – `250` | no | §4.4 |
| Fascia di `MEASURE_MIX_DIFFERS` sopra θ_ncc | `measureMixDiffersBand` | `0.1` | `0` – `0.5` | sì | §4.4 |
| Lunghezza delle ancore (ms) | `anchorWindowMs` | `30000` | `10000` – `120000` | no | §4.4 |
| Lunghezza delle finestre di punti di conferma, confini e trasferimento (ms) | `checkpointWindowMs` | `10000` | `2000` – `60000` | sì | §4.5–4.7 |
| Punti di conferma previsti | `checkpointCount` | `30` | `10` – `100` | no | §4.5 |
| Punti di conferma al massimo, con quelli aggiunti | `maxCheckpointCount` | `60` | `10` – `200` | no | §4.5 |
| E_min: soglia di silenzio (dBFS) | `silenceDbfs` | `-50` | `-90` – `-20` | sì | §4.5 |
| Punti coerenti minimi | `minConsistentCheckpoints` | `20` | `10` – `60` | no | §9.3 |
| Buco massimo tra punti coerenti (ms) | `maxCheckpointGapMs` | `900000` | `60000` – `1800000` | no | §9.3 |
| Frazione iniziale e finale con un punto coerente | `edgeFraction` | `0.1` | `0.02` – `0.25` | no | §9.3 |
| Copertura minima | `minCoverage` | `0.9` | `0.5` – `1` | no | §4.6, §9.3 |
| Soglia di `MANY_INCONCLUSIVE` | `manyInconclusiveFraction` | `0.1` | `0.01` – `0.5` | no | §9.3 |
| Buco senza italiano all'inizio o alla fine oltre cui scatta `LONG_GAP_WITHOUT_ITALIAN` (ms) | `longGapWithoutItalianMs` | `600000` | `60000` – `1800000` | sì | §5 |
| Tolleranza del controllo di trasferimento tra tracce di formati diversi (ms) | `transferCrossFormatToleranceMs` | `40` | `10` – `100` | sì | §4.7, §9.5 |
| Livello dopo il taglio iniziale oltre cui scatta `ABRUPT_START` (dBFS) | `abruptStartDbfs` | `-25` | `-70` – `-10` | sì | §5 |
| Forced: meno di questa frazione dei blocchi della traccia più grande della stessa lingua | `forcedSubsFraction` | `0.15` | `0.01` – `0.5` | sì | §7 |
| Margine di bitrate per `VIDEO_QUALITY_UNCERTAIN` | `bitrateMargin` | `0.2` | `0.05` – `1` | no | §3.2 |
| Differenza relativa massima tra i framerate | `fpsRelativeTolerance` | `0.0001` | `0.000001` – `0.0005` | no | §9.2 |
| Tolleranza del controllo di integrità (ms) | `integrityToleranceMs` | `1000` | `50` – `5000` | sì | §4.8 |
| Soglia di scena del controllo del video | `videoSceneThreshold` | `0.12` | `0.02` – `0.5` | sì | §4.10 |
| Lunghezza delle finestre del video (ms) | `videoWindowMs` | `60000` | `10000` – `300000` | sì | §4.10 |
| Tagli accoppiati minimi in una finestra valida | `videoMinCuts` | `3` | `2` – `20` | sì | §4.10 |
| Buco massimo senza una finestra valida (ms) | `videoMaxGapMs` | `1800000` | `300000` – `3600000` | sì | §4.10 |
| Fascia delle tracce di misura intorno allo spostamento del video (ms) | `videoAudioBandMs` | `200` | `50` – `1000` | sì | §4.10, §9.6 |
| Finestra di `INPUT_BUSY` (ms) | `inputBusyMs` | `30000` | `5000` – `600000` | no | §10 |
| Accordo tra i segnali dei titoli di coda: tutti entro questa distanza (ms) | `creditsAgreementMs` | `60000` | `10000` – `300000` | sì | §4.11 |
| Durata massima dei titoli di coda (ms) | `creditsMaxMs` | `900000` | `300000` – `1800000` | sì | §4.11 |
| Durata massima dei titoli di coda, in frazione del film (vale la minore) | `creditsMaxFraction` | `0.15` | `0.05` – `0.3` | sì | §4.11 |
| Dialogo: il centrale non più basso di così rispetto a L+R (dB) | `creditsCenterDb` | `-10` | `-30` – `0` | sì | §4.11 |
| Fotogramma scuro dei titoli: luminosità media fino a (0–255) | `creditsDarkLuma` | `40` | `16` – `100` | sì | §4.11 |
| Soglia di scena di un taglio nei titoli di coda | `creditsSceneThreshold` | `0.3` | `0.05` – `0.9` | sì | §4.11 |
| Tagli al minuto al massimo nei titoli di coda | `creditsMaxCutsPerMin` | `2` | `0` – `20` | sì | §4.11 |
| Film senza italiano prima dei titoli oltre cui scatta `ENDING_WITHOUT_ITALIAN` (ms) | `endingToleranceMs` | `60000` | `0` – `600000` | sì | §9.7 |
| Verifica dei titoli con le immagini: somiglianza minima del picco | `creditsImageNccMin` | `0.6` | `0.3` – `0.99` | sì | §4.6 |
| Verifica dei titoli con le immagini: calo minimo della somiglianza ad almeno 1 s dal picco | `creditsImageMargin` | `0.1` | `0.01` – `0.5` | sì | §4.6 |
| Spiegazioni: uno sfasamento tra voce e labbra sotto questo non si nota (ms) | `lipSyncUnnoticedMs` | `40` | `10` – `200` | no | §12.1 |
| Spiegazioni: uno sfasamento tra voce e labbra da qui in su si nota; in mezzo lo nota chi guarda le labbra (ms) | `lipSyncNoticedMs` | `90` | `20` – `500` | no | §12.1 |
| Spiegazioni: un salto dello spostamento da qui in su è una scena in più o in meno, sotto è uno scivolamento (ms) | `sceneJumpMs` | `1000` | `200` – `10000` | no | §12.1 |
| Dolby Vision (`dovi`): finestre del video lette per l'allineamento, lunghe `videoWindowMs` | `doviWindows` | `8` | `2` – `30` | sì | [DV](../STUDIO-DOLBY-VISION.md) §5.1 |
| Dolby Vision: finestre che devono dare uno spostamento sicuro | `doviMinWindows` | `4` | `1` – `30` | sì | [DV](../STUDIO-DOLBY-VISION.md) §5.1 |
| Dolby Vision: una finestra è sicura se i tagli che corrispondono sono almeno così tante volte quelli al secondo spostamento | `doviMatchRatioMin` | `2` | `1.2` – `10` | sì | [DV](../STUDIO-DOLBY-VISION.md) §5.1 |
| Dolby Vision: differenza massima tra i due file all'inizio e alla fine (ms) | `doviMaxEdgeMs` | `30000` | `0` – `120000` | sì | [DV](../STUDIO-DOLBY-VISION.md) §5.1 |
| Dolby Vision: bande nere uguali se differiscono al più di questa frazione del lato, e comunque di 4 pixel | `doviBarsFraction` | `0.01` | `0.001` – `0.05` | sì | [DV](../STUDIO-DOLBY-VISION.md) §5.2 |
| Dolby Vision: scarto mediano tra la luminosità dichiarata e quella misurata oltre cui avvisa (unità PQ su 4095) | `doviLumaMaxDifference` | `150` | `20` – `1000` | sì | [DV](../STUDIO-DOLBY-VISION.md) §5.3 |
| Dolby Vision: correlazione tra le due sotto cui avvisa | `doviLumaMinCorrelation` | `0.5` | `0` – `0.99` | sì | [DV](../STUDIO-DOLBY-VISION.md) §5.3 |

`minConsistentCheckpoints`, `checkpointCount`, `maxCheckpointCount`,
`videoMinCuts`, `doviWindows` e `doviMinWindows` devono essere interi. Il massimo di `fpsRelativeTolerance` resta sotto 0,001, la
differenza tra 24 e 23,976.

Alcuni limiti legano due parametri, e un file che non li rispetta è
`BAD_ARGUMENTS`:
- `maxCheckpointCount` non sotto `checkpointCount`;
- `minConsistentCheckpoints` non sopra `maxCheckpointCount`: nessuna coppia
  potrebbe passare;
- `weakPeakNccMin` non sopra `nccMin`;
- `lipSyncUnnoticedMs` sotto `lipSyncNoticedMs`;
- `doviMinWindows` non sopra `doviWindows`.

Il massimo di `forcedSubsFraction` resta sotto la metà: una traccia con metà
dei blocchi della più grande non è "solo forzati". `longGapWithoutItalianMs`
va tarato insieme a `minCoverage`: con una copertura minima alta, la coppia si
rifiuta prima che un buco così lungo possa esserci (studio §5).

## Costanti del metodo

Il pre-roll della lettura delle finestre (2 s), la soglia dei buchi nei
timestamp (2 ms) e quella della finestra troppo corta (90% dei campioni
attesi) **non** sono parametri di taratura: non decidono se una coppia è
idonea ma se la lettura è corretta, e stanno nel codice (`src/audio.ts`) come
costanti del metodo (studio §4.3).

Lo stesso vale per le costanti della correlazione, in `src/measure.ts` (studio
§4.4–4.7, §9.2): dicono dove e come cercare, non quando una coppia è idonea.
Lo stesso per quelle del controllo del video, in `src/video.ts` (studio
§4.10): il quadro si riduce a 320 px prima del punteggio di scena, la
finestra del donatore è più larga di 1 s per lato dello spostamento
dell'ancora, la sua lettura parte 2 s prima (il seek cade su un fotogramma
chiave), e due tagli si accoppiano entro mezzo fotogramma.

| Costante | Valore |
|---|---|
| Posizioni delle ancore | 15%, 25%, 35%, 50% della durata del video di riferimento |
| Ricerca vicina a S (punti, confini, trasferimento) | ±1 s |
| Rifinitura NCC intorno al picco della correlazione sbiancata | ±2 ms |
| Banda della correlazione sbiancata | 20 Hz – 3 kHz |
| Spostamento di una finestra muta sul contenuto | fino a 60 s, a passi di 250 ms, dentro l'intervallo del punto |
| Margine del contenuto per i punti di conferma (`CONTENT_MARGIN_DB`, dalla 0.22.0) | il tratto più vicino almeno 10 dB sopra E_min; se non c'è, il più vicino sopra E_min. Non per i confini |
| Finestre brevi e precisione della ricerca dei confini | 2 s; 1 s; al massimo 50 prove per confine |
| Ricerche oltre i confini | fino a 3 per lato |
| Punti del controllo di trasferimento | 5 |
| Parità tra due coppie di tracce | somiglianze entro 0,02 |
| Rapporti della diagnosi di velocità | 1,001, 25/24, 25/23,976, nei due versi |

Anche il piano di inizio e fine ha le sue costanti del metodo, in `src/plan.ts`
(studio §5):

| Costante | Valore |
|---|---|
| Intro e code diverse ed eccesso in coda più corti di così non contano (la precisione dei confini) | 1 s |
| Tratto dopo il taglio iniziale su cui si misura il livello, il più alto tra centrale e L+R | 250 ms |

E la costruzione, in `src/build.ts` (studio §6.5, §7, §13):

| Costante | Valore |
|---|---|
| Margine di spazio libero, oltre al riferimento e alle tracce italiane due volte | 2 GiB |
| Ricerca del punto di sincronizzazione TrueHD dopo un taglio | 1 s |
| Tratto prima di un taglio in cui si cerca un sottotitolo a schermo | 30 s |

E le verifiche dopo il merge, in `src/verify.ts` (studio §9.5): quanto l'inizio
e la fine di una traccia audio italiana possono scostarsi da quelli previsti,
"entro un pacchetto" del codec. Il controllo di trasferimento sul file finale
usa invece i parametri di quello nel donatore (`checkpointWindowMs`,
`nccMin`, `peakRatioMin`, `toleranceMs`, e `transferCrossFormatToleranceMs`
tra formati diversi).

| Costante | Valore |
|---|---|
| AC-3, E-AC-3 | 32 ms |
| DTS, anche HD e X | 11 ms |
| TrueHD (alla fine mkvmerge divide solo sui punti di sincronizzazione) | 107 ms |
| FLAC | 96 ms |
| Altri codec | 100 ms |
| Arrotondamento dei timestamp, in più su ogni confronto di tempi | 1 ms |
| Durata del file finale, oltre all'arrotondamento | un fotogramma del video |

I titoli di coda hanno le loro costanti del metodo, in `src/credits.ts`
(studio §4.11): dicono dove leggere, non quando una coppia è idonea.

| Costante | Valore |
|---|---|
| Campioni dell'audio nella finestra dei titoli | 2 s ogni 15 s |
| Dialogo: campioni di fila; campioni non di dialogo dopo l'ultimo dialogo, almeno | 2; 2 |
| Video letto intorno agli istanti proposti dagli altri segnali | ±2 min (tutta la finestra se nessuno ne propone); tutto scuro: 4 min più indietro alla volta, fino all'inizio della finestra |
| Larghezza del quadro per luminosità e punteggio di scena | 160 px, solo i fotogrammi chiave |
| Tratto chiaro prima dei titoli: fotogrammi chiave di fila | 2 |
| Titoli: almeno così lunghi nel tratto letto, scuri almeno per questa frazione | 30 s; 90% |
| Prove tra il tratto letto e la fine del film | 3, di 20 s |

La verifica dei titoli (dalla 0.37.0), in `src/credits-check.ts` (studio §4.6):

| Costante | Valore |
|---|---|
| Musica: finestre su L+R, lunghe come i punti di conferma | una al minuto, al più 15; almeno 2 in comune (o tutte, se sono meno) |
| Immagini, solo se la musica non è conclusiva: prove | 3 s di fotogrammi ogni 2 minuti, al più 6 |
| Immagini: ricerca nel donatore intorno a S | ±2,5 s |
| Immagini: quadro | 256×144, in grigi, tutti i fotogrammi |
| Immagini: prova uniforme (nero), che si salta | deviazione dei grigi sotto 3 su 255 |
| Immagini: larghezza del picco; distanza del calo | entro 0,02 dal massimo; almeno 1 s |

## Come si cambia un valore

1. Si modifica `src/calibration.json` e si alza il suo `version`. Per una
   soglia provvisoria, la PR porta il `summary.md` delle coppie reali
   ([Coppie](pairs.md)). La versione nuova va in `CALIBRATION_CHANGES`
   (`src/pairs.ts`), con quello che cambia e quando rende superato un report
   di prima: senza, `dyadrr-pairs` considera superati tutti i report della
   taratura precedente.
2. Si aggiorna la tabella dei [parametri](#parametri) (il test lo controlla).
3. Se cambia un limite, o un valore smette di essere provvisorio dopo la
   taratura, si aggiorna anche lo studio (§9.2), con una voce nella cronologia.
