# Report

[English](../en/report.md)

Il report è il contratto di Dyadrr (studio §11): un file JSON per ogni
`analyze`, `merge` o `dovi`. Chi chiama decide **solo** dal campo `decision`; un
report mancante o illeggibile, o un codice di uscita non documentato, è un
errore. Il tipo è `Report` in `src/report.ts`.

Nel container, se un lavoro non arriva alla riga di comando o Dyadrr finisce
senza report, il report lo scrive il runner: la stessa forma, con solo esito
e motivo (e `mode` e `arguments.files` se il job li dice), il resto `null` o
vuoto ([Container](container.md#un-lavoro)).

## Versione del formato

Versione del formato: **1** (`format`, `REPORT_FORMAT` in `src/report.ts`).

È separata dalla versione di Dyadrr e si alza solo con una modifica
incompatibile: un campo tolto o cambiato di significato. Un campo o un evento
nuovo non la alza: chi legge ignora quello che non conosce. Vale anche per le
righe di `--progress json`. `merge --expect` accetta solo report della stessa
versione.

## Campi

Il test `test/docs.test.ts` controlla che questa tabella elenchi i campi del
report, nell'ordine in cui si scrivono.

| Campo | Contenuto |
|---|---|
| `format` | Versione del formato, un intero |
| `dyadrr` | Versione di Dyadrr |
| `mode` | `analyze`, `merge`, `dovi` (dalla 0.42.0), oppure `null` se il comando non si riconosce |
| `startedAt` | Inizio, ISO 8601 in UTC |
| `finishedAt` | Fine, ISO 8601 in UTC |
| `durationMs` | Durata, in ms |
| `tools` | Versioni di mkvmerge, ffprobe e ffmpeg, e con `dovi` di dovi_tool (`dovi_tool`); `null` se non lette |
| `arguments` | File come passati, `output`, `report` (il percorso scritto: accanto a `--report` se un annullamento o un errore non sostituiscono un report finito, [CLI](cli.md#report)), `originalLanguage`, `tempDir`, `expect` (percorsi assoluti), `expectScope` (`all` o `inputs` con `--expect`, `null` senza, dalla 0.38.0), `progress`, `videoCheck` (`value` `off`, `diagnose` o `merge`, `origin` `option`, `env` o `default`, dalla 0.28.0), `creditsStartMs` (`--credits-start` in ms, `null` se non indicato, dalla 0.35.0), `commonStartMs` e `commonEndMs` (`--common-start` e `--common-end` in ms, `null` se non indicati, dalla 0.36.0), `donorTracks` e `referenceTracks` (gli ID di `--donor-tracks` e `--reference-tracks`, `[]` per `none`, `null` se non indicati, dalla 0.41.0), scelte da opzione e da variabile d'ambiente (`choices`, con l'origine) |
| `calibration` | Taratura usata: versione, tutti i valori, quali sono provvisori ([Taratura](calibration.md)) |
| `decision` | `eligible`, `refused`, `error`, `cancelled`. Un merge o un `dovi` completato e verificato è `eligible` |
| `reasons` | `{ code, message, explanation }`: un solo motivo per un rifiuto, un errore o un annullamento (`CANCELLED`), nessuno per `eligible` ([Codici](codes.md)). Dalla 0.39.0 `explanation` dice che cosa significa per il film, con un consiglio (`kind`, `text`, `facts`, `advice`, [Codici](codes.md#spiegazioni)); `null` per un errore o un annullamento |
| `summary` | Dalla 0.39.0, il riepilogo di una coppia idonea, nella forma di `explanation` (`same-cut` o `same-picture`; per `dovi`, `dolby-vision`; [Codici](codes.md#spiegazioni)); `null` altrimenti |
| `inputs` | I due file nell'ordine in cui sono passati: percorso, impronta, durata, `startTimeMs`, integrità, video (codec, risoluzione, framerate, HDR, profilo Dolby Vision, bitrate), ogni traccia (ID di mkvmerge, tipo, lingua, codec e profilo, canali, nome, flag, compressione, primo e ultimo timestamp, tag statistici), italiano sì o no; `null` per un file non letto |
| `roles` | `reference` e `donor` (indici in `inputs`), `reason`, controllo del video (`video`), lingua originale e lingua di misura (`measureLanguage`), coppie di tracce provate con la confidenza (`pairs`); `null` se i ruoli non si sono decisi |
| `measurement` | Lingua e coppia scelta, ancore con l'esito (`accepted`, `agrees`, `shifted`, `disagrees`, `ambiguous`, `no-match`), `speedRatio`, `offset` (S dell'ancora, mediana, definitivo, dispersione; `source` `audio`, oppure `video` quando S viene dal video, dalla 0.28.0), `drift`, `contradiction`, `checkpoints` (posizione richiesta e reale, energia, spostamento, scarto, NCC, rapporto, esito `consistent`, `shifted`, `inconclusive`, `contradictory` o `unmatched`, aggiunto; `shifted` dalla 0.18.0 per gli scarti sotto il fotogramma; i picchi misurati prima della decisione, `local` della ricerca vicina e `wide` su tutto l'intervallo, `{ offsetMs, ncc, ratio }` o `null`, per la taratura: [Coppie](pairs.md); dalla 0.24.0 la seconda prova di un punto senza corrispondenza sulla coppia di misura: `alternates`, le altre coppie riprovate con il loro spostamento sull'ancora (`anchorOffsetMs`) e il picco (`match`), vuoto se non è servita, e `alternatePair`, la coppia che ha deciso il punto, `null` se ha deciso la coppia di misura; con una coppia della seconda prova spostamento e scarto sono sulla scala della coppia di misura), `commonMaterial` (confini, `continuesElsewhere` con i lati in cui il film continua a un altro spostamento vicino al bordo, dalla 0.20.0; dalla 0.30.0 `extended`, i lati in cui le ricerche oltre il confine lo hanno spostato fin dove il film è ancora a S, e `silentBeyond`, i lati in cui oltre il confine il riferimento è muto e l'italiano si taglia al confine senza chiedere; tratto verificato, copertura; dalla 0.33.0 `creditsExcluded`, se la copertura è sul film senza i titoli di coda; dalla 0.36.0 `given`, i confini dati con `--common-start` e `--common-end` (`null` se non dati), `manual`, i lati in cui valgono (lì l'italiano si taglia senza chiedere), e `measuredStartMs`, `measuredEndMs`, i confini senza le opzioni, [CLI](cli.md#confini-del-materiale-in-comune); dalla 0.37.0 `extendedByHand`, i lati in cui un confine dato oltre quello misurato lo allarga, e `creditsVerified`, se la verifica dei titoli li ha confermati), `edgeProbes`, `transfer` (traccia usata, italiano, `sameFormat` se hanno lo stesso formato, dalla 0.21.0, spostamento, picchi sicuri, punti; `candidates`, ogni traccia della lingua di misura provata con il suo spostamento e i suoi picchi sicuri), `video` (dalla 0.28.0, con `--video-check`: `mode`, `result` `constant`, `changes` o `insufficient`, `offsetMs` e `frames` se costante, `medianMs`, `windows` con posizione, durata, tagli di ogni file, tagli accoppiati e spostamento; dalla 0.32.0 `stretches`, i tratti dell'audio a uno spostamento (`startMs` e `endMs` del primo e dell'ultimo punto, `audioOffsetMs`, `null` per i punti senza corrispondenza, `points`; dalla 0.40.0 `blocking`, se il tratto ha punti contraddittori o senza corrispondenza, i soli che hanno bisogno di una finestra valida), e in ogni finestra `stretch`, l'indice del suo tratto, `null` per le finestre del buco massimo e oltre i confini; dalla 0.31.0 `edges`, le finestre lette oltre i confini del materiale in comune con `merge` e il video costante, con il lato (`side`) e l'esito (`verdict`: `common`, `elsewhere`, `insufficient`), vuoto se non lette; `null` se il video non si è letto, [CLI](cli.md#controllo-del-video)), `credits` (dalla 0.33.0, i titoli di coda del riferimento, studio §4.11: `filmStartMs` e `filmEndMs`, `windowStartMs`, dove si cercano; `signals`, l'istante di `subtitles`, `chapters`, `audio` e `video`, `null` se il segnale manca; `subtitles`, la fine dell'ultimo evento di ogni traccia letta (`file`, `trackId`, `endMs`; dalla 0.34.0 `source`, `index` dall'indice del MKV o `blocks` dalle intestazioni dei blocchi, per una traccia che l'indice non ha, come nei rip di MakeMKV); `lastChapterMs`; `audio`, la traccia e i campioni (`positionMs`, `centerDbfs`, `leftRightDbfs`); `video`, i tratti letti (`kind` `stretch` o `probe`, `frames`, `darkFraction`, `cuts`); `agreeing`, i segnali che concordano; `startMs`, l'inizio accettato, `null` se non riconosciuti, con il motivo in `reason`; dalla 0.35.0 `origin`, `measured`, o `option` quando `startMs` viene da `--credits-start`, e `measuredStartMs`, l'inizio su cui concordano i segnali, `null` se non riconoscono i titoli; con l'opzione `reason` dice comunque perché i segnali non li riconoscono (dalla 0.34.0, senza il segnale del video, dopo `no video signal:` la condizione che manca); `bytesRead`; `ending`, il controllo del finale, studio §9.7: `creditsStartMs`, `italianEndMs`, `missingMs`, `result` `pass`, `fail`, `pending` o `not-recognized`, e con la fine in sospeso `refusedValues`, i valori della scelta che lascerebbero il finale senza italiano), `creditsCheck` (dalla 0.37.0, la verifica dei titoli dal confine finale alla fine del film, studio §4.6: `fromMs`, `toMs`, `offsetMs` e `bandMs`; `audio`, con `verdict` `confirmed`, `contradicted` o `inconclusive`, `reachedMs`, fin dove sono arrivate le prove in comune, e `probes`, ognuna con `positionMs`, `durationMs`, `energyDbfs`, `match` e `result` `common`, `elsewhere`, `inconclusive` o `silent`; `image`, le prove delle immagini, solo se la musica non è conclusiva, `null` altrimenti, con `referenceFrames`, `donorFrames`, `offsetMs`, `ncc`, `nccAway`, `peakFromMs`, `peakToMs` e `result`, anche `blank` per un tratto uniforme; `verdict` e `endMs`, la fine del materiale in comune che ne viene; `null` se non fatta), `bytesRead`; `null` se un controllo strutturale ha già deciso o se l'analisi si è interrotta |
| `checks` | Tutti i controlli della decisione: nome, esito (`pass`, `fail`, `skipped`), bloccante o no, codice, valore misurato, soglia |
| `choices` | Tutte le scelte: necessaria o no, stato (`decided`, `pending`, `ignored`, `not-needed`), valore e origine (`option`, `env`, `prompt`; dalla 0.41.0 `default`, il valore prudente di una scelta nata solo da `--donor-tracks`), effetto di ogni valore per quelle necessarie; `null` senza piano |
| `plan` | Il piano di inizio e fine (studio §5): S, film, materiale in comune, inizio e fine (caso, quantità, intro o coda diversa, taglio, buco, livello al taglio, eccesso), intervallo dell'italiano, tracce audio con ruolo e motivo, sottotitoli presi e forced (`pgs` e, dalla 0.16.0, `text` per SubRip, SSA/ASS e WebVTT: un campo nuovo che non alza la versione del formato), PGS italiani del riferimento, scelte in sospeso (`pending`); `null` per una coppia non idonea. Dalla 0.41.0 `selection`, `null` senza `--donor-tracks` e `--reference-tracks` ([CLI](cli.md#tracce-scelte-una-per-una)): gli elenchi `donor` e `reference` (`null` quello non dato), `audio` e `subtitles`, le tracce non italiane prese dal donatore (`id`, `language`, `name`, `startMs`, `endMs`, tagli in `cutStartMs` e `cutEndMs`, fine prima del taglio in `sourceEndMs`; per i sottotitoli `pgs` e `text`), e `referenceDropped`, gli ID tolti dal riferimento |
| `expect` | Con `--expect`: `path`, `scope` (`all` o `inputs`, dalla 0.38.0), `result` (`pass`, `fail`) e `differences`; altrimenti `null` |
| `output` | Nel merge, da quando la costruzione è finita: `path`, `delivered` (il file finale c'è), `sizeBytes`, `durationMs`, `build` (tagli, tracce finali in ordine, sottotitoli persi ai tagli, spazio, comandi eseguiti con codice di uscita, avvisi ed errori, il file finale che c'era già da sostituire in `replace` e se è stato cancellato in `replaced`) `verification` (esito di ogni verifica, inizio e fine dell'italiano e, con `--donor-tracks`, dell'audio in più in `italian`, durata, trasferimento con le tracce del riferimento provate in `candidates`) e `inputs` (`value` `keep` o `delete`, `origin` `option`, `env`, `prompt` o `default`, i percorsi cancellati in `deleted`; `null` se il file non è consegnato); dopo `VERIFY_FAILED` c'è tutto e `delivered` è falso. Con `dovi` c'è solo a file consegnato, con `build`, `verification` e `inputs` a `null`: il resto è in `dovi`. Altrimenti `null` |
| `dovi` | Solo con il comando `dovi`, dalla 0.42.0; `null` altrimenti. Si riempie man mano, `null` è quello a cui non si è arrivati: `source` (il Dolby Vision del secondo file: `profile`, `frames`, `cmVersion` `2.9` o `4.0`, `levels`), `videoFrames`, `offsetFrames` (fotogrammi del video prima del primo del secondo file; negativo se ne ha in meno), `windows` (le finestre del video: `startMs`, `endMs`, `cuts`, tagli che corrispondono in `matched` e al secondo spostamento in `secondBest`, `offsetFrames`, `valid`, `bars`), `added` e `removed` (`start` e `end`: fotogrammi a cui il Dolby Vision si è aggiunto, e metadati tolti), `bars` (in pixel: `video` misurate, `source` dell'altro file con `sourceFrom` `level5` o `picture`, `vary`), `luminance` (misurata meno dichiarata, in unità PQ su 4095: `scenes`, `meanDifference`, `spread`, `correlation`, `maxDifference`), `tracksLeftOut` (`id`, `type`, `codec`, `language`, `name`), `space`, `commands` (con il codice di uscita) e `checks` (le verifiche finali: `name`, `result`, `details`) |
| `warnings` | Tutti gli avvisi in un solo elenco: `{ code, message, value?, explanation, source }`, con `source` la fase che l'ha dato (`analysis`, `plan`, `build`, `verify`, `inputs`, `dovi`); dalla 0.39.0 `explanation`, come per `reasons` |

**Valori:** in inglese, come i codici. Tempi in millisecondi sulla linea del
tempo del riferimento, interi salvo dove serve il decimale. Tracce con gli ID
di mkvmerge -J. L'energia di un tratto tutto a zero (−∞) si scrive `null`.

I sottotitoli persi ai tagli non si conoscono in `analyze`: si leggono dal
donatore nella costruzione (`output.build.droppedSubtitles`).

## Avanzamento

Con `--progress json`, su stderr una riga JSON per evento, con `event`,
`phase` ed `elapsedMs` (ms dall'avvio). Su stderr non c'è nient'altro.

| Evento | Campi | Quando |
|---|---|---|
| `phase` | `phase` | All'inizio di ogni fase |
| `progress` | `phase`, `done`, `total` (`null` se non si sa prima); `outcomes` nei punti di conferma | Dentro le fasi dell'analisi e `align` |
| `progress` | `phase`, `step`, `steps`, `percent` (`null` finché mkvtoolnix non lo dice) | Dentro `intermediate` e `merge`; con `dovi`, senza `step` e `steps`, dentro `rpu`, `extract`, `inject` e `merge` |
| `end` | `decision`, `exitCode` | Per ultimo, appena scritto il report |

Il test `test/docs.test.ts` controlla che questa tabella elenchi le fasi,
nell'ordine in cui arrivano.

| Fase | Cosa si fa |
|---|---|
| `read` | Lettura degli ingressi |
| `anchors` | Misura iniziale: le ancore |
| `edges` | Confini del materiale in comune |
| `checkpoints` | Punti di conferma, con i punti per esito (`outcomes`: `consistent`, `shifted`, `inconclusive`, `contradictory`, `unmatched`; `shifted` dalla 0.18.0) |
| `video` | Controllo del video, con `--video-check` e punti contraddittori o senza corrispondenza (dalla 0.28.0) |
| `edge-probes` | Ricerche oltre i confini |
| `transfer` | Controllo di trasferimento nel donatore |
| `credits` | Titoli di coda: sottotitoli, capitoli, audio, video e coda (dalla 0.33.0); dalla 0.37.0 anche la loro verifica con la musica e le immagini, un `progress` per prova con `total` `null` |
| `plan` | Piano di inizio e fine |
| `intermediate` | Intermedio con le tracce italiane (merge) |
| `rpu` | Lettura dei metadati Dolby Vision del secondo file (dovi, dalla 0.42.0) |
| `align` | Allineamento sui cambi di scena, bande e luminosità, con le finestre lette (dovi) |
| `extract` | Il video estratto dal primo file (dovi) |
| `inject` | I metadati Dolby Vision aggiunti al video (dovi) |
| `merge` | Unione finale (merge, dovi) |
| `verify` | Verifiche dopo il merge (merge, dovi) |

Una fase può mancare: l'analisi si ferma al primo controllo che fallisce, e
`intermediate`, `merge` e `verify` ci sono solo nel merge. Con `dovi` sono `read`,
`rpu`, `align`, `extract`, `inject`, `merge` e `verify`.

Un'analisi idonea, con le sole righe di inizio fase, i totali e la fine:

![Terminale: dyadrr analyze --progress json, con le righe phase da read a plan, i totali di anchors, checkpoints e transfer, e la riga end con eligible e uscita 0](../img/screens/progress.svg)
