# Dyadrr: studio di fattibilità

Stato: bozza 0.58, gennaio 2027.

I film delle prove reali hanno un titolo di fantasia al posto di quello vero ([nomi](it/README.md#nomi)); le misure sono quelle reali.

Questo documento raccoglie le decisioni prese, quelle ancora aperte e i risultati delle prime verifiche sperimentali (§18). È il punto di partenza del repo.

La 0.2 corregge la 0.1 dopo una revisione indipendente. La 0.3 chiude le decisioni su lingua originale, scelte dell'utente e licenza. La 0.4 fissa i limiti dei parametri di taratura, i valori provvisori delle soglie ancora da tarare e le regole della funzione di decisione (§9.6). La 0.5 fissa le regole della lettura degli ingressi: controllo di integrità, file ancora in scrittura e programmi esterni (§4.8, §10, §13). La 0.6 fissa il metodo di lettura delle finestre audio, provato a mano, e la versione minima di ffmpeg (§4.2, §4.3, §13, §18). La 0.7 fissa il metodo di correlazione (confidenza dei picchi, ancore, confini, punti di conferma, controllo di trasferimento) con i suoi parametri di taratura, e corregge la lettura delle finestre per i file con uno `start_time` oltre il pre-roll (§4.2–4.7, §9.2, §18). La 0.8 fissa il piano di inizio e fine: casi, tagli, scelte necessarie con l'effetto di ogni valore, tracce italiane prese, riconoscimento dei forced e avvisi del piano, con i suoi parametri di taratura (§5, §7, §8, §9.2, §10.1). La 0.9 fissa la costruzione del file finale (tagli, TrueHD, coda, unione, sottotitoli persi ai tagli, file temporanei) e chiude la decisione 7: in fase 2 Dyadrr gira in un container separato (§6, §7, §13, §14, §17). La 0.10 fissa le verifiche dopo il merge: cosa si legge del file finale, le tolleranze "entro un pacchetto" per codec, cosa è bloccante e cosa è solo un avviso (§9.5, §12). La 0.11 fissa la riga di comando e il report: forma esatta del report e sua versione, eventi di `--progress json`, confronto di `--expect`, richiesta delle scelte e annullamento (§9.4, §10, §11). La 0.12 chiude le decisioni 3, 4, 5, 6 e 11 sull'integrazione con Wayfinderr, e aggiunge alla riga di comando la cancellazione degli ingressi dopo il merge (§10.2, §15, §17). La 0.13 fa chiedere in un terminale se cancellare un file finale che c'è già (§6.4, §10). La 0.14 fissa il runner dei file job e l'immagine Docker: chiavi del job, percorsi, lavori interrotti, `dyadrr.alive`, versioni di ffmpeg e mkvtoolnix, pubblicazione (§14.1, §14.2). La 0.15 fissa lo strumento per misurare le coppie reali della fase 1: elenco delle coppie, cartella dei risultati, verdetto di ogni coppia e riassunto per la taratura (§11.2, §15). La 0.16 toglie gli UID dei capitoli dalle verifiche dopo il merge, dopo il primo merge su una coppia vera (§9.5). La 0.17 corregge, sulle prime coppie vere, la forma delle contraddizioni ai bordi del film, aggiunge l'avviso sulle tracce principali e sceglie la traccia del controllo di trasferimento (§4.2, §4.5, §4.7, §9.5). La 0.18 fa importare a `dyadrr-pairs` i report già fatti, così i rip si possono cancellare dopo l'analisi, e ferma l'analisi fino al riassunto della fase 1 (§15). La 0.19 corregge il confronto di `--expect` per una scelta che un'altra rende inutile (§10). La 0.20 legge l'inizio di un italiano che parte tardi nel file finale (§9.5). La 0.21 prende anche i sottotitoli italiani di testo del donatore (P6, §6, §7). La 0.22 chiude la fase 1 sulle coppie reali: criterio di uscita con due categorie rimandate alla fase 2, decisione 12 chiusa senza cambiare la taratura, analisi di nuovo modificabile, conclusioni in §18 (§9.2, §15, §17, §18). Le modifiche principali sono elencate in §20. La 0.24 chiude la decisione 1 della fase 1 (TehMaat/dyadrr#16): un salto sotto il fotogramma è un avviso, non più un rifiuto (§4.5, §9.1, §9.3, §9.6). La 0.25 apre la fase 2 con una correzione della riga di comando: un annullamento o un errore non sostituiscono più il report di un'esecuzione finita (§10). La 0.26 chiude la decisione 8 della fase 1 (TehMaat/dyadrr#16): un picco a S somigliante ma poco netto rende il punto non conclusivo, non più senza corrispondenza (§4.5, §9.6). La 0.27 decide la decisione 10 della fase 2 (TehMaat/dyadrr#16): un altro spostamento oltre un confine vicino al bordo del film (titoli di coda, outro) non rifiuta più, e l'italiano si taglia al confine (§4.6, §5, §9.6). La 0.28 chiude insieme le decisioni 2, 3, 4, 5, 6 e 7 della fase 1 (TehMaat/dyadrr#16): `MAIN_TRACKS_DISAGREE` solo tra tracce dello stesso formato, tolleranza del trasferimento più larga tra formati diversi, avvisi sull'italiano che restano avvisi, `ABRUPT_START` a −25 dBFS, taratura solo su rip di MakeMKV, tracce principali a parità nella scelta della coppia (§4.2, §4.7, §9.2, §9.5, §9.6, §15, §17). La 0.29 fissa quali file Wayfinderr trattiene per il merge: quelli senza audio italiano e quelli con un gemello, certo o dubbio, tra i file, i rip e i torrent, cercato anche con i titoli TMDB nelle altre lingue (§14.2, §15). La 0.30 corregge il controllo di integrità: è troncato un file che finisce prima della durata dichiarata, non uno con un blocco che finisce dopo (§4.8). La 0.31 sposta una finestra muta dei punti di conferma su contenuto vero, con un margine sopra la soglia del silenzio, invece che sul tratto appena sopra (§4.5, §9.2). La 0.32 fa scrivere al runner le sue righe anche in un file della cartella dei job, che Wayfinderr raccoglie nel suo storico dei log (§14.1). La 0.33 riprova un punto senza corrispondenza sulle altre coppie di tracce prima di rifiutare: un mix diverso in un tratto non basta più a rifiutare lo stesso film (§4.5, §9.6). La 0.34 fa dire al log del runner le cartelle montate e gli ingressi di ogni lavoro, e fa riconoscere al runner un ingresso in una cartella che il container non monta (§14.1). La 0.35 non fa più spostare un confine del materiale in comune da una prova con un picco a S somigliante ma poco netto: si riprova poco più in là (§4.6). La 0.36 legge i tagli di scena dei due video quando i punti di conferma si contraddicono: con `--video-check` il video spiega il rifiuto o, con la conferma dell'utente, dà lo spostamento del merge (TehMaat/dyadrr#59; §4.10, §9.6, §10.1). La 0.37 rende non conclusivo un punto con un picco netto proprio a S ma poco somigliante, sopra un minimo di somiglianza: un mix diverso dello stesso film in un tratto non basta più a rifiutare (TehMaat/dyadrr#32; §4.5, §9.2, §9.6). La 0.38 porta i confini fin dove il film è ancora a S: una finestra sotto E_min con un picco sicuro è in comune, le prove oltre il confine a S lo spostano, e oltre un confine con il riferimento muto l'italiano si taglia senza chiedere (TehMaat/dyadrr#27; §4.6, §5, §9.2, §9.6). La 0.39 cerca i confini anche con il video, con `--video-check merge` e il video costante: dove l'audio della fine non correla più, i tagli di scena allo spostamento del video spostano il confine, e le prove dell'audio oltre i confini si confrontano con lo spostamento del video (TehMaat/dyadrr#67; §4.6, §4.10, §9.2, §9.6). La 0.40 mette le finestre del video una per ogni tratto dell'audio a uno spostamento, più quelle del buco massimo, invece di 12 uniformi: il video si controlla in ogni gradino dell'audio, anche corto, e si legge meno (TehMaat/dyadrr#66; §4.10, §9.2, §9.6). La 0.41 riconosce i titoli di coda del riferimento da sottotitoli, capitoli, audio e video: la copertura si calcola sul film senza i titoli, e un italiano che si ferma prima dei titoli rifiuta la coppia (TehMaat/dyadrr#69; §4.6, §4.11, §9.2–9.4, §9.7, §11, §12). La 0.42 corregge il riconoscimento dei titoli sui rip di MakeMKV: la fine dei sottotitoli dai blocchi quando l'indice non la ha, un campione solo dopo l'ultimo dialogo non è l'inizio dei titoli, e il video si legge più indietro finché è tutto scuro (TehMaat/dyadrr#81; §4.11). La 0.43 fa indicare a mano l'inizio dei titoli con `--credits-start`, quando Dyadrr non li riconosce o li riconosce nel punto sbagliato: vale per la copertura e per il controllo del finale, e i segnali restano nel report (TehMaat/dyadrr#83; §4.11, §10, §11, §12). La 0.44 fa indicare a mano i confini del materiale in comune con `--common-start` e `--common-end`: possono solo restringerlo, i punti di conferma si mettono tra i confini dati, e su quel lato l'italiano si taglia senza chiedere (TehMaat/dyadrr#85; §4.6, §5, §9.6, §10, §11, §12, §14.1). La 0.45 porta il materiale in comune fino alla fine del film quando si ferma vicino ai titoli di coda e i titoli si verificano con la musica o, se la musica non basta, con le immagini; e un confine dato a mano oltre quello misurato lo allarga fin lì, se niente in mezzo dice che il film continua a un altro spostamento (TehMaat/dyadrr#87; §4.6, §4.11, §9.2, §9.6, §11, §12). La 0.46 fa confrontare a `--expect` solo gli ingressi con `--expect-scope inputs`: chi cambia i segni a mano dopo l'analisi confermata lascia decidere al merge, che analizza comunque di nuovo (TehMaat/dyadrr#89; §10, §11, §14.1). La 0.47 mette accanto a ogni rifiuto e avviso una spiegazione che dice che cosa significa per il film, con un consiglio dove c'è un'azione, e un riepilogo sulle coppie idonee (TehMaat/dyadrr#91; §9.2, §11, §12.1). La 0.48 vuole una finestra valida del video solo nei tratti dell'audio con punti contraddittori o senza corrispondenza, così i titoli di coda senza tagli non rifiutano più una coppia con il video costante, e fa dipendere il consiglio sul video da che cosa ha già fatto il controllo (TehMaat/dyadrr#93, TehMaat/dyadrr#94; §4.10, §11, §12.1). La 0.49 trova il punto di sincronizzazione TrueHD anche a metà di un blocco con più fotogrammi (lacing), dove ffmpeg non dà un tempo ai fotogrammi dopo il primo (TehMaat/dyadrr#97; §6.5). La 0.50 fa scegliere una per una, nel merge, le tracce audio e i sottotitoli da prendere dal donatore e da tenere del riferimento (TehMaat/dyadrr#101; §8.1, §10).

---

## 0. Esito in breve

**Fattibile: sì.** Spostare la traccia italiana, tagliarne l'inizio e unire tutto senza ricodificare funziona con mkvmerge. Le verifiche fatte su file di prova lo confermano (§18).

**A queste condizioni:**
- stessa versione del film e stessa velocità;
- una lingua di misura presente in entrambi i file (di norma l'inglese);
- tracce con i tag di lingua corretti.

**Le tre cose da fare bene:**
1. **Leggere l'audio nel modo giusto per misurare.** Un uso ingenuo di ffmpeg introduce errori costanti di 5–16 ms, errori su singole finestre fino a circa 107 ms (fino a 50 ms nelle prove) e rifiuti falsi (§4.3).
2. **La ricetta di mkvmerge.** I suoi comportamenti predefiniti rompono i flag decisi per le tracce, i capitoli e il taglio di TrueHD (§6).
3. **L'integrazione con Wayfinderr.** Oggi il disco italiano verrebbe caricato, e magari cancellato, prima ancora di poter essere abbinato (§15).

**Rischi che restano:**
- **Rifiuti di coppie buone.** Un master UHD nuovo contro un vecchio BD italiano può avere salti di 1–2 fotogrammi a metà film. Quanto succeda spesso lo dirà solo la fase 1 (§16).
- **PGS italiani troppo luminosi su video HDR**, con alcuni lettori (§7).
- **Lettori diversi** gestiscono in modo diverso una traccia che parte in ritardo (§16).

---

## 1. Obiettivo

Dati due rip dello **stesso film nella stessa versione**:

- uno con il video migliore e **senza audio italiano** (per esempio un Blu-ray UHD o un disco estero);
- uno con l'**audio italiano** (per esempio il Blu-ray italiano a 1080p);

Dyadrr produce **un unico MKV**. Contiene il video, i capitoli e le tracce del primo file, più l'audio e i sottotitoli italiani del secondo, sincronizzati. Tutto è automatico e **niente viene ricodificato**.

Il nome viene da *diade*: due elementi che formano una coppia.

---

## 2. Premesse, ipotesi e ambito

### 2.1 Premesse fissate dall'utente

| # | Premessa | Conseguenza |
|---|---|---|
| P1 | Mai ricodificare: né audio, né video, né sottotitoli | Si lavora solo per remux, cioè spostando pacchetti. Decodificare è ammesso **solo per l'analisi**, in memoria: nulla di decodificato finisce nel file. Cambiare i metadati delle tracce (flag, nomi) è ammesso |
| P2 | Nessun taglio di audio a metà film | Le differenze ammesse sono **solo all'inizio** (intro o loghi in più o diversi) **e alla fine** (titoli di coda in più o diversi) |
| P3 | Solo versioni identiche, mai theatrical con extended | La verifica la fa l'utente. Dyadrr la ricontrolla comunque e rifiuta se trova differenze a metà film |
| P4 | Il disco italiano ha sempre anche la traccia inglese | La sincronizzazione si misura confrontando **una lingua con la stessa lingua**: di norma inglese con inglese (§3.3) |
| P5 | Le differenze di framerate non si gestiscono | Con velocità diverse il merge si rifiuta |
| P6 | Sottotitoli in PGS (HDMV) o di testo (SubRip, SSA/ASS, WebVTT) | Si spostano nel tempo come l'audio, senza toccarli (il testo dalla 0.21) |
| P7 | Fa fede il video di qualità maggiore | Vedi "Ruoli" (§3.2) |
| P8 | Del video si possono cambiare **solo i metadati dinamici** (RPU e livello di miglioramento del Dolby Vision, HDR10+), a funzione accesa (0.51) | Le slice del livello base restano identiche bit per bit, con gli stessi tempi, e una verifica bloccante lo controlla. Metodo e prove in [STUDIO-DOLBY-VISION.md](STUDIO-DOLBY-VISION.md). Dalla 0.52 vale per il comando `dovi`; nel merge il video resta identico, Dolby Vision compreso (§9.5) |

### 2.2 Ipotesi

Non dipendono dall'utente: il metodo le dà per vere e, dove si può, le verifica.

| # | Ipotesi | Come si controlla |
|---|---|---|
| H1 | Dentro il donatore, la traccia italiana è sincronizzata con quella inglese (stesso authoring) | Controllo di trasferimento (§4.7) |
| H2 | I due file hanno la stessa velocità | Controllo sui metadati del framerate e pendenza dello spostamento misurato (§4.5) |
| H3 | I tag di lingua delle tracce sono corretti | Il report elenca le tracce trovate. I tag sbagliati si correggono con mkvpropedit, che modifica solo l'intestazione senza remux |
| H4 | I file in ingresso sono completi | Controllo di integrità (§4.8) |

### 2.3 Fuori ambito

- Tagli o inserimenti di audio a metà film, e quindi montaggi diversi.
- Conversione del framerate, correzione PAL, time-stretch.
- Confronto basato sul video. Per la sincronia non serve, grazie a P4. La conseguenza è che Dyadrr **non vede differenze nell'immagine**, come scritte localizzate o inquadrature diverse (§16).
- Ricodifica di qualsiasi traccia, dissolvenze, generazione di silenzio codificato.
- Ritocco dei sottotitoli (luminosità, posizione, palette).
- Sottotitoli testuali o VobSub: i dischi di partenza sono Blu-ray.
- Lingue di destinazione diverse dall'italiano. Dalla 0.50 una traccia in un'altra lingua si può prendere dal donatore insieme all'italiano, a richiesta (§8.1), ma piano e misura restano quelli dell'italiano.

---

## 3. Definizioni e ruoli

### 3.1 Cosa vuol dire "italiano"

- Un file "ha l'italiano" quando contiene **almeno una traccia AUDIO** italiana. I sottotitoli non contano.
- Una traccia è italiana se la lingua è `ita`, `it` o `it-*`. Si legge sia il campo lingua classico di Matroska sia il campo IETF, se presente. La regola di Wayfinderr è simile ma non identica: accetta `ita`, `it`, `it-it` e i nomi che iniziano con `ital`, e legge solo il tag di lingua restituito da ffprobe.
- Una traccia con lingua `und` o senza lingua **non conta mai**, né come italiana né come lingua di misura.

Questa regola è diversa da quella di Wayfinderr, che considera "con italiano" anche un file con soli sottotitoli italiani. Con la regola di Wayfinderr, un UHD estero con PGS italiani verrebbe rifiutato come "entrambi italiani": è il caso più comune, quindi la differenza è voluta.

### 3.2 Ruoli dei file

- **Riferimento:** il file da cui si tengono video, capitoli e tutte le tracce.
- **Donatore:** il file da cui si prendono solo le tracce italiane, audio e PGS. Tutto il resto, video compreso, si scarta.
- **Eccezione, solo nel merge e solo su richiesta (0.50):** con `--donor-tracks` e `--reference-tracks` si scelgono una per una le tracce audio e i sottotitoli dei due file (§8.1). I ruoli e il video non cambiano.

I ruoli li **decide Dyadrr**, senza opzione per imporli:

1. Il donatore è **l'unico** file con audio italiano; il riferimento è l'altro. Il riferimento può avere PGS italiani (per come vengono trattati vedi §7).
2. Se **nessuno** dei due ha audio italiano, o se ce l'hanno **entrambi**, il merge si rifiuta. Un file con soli sottotitoli italiani non è un donatore valido.
3. **Video:** il merge si rifiuta solo se il donatore è **chiaramente** migliore:
   - risoluzione più alta;
   - oppure, a parità di risoluzione, un livello HDR più alto. L'ordine è SDR < HLG ≈ HDR10 < HDR10+ ≈ Dolby Vision.

   A parità di risoluzione e di HDR, il bitrate si confronta solo se i codec sono uguali e la differenza supera un margine (per esempio il 20%). In quel caso non si rifiuta: si va avanti con l'avviso `VIDEO_QUALITY_UNCERTAIN`. Se il bitrate manca (in un MKV viene dai tag statistici e può non esserci) il criterio si salta, e il report lo dice.

### 3.3 Lingua di misura

- **Di norma è l'inglese**, presente in entrambi i file.
- **Il problema:** P4 garantisce l'inglese **sul disco**, non nel rip. Per i film non in lingua inglese, i rip automatici di Wayfinderr tengono solo l'italiano e la lingua originale, e scartano l'inglese.
- **La regola:** la lingua di misura è una lingua non italiana presente in entrambi i file, scelta in quest'ordine:
  1. la lingua originale del film, se indicata con `--original-language`;
  2. l'inglese;
  3. qualsiasi altra lingua in comune.
- **La lingua originale non si ricava dai file**: la indica chi lancia Dyadrr, con `--original-language <codice>` (§10). Si accettano codici ISO 639-2 e 639-1, senza distinguere maiuscole e minuscole (`eng`, `EN`, `jpn`, `fra`…). In fase 2 la passa Wayfinderr. Non ha una variabile d'ambiente, perché cambia da film a film.
  - Se è l'italiano, si ignora per la scelta della lingua di misura: l'italiano non è mai lingua di misura.
  - Se non è presente in entrambi i file, si passa all'inglese con l'avviso `ORIGINAL_LANGUAGE_NOT_COMMON`.
  - Il report registra la lingua originale indicata, o la sua assenza, e la lingua di misura scelta.
- Se non c'è nessuna lingua in comune il merge si rifiuta (`NO_COMMON_LANGUAGE`). Il messaggio suggerisce di rippare il disco italiano tenendo l'inglese o la lingua originale.

---

## 4. Metodo di misura

### 4.1 Lo spostamento S e la linea del tempo

**S** = posizione di un istante nel riferimento − posizione dello stesso istante nel donatore.

- S > 0: il riferimento ha più materiale all'inizio.
- S < 0: il donatore ha più materiale all'inizio.

**Su quale linea del tempo si misura:**
- Tutte le posizioni (finestre, S, piano di inizio e fine) sono **timestamp assoluti delle tracce Matroska**, la stessa linea del tempo che mkvmerge sposta.
- S si calcola con precisione al decimo di millisecondo e si arrotonda all'**intero di millisecondi** solo alla fine, perché mkvmerge `--sync` accetta solo valori interi.

**Perché S è costante:** grazie a P2, P3 e P5, S è **un solo numero per tutto il film**. L'analisi deve misurarlo e dimostrare che è davvero costante.

### 4.2 Segnale di analisi e scelta della coppia di tracce

**Il segnale**
- 8 kHz, con un filtro passa-basso intorno a 3 kHz.
- **Solo il canale centrale** se entrambe le tracce lo hanno: lì sta il dialogo, la parte più stabile tra un vecchio 5.1 e un remix Atmos. Altrimenti L+R, senza LFE.
  - "Hanno il canale centrale" le tracce con più di un canale la cui disposizione (`channel_layout` di ffprobe) comprende FC: 3.0, 5.1, 7.1 e simili. Una traccia mono non conta: il suo unico canale è il mix completo, non il dialogo.
  - L+R è la media di FL e FR. Una traccia mono dà il suo unico canale; una disposizione sconosciuta dà la media dei primi due canali.
- Nella prova del remix sintetico (§18), il downmix mono completo ha perso la corrispondenza in tutte le finestre, mentre il canale centrale l'ha tenuta in tutte.
- Il controllo di trasferimento (§4.7) usa i canali non centrali: L+R, oppure (L − R)/2, la semidifferenza di FL e FR, che toglie quello che sta al centro.
- AC3 ed E-AC3 si decodificano **senza compressione dinamica** (DRC). Ogni decoder applica la sua, e falserebbe il confronto.
- **Ricerca grossolana** con una correlazione "sbiancata" (GCC-PHAT), più robusta con la musica. **Rifinitura** con la correlazione normalizzata classica (NCC) e interpolazione parabolica. I dettagli sono in §4.4.

**La coppia di tracce**
- Si escludono le tracce marcate come commento o audiodescrizione, o con nomi che lo indicano (le stesse parole di §8, anche in inglese: "commentary", "audio description", "descriptive"). Se in un file restano solo tracce così, si usano comunque.
- Nei rip da Blu-ray questi flag di solito mancano, perché il disco non li riporta. Per questo non si sceglie la coppia "guardando i metadati".
- Si misura **ogni coppia possibile** nella lingua di misura (in genere al massimo 3×2) sulla prima ancora (§4.4) e si tiene quella con la corrispondenza migliore: tra le coppie con un picco sicuro, la somiglianza più alta. A parità (somiglianze entro 0,02) si preferiscono due tracce lossless, poi lo stesso codec, poi le tracce principali dei due file (più canali, poi senza perdita; dalla 0.28, decisione 7: la traccia del film è la più curata, una secondaria può portare i suoi difetti), poi l'ordine delle tracce.
- Se sulla prima ancora nessuna coppia ha un picco sicuro (per esempio cade in un silenzio), si misurano tutte le coppie anche sulle ancore successive, finché una lo ha. Senza nessun picco sicuro si tiene la coppia più somigliante, per il report e per la diagnosi di velocità.
- Dopo la scelta, ancore, confini e punti usano solo quella coppia. Il report elenca tutte le coppie provate, con la loro confidenza (§11.2).
- **Tracce principali (0.17).** In ogni file la traccia principale nella lingua di misura è quella con più canali, poi senza perdite, poi la prima: il film, quasi mai un commento, che è stereo. Se la coppia scelta non è quella delle tracce principali, e le tracce principali sull'ancora accettata hanno un picco sicuro a uno spostamento diverso oltre la tolleranza, si va avanti con l'avviso `MAIN_TRACKS_DISAGREE`, con la differenza. Su Gina contro tutti (UHD e BD) la coppia scelta erano due commenti identici, a S = 0, mentre TrueHD e DTS-HD davano 27 ms e l'AC-3 5.1 dell'UHD 80 ms: uno S sbagliato così passerebbe senza avvisi.
- Il costo è di pochi secondi, perché le coppie si decodificano nella stessa lettura e ogni tratto del donatore si trasforma una volta sola per tutte le coppie che lo usano.

### 4.3 Come si leggono le finestre di audio

È il punto più delicato. Le verifiche (§18) mostrano che un uso ingenuo di ffmpeg produce due tipi di errore:

| Errore | Causa | Effetto |
|---|---|---|
| **Errore costante su tutto S** | Per default ffmpeg sottrae lo `start_time` del file (il primo timestamp tra *tutte* le tracce, video compreso). Il PCM decodificato non porta timestamp, quindi si dà per scontato che il primo campione cada all'istante richiesto | Tutti i punti di conferma concordano sullo **stesso S sbagliato** di 5–16 ms, e tutti i controlli passano |
| **Errore su singole finestre** | Dopo un salto a metà file, il primo pacchetto audio decodificato può partire più tardi del previsto: fino a 32 ms con AC3 ed E-AC3, fino a 96 ms con FLAC, fino a circa 107 ms con TrueHD | La finestra risulta "contraddittoria" con confidenza alta, e il merge viene rifiutato senza motivo. Nelle prove, la probabilità di un rifiuto falso su 30 punti va da circa il 20% (AC3) a circa l'80% (TrueHD) |

**Regola:**
- Si decodifica **senza ribasare i timestamp** (`-copyts` oppure `-seek_timestamp 1`).
- Ogni finestra si legge **partendo qualche secondo prima** (pre-roll) e si taglia sui timestamp decodificati.
- Non si dà mai per scontato che il primo campione cada all'istante richiesto.
- Il report registra l'inizio reale di ogni finestra.

Con questa regola, nelle prove l'errore di lettura delle finestre è sceso sotto il millisecondo per AC3, FLAC, TrueHD e DTS. Il ritardo costante dei codec è un'altra cosa (§4.9).

**Il metodo, provato a mano (0.6).** Una lettura è un solo processo ffmpeg per finestra, con tutte le tracce che servono di quel file (§4.2):

```
ffmpeg -nostdin -v verbose -drc_scale 0 -copyts -seek_timestamp 1 -noaccurate_seek -ss <T − 2 s> -i <file>
  -filter_complex "[0:<flusso>]pan=mono|c0=FC,
                   aresample=8000:cutoff=0.75:min_comp=0.002:min_hard_comp=0.002:max_soft_comp=0,
                   atrim=start=<T>:end=<T + durata>,asetnsamples=n=8000:p=0,ashowinfo@s0[o0];
                   [0:<altro flusso>]…[o1]"
  -map [o0] -f f32le pipe:3  -map [o1] -f f32le pipe:4
```

- **Timestamp.** `-copyts` tiene i timestamp della traccia Matroska; `-seek_timestamp 1` fa cercare T sulla stessa linea del tempo, senza aggiungere lo `start_time`. `atrim` taglia sui timestamp decodificati, al campione. `-noaccurate_seek` toglie il taglio che ffmpeg fa da sé dopo `-ss`: con `-copyts` cadrebbe a T − 2 s **più lo `start_time` del file**, e con uno `start_time` oltre il pre-roll la finestra comincerebbe tardi, o non avrebbe campioni (corretto nella 0.7: nelle prove della 0.6 gli `start_time` erano sotto i 2 s e il pre-roll lo nascondeva, §18). `ashowinfo` scrive su stderr il timestamp di ogni blocco in uscita, in unità di 1/8000 s: quello del primo blocco è l'**inizio reale** della finestra. Di solito è T; è più tardi se la traccia comincia dopo T o se la decodifica è partita dopo T. Non si dà mai per scontato.
- **Ritardo del codec dichiarato (CodecDelay).** Se la traccia Matroska dichiara un ritardo del codec, ffmpeg lo sottrae dai timestamp, arrotondato al millisecondo, come prescrive Matroska: è la linea del tempo su cui un lettore suona la traccia. Gli AC3 ed E-AC3 scritti da ffmpeg dichiarano 5,33 ms, e una traccia che per mkvmerge comincia a 700 ms dà il primo campione a 695 ms. S non cambia: mkvmerge sposta i blocchi e lascia il ritardo dichiarato com'è. Sui rip di MakeMKV va controllato (§15, fase 0).
- **Continuità.** Il PCM in uscita non ha timestamp: il campione n deve cadere davvero all'inizio reale + n/8000 s. Per questo `aresample` riempie di silenzio i buchi nei timestamp e toglie le sovrapposizioni, ma solo oltre 2 ms, senza mai stirare il segnale (`max_soft_comp=0`). Sotto i 2 ms non tocca nulla: i timestamp di Matroska sono al millisecondo, e con i codec il cui pacchetto non dura un numero intero di ms (TrueHD 0,83 ms, DTS 10,67 ms) l'arrotondamento da solo dà scarti fino a 1 ms. Con la soglia a 1 ms, nelle prove, `aresample` toglieva e aggiungeva campioni nel DTS e la somiglianza con l'originale scendeva da 0,975 a 0,88. Senza compensazione, un buco di 50 ms sposta di 50 ms tutto quello che segue.
- **Passa-basso.** È il filtro del ricampionamento stesso: `cutoff=0.75` della metà di 8 kHz, cioè 3 kHz. Il filtro è a fase lineare e `aresample` ne compensa il ritardo nei timestamp: nelle prove l'errore su FLAC è 0,000 ms.
- **Canali e DRC.** `pan` sceglie il centrale o fa la media di L e R (§4.2). `-drc_scale 0` toglie la compressione dinamica di AC3 ed E-AC3: il valore predefinito di ffmpeg è 1, cioè compressione piena. Sui file di prova non si può verificare, perché l'encoder AC3 di ffmpeg non scrive dati DRC.
- **Più tracce.** Una catena di filtri per ogni segnale, ciascuna con la sua uscita su una pipe separata. Una traccia che serve sia con il centrale sia con L+R (perché fa coppia con tracce diverse) ha due catene, nella stessa lettura.
- **Pre-roll: 2 s.** Si cerca 2 s prima di T, così il decoder ha tempo di arrivare a un punto di sincronizzazione (su TrueHD fino a circa 107 ms) e di stabilizzarsi. Nelle prove i timestamp erano giusti anche senza pre-roll; il pre-roll migliora i primi campioni (su AC3 la somiglianza con l'originale passa da 0,964 a 0,968) e dà margine ai dischi veri. Costa 2 s di lettura in più per finestra: il 7% su una finestra di 30 s. ffmpeg si ferma da solo quando tutte le uscite hanno finito la finestra.
- **Energia:** media dei quadrati dei campioni, in dBFS (fondo scala 1,0; una finestra tutta a zero vale −∞). Serve a E_min (§4.5).
- **Byte letti:** dalle statistiche di ffmpeg (`Statistics: … bytes read`, con `-v verbose`), per il report (§11.2, punto 4).
- **Finestra troppo corta.** I campioni attesi sono la parte della finestra che cade dentro la traccia, secondo quello che il file dichiara: dal primo timestamp della traccia alla sua fine secondo i tag statistici, altrimenti alla fine dichiarata del file. Mai dalla fine letta in coda (§4.8), che è proprio quello che la finestra deve controllare: in un file troncato, poi, i tag statistici mancano, perché mkvmerge li scrive in fondo. Se la finestra decodifica **meno del 90%** dei campioni attesi, o nessun campione, è `INPUT_UNREADABLE` (§4.8). Il caso tipico è una finestra oltre il punto in cui un file è troncato. Una finestra che cade tutta fuori dalla traccia è una richiesta sbagliata di chi chiama (`INTERNAL`).
- **Costanti del metodo, non parametri di taratura.** Pre-roll, soglia dei buchi (2 ms) e soglia della finestra troppo corta (90%) non decidono se una coppia è idonea: decidono se la lettura è corretta, e lo dimostrano i test con spostamenti noti (§15, 1d). Per questo stanno nel codice e non in `calibration.json`; si cambiano con una PR che aggiorna questo paragrafo.
- **Versione di ffmpeg:** almeno 6.1 (§13).

**Quanto si legge davvero dal disco.** In un MKV audio e video sono intrecciati, quindi per leggere N secondi di audio si leggono N secondi di **tutto** il file, video compreso. Per un UHD sono decine di MB al secondo, e l'analisi completa legge alcuni GB.

Per ridurli: il pezzo da cercare si prende sempre dal riferimento e la ricerca ampia si fa nel donatore (§4.4, §4.6). Di solito il riferimento è il file più pesante (UHD) e il donatore il più leggero (BD), quindi la lettura è già quella minima.

### 4.4 Misura iniziale: le ancore

1. **Ancore multiple.** Si cerca un tratto di 30 s del riferimento al 15%, 25%, 35% e 50% della durata: sempre oltre lo spostamento massimo S_max (180 s di partenza, §9.2), e mai in un punto solo. Si accetta la prima ancora che passa la soglia, e una seconda ancora deve dare lo stesso S entro la tolleranza.
   - **Posizioni:** dal primo timestamp del video di riferimento, al 15%, 25%, 35% e 50% della sua durata, ma mai prima di S_max + 60 s (così nel donatore c'è posto per ogni S) né oltre la fine delle tracce. Posizioni uguali contano una volta.
   - **Quante:** ci si ferma a due ancore sicure, oppure alla prima se il suo |S| supera S_max (la decisione si ferma lì, punto 4). Altrimenti si misurano tutte e quattro.
   - **Lunghezza:** 30 s (`anchorWindowMs`, §9.2).
2. **Intervallo di ricerca simmetrico**, ±(S_max + 60 s), **indipendente dalle durate dei file**. I 60 s sono il margine `searchMarginMs` (§9.2): servono perché un picco poco oltre S_max dia `OFFSET_TOO_LARGE` e non `NO_MATCH`.
   - La differenza di durata non dice quanto vale S: un'intro in più da una parte e una coda in più dall'altra possono compensarsi.
   - La differenza di durata si usa solo come indizio e si riporta nel report.
3. **Confidenza: due numeri.**
   - **Somiglianza:** il valore NCC del picco, normalizzato tra −1 e 1. Deve superare una soglia θ_ncc. Se la supera solo di poco (fascia in §9.2, provvisoria), si va avanti con l'avviso `MEASURE_MIX_DIFFERS`.
   - **Unicità:** il rapporto tra il picco e il valore più alto **fuori da una zona di esclusione** intorno al picco (±25 ms, `exclusionZoneMs`). Deve superare una soglia θ_rapporto. Senza zona di esclusione, il "secondo picco" sarebbe il campione accanto e il rapporto sarebbe sempre circa 1.

   **Come si misura un picco (0.7).**
   - **Pezzo e tratto di ricerca.** Il pezzo è la finestra del riferimento, con il suo inizio reale (§4.3); il tratto è la finestra del donatore che copre l'intervallo di ricerca. Le letture si limitano al tratto in cui le tracce hanno audio. Si provano tutti gli spostamenti in cui il pezzo sta per intero nel tratto.
   - **Posizione grossolana:** il massimo della correlazione sbiancata (GCC-PHAT), nella banda da 20 Hz a 3 kHz. Fuori dalla banda i pesi sono zero: sopra il passa-basso della lettura c'è solo rumore, e sbiancarlo lo porterebbe al livello del segnale.
   - **Rifinitura:** NCC ai campioni entro ±2 ms dalla posizione grossolana, e parabola sui tre valori intorno al massimo: lo spostamento ha il decimale.
   - **Somiglianza:** NCC allo spostamento rifinito, con il tratto del donatore interpolato tra un campione e l'altro (sinc a finestra). Senza interpolazione, a mezzo campione dal picco l'NCC di un segnale fino a 3 kHz campionato a 8 kHz scende fino al 10% (0,90 invece di 1 nelle prove, §18): la somiglianza dipenderebbe da dove cade il picco rispetto ai campioni.
   - **Unicità:** sull'NCC, non sulla correlazione sbiancata. Il secondo valore è il massimo dell'NCC su tutti gli spostamenti fuori dalla zona di esclusione, con la stessa parabola del picco. Un contenuto che si ripete esattamente ha uno spettro a righe, e sbiancarlo darebbe un picco "unico" che non lo è: nelle prove il rapporto sulla correlazione sbiancata era 2,0, sull'NCC 1,0 (§18). È l'errore nel verso pericoloso, quello che accetta un allineamento sbagliato di un periodo. Il rapporto vale al massimo 1000, 1 se fuori dalla zona non c'è niente da confrontare, 0 se la somiglianza è nulla.
   - **S** = istante reale del pezzo − istante del donatore in cui il pezzo comincia, con il decimale (§4.1).
   - **Calcolo:** FFT scritta in TypeScript, nessuna dipendenza. Le due correlazioni si calcolano a blocchi (overlap-save), insieme in una sola trasformata inversa, così la memoria non cresce con l'intervallo di ricerca. Un'ancora (30 s contro 8,5 min) richiede circa 2 s.
4. **Esiti:**
   - somiglianza sotto soglia su tutte le ancore: `NO_MATCH`;
   - somiglianza alta ma unicità bassa (per esempio musica ripetitiva): `AMBIGUOUS_MATCH`;
   - un picco sicuro con |S| > S_max: `OFFSET_TOO_LARGE`;
   - due ancore sicure con S diversi oltre la tolleranza: `CHECKPOINT_CONTRADICTION` (lo spostamento cambia a metà film); se una sola ancora passa la soglia, la conferma la danno i punti di conferma (§4.5).
5. **Diagnosi di velocità (facoltativa).** Se nessuna ancora trova corrispondenza, si ripete la ricerca ricampionando in memoria il tratto da cercare ai rapporti tipici: 1,001 (24 contro 23,976) e i rapporti PAL. È solo diagnosi e nessun file viene convertito, quindi P5 resta. Una corrispondenza trovata così dà `FPS_MISMATCH` o `PAL_SPEEDUP` con il rapporto misurato. Senza questa diagnosi, le differenze di velocità risultano solo come `NO_MATCH`.
   - **Come (0.7):** sul tratto della prima ancora, già letto, con la coppia più somigliante. Il pezzo si stira in memoria (interpolazione cubica) a 1,001, 25/24 e 25/23,976, in tutti e due i versi; il primo picco sicuro dà il rapporto, riportato come durata nel donatore ÷ durata nel riferimento.

### 4.5 Punti di conferma

1. **Dove.** N punti (30 di partenza, `checkpointCount`), distribuiti solo **dentro il materiale in comune** (§4.6): ogni finestra al centro di uno di N intervalli uguali. Finestre di 10 s (`checkpointWindowMs`, **provvisorio**): con 30 punti si leggono circa 6 minuti di film nel riferimento e 7 nel donatore (finestra, pre-roll e la ricerca vicina), meno di un'ancora nel donatore (8,5 minuti); finestre più corte costano meno ma tengono peggio con mix diversi. Lo dirà la fase 1.
2. **Prima di correlare si controlla il donatore.** Se la finestra è quasi muta o povera di contenuto (energia sotto una soglia E_min), la si sposta fino a ±60 s in cerca di contenuto. Se non si trova nulla, il punto è **non conclusivo**. Questo esito si decide dall'energia, **mai** dall'assenza di una corrispondenza; dalla 0.26 anche dalla presenza di un picco a S somigliante ma poco netto (punto 3).
   - **Quale finestra (0.7):** quella del donatore allo spostamento S delle ancore, lunga quanto il pezzo del riferimento.
   - **Quanto si sposta:** fino a 60 s, ma restando nel suo intervallo, cioè al più metà della distanza dai punti vicini. Così lo spostamento non ammucchia i punti e la distribuzione di §9.3 resta quella prevista. Si sceglie il tratto più vicino con energia almeno **10 dB sopra E_min** (0.31); se nell'intervallo non c'è, il più vicino sopra E_min. A passi di 250 ms, in una sola lettura del donatore; poi si rilegge il riferimento nella posizione nuova. Il report riporta posizione richiesta e reale.
   - **Perché il margine (0.31):** il tratto più vicino sopra E_min è per costruzione quasi muto, e lì il picco è debole. Su Mercante di Varno (fase 2) i tre punti spostati sono finiti a −49,2, −49,6 e −49,9 dBFS, e uno ha rifiutato una coppia buona: picco a 24 ms da S, rapporto 1,62, NCC 0,4996 contro 0,5 (TehMaat/dyadrr#32). Il margine cambia dove si misura, non le soglie né gli esiti: un tratto davvero diverso resta senza corrispondenza anche con più segnale. I confini (§4.6) restano sul contenuto più vicino sopra E_min: lì conta la posizione.
   - **Ricerca vicina:** il picco si cerca entro ±1 s dallo spostamento delle ancore. Il rapporto si misura fuori dalla zona di esclusione dentro questo ±1 s.
3. **Esiti** di un punto con contenuto:
   - **coerente:** corrispondenza sicura entro la tolleranza da S;
   - **spostato (0.24):** corrispondenza sicura oltre la tolleranza da S, ma a meno di un fotogramma del riferimento. Il video non può saltare di meno di un fotogramma: sono le tracce audio dei dischi a farlo (Ora Zero e Trenta, Casa Volante, §18). Conferma S come un punto coerente, con l'avviso `SUBFRAME_JUMPS` (§9.1);
   - **contraddittorio:** corrispondenza sicura a un altro spostamento, a un fotogramma o più da S;
   - **senza corrispondenza:** c'è contenuto ma nessun picco sicuro. Si cerca di nuovo su tutto l'intervallo ±(S_max + 60 s), centrato sullo zero come per le ancore. Se si trova un picco sicuro altrove il punto diventa contraddittorio; se non si trova niente resta senza corrispondenza, ed è **bloccante** come un contraddittorio.
   - **non conclusivo per un picco poco netto (0.26):** se non c'è un picco sicuro da nessuna parte, ma la ricerca vicina ha un picco **somigliante** (NCC almeno θ_ncc) a meno di un fotogramma da S, solo **poco netto** (rapporto sotto θ_rapporto), il punto è non conclusivo invece che senza corrispondenza. Il film lì corrisponde, ma un sottofondo continuo, una musica ripetitiva o un tratto quasi muto somigliano a sé stessi a tanti spostamenti: il punto non conferma S e non lo smentisce. Rifiutava Paese Muto, Lontano con i tag cambiati e tre punti di Casa Volante, con il picco proprio a S e NCC 1 (§18). Un picco poco somigliante (Acchiappaspettri, NCC 0,42) o lontano da S resta senza corrispondenza; un picco sicuro altrove resta una contraddizione; e i punti non conclusivi non contano per la distribuzione (§9.3), quindi un tratto diverso non passa per questa strada.

   - **non conclusivo per un picco netto ma poco somigliante (0.37):** se nemmeno la seconda prova qui sotto trova un picco sicuro, ma la ricerca vicina della coppia di misura ha un picco **netto** (rapporto almeno θ_rapporto) **entro la tolleranza** da S, con NCC sotto θ_ncc ma almeno θ_debole (`weakPeakNccMin`, 0,2, **provvisorio**), il punto è non conclusivo invece che senza corrispondenza. Il picco unico proprio a S dice che lì c'è lo stesso film; la somiglianza bassa dice che il mix della lingua di misura è fatto diversamente in quel tratto. Come per il picco poco netto, il punto non conferma S e non conta per la distribuzione (§9.3), ma conta per `MANY_INCONCLUSIVE`.
     - **Perché:** su Cometa di Latta (fase 2) due punti, a 36,8 e a 75,2 min, rifiutavano lo stesso film: picco a 0,4 e 0,9 ms da S, rapporto 5,3 e 8,1, NCC 0,30 e 0,30; anche l'ancora a 36,5 min, nello stesso tratto, aveva NCC 0,27 e rapporto 4,6 a 0,6 ms da S. In quei tratti i tagli di scena dei due video si accoppiano tutti, allo stesso spostamento costante: il montaggio è identico e cambia solo il mix inglese. Ogni file ha una sola traccia inglese, quindi la seconda prova non ha altre coppie; L+R al posto del centrale recupera solo il primo punto, e solo come picco poco netto (TehMaat/dyadrr#32, strada 2).
     - **Il minimo:** 0,2 sta sotto le tre misure vere di Cometa di Latta (0,27–0,30) e molto sopra l'audio che non c'entra (0,006 oltre il confine finale della stessa coppia). La protezione principale resta la posizione: un picco netto che cade per caso entro ±10 ms da S in una ricerca di ±1 s capita circa una volta su cento.
     - **Sicurezza:** un tratto davvero diverso (una scena sostituita) non ha un picco unico proprio a S, e resta senza corrispondenza. Un picco a S poco netto **e** poco somigliante (Acchiappaspettri, NCC 0,42 e rapporto 0,92) resta senza corrispondenza. La tolleranza e non il fotogramma: con poca somiglianza conta la posizione esatta.

   - **seconda prova su un'altra coppia di tracce (0.33):** un punto che sulla coppia di misura resterebbe senza corrispondenza si riprova, nello stesso tratto, con le altre coppie della lingua di misura che sull'ancora accettata hanno un picco sicuro a meno di un fotogramma da S (§4.2: sono già state misurate tutte lì). Ogni coppia si cerca entro ±1 s dal **suo** spostamento su quell'ancora, non da S: tracce di codec diversi dello stesso disco sono sfasate di qualche decina di ms (§18). Vale la prima coppia, nell'ordine di somiglianza sull'ancora, con un picco sicuro: il suo scarto dal suo spostamento è lo scarto del punto, e il punto è coerente, spostato o contraddittorio come con la coppia di misura. Se nessuna ha un picco sicuro, il punto resta senza corrispondenza. Il report dice quale coppia ha deciso e tutte quelle provate.
     - **Perché:** su Acchiappaspettri (fase 1 e fase 2) un punto con NCC 0,42 rifiuta lo stesso film, perché in quel tratto il mix Atmos dell'UHD è fatto diversamente dal 5.1 del BD; le due tracce AC-3 stereo dei due dischi sono invece identiche (NCC 1 sull'ancora). TehMaat/dyadrr#32, proposta B.
     - **Sicurezza:** un tratto davvero diverso (una scena sostituita, MvC) non corrisponde su nessuna traccia, e resta senza corrispondenza. Una coppia che sull'ancora non concorda con S entro un fotogramma non si usa. Soglie e taratura non cambiano; la seconda prova costa una lettura in più solo sui punti che altrimenti rifiuterebbero.

   Senza questo quarto esito, una scena in più nel donatore verso la fine del film passerebbe per "non conclusiva", e il merge riuscirebbe con l'italiano fuori sincrono per tutto l'ultimo tratto.
4. **S definitivo** = mediana degli spostamenti dei punti coerenti, riportata con la sua dispersione.
5. **Deriva.** È la pendenza di una retta robusta che descrive lo spostamento in funzione della posizione nel film. Si misura in ms all'ora; il report dà anche la deriva totale in ms sul tratto verificato. Si controlla **prima** delle contraddizioni, così una tendenza lineare viene riportata come `DRIFT` e non come contraddizione.
6. **Forma della contraddizione.** Quando ci sono punti contraddittori, il report descrive come cambia lo spostamento:
   - un solo salto, con posizione e ampiezza in ms e in fotogrammi;
   - più salti;
   - rumore.

   Un salto di 1–2 fotogrammi indica di solito un master diverso o una giunzione nel rip (§16), non una versione diversa del film.
7. **Più punti dove servono.** Se troppi punti sono non conclusivi, se ne aggiungono nei tratti scoperti, fino a un massimo (60, `maxCheckpointCount`). Il report distingue i punti previsti da quelli aggiunti.
   - **Quando (0.7):** finché i punti coerenti (dalla 0.24 anche gli spostati) non soddisfano la regola di §9.3 (quanti, buco massimo, primo e ultimo 10%), e solo se non ci sono punti contraddittori o senza corrispondenza: con quelli la decisione è già un rifiuto. Non per abbassare la quota di non conclusivi: l'avviso `MANY_INCONCLUSIVE` deve dire com'è il film, non quanti punti si sono aggiunti.
   - **Dove:** uno alla volta, a metà del buco più lungo tra due punti coerenti, o tra un confine e il primo punto coerente. Un punto aggiunto si sposta sul contenuto al più di un quarto del buco. Un buco in cui il punto aggiunto non risulta coerente non si riprova; un buco più corto di una finestra non si divide.
8. **Dove ci si ferma.** Con un punto contraddittorio o senza corrispondenza le misure finiscono lì: la decisione rifiuta prima di arrivare ai confini e al trasferimento (§9.6). Con `--video-check` acceso si legge prima il video (§4.10); con `merge` e il video costante le misure continuano con le ricerche oltre i confini e il trasferimento.

### 4.6 Confini del materiale in comune

P2 ammette intro e code **diverse**, non solo in più. Bisogna quindi sapere dove comincia e dove finisce il tratto allineato con S.

- **Ricerca dei confini.** Si fa prima dei punti di conferma: si parte dalle ancore coerenti (§4.4) e si va indietro verso l'inizio, poi avanti verso la fine, a metà per volta con finestre brevi (le finestre mute si spostano come in §4.5). La precisione è di circa 1 s.
- **Il metodo (0.7):**
  - **"In comune"** vuol dire che il tratto del riferimento ha nel donatore un picco sicuro vicino a S (±1 s, la ricerca vicina di §4.5). Uno spostamento poco diverso, come un salto di qualche fotogramma o una deriva, resta dentro il materiale in comune: lo trovano i punti di conferma, che ne danno la forma (§4.5, punti 5 e 6).
  - **Dove si cerca:** l'inizio tra il primo istante in cui entrambe le tracce della coppia hanno audio, con S, e la prima ancora coerente; la fine tra la fine dell'ultima ancora coerente e l'ultimo istante comune.
  - **Prima l'estremo:** di solito il materiale in comune arriva fin lì, e basta una prova. Altrimenti si dimezza l'intervallo finché è più corto di 1 s.
  - **Finestre:** lunghe come quelle dei punti di conferma finché l'intervallo è più lungo di loro, poi brevi, di 2 s. Una prova sbagliata all'inizio, quando l'intervallo è largo, sposterebbe il confine di metà intervallo: lì servono le finestre più robuste.
  - **Finestre mute:** si spostano sul contenuto più vicino, entro 60 s e strettamente dentro l'intervallo (a più di 0,5 s dai suoi estremi), così ogni prova lo restringe. Se intorno è tutto muto, il tratto muto resta fuori dal materiale in comune. Al massimo 50 prove per confine: la metà per volta ne usa una dozzina, il tetto garantisce che la ricerca finisca.
  - **Finestre sotto E_min con un picco sicuro (0.38, TehMaat/dyadrr#27):** prima di spostarla, una finestra sotto E_min si correla comunque; se ha un picco sicuro vicino a S è **in comune**, e la prova vale lì. E_min serve a non giudicare dove non si può, non a escludere un tratto che risponde: nel silenzio vero un picco sicuro non c'è. Su Cometa di Latta (fase 2) l'audio sta sotto −50 dBFS per i primi 48 s, una dissolvenza da −100 a −55 dBFS che dai 16 s corrisponde in ogni finestra da 2 s (NCC 0,61–0,98, rapporto 3–12, a 1–3 ms da S); il confine iniziale cadeva a 48,75 s, dove l'audio supera E_min, e chiedeva `--edge-mismatch` per un'intro che non è diversa.
  - **Picco a S poco netto (0.35, TehMaat/dyadrr#60):** una prova con un picco **somigliante** a S (NCC almeno θ_ncc, a meno di un fotogramma da S) ma **poco netto** (rapporto sotto θ_rapporto) non sposta il confine: è la stessa situazione che rende non conclusivo un punto di conferma (§4.5, punto 3). Con la metà per volta, contarla come un tratto diverso quando l'intervallo è largo taglia via metà film: su Cometa di Latta (fase 2) la prova di metà del confine finale è caduta su una musica continua a 98,7 min (NCC 0,96, rapporto 1,06) e il materiale in comune si è fermato al 66,8% del film, mentre a 122 min il film era ancora a S (NCC 0,92, rapporto 1,38). Si riprova con la stessa finestra a ±20, ±40, ±60 s dalla prova (`EDGE_SIMILAR_STEP_MS`, `EDGE_SIMILAR_STEPS`, costanti del metodo), prima verso il bordo del film, solo strettamente dentro l'intervallo; decide la prima prova con un picco sicuro (in comune) o senza picco somigliante a S (diverso). Se sono tutte somiglianti o mute, il confine si sposta come per un tratto diverso: la scelta prudente, com'era prima. I 60 s sono quelli delle finestre mute; una musica più lunga intorno alla prova resta un limite, che la copertura (§9.3) fa vedere. Un tratto davvero diverso non ha un picco somigliante a S, quindi resta fuori dal materiale in comune come prima; e un picco somigliante non conferma niente: lo dicono i punti di conferma, che lì sono non conclusivi.
  - **Precisione:** circa 1 s. Una finestra a cavallo del confine può ancora trovare il picco, quindi il confine può cadere fino a una finestra breve (2 s) dentro il materiale diverso. Nelle prove (§18): coda tagliata a 100 s, confine a 99,1 s; intro diversa fino a 5 s, confine a 4,5 s; 4 s tolti a 60 s, confine a 61,4 s.
- **Prima del confine iniziale e oltre quello finale** si cerca nel donatore una corrispondenza con qualsiasi altro spostamento:
  - se c'è, il film continua a un altro spostamento, cioè c'è una modifica a metà film, e il merge si rifiuta;
  - **vicino al bordo (0.27, decisione 10):** se il riferimento ha oltre il confine al più `longGapWithoutItalianMs` (10 min), non si rifiuta: sono titoli di coda, outro o loghi diversi. Su quel lato l'italiano si taglia sempre al confine, come con `--edge-mismatch drop`, e la scelta non si chiede: con `keep` l'italiano oltre il confine sarebbe fuori sincrono. Avviso `EDGE_CONTINUES_ELSEWHERE`, con il tratto del riferimento oltre il confine. Su Casa Volante gli outro Disney e Pixar sono 30 s più avanti nel BD italiano, che ha i crediti italiani prima degli outro; su Ora Zero e Trenta i titoli di coda si spostano di 1,8 s (§18). Il rischio è una versione diversa con una scena tolta negli ultimi minuti: l'italiano non va mai fuori sincrono, manca solo oltre il confine, e la copertura (§9.3) resta un limite;
  - se non c'è, la coda è davvero diversa.
  - **Come (0.7):** se il riferimento ha almeno 2 s oltre il confine, fino a 3 finestre per lato, lunghe come quelle dei punti di conferma (o meno, se il tratto è più corto): la prima accanto al confine, le altre distribuite fino all'inizio o alla fine della traccia. Ognuna si cerca su tutto l'intervallo ±(S_max + 60 s).
  - **Il film ancora a S oltre il confine (0.38, TehMaat/dyadrr#27):** le prove con un picco sicuro **entro la tolleranza** da S, una dopo l'altra a partire da quella accanto al confine, spostano il confine fino alla fine della loro finestra. La prima prova che non lo è ferma lo spostamento: oltre, il film non è verificato. Il report segna i lati spostati (`commonMaterial.extended`); la distribuzione dei punti (§9.3) resta sul materiale della ricerca, dove i punti sono stati messi, la copertura usa quello spostato. Su un film d'animazione della fase 1 il confine finale era a 93,75 min su 96,1, con il film ancora a S a 94,9 min nei titoli di coda.
  - **Con il video (0.39, TehMaat/dyadrr#67):** con `--video-check merge` e il video costante (§4.10) lo spostamento è quello del video, e le tracce di misura se ne scostano. Le prove qui sopra spostano allora il confine se il picco sicuro è **entro la fascia** `videoAudioBandMs` dallo spostamento del video, come per dire se il film continua altrove (§9.6). Poi, dove l'audio non basta, il confine si cerca **con il video**, sul tratto tra il confine e il bordo del film (dove ci sono i due video e le tracce della coppia):
    - a metà per volta, come con l'audio, con finestre di video lunghe `videoWindowMs`, prima quella al bordo; una finestra è **in comune** se è valida (almeno `videoMinCuts` tagli accoppiati) a meno di mezzo fotogramma dallo spostamento del video, **a un altro spostamento** se è valida oltre, **insufficiente** se ha pochi tagli;
    - una finestra insufficiente (titoli di coda, nero, un dialogo lungo) si riprova a una e due finestre di distanza, prima verso il bordo; decide la prima valida, e se non ce n'è il confine si ferma lì, come per un tratto diverso: la scelta prudente;
    - il confine si sposta fino alla fine (o dall'inizio) dell'ultima finestra in comune: la precisione è una finestra. Al più 30 finestre per lato, più le riprove;
    - una finestra a un altro spostamento oltre il confine dice che il film continua altrove, con le stesse regole delle prove dell'audio (sotto, e §9.6);
    - il report segna le finestre in `measurement.video.edges`, e i lati spostati in `commonMaterial.extended` come per le prove.
    - **Perché:** su Sciame di Vetro (fase 2, UHD contro BD 1080p) il video è costante a −2044 ms in 12 finestre su 12, ma nell'ultima parte del film i due mix inglesi si somigliano poco (NCC 0,25–0,50 nei punti di conferma da 76 min): la ricerca del confine si ferma a 101,6 min su 129,5, la copertura è il 78,5% e la coppia è rifiutata con `LOW_COVERAGE`. A 115,5 min una prova oltre il confine trova il film a −1997,5 ms, a 47 ms dal video, ma la prova accanto al confine è poco netta e la ferma; e anche contata si arriverebbe all'89,3%.
  - **I titoli verificati con la musica e le immagini (0.45, TehMaat/dyadrr#87):** quando il confine finale cade vicino ai titoli di coda (§4.11: non prima del loro inizio meno `endingToleranceMs`, riconosciuto o dato con `--credits-start`), il tratto dal confine alla fine del film in comune (dove ci sono i due video e le tracce della coppia) si confronta ancora con il donatore, allo spostamento S (quello del video, se c'è):
    - **prima la musica:** sulle tracce della coppia di misura, su **L+R** (nei titoli c'è la colonna sonora, non il dialogo del centrale), finestre lunghe come i punti di conferma, una al confine, una che finisce alla fine e altre in mezzo, circa una al minuto (al più 15). Una finestra è **in comune** con un picco sicuro entro la tolleranza da S (entro la fascia `videoAudioBandMs` con S dal video), **a un altro spostamento** con un picco sicuro più in là, **muta** sotto E_min, altrimenti **non conclusiva**;
    - **le prove in ordine dal confine:** ognuna in comune porta il confine alla fine della sua finestra, le mute si saltano, la prima a un altro spostamento o non conclusiva ferma il cammino. Se si arriva in fondo con almeno 2 prove in comune (o tutte, se sono meno) i titoli sono **confermati** e il materiale in comune arriva alla fine del film;
    - **poi le immagini, solo se la musica non è conclusiva:** dal punto in cui la musica si è fermata, prove di 3 s di fotogrammi del riferimento, circa una ogni 2 minuti (al più 6), cercate nel donatore ±2,5 s intorno a S. Tutti i fotogrammi del tratto (non solo i chiave), ridotti a 256×144 in grigi, si confrontano insieme a ogni allineamento con quelli del donatore (NCC): una scritta che scorre sta nello stesso punto dello schermo allo stesso istante, a qualunque risoluzione. Una prova è **in comune** se il picco arriva a `creditsImageNccMin`, ad almeno 1 s dal picco la somiglianza cala di `creditsImageMargin` (le immagini si muovono: una scritta ferma somiglia a sé stessa a ogni spostamento) e S cade nel picco (gli allineamenti entro 0,02 dal massimo, più un fotogramma per parte); **a un altro spostamento** se il picco è netto ma lontano da S; **uniforme** (nero) se i grigi quasi non variano, e si salta come una prova muta. Le regole del cammino sono le stesse della musica;
    - con la musica a un altro spostamento le immagini non si guardano: i titoli sono diversi, e l'italiano si taglia al confine come per un altro spostamento vicino al bordo (`EDGE_CONTINUES_ELSEWHERE`, §9.6), anche se i titoli durano più di `longGapWithoutItalianMs`: sono titoli, non film;
    - non si fa se il confine finale è dato a mano dentro quello misurato, se oltre il confine c'è già una prova a un altro spostamento, o senza titoli;
    - **perché:** su Sciame di Vetro (fase 2) il confine finale si fermava a 1:59:02, alla fine dell'ultima finestra del video con i tagli, e i titoli su nero cominciano a 1:59:17: gli ultimi 15 s di film, con l'ultima battuta, restavano senza italiano, e i titoli (oltre 10 minuti, la stessa musica nei due dischi) anche. Il controllo del finale (§9.7) lo lasciava passare: 15 s stanno dentro `endingToleranceMs`. Fino alla 0.44 lo studio diceva che i titoli non si possono verificare; con la musica (lo stesso confronto dei punti di conferma) e con le immagini (la scritta) di solito si può;
    - **report:** `measurement.creditsCheck` (§11.3), con il tratto, lo spostamento e la fascia, le prove della musica e, se guardate, delle immagini con il loro esito, il verdetto e fin dove arriva il materiale in comune; `commonMaterial.creditsVerified`; `verifiedEndMs` arriva fin dove sono arrivate le prove in comune. La lettura si conta nei byte letti.
  - **Il riferimento muto oltre il confine (0.38):** se oltre il confine ogni finestra da 2 s del riferimento, sul centrale e su L+R, sta sotto **−70 dBFS** (`SILENT_BEYOND_DBFS`, costante del metodo), l'originale lì non si sente: l'italiano si taglia al confine, come con `--edge-mismatch drop`, e la scelta non si chiede (§5). Il report lo segna in `commonMaterial.silentBeyond`. −70 dBFS sta molto sotto E_min: un tratto appena udibile resta una scelta dell'utente.
- **Confini dati a mano (0.44):** `--common-start <h:mm:ss>` e `--common-end <h:mm:ss>` dicono dove comincia e dove finisce il materiale in comune, sulla linea del tempo del riferimento (TehMaat/dyadrr#85). Chi guarda i fotogrammi del film (in Wayfinderr la timeline, TehMaat/wayfinderr#168) vede dove due edizioni smettono di essere uguali: un outro diverso, una scena in più, un logo. È un fatto della coppia, come l'inizio dei titoli (§4.11), non una soglia: la taratura non cambia.
  - **Restringere:** un confine dato dentro il materiale in comune misurato lo restringe. Dentro quello della ricerca si applica subito dopo la ricerca, prima dei punti di conferma: i punti si mettono tra i confini dati (anche la loro distribuzione, §9.3, si conta lì), e un tratto diverso oltre non li contraddice. Su quel lato non si fanno le prove oltre il confine né la ricerca con il video.
  - Un confine dato oltre quello della ricerca ma dentro quello spostato dalle prove (il film ancora a S, o con il video) vale lo stesso: lo spostamento si ferma lì.
  - **Allargare (0.45, TehMaat/dyadrr#87):** un confine dato oltre quello misurato (dopo le prove, il video e la verifica dei titoli) lo allarga fin lì: chi ha guardato il film sa dove finiscono le scene e cominciano i titoli, anche dove Dyadrr non ha più niente da confrontare (titoli su nero, un mix diverso). Vale fin dove i due file hanno film in comune (le tracce della coppia e i due video, con S); oltre, fino a quel limite. Non vale se tra il confine misurato e quello dato c'è una prova a un altro spostamento (le prove dell'audio oltre il confine, le finestre del video, le prove della verifica dei titoli): resta quello misurato, con l'avviso `COMMON_BOUNDARY_IGNORED` che dice dove (§12); né se oltre il confine misurato i due file non hanno film in comune. Quando vale, l'avviso `COMMON_BOUNDARY_EXTENDED` dice quanti ms si prendono senza una verifica, e il report lo segna in `commonMaterial.extendedByHand`. Fino alla 0.44 un confine fuori non valeva mai: tenere italiano dove l'audio non conferma S è il rischio che l'utente prende guardando il film, e il report lo dice. Il rischio è un taglio del montaggio proprio in quel tratto: senza prove non si vede.
  - **Italiano:** sul lato di un confine dato che vale, l'italiano si taglia sempre al confine, come con `--edge-mismatch drop`, e la scelta non si chiede (§5).
  - **Oltre un confine dato** il film non conta: le prove fatte lì restano nel report, ma non dicono che il film continua a un altro spostamento (§9.6). Il rischio è quello di un outro diverso vicino al bordo: l'italiano non va mai fuori sincrono, manca solo oltre il confine. Restano la copertura (§9.3) e il controllo del finale (§9.7): un confine finale lontano dalla fine, o più di `endingToleranceMs` prima dei titoli di coda, fa rifiutare la coppia come se lo avesse misurato Dyadrr.
  - Un valore fuori dal video del riferimento, o un inizio non prima della fine, è `BAD_ARGUMENTS`, dopo aver letto gli ingressi e prima di misurare, come `--credits-start`.
  - **Report:** in `commonMaterial` i valori dati (`given`, `null` se non dati), i lati in cui valgono (`manual`), quelli in cui allargano (`extendedByHand`, dalla 0.45) e i confini misurati (`measuredStartMs`, `measuredEndMs`: fin dove si è cercato su un lato con il confine dato applicato prima dei punti, altrimenti quelli finali senza l'opzione); in `arguments` `commonStartMs` e `commonEndMs`.
  - Non hanno una variabile d'ambiente: cambiano da film a film, come `--credits-start`.
- **Report:** inizio e fine del materiale in comune, e il tratto effettivamente verificato (dal primo all'ultimo punto coerente).
- **Copertura** = lunghezza del materiale in comune ÷ durata del video di riferimento, misurata. Dalla 0.41, con i titoli di coda riconosciuti (§4.11): materiale in comune prima dei titoli ÷ (inizio dei titoli − inizio del video). I titoli non sono film: non contano come film non verificato. Dalla 0.45 si verificano quando il confine si ferma vicino a loro (sopra), per portare l'italiano fino alla fine; quando non si può (dischi diversi, nessuna musica, scritta ferma) restano fuori come prima.

### 4.7 Controllo di trasferimento (ipotesi H1)

S viene misurato sulla lingua di misura e applicato alla traccia italiana. Funziona solo se, dentro il donatore, l'italiano è allineato con quella lingua.

- **Di solito è vero.** Ma un doppiaggio adattato da un altro master può avere uno sfasamento costante di qualche fotogramma, e una traccia etichettata "ita" può essere in realtà un commento.
- **Come si controlla:** il doppiaggio italiano condivide musica ed effetti con la versione originale. Quindi, dentro il donatore, italiano e lingua di misura correlano a spostamento circa zero sui canali **non centrali**.
- **Cosa si fa:** si misura in 3–5 punti, senza costi di lettura aggiuntivi rilevanti.
  - **Come (0.7):** 5 punti, al centro di 5 intervalli uguali del materiale in comune, nella posizione corrispondente del donatore. Si confronta la traccia italiana principale (§8) con ogni traccia del donatore nella lingua di misura (esclusi commenti e audiodescrizioni, come in §4.2), nella stessa lettura, con la ricerca vicina (±1 s). Lo spostamento si misura come S: posizione nella lingua di misura − posizione nell'italiano; quello corretto per l'italiano sarebbe S più questo valore.
  - **Segnale:** L+R se entrambe le tracce hanno il centrale, perché lì il dialogo non c'è. Altrimenti (L − R)/2: in una traccia stereo il dialogo sta al centro, cioè uguale in L e R, e la differenza lo toglie, mentre musica ed effetti stereo restano. Se (L − R)/2 è muto (un mono su due canali) si torna a L+R per quel punto, letto nella stessa lettura; L+R anche se una delle due tracce non ha L e R.
  - **Quale traccia (0.17):** vale quella con più picchi sicuri; alla pari, lo stesso codec dell'italiano, poi la stessa classe (con o senza perdite), poi la traccia della coppia scelta, poi l'ordine del file. Tracce di codec diversi possono essere sfasate tra loro di qualche decina di ms anche nello stesso disco: su Piccoli Malvagi 4 l'italiano E-AC-3 e l'inglese AC-3 erano entrambi a −23 ms dall'inglese TrueHD. Con la sola traccia della misura, poi, un commento scelto come coppia (§4.2) non correla con l'italiano. Il report elenca ogni traccia provata con il suo esito.
  - Uno sfasamento costante diverso da zero dà l'avviso `ITALIAN_TRANSFER_OFFSET`, con il valore: oltre la tolleranza per punto se la traccia usata ha lo stesso formato dell'italiano, oltre `transferCrossFormatToleranceMs` (40 ms) se è di un altro formato (0.28, decisione 3). Tra tracce Dolby compresse e tracce senza perdita dello stesso disco ci sono 20–30 ms anche quando l'italiano è perfetto (Martello di Vetro, Piccoli Malvagi 4, Talpa del Mais, Tasso Volante 2, §18): con 10 ms l'avviso scattava su merge buoni.
  - Nessuna correlazione da nessuna parte dà l'avviso `ITALIAN_UNVERIFIED`.
  - Sono solo avvisi, e restano tali (0.28, decisione 4): in fase 1 hanno avvisato su cinque merge buoni e mai su un italiano davvero fuori sincrono con l'inglese a posto. Si rivede solo se una coppia lo mostra.
- **Seconda misura indipendente:** lo stesso confronto, fatto sul file finale tra italiano e lingua di misura del riferimento, controlla S in modo indipendente. È inserito anche tra le verifiche dopo il merge (§9.5), con i suoi avvisi: `OUTPUT_TRANSFER_OFFSET` e `OUTPUT_TRANSFER_UNVERIFIED`.

### 4.8 Integrità degli ingressi

- **Il rischio:** un MKV troncato riporta comunque la durata completa nell'intestazione. ffmpeg legge una finestra oltre il punto di troncamento senza errori e restituisce zero campioni, e mkvmerge unisce il file senza avvisi.
- **Controllo prima di misurare:** il timestamp più alto letto dagli ultimi cluster del file non deve restare prima della durata dichiarata oltre una tolleranza (0.30: può invece superarla, perché un blocco che finisce dopo l'ultimo fotogramma, come un sottotitolo che si chiude un secondo più tardi, non è un troncamento); per ogni traccia usata, l'ultimo timestamp reale deve corrispondere alla sua durata nei tag statistici, se ci sono. Altrimenti è errore `INPUT_TRUNCATED`. La fine di ogni traccia non si confronta con la durata del file: audio e sottotitoli possono finire legittimamente prima del video (§5).
- **Come si legge la coda.** Dyadrr legge da sé gli ultimi byte del file e ne riconosce i cluster Matroska, senza ffmpeg: un file troncato ha perso l'indice (Cues), che mkvmerge scrive in fondo, e ffmpeg cercherebbe la fine leggendo tutto il file. Si parte dagli ultimi 8 MiB e si raddoppia, fino a 256 MiB, finché ogni traccia controllata ha il suo ultimo pacchetto oppure il tratto letto arriva prima del punto in cui la traccia dovrebbe finire.
- **Fine di un pacchetto:** timestamp più durata. La durata è quella del blocco (BlockDuration) se c'è, altrimenti la durata predefinita della traccia per il numero di fotogrammi del blocco.
- **Durata dichiarata:** quella dell'intestazione del segmento. mkvmerge la scrive come fine più alta meno il primo timestamp del file; si accetta anche la fine più alta contata da zero, perché altri programmi possono scriverla così.
- **Tracce controllate:** audio e video. La fine attesa è il primo timestamp della traccia (`minimum_timestamp` di mkvmerge -J) più la durata dei tag statistici (`DURATION`).
  - I sottotitoli non si controllano: sono sparsi, e l'ultimo può stare molto prima della coda. Un troncamento lo trova comunque il controllo sul file.
  - Una traccia senza tag statistici, o la cui fine attesa cade prima del tratto letto, risulta "saltata".
  - Una traccia senza pacchetti nel tratto letto, quando il tratto arriva prima della sua fine attesa, è troncata.
- **Tolleranza:** un solo parametro di taratura, per il file e per le tracce (`integrityToleranceMs`, 1 s, **provvisorio**, §9.2). Assorbe l'ultimo fotogramma o pacchetto senza durata esplicita; si controlla sui rip reali di MakeMKV (§15, fase 0).
- **Quando non si può verificare:** senza durata dichiarata, o senza nessun cluster negli ultimi 256 MiB, il file risulta troncato. Meglio un errore da correggere che un merge su un file forse incompleto.
- **Esito:** il report degli ingressi riporta durata dichiarata, fine più alta, fine attesa e fine letta di ogni traccia (§11.2); la decisione lo usa nel controllo `integrity` (§9.6).
- **Finestra vuota:** una finestra che decodifica zero campioni, o troppo pochi (meno del 90% di quelli attesi, §4.3), è un errore (`INPUT_UNREADABLE`) e non un punto non conclusivo.

### 4.9 Precisione e accuratezza

| | Valore | Note |
|---|---|---|
| **Ripetibilità** | circa ±1 ms per finestra | Matroska memorizza i tempi al millisecondo |
| **Accuratezza** | errore atteso sotto circa 11 ms | Due codec diversi nella coppia di misura (per esempio TrueHD contro AC3) possono introdurre un errore sistematico di qualche millisecondo, dovuto al ritardo dei codec. È ben dentro la tolleranza del labiale (circa +45/−125 ms). L'obiettivo è ±5 ms |
| **Come si riduce** | | Coppie lossless con lossless, poi stesso codec. In fase 1 si misura l'errore su dischi che hanno lo stesso mix in due codec (§15) |

### 4.10 Spostamento del video (0.36)

Quando i punti di conferma si contraddicono, l'audio da solo non distingue due casi: un master diverso, con il video che salta, oppure due tracce della lingua di misura che non vanno a tempo tra loro, con il video identico. Su Lanterna Grigia (fase 2, TehMaat/dyadrr#59) il video dell'UHD e del BD è lo stesso, a 78 fotogrammi fissi (3253 ms), e sono i due inglesi a scostarsene, da −16 a +121 ms, rullo per rullo. Lo spostamento del video si misura dai **tagli di scena**.

- **Impostazione:** `--video-check off|diagnose|merge`, o la variabile `DYADRR_VIDEO_CHECK`, con la precedenza e la validazione delle scelte (§10.1); per default `off`. Non è una scelta di §10.1: decide che cosa misura l'analisi, non come si costruisce il file, e vale per `analyze` e per `merge`. Il report la registra in `arguments`.
  - `off`: il video non si legge; l'analisi è quella di prima.
  - `diagnose`: il video si legge; il rifiuto resta, ma il messaggio e il report dicono che cosa fa il video.
  - `merge`: come `diagnose`; in più, con il video costante, la coppia può passare allo spostamento del video (§9.6), e il merge lo chiede sempre all'utente (`--video-offset`, §10.1).
  - **Perché spento:** decodificare il video 4K (HEVC 10 bit, anche Dolby Vision) senza decodifica hardware è lento: su 2 vCPU l'analisi può durare decine di minuti in più. Wayfinderr lo attiva da `.env` o dalla GUI (TehMaat/wayfinderr#138).
- **Quando:** solo se, con l'impostazione accesa, i punti di conferma hanno almeno un punto contraddittorio o senza corrispondenza: dove oggi la misura si ferma (§4.5, punto 8). Non per le ancore in disaccordo, la deriva o i confini: lì il rifiuto resta com'è.
- **Tratti dell'audio (0.40):** i punti di conferma, in ordine di posizione, si dividono in **tratti**, uno per gradino dell'audio: una corsa di punti con un picco sicuro allo stesso spostamento (entro la tolleranza dal primo del tratto, come nella forma della contraddizione, §4.5 punto 6), o una corsa di punti senza corrispondenza. Un tratto può avere un punto solo. I punti non conclusivi non contano per nessun tratto e non lo interrompono.
- **Finestre (0.40):** finestre di `videoWindowMs` (60 s).
  - **Una per tratto:** centrata sul punto del tratto più vicino al suo centro, così cade su contenuto già letto. Una finestra non valida si riprova una volta, sul punto successivo per vicinanza al centro; un tratto di un punto solo, o con il secondo punto nella stessa finestra, una finestra più in là (più in qua se non c'è posto). Poi il tratto resta senza finestra valida.
  - **Buco massimo:** finché un tratto del materiale in comune senza una finestra valida (tra due finestre valide, o tra un confine e la finestra valida più vicina) supera `videoMaxGapMs` (30 min), una finestra in più a metà del più lungo; un buco in cui la finestra in più non è valida non si riprova. Un tratto lungo e uniforme resta coperto come con le finestre uniformi di prima.
  - **Nel donatore** la finestra è quella allo spostamento dell'audio del tratto (dell'ancora per i punti senza corrispondenza e per le finestre del buco massimo), allargata della ricerca vicina (±1 s, §4.5): così i due elenchi di tagli sono confrontabili anche se l'audio sbaglia di qualche decina di ms, e un gradino di più di un secondo si legge lo stesso.
  - **Prima della 0.40** erano `videoWindowCount` (12) finestre al centro di altrettanti intervalli uguali del materiale in comune, con almeno `videoMinWindows` (6) valide: un gradino corto poteva cadere tra due finestre (su Sciame di Vetro il gradino a −2083 ms, un punto solo a 32 min), e la decodifica del 4K costava 12 finestre anche con un salto solo.
- **Lettura:** un processo ffmpeg per finestra e per file, sul solo video: timestamp non ribasati (`-copyts`, come l'audio, §4.3), taglio sui timestamp decodificati (`trim`), quadro ridotto a 320 px di larghezza, `select='gt(scene,θ_scena)'` e `showinfo`. Si tengono solo i timestamp dei fotogrammi scelti, nella base dei tempi del filtro. È una lettura, non una ricodifica: P1 resta intatta. La soglia `videoSceneThreshold` è 0,12: con 0,3 su Lanterna Grigia i tagli c'erano in 3 finestre su 7, perché l'HDR dell'UHD abbassa il punteggio di scena.
- **Accoppiamento in una finestra:** per ogni coppia (taglio del riferimento, taglio del donatore) con una differenza entro ±1 s dallo spostamento dell'ancora, la differenza è uno spostamento candidato. Vale il candidato con più tagli del riferimento che hanno un taglio del donatore entro **mezzo fotogramma** (a parità, il più vicino all'ancora). Lo spostamento della finestra è la mediana delle differenze dei tagli accoppiati; la finestra è **valida** se i tagli accoppiati sono almeno `videoMinCuts` (3). Un caso: con 24 tagli per finestra, un candidato sbagliato ne accoppia in media meno di uno.
- **Esito:**
  - `changes`: due finestre valide non concordano, cioè una è a mezzo fotogramma o più dalla mediana delle valide. Il video cambia: la contraddizione è vera.
  - `constant`: le finestre valide concordano, **ogni tratto dell'audio che blocca ha una finestra valida** (dalla 0.40 ogni tratto, prima almeno `videoMinWindows` valide; dalla 0.48 solo i tratti che bloccano) e nessun tratto senza una finestra valida (tra due finestre valide, o tra un confine del materiale in comune e la finestra valida più vicina) supera `videoMaxGapMs` (30 min). Lo spostamento del video è la mediana delle finestre valide, arrotondata all'intero; il report dà anche i fotogrammi.
  - **Tratti che bloccano (0.48, TehMaat/dyadrr#93):** un tratto blocca se ha almeno un punto contraddittorio o senza corrispondenza; uno con tutti i punti coerenti o spostati sotto il fotogramma no, perché lì l'audio conferma già S. Anche i tratti che non bloccano hanno la loro finestra, e se è valida conta come le altre (un video che cambia lì dà `changes`); se non è valida, non rende il video `insufficient`. Le tracce di misura restano da confrontare con lo spostamento del video punto per punto (la fascia, §9.6), anche nei tratti che non bloccano. Nel report `blocking` di ogni tratto (assente nei report di prima: vale come `true`).
  - `insufficient`: tagli troppo pochi, un tratto che blocca senza finestra valida, o un buco oltre `videoMaxGapMs`.
  - `insufficient`: altrimenti (tagli troppo pochi o mal distribuiti, o un tratto dell'audio senza una finestra valida: lì non si sa se il video cambia). Si resta al rifiuto; il messaggio dice quanti tratti sono senza finestra.
- **Report:** `measurement.video` (§11.3): modo, esito, spostamento in ms e in fotogrammi, e ogni finestra con posizione, durata, tagli trovati nei due file, tagli accoppiati e spostamento; dalla 0.40 i tratti dell'audio (`stretches`: primo e ultimo punto, spostamento dell'audio, punti) e per ogni finestra il suo tratto (`stretch`, `null` per quelle del buco massimo); dalla 0.39 `edges`, le finestre oltre i confini con il lato e l'esito (§4.6). I byte letti si sommano a quelli dell'audio.
- **Oltre i confini (0.39):** con `merge` e il video costante, il video cerca anche i confini del materiale in comune dove l'audio non basta (§4.6). È una lettura in più, solo in quel caso: con una ricerca a metà per volta, qualche finestra per lato.
- **Costanti del metodo** (§9.2): il quadro a 320 px, la ricerca ±1 s e il mezzo fotogramma dell'accoppiamento. Sono parametri di taratura, **provvisori**: soglia di scena, durata delle finestre, tagli minimi, buco massimo e la fascia `videoAudioBandMs` della decisione (§9.6). Dalla 0.40 il numero delle finestre e le finestre valide minime non sono più parametri: li danno i tratti dell'audio (taratura 8).
- **Cosa non vede:** un italiano doppiato su un montaggio diverso dal suo stesso disco; per questo il controllo di trasferimento (§4.7) resta com'è. Una scena sostituita da un'altra della stessa durata tra due finestre. Frame rate diversi (TehMaat/dyadrr#34): il controllo strutturale li rifiuta prima.

### 4.11 Titoli di coda (0.41, 0.42, 0.43)

Su **ogni coppia** che arriva fin qui, dopo il controllo di trasferimento, Dyadrr stima dove cominciano i **titoli di coda** del riferimento (TehMaat/dyadrr#69). Serve a due cose: la copertura sul film senza i titoli (§4.6, §9.3) e il controllo del finale (§9.7). I titoli di testa restano fuori: non tutti i film li hanno, e non si riconoscono bene.

- **Perché:** su una coppia vista dal maintainer l'italiano è stato tagliato circa 5 minuti prima della fine del film (oltre il confine del materiale in comune l'italiano si scarta), e 5 minuti su due ore stanno dentro il 10% che `minCoverage` lascia non verificato: il film finiva senza italiano, e la coppia passava. Su Sciame di Vetro (UHD contro BD 1080p) i titoli durano circa 11 minuti su 129,5 e contano come film non verificato.
- **Dove si cerca:** la **finestra dei titoli** va dalla fine del video del riferimento meno la durata massima dei titoli, `creditsMaxMs` (15 min) o `creditsMaxFraction` (15%) del film, la minore. Ogni segnale dà un istante sulla linea del tempo del riferimento, o niente.
- **I quattro segnali:**
  - **Sottotitoli:** la fine dell'ultimo evento di ogni traccia di sottotitoli completa (non forced, non commento: la classificazione di §7) dei due file, il donatore riportato con S. Si legge dall'**indice** del MKV (Cues: per ogni blocco indicizzato istante e durata; mkvmerge indicizza ogni sottotitolo), senza programmi esterni e senza leggere il file intero; un file senza indice non dà il segnale. Dalla 0.42 una traccia che l'indice non ha (MakeMKV indicizza solo il video: TehMaat/dyadrr#81) si legge dai **blocchi**, dall'inizio della finestra (per il donatore riportato con S) alla fine del file: si parte dal cluster dell'indice del video più vicino prima, e di ogni blocco si legge solo l'intestazione (traccia, istante, durata), saltando il contenuto. Costa più dell'indice, ma meno di leggere il file. Vale la fine condivisa dal gruppo più numeroso di tracce (entro la tolleranza dell'accordo, a parità il più tardo): le tracce che continuano molto oltre le altre (canzoni dei titoli, per non udenti) restano fuori.
  - **Capitoli:** l'inizio dell'ultimo capitolo del riferimento (ffprobe), se cade nella finestra e non prima della fine dei sottotitoli meno la tolleranza dell'accordo: un capitolo dei titoli comincia spesso qualche secondo prima che finisca l'ultima battuta, uno molto prima è un capitolo del film.
  - **Audio:** sulla traccia del riferimento della coppia di misura, se ha il canale centrale (altrimenti la prima che ce l'ha), campioni di 2 s ogni 15 s nella finestra, con l'energia del centrale e di L+R (la lettura di §4.3). Un campione è **dialogo** se il centrale non è più basso di `creditsCenterDb` (−10 dB) rispetto a L+R e non è muto (tutti e due sotto E_min). Il segnale è il primo campione non di dialogo dopo l'ultimo tratto di dialogo (almeno 2 campioni di fila): nei titoli c'è solo musica. Senza dialogo nella finestra, o senza musica dopo, niente. Dalla 0.42 dopo l'ultimo tratto di dialogo servono almeno 2 campioni non di dialogo: un campione solo alla fine del film (la musica che sfuma, il silenzio dopo l'ultima nota) non è l'inizio dei titoli (TehMaat/dyadrr#81).
  - **Video:** sul riferimento, solo i **fotogrammi chiave** (`-skip_frame nokey`, con timestamp non ribasati come in §4.10), ridotti a 160 px, con la luminosità media e il punteggio di scena. Si legge intorno agli istanti degli altri segnali (±2 min dal primo all'ultimo), o tutta la finestra se nessuno ne propone. Il segnale è il primo fotogramma scuro (luminosità fino a `creditsDarkLuma`, 40 su 255) dopo l'ultimo tratto chiaro (2 fotogrammi chiave di fila), se da lì alla fine del tratto letto restano almeno 30 s, scuri per almeno il 90%, con al più `creditsMaxCutsPerMin` (2) tagli al minuto (punteggio oltre `creditsSceneThreshold`, 0,3): testo su nero. Poi 3 prove di 20 s tra il tratto letto e la fine del film: se una non è scura, il video non dà il segnale (titoli sopra le immagini, o il film che continua). Dalla 0.42, se il tratto letto è **tutto scuro** (nessun tratto chiaro), i titoli cominciano prima: si legge ancora indietro, 4 min alla volta, fino all'inizio della finestra (con un solo segnale tardo il tratto intorno cade tutto dentro i titoli: TehMaat/dyadrr#81). Senza segnale, il motivo dice quale condizione manca (`no video signal: …`).
  - **Perché il video del riferimento,** e non il file più leggero come proponeva la issue: i titoli sono quelli del riferimento, e sono proprio la parte in cui i dischi differiscono (cartello dell'edizione italiana, loghi, outro: §4.6); leggere il donatore e riportarlo con S darebbe i titoli di un altro disco. I soli fotogrammi chiave costano poco anche in 4K: uno ogni secondo circa, per qualche minuto.
- **Accordo:** il **video deve esserci** (domanda 1 della issue): tra le finestre larghe `creditsAgreementMs` (60 s) che contengono l'istante del video vale quella con più segnali (a parità la più tarda), e servono almeno due segnali. L'inizio dei titoli è il **più tardo** dei segnali che concordano: la scelta prudente, che toglie meno film. Se i titoli durerebbero più della durata massima, il riconoscimento non vale.
  - **Perché il video sempre:** con un finale muto (un'ultima scena di 4 minuti con sola musica) sottotitoli e audio cadono 4 minuti prima dei titoli veri e concorderebbero tra loro: un italiano tagliato lì sembrerebbe a posto. Con il video tra i segnali quel caso non riconosce titoli troppo presto; con titoli sopra le immagini non riconosce niente, ed è un errore prudente: tutto resta come prima della 0.41.
- **Titoli non riconosciuti** (nessun segnale, o segnali che non concordano): niente controllo del finale e copertura come prima; il report lo dice (`reason`).
- **Inizio dato a mano (0.43):** `--credits-start <h:mm:ss>` dice dove cominciano i titoli, sulla linea del tempo del riferimento (TehMaat/dyadrr#83). Chi guarda i fotogrammi del film (in Wayfinderr: TehMaat/wayfinderr#163 e #164) vede l'inizio anche dove i segnali non bastano, come sui rip di MakeMKV o con i titoli sopra le immagini.
  - Prende il posto dell'inizio riconosciuto per la copertura (§4.6, §9.3) e per il controllo del finale (§9.7). I quattro segnali si misurano lo stesso e restano nel report, con l'inizio su cui concordano (`measuredStartMs`) e da dove viene quello usato (`origin`: `measured` o `option`).
  - Se i segnali concordano su un inizio a più di `creditsAgreementMs` dal valore dato, l'avviso `CREDITS_START_DIFFERS` (§12): vale il valore dato, ma chi legge il report sa che i segnali dicono altro.
  - Un inizio fuori dal video del riferimento è `BAD_ARGUMENTS`, dopo aver letto gli ingressi (prima non si sa qual è il riferimento) e prima di misurare.
  - Non ha una variabile d'ambiente: cambia da film a film, come `--original-language`.
- **Scene dopo i titoli:** cadono oltre l'inizio dei titoli e non contano né per il finale né per la copertura; l'italiano lì segue le regole di §4.6 e §5.
- **Titoli verificati (0.45):** con l'inizio dei titoli (riconosciuto o dato) e il confine finale vicino, il tratto fino alla fine si confronta con la musica e, se non basta, con le immagini (§4.6): se è confermato, l'italiano arriva fino alla fine del film. La misura dei titoli si fa ancora dopo il controllo di trasferimento; la verifica subito dopo, nella stessa fase dell'avanzamento (`credits`).
- **Report:** `measurement.credits` (§11.3): finestra, istante di ogni segnale, fine dei sottotitoli di ogni traccia, ultimo capitolo, campioni dell'audio, tratti del video letti (fotogrammi, frazione scura, tagli), segnali che concordano, inizio accettato o `null` con il motivo, byte letti, e il controllo del finale (§9.7). Servono anche alla GUI di Wayfinderr (TehMaat/wayfinderr#152).
- **Costanti del metodo** (§9.2): campioni di 2 s ogni 15 s, 2 campioni di dialogo di fila (e 2 non di dialogo dopo l'ultimo, dalla 0.42), video ±2 min (e 4 min più indietro alla volta se tutto scuro, dalla 0.42), quadro a 160 px, 2 fotogrammi chiave chiari di fila, almeno 30 s di titoli scuri al 90%, 3 prove di 20 s. Parametri di taratura, **provvisori**: tolleranza dell'accordo, durata massima, rapporto centrale/L+R, luminosità, soglia di scena e tagli al minuto (taratura 9).

---

## 5. Piano di inizio e fine

Il piano si calcola dalle **estensioni reali delle tracce**, non dalle durate dei file:
- primo e ultimo timestamp di ogni traccia italiana;
- fine della traccia video del riferimento;
- confini del materiale in comune (§4.6).

La durata di un MKV è quella della traccia più lunga, non quella della traccia italiana.

| Situazione | Risultato, senza ricodifica |
|---|---|
| Il riferimento ha un'intro in più (S > 0) | La traccia italiana parte a S: i primi S ms sono senza italiano |
| Il donatore ha un'intro in più (S < 0) | Si scarta l'italiano che cade prima dell'inizio del film nel riferimento |
| Intro **diverse** (loghi diversi) | Prima del materiale in comune, l'audio italiano della sua intro suona sopra un'intro diversa. Tenerlo o scartarlo è una scelta dell'utente (`--edge-mismatch`, §10.1) |
| Il riferimento ha più coda | La traccia italiana finisce prima: coda senza italiano |
| Il donatore ha più coda (spesso il cartello "edizione italiana") | L'eccesso si toglie o si lascia: scelta dell'utente (`--tail`, §10.1) |
| Code **diverse** | Come per le intro diverse (`--edge-mismatch`, §10.1) |

Le situazioni di inizio e di fine si combinano liberamente.

**Note:**
- **Buco all'inizio.** Non si "inserisce silenzio": in Matroska una traccia che parte più tardi è valida, e il lettore tace finché non arrivano i pacchetti. Il comportamento dei lettori reali va però **provato** (§15, fase 1).
- **Partenza brusca.** Con S < 0 l'italiano può partire a metà di un suono, perché senza ricodifica non ci sono dissolvenze. Si avvisa solo se il livello audio nel punto di taglio supera una soglia.
- **Buco lungo senza italiano.** Se all'inizio o alla fine manca l'italiano per più di una soglia in minuti (per esempio 10, da tarare insieme alla copertura minima di §9.3, che altrimenti rifiuta prima che l'avviso possa scattare), il report avvisa con `LONG_GAP_WITHOUT_ITALIAN`. Vicino ai due confini del materiale in comune deve comunque esserci un punto coerente (regola di §9.3: almeno uno nel primo e nell'ultimo 10%).

**Il metodo (0.8).**
- **Estremi.** Il film va dal primo timestamp del video di riferimento alla fine del suo ultimo fotogramma. L'italiano va dal primo timestamp alla fine dell'ultimo pacchetto delle tracce audio italiane prese (§8; con `--italian` in sospeso, di tutte), spostate di S. La fine è quella letta in coda (§4.8), altrimenti quella dei tag statistici.
- **Caso.** All'inizio l'italiano comincia dopo l'inizio del film (il riferimento ha più intro: quel tratto resta senza italiano), prima (il donatore ha più intro: si taglia all'inizio del film), oppure insieme. Alla fine lo stesso con la fine del film: se l'italiano finisce dopo, la differenza è l'eccesso in coda.
- **Intro e code diverse:** c'è italiano fuori dal materiale in comune, dentro il film. Il materiale in comune comincia più di 1 s dopo il punto in cui comincerebbe l'italiano, o finisce più di 1 s prima del punto in cui finirebbe (al più la fine del film).
  - 1 s è la precisione dei confini: la ricerca si ferma con l'intervallo sotto 1 s (§4.6), quindi un tratto misurato oltre 1 s c'è davvero. Un tratto più corto non conta. Un'intro diversa può invece sfuggire se il confine cade dentro di lei, fino a una finestra breve (2 s, §4.6).
  - Un tratto muto all'inizio o alla fine resta fuori dal materiale in comune (§4.6) e conta come diverso: dal silenzio non si può sapere. Dalla 0.38, se nel riferimento quel tratto è sotto −70 dBFS l'italiano si taglia al confine senza la scelta: l'originale lì non si sente, e non si perde niente (§4.6).
- **Tagli.** All'inizio sull'inizio del film, oppure sul confine iniziale con `--edge-mismatch drop` (o senza chiedere, sul lato di un confine dato a mano, dalla 0.44, §4.6). Alla fine sulla fine del video con `--tail trim`, oppure sul confine finale con `--edge-mismatch drop`. Lo stesso taglio vale per tutte le tracce italiane, audio e PGS (§6.1).
- **Eccesso in coda sotto 1 s:** non conta. Si lascia, senza scelta né avviso: è l'ultimo pacchetto audio oltre l'ultimo fotogramma.
- **`--tail` con code diverse.** Con `--edge-mismatch drop` non serve: il taglio cade sul confine, prima della fine del video. Con `keep` l'italiano resta sulla coda diversa fino alla fine del video, e oltre lo decide `--tail`.
- **Partenza brusca.** Per ogni traccia italiana tagliata all'inizio si misura il livello nei 250 ms dopo il taglio: il più alto tra il canale centrale (se la traccia lo ha) e L+R, letti come in §4.3 e con la sua energia. Oltre −40 dBFS (`abruptStartDbfs`, **provvisorio**, §9.2) scatta `ABRUPT_START`. Si legge una volta per ogni punto di taglio possibile (inizio del film e confine iniziale), con tutte le tracce che vi verrebbero tagliate: così l'effetto di `--edge-mismatch` è noto anche prima della scelta.
- **Buco lungo senza italiano:** dall'inizio del film all'inizio dell'italiano, o dalla fine dell'italiano alla fine del film, oltre 10 minuti (`longGapWithoutItalianMs`, **provvisorio**). Un avviso per estremo.
- **Costanti del metodo:** la precisione di 1 s e il tratto di 250 ms, in `src/plan.ts` (§9.2).

---

## 6. Costruzione del file finale

Si usa mkvmerge, sempre in modalità `--gui-mode` per leggerne l'avanzamento e gli avvisi, come fa Wayfinderr. ffmpeg serve solo per la coda delle tracce FLAC, che mkvmerge non sa dividere (§6.1), e sempre senza ricodificare.

**Strumenti:**
- mkvtoolnix **almeno v57**, la prima versione che gestisce correttamente Dolby Vision;
- ffmpeg/ffprobe per l'analisi; nella costruzione ffprobe legge i pacchetti nei punti di taglio e ffmpeg taglia la coda delle tracce FLAC;
- versioni fissate nell'immagine e scritte nel report.

### 6.1 File intermedio con le sole tracce italiane

Prima si costruisce un file che contiene **solo** l'audio e i sottotitoli italiani (PGS e di testo) del donatore. Lo spostamento (`--sync`) si applica qui, e soltanto qui.

- **Taglio iniziale (S < 0).** mkvmerge scarta interi tutti i pacchetti che iniziano prima dello zero, compreso quello a cavallo dello zero: si perdono fino a circa 32 ms in più per AC3 ed E-AC3, 10,7 ms per DTS, 85–96 ms per FLAC. Il resto della traccia non si sposta di nulla.
- **TrueHD con S < 0.** TrueHD si può decodificare solo a partire da un punto di sincronizzazione completo, che sui Blu-ray può arrivare fino a circa ogni 107 ms. mkvmerge non sposta il taglio su quel punto.

  Il risultato è che la decodifica con ffmpeg, se non riempie i piccoli buchi nei timestamp, suona **tutta** la traccia in anticipo, fino a circa 107 ms (nelle prove 50–67 ms). Lettori e transcoder basati su ffmpeg probabilmente fanno lo stesso: va provato in fase 1.

  **Regola:** si taglia sul primo punto di sincronizzazione t dopo |S|, nel donatore. Una prima passata sposta la traccia di −t, così t cade sullo zero e mkvmerge scarta solo quello che viene prima; una seconda la sposta di S + t, cioè della differenza t − |S| (tra 0 e circa 107 ms). Anche questo fa parte della costruzione dell'intermedio. Così si perdono al massimo circa 107 ms di italiano all'inizio, e nelle prove l'errore è tornato a zero. Fino alla 0.8 il taglio era `--split parts:t-`, che dà lo stesso risultato ma non vale per un taglio fuori dallo zero né insieme a una traccia FLAC (0.9, §18).
- **Taglio finale (se si toglie l'eccesso, `--tail trim`):** `--split parts:` sull'intermedio, alla fine del video di riferimento. Il taglio cade sul primo pacchetto dopo il punto scelto, quindi può superarlo al massimo di un pacchetto.
  - Su un file che contiene anche il video il taglio **non funziona**: mkvmerge divide solo sui fotogrammi chiave del video.
  - **mkvmerge non sa dividere le tracce FLAC.** Per FLAC le alternative sono un remux con ffmpeg (`-c copy -copyts -to <fine>`, che non ricodifica) oppure lasciare sempre l'eccesso. Senza `-copyts` ffmpeg riporta la traccia a zero e perde lo spostamento già applicato (lo stesso problema di §4.3).
  - `--stop-after-video-ends` taglierebbe in un solo passaggio, ma taglia anche le code delle tracce del riferimento. Non si usa.

### 6.2 Unione finale

- Il **riferimento è il primo ingresso**: da lì vengono titolo, capitoli e tag.
- Dal donatore (l'intermedio) **niente capitoli e niente tag**. mkvmerge altrimenti unisce i capitoli dei due file, e quelli del donatore non vengono spostati da `--sync`.
- **Ordine delle tracce esplicito** (`--track-order`):
  1. video del riferimento;
  2. audio: italiano principale, poi le altre tracce italiane (§8), poi le tracce audio del riferimento;
  3. sottotitoli: italiani forced, poi italiani completi (PGS e di testo, nell'ordine del donatore), poi quelli del riferimento;
     dalla 0.50 le tracce non italiane scelte dal donatore vanno in coda al loro tipo, dopo quelle del riferimento (§8.1);
  4. capitoli: quelli del riferimento.
- **Flag "default" esplicito per OGNI traccia.** Altrimenti mkvmerge tiene i flag di origine, e la traccia inglese del riferimento resta predefinita accanto a quella italiana. Il flag vale 1 solo per:
  - l'audio italiano principale;
  - il primo sottotitolo italiano forced, PGS o di testo, se esiste.

  Vale 0 per tutte le altre tracce, compresi l'inglese e i forced del riferimento. Se non c'è un forced italiano, **nessun sottotitolo è predefinito**: un sottotitolo completo predefinito sottotitolerebbe tutto il doppiaggio.
- **Flag "forced" esplicito**: è il flag della traccia Matroska. Quello interno al flusso PGS non si tocca.
- **Compressione dei PGS come nell'originale.** Per default mkvmerge comprime i PGS con zlib, e alcuni lettori lo gestiscono male. Si passa `--compression <traccia>:none` per ogni PGS che nell'originale non era compresso. I sottotitoli di testo non si comprimono mai (0.21): mkvmerge non li comprime per default, anche se nell'originale lo erano, e `--compression <traccia>:none` lo rende esplicito.
- Video, HDR e Dolby Vision del riferimento restano invariati, e la verifica lo controlla (§9.5).

### 6.3 Esito di mkvmerge

| Codice di uscita | Significato | Cosa fa Dyadrr |
|---|---|---|
| 0 | Riuscito | Verifica |
| 1 | Riuscito con avvisi ("il file potrebbe essere a posto o no") | Accetta, copia ogni avviso nel report (`MKVMERGE_WARNING`) e verifica comunque |
| 2 | Fallito | Errore `MERGE_FAILED`, il file temporaneo viene eliminato |

Nella 0.9:
- vale per ogni passata di mkvmerge, intermedi compresi: un `MKVMERGE_WARNING` per avviso;
- anche un crash (il processo finisce per un segnale) è `MERGE_FAILED`, e così ffmpeg che fallisce nel taglio delle FLAC;
- un errore che dice che il disco è pieno ("No space left on device") è invece `NO_SPACE`: riprovabile, come lo spazio che manca prima di cominciare (§12, §13).

### 6.4 File temporanei e nome del file finale

- **Uscita esplicita.** Il file finale si indica con `--output`. Se esiste già, o se è uno dei due ingressi (stesso file fisico), Dyadrr si ferma con l'errore `OUTPUT_EXISTS`. Nessuna opzione di sovrascrittura.
- **Un file finale che c'è già (0.13).** Da riga di comando, in un terminale (stdin e stderr, senza `--progress json`, §10), Dyadrr chiede se cancellarlo e andare avanti; con "no", o senza terminale, `OUTPUT_EXISTS` come prima. È la stessa domanda che in Wayfinderr fa la GUI (decisione 5, §15).
  - Si chiede prima di leggere gli ingressi, ma il file **si cancella solo in `commitBuild`**, dopo che il nuovo file è costruito e verificato, subito prima del link fisico. Se il merge fallisce, è rifiutato o annullato, il file vecchio resta.
  - Si cancella solo se è ancora lui (disco, inode, dimensione e data di modifica come alla domanda); altrimenti `OUTPUT_EXISTS`.
  - Mai un file che è anche un ingresso, il report di `--expect` o il report (stesso file fisico): lì non si chiede nemmeno. Né una cartella o un link: si chiede solo per un file normale.
  - Il report lo dice in `output.build` (`replace`, `replaced`).
- **File temporanei** in una cartella che inizia con un punto, **sullo stesso disco** del file finale (per esempio `<cartella>/.dyadrr/<lavoro>/`). Due motivi:
  - il watcher di Wayfinderr ignora i percorsi in cui una cartella o il nome del file inizia con un punto (e i nomi con `~tmp`), mentre carica qualsiasi altro `.mkv` stabile da 30 s;
  - un rename tra dischi diversi fallisce.
- **Rinomina atomica** al nome finale solo dopo la verifica.
- **Avanzi di un'interruzione brusca:** restano solo nella cartella temporanea, e si eliminano all'avvio successivo.

**Il metodo (0.9).**
- **Cartella di lavoro:** `<temporanei>/job-<host>-<processo>-<casuale>/`. All'avvio si eliminano quelle di questo host il cui processo non c'è più, e quelle con il numero del processo nuovo che non ha creato lui: in un container un processo riparte spesso con lo stesso numero. Quelle di un altro host, cioè di un altro container sulla stessa cartella, restano.
- **`--temp-dir`:** basta che una cartella del percorso inizi con un punto. Lo stesso disco si controlla sulla cartella, o sulla prima che esiste risalendo il percorso, prima di crearla.
- **Rinomina:** con un link fisico, che non sovrascrive mai: se nel frattempo il file finale è comparso, `OUTPUT_EXISTS`. Su un filesystem senza link fisici, una rinomina dopo aver controllato che il nome sia libero. Poi si eliminano la cartella di lavoro e, se resta vuota, `.dyadrr/`.
- **Cartella di uscita** mancante o non scrivibile: `OUTPUT_NOT_WRITABLE`, prima di scrivere qualsiasi cosa.

### 6.5 Metodo della costruzione (0.9)

- **Tagli al millisecondo.** I punti di taglio del piano (§5) si arrotondano al ms: `--sync` e `--split` vogliono interi.
- **Taglio iniziale in c**, sulla linea del tempo del riferimento (l'inizio del film o il confine iniziale, §5): due passate di `--sync`. La prima sposta ogni traccia di S − c, così c cade sullo zero e mkvmerge scarta i pacchetti che cominciano prima; la seconda la sposta di c. Vale per tutti i codec, FLAC compreso, e per i PGS. Con c = 0 la seconda passata serve solo per TrueHD. Una traccia che comincia dopo c non perde niente. Senza taglio iniziale c'è una sola passata, di S.
- **TrueHD** (§6.1): la prima passata porta a zero il primo punto di sincronizzazione dal taglio in poi. Il punto si riconosce dai dati, un pacchetto con la firma `F8 72 6F BA` (major sync) nei byte 4–7, letto con ffprobe entro 1 s dal taglio; il primo che si legge non conta, perché dopo una ricerca ffmpeg gli dà il tempo dei pacchetti che lo precedono. mkvmerge segna questi pacchetti come fotogrammi chiave, ma la firma vale anche per i file di altri programmi. Alcuni programmi mettono più fotogrammi TrueHD in un blocco (lacing), senza durata del blocco né della traccia: ffmpeg dà il tempo solo al primo, e gli altri prendono il tempo del primo più un'unità TrueHD (1/1200 s, 1/1102,5 s nella famiglia dei 44,1 kHz) per ogni fotogramma prima, al microsecondo, come fa mkvmerge quando li legge (0.49). Senza un punto entro 1 s: `INPUT_UNREADABLE`.
- **Taglio finale in e:** `--split parts:00:00:00-e` sull'intermedio, che tiene i timestamp e taglia sul primo pacchetto da e in poi, escluso. Per TrueHD sul primo punto di sincronizzazione da e in poi, perché mkvmerge divide solo sui fotogrammi chiave, che per TrueHD sono i punti di sincronizzazione: la traccia può finire fino a circa 107 ms dopo e (0.10, §18). Le tracce FLAC vanno in un file a parte, con `ffmpeg -copyts -c copy -to e`. Un PGS con un sottotitolo a schermo in e, se e cade prima della fine del video, si taglia all'inizio di quel sottotitolo (§7). Ogni punto di taglio diverso è un file.
- **Intermedi:** senza video, capitoli, tag, allegati e titolo, con le tracce nell'ordine finale. `--compression <traccia>:none` si ripete a ogni passata per i PGS non compressi nell'originale, perché ogni passata di mkvmerge li comprimerebbe, e per i sottotitoli di testo. Ogni file si elimina appena non serve più.
- **Unione finale** (§6.2): gli intermedi con `--no-chapters --no-global-tags --no-track-tags --no-attachments`; `--default-track-flag` e `--forced-display-flag` per ogni traccia.
  - Default: la traccia video principale del riferimento, l'audio italiano principale e il primo sottotitolo italiano forced che non sia un commento. Le altre tracce video, se ci sono, no.
  - Forced: i sottotitoli italiani riconosciuti come forced (§7), anche senza il flag nell'originale; per tutte le altre tracce il flag dell'originale.
  - I PGS italiani del riferimento scartati con `--reference-italian-subs drop` si tolgono con `--subtitle-tracks !<tracce>`. Allo stesso modo le tracce che `--reference-tracks` non elenca (0.50, §8.1), anche audio con `--audio-tracks !<tracce>`; se non ne resta nessuna, `--no-subtitles` o `--no-audio`.
- **Tracce in più (0.50, §8.1):** sono negli stessi intermedi, ognuna con i suoi tagli. Una traccia senza taglio iniziale si sposta di S nella prima passata e di zero nella seconda; ogni punto di taglio finale è un file, e quelle senza taglio finale, se altre lo hanno, stanno in un file copiato senza `--split`.
- **mkvmerge** sempre con `--gui-mode` e `--flush-on-close` e con `LC_ALL=C.UTF-8`, come Wayfinderr: l'avanzamento viene dalle righe `#GUI#progress`, avvisi ed errori da `#GUI#warning` e `#GUI#error`.
- **Prima di scrivere** (§9.4): scelte (`CHOICE_REQUIRED`), file finale (`OUTPUT_EXISTS`, `OUTPUT_NOT_WRITABLE`), cartella dei temporanei (`BAD_ARGUMENTS`), ingressi cambiati dall'analisi (`INPUT_BUSY`), spazio libero (`NO_SPACE`, §13).
- **Annullamento** (§10): mkvmerge e ffmpeg ricevono SIGTERM e la cartella di lavoro si elimina.
- **Risultato:** ogni traccia del file finale, in ordine, con origine, lingua, nome, flag e compressione, e per l'audio italiano inizio e fine attesi; i tagli, i sottotitoli persi e i comandi eseguiti con i loro avvisi. Servono alle verifiche (§9.5) e al report (§11.2, punto 8). Il file resta nella cartella di lavoro finché le verifiche non lo approvano.
- **Costanti del metodo:** il margine di spazio (2 GiB), la ricerca del punto di sincronizzazione TrueHD (1 s) e quanto si guarda indietro per un sottotitolo a schermo (30 s), in `src/build.ts` (§9.2).

---

## 7. Sottotitoli PGS e di testo

- **Spostamento:** sono immagini con un tempo associato, quindi lo stesso S li allinea senza toccarli.
- **Al taglio iniziale:**
  - un sottotitolo che è a schermo nel punto di taglio **si perde del tutto**, non viene accorciato;
  - possono restare pezzi orfani del sottotitolo tagliato, che i decoder scartano.

  Il report conta i sottotitoli persi. Ripararli vorrebbe dire modificare i PGS, che è fuori ambito.
- **Al taglio finale** (0.9): un sottotitolo a schermo nel punto di taglio perde il blocco che lo toglie, e resterebbe a schermo fino alla fine del video.
  - Se il taglio cade sulla fine del video (`--tail trim`) non conta: finisce con il video.
  - Se cade prima (code diverse con `--edge-mismatch drop`), quel sottotitolo si toglie tutto e si conta tra i persi.
- **Conteggio:** un sottotitolo è almeno due blocchi (uno che lo mostra e uno che lo toglie). Il report conta i **sottotitoli**, non i blocchi.
- **Geometria:** i PGS sono disegnati su una tela 1920×1080, anche sui dischi UHD. Un PGS italiano da un 1080p sopra un video 2160p viene scalato dal lettore.
- **Luminosità su HDR.** I PGS di un Blu-ray SDR sono pensati per SDR. Sopra un video HDR10 o Dolby Vision alcuni lettori li mostrano **molto più luminosi** del dovuto. Gli strumenti che lo correggono riscrivono la palette, cosa che P1 vieta.
  - Dyadrr non li tocca, e avvisa con `SDR_SUBS_ON_HDR`.
  - La soluzione sta nelle impostazioni del lettore (opacità, colore, luminosità dei sottotitoli).
  - Va verificato in fase 1 sui lettori che usi davvero.
- **Riconoscere i forced.** Il flag "forced" di Matroska c'è solo se il ripper lo ha messo:
  - MakeMKV lo mette solo sulla traccia "solo forzati" che ricava da una traccia completa;
  - una traccia "forzati" dedicata sul disco di solito arriva senza flag.

  Una traccia italiana si considera forced se vale almeno una di queste condizioni:
  - ha il flag;
  - il nome contiene "forced" o "forzati";
  - ha molti meno blocchi della traccia italiana più grande: meno del 15% (`forcedSubsFraction`, **provvisorio**, §9.2; lo studio 0.7 diceva "per esempio il 10–20%, da tarare"). I blocchi si contano dai tag statistici (`NUMBER_OF_FRAMES`); contare i sottotitoli veri vorrebbe dire leggere tutto il file, decine di GB. Nel report il numero di sottotitoli è una stima, salvo quelli persi ai tagli.

  Il report indica come è stata classificata e perché.
- **PGS italiani già nel riferimento:** si tengono dopo quelli del donatore e mai predefiniti, oppure si scartano. È una scelta dell'utente (`--reference-italian-subs`, §10.1). In entrambi i casi scatta l'avviso `REFERENCE_HAS_ITALIAN_SUBS`.
- **Sottotitoli italiani di testo** nel donatore (0.21): SubRip, SSA/ASS e WebVTT (codec Matroska `S_TEXT/…`) si prendono come i PGS. Sono righe di testo con un tempo e una durata: lo stesso S li allinea, e il lettore li disegna sopra qualsiasi video. Capita con i file fatti a mano, per esempio Diventare Volpe, con i sottotitoli italiani aggiunti in SubRip.
  - **Al taglio iniziale** come i PGS: la riga a schermo nel punto di taglio si perde tutta e si conta tra i persi.
  - **Al taglio finale** no: ogni riga ha la sua durata e si spegne da sola. Una riga a cavallo resta fino alla sua fine, sopra il video che continua.
  - **Compressione:** nessuna nel file finale (§6.2).
  - Niente `SDR_SUBS_ON_HDR`: il colore lo decide il lettore.
- **Altri sottotitoli italiani** nel donatore (per esempio VobSub dei DVD): si scartano con l'avviso `ITALIAN_SUBS_NOT_PGS`. Il nome del codice viene da quando si prendevano solo i PGS.
- **Avviso sui forced mancanti:** `NO_FORCED_ITALIAN_SUBS` scatta solo se il riferimento ha un forced in un'altra lingua (indizio di scritte straniere a schermo) e il donatore non ha un forced italiano. Altrimenti scatterebbe su quasi tutti i film.
- **Caso noto:** alcuni dischi italiani (tipicamente Disney e Pixar) hanno le scritte in italiano direttamente nel video. Su quei dischi possono mancare i forced per quelle scritte, che sul video inglese restano in inglese.

**Il metodo (0.8).**
- **Quali tracce:** tutti i PGS e i sottotitoli di testo italiani del donatore (il testo dalla 0.21). Gli altri sottotitoli italiani del donatore si scartano con `ITALIAN_SUBS_NOT_PGS`, un avviso per traccia; quelli non italiani non si prendono.
- **Forced:** il flag, poi il nome ("forced", "forzati"), poi i blocchi, confrontati con la traccia più grande **della stessa lingua e dello stesso formato** (PGS, testo, o lo stesso codec per gli altri; dalla 0.21). Un sottotitolo PGS è almeno due blocchi, uno di testo uno solo: tra formati diversi il confronto sbaglierebbe di un fattore 2. Senza tag statistici il terzo criterio si salta. Lo stesso vale per i sottotitoli del riferimento: `NO_FORCED_ITALIAN_SUBS` guarda i suoi forced non italiani.
- **`SDR_SUBS_ON_HDR`:** si prende almeno un PGS italiano, il video del donatore è SDR e quello del riferimento no.
- **PGS italiani del riferimento:** le tracce del riferimento in italiano e in PGS. `REFERENCE_HAS_ITALIAN_SUBS` scatta anche con `--reference-italian-subs` in sospeso.

**Sottotitoli persi ai tagli (0.9).** Per ogni PGS preso e ogni taglio si leggono con ffprobe i blocchi dei 30 s prima del punto di taglio. Un sottotitolo è a schermo se, dopo l'ultima composizione che toglie tutto (nessun oggetto), ce n'è una che mostra qualcosa; il suo inizio è la prima di queste. Per il testo (0.21) solo al taglio iniziale: una riga è a schermo se comincia prima del taglio e finisce dopo, dalla durata del blocco; se ce ne sono più insieme, conta l'inizio della prima. Al più uno per traccia e per taglio. `SUBTITLES_DROPPED_AT_CUT` scatta una volta, con il numero dei sottotitoli persi; il report li elenca con traccia, taglio e inizio. Un sottotitolo che resta a schermo più di 30 s sfugge.

---

## 8. Tracce audio italiane

Quali tracce prendere è una scelta dell'utente (`--italian`, §10.1), che serve solo se il donatore ha più di una traccia audio italiana:

- **`all`:** tutte le tracce audio italiane, nell'ordine del donatore. Non serve indovinare niente e non si perde niente.
- **`main`:** solo la traccia principale, cioè quella che sarebbe predefinita (sotto). Ogni traccia scartata va nel report (`ITALIAN_TRACKS_SKIPPED`).

Queste regole valgono in entrambi i casi:

- **Traccia predefinita (principale):** quella italiana già marcata come predefinita nel donatore; altrimenti la prima traccia audio italiana che non sembri un commento o un'audiodescrizione (sotto); altrimenti la prima traccia audio italiana.
- **Commenti e audiodescrizione:** si riconoscono dai flag commento o non vedenti, o da parole nel nome (commento, audiodescrizione, non vedenti, AD). Questi indizi servono solo a **non** rendere predefinita una traccia, mai a scartarla in silenzio. Nei rip da Blu-ray i flag mancano quasi sempre.
- La stessa logica vale per i PGS italiani di commento.
- **Nel piano (0.8):** ogni traccia audio italiana ha un ruolo stimato (principale, commento o audiodescrizione, altra) con il motivo, e risulta presa o scartata. Con una sola traccia italiana `--italian` non serve. `ITALIAN_TRACKS_SKIPPED` scatta una volta per ogni traccia scartata.

### 8.1 Tracce scelte una per una (0.50)

Dopo l'analisi chi usa Dyadrr può volere altre tracce: l'audio originale del donatore, un sottotitolo in un'altra lingua, il riferimento senza una traccia che non serve (TehMaat/dyadrr#101). Due opzioni del solo merge, facoltative e indipendenti; senza, tutto è come prima.

- **`--donor-tracks <id,id,…>`:** l'elenco **completo** delle tracce audio e dei sottotitoli da prendere dal donatore. Gli ID sono quelli di mkvmerge -J, gli stessi del report (`inputs[].tracks[].id`). Serve almeno un audio italiano: senza, non è più un merge di Dyadrr. Mai una traccia video; sottotitoli solo PGS o di testo (§7).
- **`--reference-tracks <id,id,…>` o `none`:** l'elenco **completo** delle tracce audio e dei sottotitoli da tenere del riferimento. Il video resta sempre e non si elenca.
- **`BAD_ARGUMENTS`:** un elenco che non è di ID, vuoto o con un ID ripetuto, e le opzioni con `analyze`, prima di leggere i file; un ID che nel file non c'è, una traccia video, un sottotitolo del donatore né PGS né di testo, nessun audio italiano, appena si conoscono i ruoli e prima di misurare.
- **Le scelte di §10.1 che l'elenco decide non servono:** `--italian` con `--donor-tracks`, `--reference-italian-subs` con `--reference-tracks`. Se ci sono lo stesso si ignorano, e il report lo dice.
- **Il piano è quello dell'italiano scelto.** Inizio, fine, tagli, scelte e avvisi (§5) si calcolano sulle sole tracce audio italiane dell'elenco; la principale è quella di §8 tra queste. Una traccia esclusa di proposito non dà `ITALIAN_TRACKS_SKIPPED` né `ITALIAN_SUBS_NOT_PGS`, e un elenco del riferimento non dà `REFERENCE_HAS_ITALIAN_SUBS`.
- **Le altre tracce del donatore** (in più) vanno allo stesso S e agli stessi tagli dell'italiano. Non cambiano il piano, non aggiungono scelte e non danno avvisi del piano. Dove l'italiano non ha un taglio perché è più corto, ma la traccia in più va oltre, valgono le stesse regole con il valore prudente:
  - oltre il confine del materiale in comune (più di 1 s, §5, o un lato con il taglio imposto): si taglia al confine, salvo `--edge-mismatch keep`;
  - prima dell'inizio del film: si taglia all'inizio del film;
  - oltre la fine del video per più di 1 s: si taglia lì, salvo `--tail keep`.
- **Ordine e flag:** le tracce in più non sono **mai predefinite** e vanno in coda al loro tipo: l'audio dopo quello del riferimento, i sottotitoli dopo quelli del riferimento (§6.2). Così le tracce di sempre restano dove sono. Il flag forced è quello dell'originale.
- **Le scelte nate dall'elenco.** Con `--expect` una scelta (`--tail`, `--edge-mismatch`) può diventare necessaria solo per l'elenco: l'analisi confermata con `--italian main` non la chiedeva, e l'elenco prende una traccia italiana più lunga. Nessuno può averla vista nel report, quindi non ferma il merge: vale il valore prudente (`trim`, `drop`), con origine `default` nel report. "Solo per l'elenco" vuol dire che il piano senza l'elenco, con lo stesso `--italian` del report confermato, non la chiede. Senza `--expect` resta una scelta da fare.
- **`--expect`** accetta l'elenco (§10): si confrontano ancora ingressi, ruoli, S, film e materiale in comune; quello che dipende dalle tracce scelte no.
- **Costruzione** (§6.5): le tracce in più passano dagli stessi intermedi, ognuna con i suoi tagli. Le tracce tolte dal riferimento si escludono con `--audio-tracks` e `--subtitle-tracks` nell'unione finale.
- **Verifiche** (§9.5): inizio e fine valgono anche per l'audio in più, e le tracce del riferimento nel file finale devono essere quelle dell'elenco. Il trasferimento usa le tracce della lingua di misura che restano; se l'elenco le toglie tutte si salta, e il report lo dice: non è bloccante.

---

## 9. Controlli di sicurezza

### 9.1 Regole fisse, non configurabili

Le soglie decidono cosa conta come "contraddittorio". Se si potessero cambiare a ogni esecuzione, sarebbero di fatto un'opzione "forza comunque". Per questo si dividono in due gruppi.

| Regola | Valore |
|---|---|
| Audio italiano in uno solo dei due file | obbligatorio |
| Lingua di misura in comune | obbligatoria |
| Video del donatore non chiaramente migliore | obbligatorio (§3.2) |
| Ingressi integri | obbligatorio |
| Punti contraddittori o senza corrispondenza | **zero**, sempre. Contraddittorio vuol dire a **un fotogramma o più** del riferimento da S, sia da quello dell'ancora sia da quello definitivo; sotto il fotogramma e oltre la tolleranza il punto è spostato, ed è solo un avviso (`SUBFRAME_JUMPS`, 0.24). Lo stesso per le ancore e per le prove oltre i confini. Unica eccezione (0.36): con `--video-check merge`, il video costante e la conferma dell'utente (`--video-offset accept`), i punti entro la fascia `videoAudioBandMs` dallo spostamento del video (§4.10, §9.6) |
| Tolleranza per punto | mai oltre 30 ms (meno di un fotogramma fino a 30 fps) |
| Deriva totale sul tratto verificato | mai oltre la tolleranza per punto |
| Spostamento massimo | mai oltre 300 s |

### 9.2 Parametri di taratura

Hanno limiti fissi. Stanno in un file di configurazione versionato (`src/calibration.json`), deciso con la fase 1, e **non** si cambiano a ogni esecuzione: non c'è né un'opzione né una variabile d'ambiente per farlo. I limiti stanno nel codice e non superano mai le regole di §9.1. Un valore fuori dai limiti è un errore di utilizzo (`BAD_ARGUMENTS`). Il report registra sempre la versione del file, i valori usati e quali sono provvisori. L'elenco completo, con le chiavi del file, è in `docs/it/calibration.md`.

I valori **provvisori** sono fissati prima della taratura sulle coppie reali (§15, fase 1, punto 3). La decisione 12 (§17, 0.22) li ha lasciati come sono e ancora provvisori: le coppie della fase 1 non bastano a fissarli, e si rivedono uno alla volta in fase 2, ognuno con la sua PR e il suo riassunto.

| Parametro | Valore iniziale | Limiti |
|---|---|---|
| Tolleranza per punto | ±10 ms | 1–30 ms |
| θ_ncc, θ_rapporto (ancore e punti) | 0,5 e 1,5, **provvisori** | 0,2–0,99 e 1,05–10 |
| E_min (soglia di "silenzio") | −50 dBFS, **provvisorio** | da −90 a −20 dBFS |
| Lunghezza delle finestre (§4.4–4.7) | 30 s per le ancore; 10 s per punti di conferma, confini e trasferimento, **provvisorio** | 10–120 s; 2–60 s |
| Zona di esclusione (§4.4) | ±25 ms | 5–250 ms |
| Punti di conferma (§4.5) | 30, fino a 60 | 10–100 e 10–200, interi; il massimo non sotto i punti previsti, né sotto i punti coerenti richiesti da §9.3 |
| Margine dell'intervallo di ricerca, ±(S_max + margine) (§4.4) | 60 s | 1–120 s |
| Copertura dei punti coerenti (§9.3) | almeno 20 punti coerenti, buco massimo 15 min, un punto nel primo e nell'ultimo 10%, copertura 90% | 10–60 punti (intero), 1–30 min, 2–25%, 50–100% |
| Soglie degli avvisi | `MANY_INCONCLUSIVE` 10%; `MEASURE_MIX_DIFFERS` per una somiglianza sotto θ_ncc + 0,1 (fascia **provvisoria**); `LONG_GAP_WITHOUT_ITALIAN` 10 min, **provvisorio**; `ABRUPT_START` sopra −25 dBFS dopo il taglio (−40 fino alla taratura 4; 0.28, decisione 5: −36,5 e −26,7 dBFS non si notavano), **provvisorio** (§5); `ITALIAN_TRANSFER_OFFSET` e `OUTPUT_TRANSFER_OFFSET` tra formati diversi oltre 40 ms (`transferCrossFormatToleranceMs`, dalla taratura 5), **provvisorio** | 1–50%; fascia 0–0,5; 1–30 min; da −70 a −10 dBFS; 10–100 ms |
| Altre soglie | margine di bitrate 20% (§3.2), forced sotto il 15% dei blocchi della traccia più grande della stessa lingua, **provvisorio** (§7) | bitrate 5–100%; forced 1–50% (una traccia con metà dei blocchi non è "solo forzati") |
| Spostamento massimo S_max | 180 s | 1–300 s |
| Framerate uguale | differenza relativa sotto 1e-4 (non uguaglianza esatta: 23,976 si può scrivere in modi diversi) | da 1e-6 a 5e-4: sempre sotto 1e-3, la differenza tra 24 e 23,976 |
| Tolleranza del controllo di integrità (§4.8) | 1 s, **provvisoria** | 50 ms – 5 s |
| Finestra di `INPUT_BUSY` (§10) | 30 s, come Wayfinderr | 5 s – 10 min |
| θ_debole, somiglianza minima di un picco netto a S per un punto non conclusivo (§4.5, 0.37) | 0,2, **provvisorio** | 0,05–0,5, non sopra θ_ncc |
| Titoli di coda e finale (§4.11, §9.7, 0.41) | accordo entro 60 s; titoli al massimo 15 min o il 15% del film, la minore; dialogo con il centrale non sotto −10 dB rispetto a L+R; fotogramma scuro fino a 40 su 255; taglio oltre un punteggio di scena 0,3; al più 2 tagli al minuto; italiano fermo al più 60 s prima dei titoli; tutti **provvisori** | 10 s – 5 min; 5–30 min e 5–30%; da −30 a 0 dB; 16–100; 0,05–0,9; 0–20; 0–10 min |
| Controllo del video (§4.10, 0.36) | soglia di scena 0,12; finestre di 60 s (dalla 0.40 una per tratto dell'audio, più quelle del buco massimo: numero e finestre valide minime non sono più parametri, taratura 8); almeno 3 tagli accoppiati per finestra; buco massimo 30 min; fascia delle tracce di misura dallo spostamento del video ±200 ms; tutti **provvisori** | soglia 0,02–0,5; finestre di 10 s – 5 min; 2–20 tagli (intero); 5–60 min; 50–1000 ms |
| Titoli verificati con le immagini (§4.6, 0.45) | somiglianza del picco almeno 0,6 e calo di almeno 0,1 ad almeno 1 s dal picco, **provvisori** (`creditsImageNccMin`, `creditsImageMargin`, taratura 10) | 0,3–0,99; 0,01–0,5 |
| Spiegazioni (§12.1, 0.47) | sfasamento tra voce e labbra che non si nota sotto 40 ms, che si nota da 90 ms (`lipSyncUnnoticedMs`, `lipSyncNoticedMs`); salto da una scena in su da 1 s (`sceneJumpMs`); taratura 11. Cambiano solo le parole delle spiegazioni, mai la decisione | 10–200 ms e 20–500 ms, il primo sotto il secondo; 0,2–10 s |
| Dolby Vision ([studio](STUDIO-DOLBY-VISION.md) §5, 0.52) | 8 finestre, almeno 4 valide; tagli almeno il doppio del secondo spostamento; al più 30 s di differenza agli estremi; bande uguali entro l'1% del lato; avviso oltre 150 unità PQ di scarto mediano o sotto 0,5 di correlazione; taratura 12, tutti **provvisori** | 2–30 e 1–30, le seconde non sopra le prime; 1,2–10; 0–120 s; 0,1–5%; 20–1000; 0–0,99 |

I parametri dei moduli non ancora scritti entrano nel file insieme ai moduli che li usano. Il pre-roll e le soglie della lettura delle finestre non sono parametri di taratura ma costanti del metodo (§4.3).

Anche le costanti della correlazione sono costanti del metodo: ricerca vicina ±1 s, rifinitura ±2 ms, banda della correlazione sbiancata, posizioni delle ancore, spostamento sul contenuto (60 s, a passi di 250 ms; per i punti di conferma 10 dB sopra E_min, se c'è, dalla 0.31), finestre brevi (2 s), precisione (1 s) e numero massimo di prove dei confini, ricerche oltre i confini (3 per lato), livello del riferimento muto oltre un confine (−70 dBFS, dalla 0.38), punti del trasferimento (5), parità tra coppie (0,02) e rapporti della diagnosi di velocità (§4.2, §4.4–4.7). Del video (0.36): il quadro ridotto a 320 px, la ricerca ±1 s e il mezzo fotogramma dell'accoppiamento (§4.10); dalla 0.40 la riprova della finestra di un tratto (una) e la sua posizione (§4.10); dalla 0.39, oltre i confini, le riprove di una finestra con pochi tagli (2 per parte, a passi di una finestra) e il massimo di 30 finestre per lato (§4.6). Stanno in `src/video.ts`. Dicono dove e come cercare, non quando una coppia è idonea; stanno in `src/measure.ts` e si cambiano con una PR che aggiorna questi paragrafi. Lunghezza delle finestre, zona di esclusione, numero di punti e margine di ricerca stanno invece in `calibration.json`: cambiano quanto è severo il giudizio, e vanno tarati con le soglie.

Costanti del metodo sono anche quelle del piano (§5): la precisione sotto la quale intro e code diverse ed eccesso in coda non contano (1 s, quella dei confini) e il tratto su cui si misura il livello dopo un taglio (250 ms). Stanno in `src/plan.ts`.

E quelle della costruzione (§6.5): il margine di spazio libero (2 GiB, §13), la ricerca del punto di sincronizzazione TrueHD dopo un taglio (1 s) e il tratto prima di un taglio in cui si cerca un sottotitolo a schermo (30 s, §7). Stanno in `src/build.ts`.

E quelle dei titoli di coda (§4.11, 0.41): i campioni dell'audio (2 s ogni 15 s), il tratto di dialogo (2 campioni), il video letto (±2 min intorno agli altri segnali, quadro a 160 px, solo fotogrammi chiave), il tratto chiaro (2 fotogrammi chiave), i titoli scuri (almeno 30 s, al 90%) e le prove fino alla fine (3 da 20 s). Dicono dove e come leggere, non quando una coppia è idonea. Stanno in `src/credits.ts`.

E quelle della verifica dei titoli (§4.6, 0.45): per la musica una finestra al minuto, al più 15, e almeno 2 in comune; per le immagini prove di 3 s ogni 2 minuti, al più 6, cercate ±2,5 s intorno a S, a 256×144 in grigi, una prova uniforme sotto una deviazione di 3 su 255, il picco largo fin dove la somiglianza resta entro 0,02 dal massimo, il calo misurato ad almeno 1 s. Stanno in `src/credits-check.ts`.

E quelle delle verifiche dopo il merge (§9.5): le tolleranze "entro un pacchetto" per codec e l'arrotondamento al millisecondo. Dicono quanto può scostarsi un file costruito bene, non quando una coppia è idonea. Stanno in `src/verify.ts`. Il controllo di trasferimento sul file finale usa invece i parametri di quello nel donatore (finestre, θ_ncc, θ_rapporto, tolleranza per punto).

### 9.3 Copertura dei punti coerenti

Il vecchio "80% dei punti" misurava solo quanto del film è muto: aggiungere punti non cambia quella percentuale. La regola nuova chiede che i punti coerenti siano abbastanza e ben distribuiti:

- almeno **20 punti coerenti**; dalla 0.24 contano anche i punti spostati sotto il fotogramma (§4.5), che confermano lo stesso film nella stessa versione;
- nessun buco tra due punti coerenti consecutivi più lungo di circa **15 minuti**;
- almeno un punto coerente nel **primo** e nell'**ultimo 10%** del materiale in comune;
- copertura (§4.6) di almeno il **90%** del video di riferimento (da tarare); dalla 0.41, con i titoli di coda riconosciuti (§4.11), del film senza i titoli. Il report lo segna in `commonMaterial.creditsExcluded`.

Se la regola non è soddisfatta il merge si rifiuta con `TOO_FEW_CHECKPOINTS` o `LOW_COVERAGE`. L'avviso `MANY_INCONCLUSIVE` scatta quando più del 10% dei punti è non conclusivo ma la regola qui sopra è comunque soddisfatta: sui punti non conclusivi non c'è una soglia di rifiuto propria.

### 9.4 Ordine di valutazione

1. **Controlli strutturali** (lingue, ruoli, video, framerate, integrità): se uno fallisce ci si ferma subito, e i successivi risultano "saltati".
2. **Misura iniziale.**
3. **Punti di conferma:** prima la deriva, poi le contraddizioni (con il video, se letto: §4.10), poi i confini del materiale in comune (§4.6) e la copertura; infine il controllo di trasferimento (§4.7), che all'inizio dà solo avvisi. Dalla 0.41 i titoli di coda (§4.11) si misurano prima della decisione, perché la copertura li usa; per una coppia idonea, dopo il piano, il controllo del finale (§9.7), che nel merge si rifà con le scelte date.
4. **Solo in modalità merge:** scelte dell'utente (§10.1, `CHOICE_REQUIRED`), confronto con il report di `--expect` (`INPUT_CHANGED`), poi spazio libero.
   - Dalla 0.11 il confronto con `--expect` si fa a pezzi, appena ciascun pezzo si conosce: le impronte subito dopo la lettura degli ingressi, prima di misurare (un file cambiato non vale gigabyte di letture); ruoli e S dopo l'analisi, prima di chiedere le scelte; il piano dopo le scelte (§10).
   - Anche il file finale e la cartella dei temporanei (`OUTPUT_EXISTS`, `OUTPUT_NOT_WRITABLE`, `BAD_ARGUMENTS`) si controllano prima di leggere gli ingressi, e di nuovo prima di scrivere (§6.4).

### 9.5 Verifiche dopo il merge

Prima della rinomina finale si controlla che:
- il **video** sia identico al riferimento: stessi dati di codec, stesso numero di fotogrammi, primo e ultimo timestamp entro un fotogramma, stessi metadati HDR e Dolby Vision;
- **ogni traccia del riferimento** sia presente con lo stesso numero di pacchetti;
- ogni **traccia italiana** inizi e finisca dove previsto dal piano, entro un pacchetto del suo codec. Si leggono i timestamp del contenitore, non quelli di ffprobe: l'inizio da mkvmerge -J (`minimum_timestamp`), la fine dagli ultimi cluster del file (mkvmerge -J non la riporta). mkvmerge -J però dà l'inizio solo per le tracce che cominciano nei primi secondi del file (circa 10): se manca, si legge il primo pacchetto della traccia con ffprobe e gli si rimette il ritardo del codec (CodecDelay), che ffprobe toglie; così torna il timestamp del contenitore (dalla 0.20);
- la **durata del file** = max(fine del riferimento, fine prevista dell'italiano), entro un pacchetto. Se l'eccesso in coda viene lasciato, la fine attesa è quella dell'italiano;
- **ordine, lingue, flag default e forced, compressione** delle tracce e **capitoli** siano esattamente quelli previsti (§6.2);
- il controllo di trasferimento (§4.7) sul file finale, tra italiano e lingua di misura del riferimento, dia uno spostamento circa zero. All'inizio è solo un avviso.

Se una verifica bloccante fallisce, il file temporaneo viene eliminato ed esce l'errore `VERIFY_FAILED`.

**Il metodo (0.10).**
- **Quando:** dopo la costruzione, sul file ancora nella cartella di lavoro (§6.4); se le verifiche bloccanti passano, la rinomina. Se una fallisce, o se il file finale non si riesce a leggere, la cartella di lavoro si elimina ed esce `VERIFY_FAILED` (uscita 40), con l'esito di ogni verifica per il report (§11.2, punto 8).
- **Cosa si legge.** Il file finale come un ingresso (§4.8): tracce da mkvmerge -J, flussi e tag statistici da ffprobe, ultimi cluster; senza l'attesa di `INPUT_BUSY`, perché l'ha appena scritto Dyadrr. In più, del file finale e del riferimento: dati del codec video (CodecPrivate) e titolo da mkvmerge -J; capitoli, metadati del flusso video e side data del primo fotogramma da ffprobe. Niente si legge per intero, salvo il conteggio dei pacchetti quando il riferimento non ha i tag statistici (sotto).
- **Le verifiche**, tutte bloccanti tranne il trasferimento. Si fanno tutte, così il report dice tutto quello che non torna; il trasferimento solo se le altre passano. Se numero o tipi delle tracce non tornano, quelle che confrontano traccia per traccia risultano `skipped`.
  1. **Tracce** (`layout`): numero, ordine, tipo, codec, lingua, nome, flag default e forced e compressione dei PGS esattamente come nel risultato della costruzione (§6.5). Le tracce del riferimento sono tutte, tranne i PGS italiani scartati con `--reference-italian-subs drop` e, dalla 0.50, quelle che `--reference-tracks` non elenca. Titolo e capitoli sono quelli del riferimento: stessi inizi e titoli. Gli UID dei capitoli no: mkvmerge può generarne di nuovi, ed è successo nel merge di un UHD rippato con MakeMKV; in un film senza capitoli ordinati nessuno li usa. La fine di un capitolo non si confronta: se il file non la scrive, ffprobe la ricava dalla durata del file, che con l'eccesso in coda cambia.
  2. **Video** (`video`): stessi dati del codec; stessi metadati del flusso secondo ffprobe (codec, profilo, livello, dimensioni, formato dei pixel, colore e curva, framerate, side data come la configurazione Dolby Vision) e del primo fotogramma (HDR10, HDR10+), con i valori del monitor di mastering uguali a meno della precisione singola in cui li riscrive mkvmerge (0.54); stesso livello HDR e profilo Dolby Vision (§3.2); stesso numero di fotogrammi; primo e ultimo timestamp entro un fotogramma (1000/fps ms).
  3. **Tracce del riferimento** (`reference-tracks`): lo stesso numero di pacchetti. Viene dai tag statistici (`NUMBER_OF_FRAMES`), che mkvmerge riscrive nel file finale contando i pacchetti. Se una traccia del riferimento non li ha, si contano i pacchetti dei due file con ffprobe (`-count_packets`), che li legge per intero: costa una lettura in più, ma un riferimento senza tag statistici è raro.
  4. **Italiano** (`italian-tracks`): ogni traccia audio italiana (dalla 0.50 ogni traccia audio del donatore, §8.1) inizia e finisce dove previsto dalla costruzione, entro la tolleranza del suo codec. L'inizio è il `minimum_timestamp` di mkvmerge -J, o, se manca perché la traccia comincia tardi, il primo pacchetto letto da ffprobe più il ritardo del codec (dalla 0.20); la fine quella letta negli ultimi cluster, o, se la traccia finisce prima del tratto letto, quella dei tag statistici che mkvmerge ha appena scritto. Per i PGS non si verifica: dipende da dove cadono i sottotitoli.
  5. **Durata** (`duration`): la fine più alta negli ultimi cluster e la durata dichiarata (contata dal primo timestamp del file o da zero, come in §4.8) cadono tra la più alta delle fini del riferimento e delle fini previste dell'italiano meno la tolleranza, e la più alta delle stesse fini più la tolleranza, con in più, dalle due parti, un fotogramma del video (1000/fps ms) e 1 ms di arrotondamento (0.55; prima solo 1 ms). La fine del riferimento è la più alta delle sue tracce tenute negli ultimi cluster. Un sottotitolo in più (§8.1) può chiudersi dopo: alza solo il limite più alto.
  6. **Trasferimento** (`transfer`, solo avvisi): come §4.7, ma nel file finale e senza spostamento: 5 punti al centro di 5 intervalli uguali del materiale in comune, ristretto al tratto in cui c'è l'italiano principale; ogni traccia del riferimento nella lingua di misura contro l'italiano principale, scelta come in §4.7 (dalla 0.17; a parità, la traccia della coppia scelta), con lo stesso segnale (L+R o (L − R)/2), la ricerca vicina (±1 s) e la lunghezza delle finestre dei punti di conferma; la mediana dei picchi sicuri. Oltre la tolleranza per punto (tra formati diversi oltre `transferCrossFormatToleranceMs`, 0.28) scatta `OUTPUT_TRANSFER_OFFSET` con il valore: S è sbagliato di tanto, oppure l'italiano era già sfasato nel donatore (`ITALIAN_TRANSFER_OFFSET`). Nessun picco sicuro: `OUTPUT_TRANSFER_UNVERIFIED`. Diventano bloccanti solo se la fase 1 li dimostra affidabili, come quelli di §4.7.
- **"Entro un pacchetto" (tolleranze).** Il tratto più lungo che un taglio può togliere o lasciare a una traccia, più 1 ms per l'arrotondamento dei timestamp di Matroska:

  | Codec | Tolleranza | Perché |
  |---|---|---|
  | AC-3, E-AC-3 | 32 ms | 1536 campioni a 48 kHz |
  | DTS (anche HD e X) | 11 ms | 512 campioni a 48 kHz |
  | TrueHD | 107 ms | All'inizio la costruzione taglia su un punto di sincronizzazione ed è esatta; alla fine mkvmerge divide solo sui punti di sincronizzazione, che sui Blu-ray possono distare fino a circa 107 ms (§6.5, §18) |
  | FLAC | 96 ms | Blocchi fino a 4608 campioni a 48 kHz (§6.1) |
  | Altri (AAC, Opus, PCM…) | 100 ms | Nessun pacchetto audio comune dura di più |

  Una traccia senza taglio non si sposta di nulla; una tagliata comincia dopo il taglio e finisce intorno al taglio finale, al più di un pacchetto (§6.1, §6.5). Una tolleranza più stretta darebbe `VERIFY_FAILED` falsi; una più larga non nasconde gli errori che contano, che sono di secondi o di uno S sbagliato, e uno S sbagliato lo cerca il trasferimento.
- **Costanti del metodo:** le tolleranze per codec e l'arrotondamento, in `src/verify.ts` (§9.2).
- **Da verificare sui rip di MakeMKV** (fase 1): che i tag statistici del riferimento contino davvero i pacchetti, e la dimensione dei blocchi FLAC.

### 9.6 Regole della decisione

La decisione è una **funzione pura**: riceve i fatti dei due file e le misure, più la taratura, e restituisce decisione, controlli, motivi e avvisi. Non legge file e non lancia programmi, così si prova con serie sintetiche (§15, 1e).

**Ordine e arresto**
- I controlli seguono §9.4: ruoli, lingua di misura, video, framerate, integrità; poi ancore (corrispondenza, spostamento massimo, accordo tra le ancore); poi deriva, contraddizioni, punti senza corrispondenza, confini, distribuzione dei punti, copertura; infine il controllo di trasferimento.
- Il **primo controllo bloccante che fallisce ferma tutto**, anche nelle fasi di misura: il report ha un solo motivo e i controlli successivi risultano `skipped`. Le misure di una fase servono solo se le precedenti sono passate; se mancano quando servono è `INTERNAL`.
- Il controllo di trasferimento non è bloccante: dà solo avvisi (§4.7).

**Picchi**
- Un picco è **sicuro** se la somiglianza (NCC) è almeno θ_ncc e l'unicità (rapporto) almeno θ_rapporto. È **somigliante ma non unico** se supera solo θ_ncc.

**Ancore (§4.4)**
- L'ancora accettata è la prima sicura nell'ordine di misura. **Ogni** altra ancora sicura deve dare lo stesso S entro la tolleranza; a meno di un fotogramma del riferimento è spostata (`SUBFRAME_JUMPS`, 0.24); da un fotogramma in su `CHECKPOINT_CONTRADICTION`.
- Senza ancore sicure: `AMBIGUOUS_MATCH` se almeno un'ancora è somigliante ma non unica; altrimenti `FPS_MISMATCH` o `PAL_SPEEDUP` se la diagnosi di velocità ha trovato un rapporto; altrimenti `NO_MATCH`.
- Il rapporto della diagnosi si attribuisce al più vicino tra 1,001 (`FPS_MISMATCH`) e 25/24 o 25/23,976 (`PAL_SPEEDUP`), in un verso o nell'altro.
- `OFFSET_TOO_LARGE` si controlla sull'ancora accettata, prima dell'accordo tra le ancore.
- `MEASURE_MIX_DIFFERS` scatta se la somiglianza dell'ancora accettata è sotto θ_ncc + la fascia.
- `MAIN_TRACKS_DISAGREE` scatta se la coppia scelta non è quella delle tracce principali, le tracce principali hanno lo stesso formato nei due file (0.28, decisione 2: tra formati diversi davano 27 ms in più su Gina contro tutti e L'allieva del dojo, con la misura giusta) e, sull'ancora accettata, hanno un picco sicuro a più della tolleranza dallo S dell'ancora (§4.2).

**Punti di conferma (§4.5)**
- Energia sotto E_min: **non conclusivo**, anche se c'è un picco.
- Nessun picco sicuro, né vicino né su tutto l'intervallo, ma un picco della ricerca vicina con NCC almeno θ_ncc e rapporto sotto θ_rapporto a meno di un fotogramma da S: **non conclusivo** (0.26, decisione 8). Senza questo picco: la **seconda prova** sulle altre coppie (0.33, §4.5, punto 3); senza un picco sicuro neanche lì, **non conclusivo** se la ricerca vicina della coppia di misura ha un picco con rapporto almeno θ_rapporto, NCC almeno θ_debole (sotto θ_ncc) ed entro la tolleranza dallo S dell'ancora accettata (0.37); altrimenti senza corrispondenza.
- Seconda prova: si usano le coppie con un picco sicuro sull'ancora accettata a meno di un fotogramma da S, nell'ordine della loro NCC lì. La prima con un picco sicuro nella sua ricerca vicina decide: il punto vale come se la coppia di misura avesse un picco a S + (picco − spostamento della coppia sull'ancora), con quel picco per NCC e rapporto. Così S definitivo, deriva e forma della contraddizione restano sulla scala della coppia di misura.
- Altrimenti si usa il picco sicuro della ricerca vicina a S o, se manca, quello della ricerca su tutto l'intervallo. Entro la tolleranza dallo S dell'ancora accettata: **coerente**; oltre, ma a meno di un fotogramma del riferimento (1000/fps ms) sia da lui sia dallo S definitivo: **spostato** (0.24); altrove: **contraddittorio**; nessun picco sicuro: **senza corrispondenza**, salvo i casi del picco poco netto e del picco poco somigliante a S qui sopra.
- **S definitivo** = mediana dei punti coerenti, arrotondata all'intero una sola volta, alla fine. La dispersione è la deviazione assoluta mediana.

**Deriva**
- Retta robusta di Theil–Sen sui punti con un picco sicuro (coerenti e contraddittori), se sono almeno 3. La deriva totale si misura sul tratto che va dal primo all'ultimo di questi punti.
- `DRIFT` se la retta spiega **tutti** quei punti entro la tolleranza e la deriva totale supera la tolleranza. Se la retta non li spiega (un salto, rumore), la deriva non c'entra e decidono le contraddizioni. Così una tendenza lineare dà `DRIFT` anche quando molti punti risultano contraddittori rispetto all'ancora, e un salto non viene scambiato per una deriva.

**Contraddizioni e confini**
- Prima i punti contraddittori (`CHECKPOINT_CONTRADICTION`), poi quelli senza corrispondenza (`CHECKPOINT_UNMATCHED`): per entrambi la soglia è zero (§9.1).
- **Forma:** i punti con un picco sicuro, in ordine di posizione, si dividono in tratti a spostamento costante (entro la tolleranza dal primo punto del tratto). Due tratti sono **un salto**; più tratti sono **più salti**, se quelli in mezzo hanno almeno due punti; altrimenti è **rumore**. Il primo e l'ultimo tratto possono avere un punto solo: vicino ai bordi del film i punti sono pochi, e un salto lì ne sposta uno o due (dalla 0.17). Ogni salto ha posizione, ampiezza in ms e in fotogrammi del riferimento.
- Un picco sicuro prima del confine iniziale o oltre quello finale, a uno spostamento diverso da S di un fotogramma o più, vuol dire che il film continua a un altro spostamento: `CHECKPOINT_CONTRADICTION` (§4.6). Sotto il fotogramma e oltre la tolleranza è un salto delle tracce audio, come a metà film (0.24). Se oltre quel confine il riferimento ha al più `longGapWithoutItalianMs` (10 min), non si rifiuta: avviso `EDGE_CONTINUES_ELSEWHERE`, e nel piano l'italiano si taglia sul confine di quel lato senza la scelta `--edge-mismatch` (0.27, decisione 10). Il report lo segna in `commonMaterial.continuesElsewhere`. Dalla 0.44 non conta oltre un confine dato a mano (§4.6): lì il film, per chi lo ha indicato, è diverso.
- **Salti sotto il fotogramma (0.24, decisione 1 di TehMaat/dyadrr#16).** Ancore spostate, punti spostati e prove oltre i confini sotto il fotogramma danno un solo avviso, `SUBFRAME_JUMPS`, con lo scarto più grande dallo S definitivo: in quei tratti l'italiano è spostato di tanto, sotto la soglia oltre cui il labiale si nota (circa 45 ms). La forma (salti, rumore) si riporta come per una contraddizione. Il rifiuto resta da un fotogramma in su: un montaggio o un master diverso spostano l'immagine di fotogrammi interi. Il limite è il fotogramma intero, non metà: una misura che sbaglia di 1–2 ms può far passare per avviso un salto vero di un fotogramma misurato un po' corto, con l'italiano a poco meno di un fotogramma; si è scelto di accettarlo per non perdere i salti delle tracce AC-3 (32 ms, §18).

**Spostamento del video (§4.10, 0.36)**
- Con il video letto, i messaggi di `CHECKPOINT_CONTRADICTION` (punti di conferma) e di `CHECKPOINT_UNMATCHED` dicono anche l'esito del video: costante (spostamento in ms e in fotogrammi, finestre valide e scarto delle tracce di misura dal video), che cambia (i due spostamenti e da dove), o tagli insufficienti. Il codice resta lo stesso (domanda 1 di TehMaat/dyadrr#59): Wayfinderr e `dyadrr-pairs` lo conoscono già, e il messaggio basta.
- Con `--video-check merge` e il video `constant`, i due controlli passano se **ogni** punto con un picco sicuro (coerente, spostato o contraddittorio) è entro `videoAudioBandMs` (±200 ms, provvisorio) dallo spostamento del video: le tracce di misura non vanno a tempo tra loro, ma lo stesso film c'è dappertutto. Un punto oltre la fascia lascia il rifiuto, con il messaggio. Se passano:
  - **S definitivo** = spostamento del video (`offset.source` `video`); `offset.medianMs` è la mediana delle finestre valide, `dispersionMs` la deviazione assoluta mediana dei punti con un picco dallo S del video. Gli esiti dei punti restano rispetto all'ancora: dicono che cosa fa l'audio;
  - i punti **senza corrispondenza** si tollerano: un tratto davvero diverso sposterebbe il video nelle finestre dopo di lui (`changes`), salvo che cada fuori dalle finestre o sostituisca un tratto della stessa durata;
  - avviso **`VIDEO_OFFSET`**, con lo scarto più grande delle tracce di misura dal video (il valore) e i punti senza corrispondenza; al suo posto non c'è `SUBFRAME_JUMPS`;
  - **confini (§4.6):** le prove oltre i confini si confrontano con lo S del video e sono a un altro spostamento solo oltre la fascia; dalla 0.39 lo spostano se sono entro la fascia, e il video cerca il confine dove l'audio non basta: una finestra del video valida a un altro spostamento oltre il confine vale come una prova a un altro spostamento. Le regole sul bordo restano;
  - **distribuzione (§9.3):** la sostituiscono le finestre valide del video, già controllate dall'esito `constant` (una per tratto dell'audio dalla 0.40, e buco massimo); il tratto verificato va dall'inizio della prima finestra valida alla fine dell'ultima, comprese dalla 0.39 quelle in comune oltre i confini;
  - copertura, `MANY_INCONCLUSIVE` e trasferimento come sempre;
  - il piano chiede la scelta `--video-offset` (§10.1): il merge non parte senza la conferma dell'utente.
- **Solo le contraddizioni dei punti di conferma** (domanda 2): ancore in disaccordo, deriva e prove oltre i confini senza contraddizioni nei punti restano come prima. La deriva si controlla prima, come sempre: una retta che spiega i punti è `DRIFT` anche con il video.
- **Il fotogramma in più** (domanda 4): un video più lungo di qualche fotogramma alla fine non cambia lo spostamento, e il controllo dei confini sull'audio (§4.6) resta quello che decide dove finisce il materiale in comune.


**Video (§3.2)**
- "Risoluzione più alta" vuol dire più pixel (larghezza × altezza). A parità di pixel conta il livello HDR.
- L'avviso sul bitrate scatta solo se è il **donatore** ad avere il bitrate più alto oltre il margine; se un bitrate manca, il controllo lo riporta come criterio saltato.

**Controllo di trasferimento (§4.7)**
- Si usa la mediana dei picchi sicuri. Nessun picco sicuro: `ITALIAN_UNVERIFIED`. Mediana oltre la tolleranza: `ITALIAN_TRANSFER_OFFSET`, con il valore.
- Per ora usa le stesse θ_ncc e θ_rapporto delle ancore. Se la fase 1 mostra che sui canali non centrali servono soglie diverse, diventeranno parametri propri.

### 9.7 Controllo del finale (0.41)

Con i titoli di coda riconosciuti (§4.11), l'italiano del piano (§5) non deve fermarsi **prima** del loro inizio di più di `endingToleranceMs` (60 s, **provvisorio**): altrimenti il finale del film resterebbe senza italiano. Vale su ogni coppia idonea, qualunque sia la copertura: 5 minuti su due ore stanno dentro il 10% che `minCoverage` lascia non verificato.

- **Quando:** dopo il piano, perché la fine dell'italiano dipende dal confine del materiale in comune e dalle scelte (`--edge-mismatch`, `--tail`, §10.1). Senza titoli riconosciuti il controllo `ending` passa con «end credits not recognized».
- **Rifiuto:** `ENDING_WITHOUT_ITALIAN`, con l'istante in cui l'italiano si ferma, l'inizio dei titoli e i minuti in mezzo. È un rifiuto **senza scelte** (domanda 2 della issue): non c'è una conferma come `--video-offset accept`, perché un film che finisce senza italiano non è un risultato da accettare. Un finale diverso nel donatore (versione più corta, finale alternativo) si rifiuta, ed è giusto: l'italiano non copre il finale del film migliore.
- **Con la fine in sospeso** (una scelta che decide dove finisce l'italiano non è ancora data): si guarda ogni valore. Se ogni valore lascia il finale senza italiano, la coppia si rifiuta già in `analyze`; altrimenti passa, il report elenca i valori che lo lascerebbero (`refusedValues`), e il merge rifiuta con lo stesso codice se la scelta data è una di quelle.
- **Nel merge** il controllo si rifà dopo le scelte, prima di costruire: niente si scrive per una coppia che finirebbe senza italiano.
- **Report:** il controllo `ending` in `checks` (valore misurato: i ms di film senza italiano; soglia: la tolleranza) e `measurement.credits.ending`, con l'inizio dei titoli, la fine dell'italiano, i ms che mancano e l'esito (`pass`, `fail`, `pending`, `not-recognized`). Per un rifiuto del finale il report conserva il piano, che dice dove si ferma l'italiano.

---

## 10. Interfaccia a riga di comando

**Comandi:** `dyadrr analyze` e `dyadrr merge`.

**Parametri:**
- due file MKV in ingresso, senza ruoli (li decide Dyadrr);
- `--output` (file finale, solo per merge);
- `--report` (percorso del report);
- `--original-language <codice>` (lingua originale del film, facoltativa, §3.3);
- le scelte dell'utente: `--tail`, `--italian`, `--reference-italian-subs`, `--edge-mismatch` e, dalla 0.36, `--video-offset` (§10.1);
- `--video-check off|diagnose|merge` (dalla 0.36: se e come si legge lo spostamento del video, §4.10);
- `--credits-start <h:mm:ss>` (dalla 0.43: dove cominciano i titoli di coda del riferimento, al posto dell'inizio riconosciuto, §4.11);
- `--common-start <h:mm:ss>`, `--common-end <h:mm:ss>` (dalla 0.44: dove comincia e dove finisce il materiale in comune, dentro quello misurato, §4.6);
- `--inputs keep|delete` (solo merge: cosa fare dei due ingressi dopo un merge riuscito, §10.2);
- `--donor-tracks <id,id,…>`, `--reference-tracks <id,id,…>|none` (solo merge, dalla 0.50: le tracce da prendere dal donatore e da tenere del riferimento, §8.1);
- `--temp-dir` (cartella temporanea; per default `.dyadrr/` accanto al file finale; deve stare sullo stesso disco del file finale e in una cartella che inizia con un punto, altrimenti `BAD_ARGUMENTS`, §6.4);
- `--expect <report di analyze>`;
- `--expect-scope all|inputs` (dalla 0.46: che cosa confronta `--expect`, tutto o solo gli ingressi);
- `--progress json`.

**Modalità:**
- **analyze:** misura e controlli, solo report, nessun MKV scritto.
- **merge:** analisi, scrittura, verifica.
  - Con `--expect`, il merge controlla che ingressi (impronte, §11.2), ruoli, S e piano coincidano con quelli dell'analisi confermata. Altrimenti esce con `INPUT_CHANGED`. Così il merge esegue esattamente il piano che hai approvato.
  - Con `--expect-scope inputs` (0.46) controlla solo gli ingressi: segni a mano, ruoli, S e piano vengono dalla sua analisi.
- **In entrambe le modalità**, se un ingresso è stato modificato negli ultimi secondi Dyadrr si ferma con l'errore riprovabile `INPUT_BUSY`: MakeMKV scrive lentamente, e analizzare un file a metà non serve.
  - La finestra è un parametro di taratura (`inputBusyMs`, §9.2): 30 s, come la stabilità che Wayfinderr aspetta prima di prendere un file (§19).
  - Una data di modifica nel futuro conta come recente: meglio un errore riprovabile che analizzare un file forse ancora in scrittura.
  - È `INPUT_BUSY` anche un file che cambia dimensione o data di modifica mentre Dyadrr ne legge i metadati.

**Interruzione:**
- Con un segnale di stop (o un file di annullamento in Wayfinderr), Dyadrr termina mkvmerge e ffmpeg, elimina i temporanei e scrive un report con esito "annullato".
- Dopo un'interruzione brusca (SIGKILL, mancanza di corrente) non può fare pulizia, ma gli avanzi stanno solo nella cartella temporanea (§6.4).
- Nell'immagine Docker serve un piccolo init: un processo Node con PID 1 altrimenti ignora l'arresto normale e viene ucciso dopo 10 s. L'immagine ha il suo (tini, §14.2).

**Ingressi:** Dyadrr parte da **due MKV già rippati**, non dai dischi. Il ripping resta compito di MakeMKV o di Wayfinderr.

**Il metodo (0.11).**
- **Argomenti.** `dyadrr <analyze|merge> <a.mkv> <b.mkv> [opzioni]`, opzioni nella forma `--nome valore` o `--nome=valore`. Sono `BAD_ARGUMENTS`: un comando sconosciuto, un numero di file diverso da due, un'opzione sconosciuta o senza valore, un'opzione ripetuta, `--output`, `--temp-dir`, `--expect`, `--expect-scope`, `--donor-tracks` o `--reference-tracks` con `analyze`, `merge` senza `--output`, `--progress` con un valore diverso da `json`, `--expect-scope` senza `--expect` o con un valore diverso da `all` e `inputs`. `--help` e `--version` scrivono su stdout ed escono con 0, senza report: non sono un'analisi.
- **Il report** si scrive sempre, anche per `BAD_ARGUMENTS`: chi chiama decide solo da lì (§11.1). Le sole eccezioni sono i due casi qui sotto in cui non si può scrivere.
  - Il percorso è `--report`; senza, `dyadrr-<modalità>-<AAAAMMGG>T<HHMMSS>Z.json` nella cartella corrente, con l'ora UTC (`dyadrr-report-…` se il comando non si riconosce).
  - Non può coincidere con un ingresso, con il file finale o con il report di `--expect`: è `BAD_ARGUMENTS`, ma senza report, perché scriverlo sostituirebbe quel file. Il messaggio va su stderr, l'uscita è 30. Un report che esiste già si sostituisce, salvo il caso sotto.
  - **Un report che non conclude non cancella uno che conclude (0.25).** Il report di un'esecuzione annullata o finita in errore (`cancelled`, `error`) non prende il posto di un report `eligible` o `refused`, di qualsiasi formato: va accanto, `<nome senza .json>-<decisione>-<AAAAMMGG>T<HHMMSS>Z.json` con l'ora UTC dell'inizio, e `-2`, `-3`… se anche quel nome c'è. Su stdout il percorso scritto, che è anche `arguments.report`; senza `--progress json` una riga su stderr lo dice. Un report finito sostituisce comunque quello che c'è, e un file che non è un report si sostituisce come prima. Su Paese Muto un'analisi rilanciata per sbaglio con lo stesso `--report` e poi annullata aveva cancellato il report di quella finita (§18); il runner e `dyadrr-pairs` non ci arrivano, perché usano nomi nuovi o cancellano prima i file vecchi (§14.1, §15).
  - Si scrive accanto con un nome che inizia con un punto, ignorato dal watcher di Wayfinderr, e poi si rinomina.
  - Se la sua cartella manca o non è scrivibile, nessun report si può scrivere: Dyadrr lo dice su stderr ed esce con 30 prima di leggere gli ingressi, senza niente su stdout.
- **Ordine nel merge:** argomenti, programmi esterni (§13), file finale e cartella dei temporanei, report di `--expect`, ingressi, impronte, analisi, ruoli e S, scelte, piano, costruzione (con lo spazio libero), verifiche, rinomina (§9.4).
- **Le scelte** (§10.1) si chiedono solo se stdin e stderr sono un terminale e non c'è `--progress json` (chi legge righe JSON è un programma, e la domanda le romperebbe). La domanda va su stderr, con l'effetto di ogni valore.
  - Prima `--video-offset` (0.36), poi `--edge-mismatch`, `--tail`, `--italian` e `--reference-italian-subs`. Dopo ogni risposta il piano si ricalcola: una scelta cambia l'effetto delle altre e può renderne una non necessaria (`--tail` con `--edge-mismatch drop`).
  - Una risposta che non è uno dei valori si richiede; la fine dell'ingresso (Ctrl-D) è `CHOICE_REQUIRED`. L'origine nel report è `prompt`.
  - `analyze` non chiede mai: elenca le scelte in sospeso, con l'effetto di ogni valore, ed esce con 0.
- **`--expect <report>`:**
  - il report deve essere della stessa versione del formato (§11.3), idoneo, con ingressi, ruoli, S e piano; altrimenti, o se non si legge, è `BAD_ARGUMENTS`;
  - **impronte:** quelle dei due ingressi (dimensione, data di modifica, hash del primo e dell'ultimo MiB) sono quelle del report, in qualsiasi ordine. I percorsi non contano: in Wayfinderr lo stesso file ha percorsi diversi nei due container (§14). Dalla 0.43 anche `--credits-start` è lo stesso del report (assente vale come non indicato): cambia il controllo del finale. Dalla 0.44 lo stesso per `--common-start` e `--common-end`: cambiano i punti di conferma;
  - **ruoli:** il riferimento ha l'impronta del riferimento del report;
  - **S:** lo S definitivo è lo stesso;
  - **piano:** è lo stesso, salvo quello che nel report era in sospeso. Le scelte necessarie sono le stesse, salvo una in sospeso nel report che il valore dato ora a un'altra in sospeso rende inutile (dalla 0.19: con code diverse e `--edge-mismatch drop` il taglio cade sul confine e `--tail` non serve, §5); una scelta decisa nel report ha lo stesso valore (l'origine può cambiare); ogni valore del piano che nel report non era in sospeso è uguale; quello che lo era è l'effetto, nel report, del valore scelto ora (intervallo dell'italiano, tracce audio prese, PGS del riferimento tenuti);
  - ogni differenza è `INPUT_CHANGED`, e il report le elenca tutte. Versione di Dyadrr e taratura non si confrontano: se cambiano, cambia S o il piano, ed è quello che conta.
  - **`--expect-scope inputs` (0.46, TehMaat/dyadrr#89):** si confrontano solo le impronte, senza `--credits-start`, `--common-start` e `--common-end`; ruoli, S e piano non si confrontano. È per chi cambia i segni a mano dopo l'analisi confermata (Wayfinderr li salva senza rianalizzare, TehMaat/wayfinderr#175): il merge analizza comunque di nuovo, rifiuta come `analyze` e chiede le scelte come sempre, quindi i segni si verificano lì una volta. Il controllo che resta è quello che conta per un file cambiato o sostituito. Il default `all` è il confronto di sopra. Il report scrive lo scope in `arguments.expectScope` e in `expect.scope`.
  - **Con `--donor-tracks` o `--reference-tracks` (0.50, §8.1):** il report confermato è di un'analisi, che non ha un elenco. Con `all` si confrontano come sempre impronte, segni a mano, ruoli, S, film, materiale in comune e le scelte decise che servono ancora. Con `--donor-tracks` non si confrontano quali scelte servono tra `--italian`, `--tail` e `--edge-mismatch`, inizio, fine e intervallo dell'italiano, tracce e sottotitoli presi; con `--reference-tracks` non si confrontano `--reference-italian-subs` e i PGS tenuti. L'altro file, senza elenco, si confronta come prima. Se il report di `--expect` è di un merge con un elenco, quello di adesso deve averne uno uguale.
- **Annullamento:** SIGINT, SIGTERM o SIGHUP interrompono l'analisi o il merge.
  - mkvmerge, ffmpeg e ffprobe ricevono SIGTERM; la cartella di lavoro si elimina, il file finale non si consegna;
  - il report dice `cancelled`, con il motivo `CANCELLED`, e si esce con 50;
  - un secondo segnale fa uscire subito con 50, senza pulizia né report: gli avanzi stanno solo nella cartella dei temporanei e si eliminano all'avvio successivo (§6.4);
  - un segnale dopo la rinomina arriva tardi: il merge è completo e il report dice `eligible`.

### 10.1 Scelte dell'utente

Alcuni comportamenti non hanno una risposta giusta per tutti: li decide chi usa Dyadrr, non Dyadrr. Ogni scelta si può fare in tre modi, in quest'ordine di precedenza:

1. **opzione da riga di comando**, per il singolo film;
2. **variabile d'ambiente**, come preimpostazione (per esempio nel `docker-compose.yml`);
3. altrimenti la fa **l'utente al momento del merge**.

| Scelta | Opzione | Variabile d'ambiente | Valori | Serve solo se |
|---|---|---|---|---|
| Eccesso italiano in coda (§5, §6.1) | `--tail` | `DYADRR_TAIL` | `trim`, `keep` | il donatore ha più coda del riferimento |
| Tracce audio italiane (§8) | `--italian` | `DYADRR_ITALIAN` | `all`, `main` | il donatore ha più di una traccia audio italiana |
| PGS italiani già nel riferimento (§7) | `--reference-italian-subs` | `DYADRR_REFERENCE_ITALIAN_SUBS` | `keep`, `drop` | il riferimento ha PGS italiani |
| Audio italiano fuori dal materiale in comune: intro o code diverse (§5) | `--edge-mismatch` | `DYADRR_EDGE_MISMATCH` | `drop`, `keep` | intro o code diverse |
| Merge allo spostamento del video (§4.10, 0.36) | `--video-offset` | nessuna | `accept` | lo S definitivo viene dal video (`--video-check merge`, §9.6) |

**Regole:**
- **Una scelta si chiede solo se serve.** analyze calcola quali scelte servono per quella coppia e, per ognuna, l'effetto di ogni valore (per esempio l'intervallo in cui l'italiano è presente). Nel report, ogni scelta necessaria ha il valore deciso con la sua origine (`option`, `env`, `prompt` e, dalla 0.50, `default` per il valore prudente di §8.1) oppure risulta in sospeso.
- **merge con una scelta necessaria e non decisa:**
  - in un terminale interattivo la chiede, mostrando l'effetto di ogni valore;
  - altrimenti (lanciato da Wayfinderr o da uno script) si ferma **prima di scrivere qualsiasi cosa** con l'errore `CHOICE_REQUIRED`, e il report elenca le scelte mancanti.
- Una scelta indicata ma non necessaria si ignora, e il report lo dice.
- Un valore non valido, da opzione o da variabile d'ambiente, è `BAD_ARGUMENTS`.
- Con `--expect`, il piano confrontato è quello che corrisponde alle scelte fatte.
- **L'effetto di ogni valore** (0.8): l'intervallo in cui l'italiano è presente, le tracce audio italiane prese, i PGS italiani del riferimento tenuti e gli avvisi che scatterebbero. Quello che dipende da un'altra scelta in sospeso resta in sospeso.
- **`--tail` e `--edge-mismatch`** (0.8): con code diverse e `--edge-mismatch drop`, `--tail` non serve, perché il taglio cade sul confine, prima della fine del video (§5).
- **`--video-offset` (0.36)** serve solo quando lo S definitivo viene dal video (§4.10, §9.6). Ha un solo valore, `accept`, e **nessuna variabile d'ambiente**: è una conferma dell'utente, mai una preimpostazione (decisione del maintainer in TehMaat/dyadrr#59: il merge allo spostamento del video non è mai automatico). In un terminale si chiede come le altre, e la fine dell'ingresso è `CHOICE_REQUIRED`; il suo effetto è il piano stesso, perché non cambia né intervallo né tracce.
- Con `--edge-mismatch drop` il taglio cade sul confine del materiale in comune, che è noto con circa 1 s di precisione (§4.6). Con `keep` scattano `INTRO_MISMATCH` o `OUTRO_MISMATCH`.

**In Wayfinderr (fase 2)** le quattro scelte con una variabile diventano impostazioni della GUI, ognuna con un valore fisso oppure "chiedi ogni volta". Wayfinderr passa sempre a Dyadrr le scelte come opzioni, anche quelle preimpostate, così il report registra il valore usato. Con "chiedi ogni volta" la GUI mostra le scelte in sospeso del report di analyze insieme alla conferma del merge.

### 10.2 Gli ingressi dopo il merge (0.12)

Decisione 6 (§17), per la riga di comando. In Wayfinderr la pulizia la fa Wayfinderr (§15, fase 2), che passa sempre `--inputs keep`.

- **`--inputs keep|delete`**, oppure la variabile `DYADRR_INPUTS`, con la stessa precedenza e le stesse regole di validazione delle scelte (§10.1): un valore non valido è `BAD_ARGUMENTS`, una variabile vuota vale come non impostata. Solo per merge: con `analyze` l'opzione è `BAD_ARGUMENTS`, la variabile si ignora.
- **Quando:** solo dopo un merge riuscito, verificato e consegnato. Un rifiuto, un errore o un annullamento non toccano mai gli ingressi.
- **Senza opzione né variabile:** in un terminale (con le stesse condizioni di §10: stdin e stderr terminali, niente `--progress json`) si chiede, con i due percorsi; altrimenti, o alla fine dell'ingresso, gli ingressi **si tengono**. Cancellare non si annulla: serve un consenso esplicito, e uno script non si blocca per questo. Non è una scelta necessaria nel senso di §10.1: non dà mai `CHOICE_REQUIRED`.
- **Cancellare:** ogni ingresso si cancella solo se dimensione e data di modifica sono ancora quelle lette all'inizio; se è cambiato, o la cancellazione fallisce, resta dov'è con l'avviso `INPUT_NOT_DELETED`. La decisione resta `eligible`: il file finale è consegnato.
- **Nel report:** in `output.inputs`, il valore, la sua origine (`option`, `env`, `prompt`, `default`) e i file cancellati.

---

## 11. Il report: il contratto

### 11.1 Forma

- **JSON**, scritto con un nome temporaneo e poi rinominato, così non si legge mai a metà.
- **Su stdout** solo il percorso del report.
- **Avanzamento su stderr**, una riga JSON per evento. Esempi: fase dei punti di conferma con fatti e totali; fase di merge con la percentuale. Fasi: lettura, ancore, punti di conferma, confini, intermedio, merge, verifica.
- **Chi chiama decide solo dal campo `decision` del report.** Un report mancante o illeggibile, o un codice di uscita non documentato, è un errore. Dopo un SIGKILL o un esaurimento di memoria nessun report può essere scritto.
- **Valori in inglese:**
  - decisione: `eligible`, `refused`, `error`, `cancelled` (un merge completato e verificato riporta `eligible`, codice di uscita 0);
  - controlli: `pass`, `fail`, `skipped`;
  - punti: `consistent`, `inconclusive`, `contradictory`, `unmatched`.
- **Tempi:** millisecondi interi sulla linea del tempo del riferimento, salvo dove serve il decimale.
- **Tracce:** identificate con gli ID di mkvmerge -J. ffprobe serve solo per decodificare e per i metadati HDR e Dolby Vision.

### 11.2 Contenuto

1. **Intestazione:**
   - versione del formato e di Dyadrr;
   - versioni di mkvmerge e ffmpeg;
   - modalità, orari e durata;
   - tutti i parametri usati, sia quelli predefiniti sia quelli cambiati.
2. **Ingressi**, per ciascun file:
   - **impronta:** dimensione, data di modifica, hash del primo e dell'ultimo MiB;
   - durata, `start_time`, integrità;
   - **video:** codec, risoluzione, framerate, HDR (SDR, HLG, HDR10, HDR10+, Dolby Vision con profilo), bitrate o "sconosciuto";
   - **ogni traccia:** ID, tipo, lingua, codec e profilo (per esempio Atmos, DTS:X), canali, nome, flag default, forced, commento e non vedenti, primo e ultimo timestamp;
   - **per i PGS:** numero di sottotitoli e compressione;
   - **separatamente:** audio italiano sì o no, sottotitoli italiani sì o no.
3. **Ruoli:**
   - riferimento e donatore, con il motivo;
   - confronto video;
   - lingua originale indicata e lingua di misura scelta;
   - tutte le coppie di tracce provate, con la loro confidenza.
4. **Misura:**
   - ancore provate, ciascuna con posizione, NCC, rapporto ed esito;
   - per ogni punto di conferma: posizione richiesta e reale, livello di energia, spostamento, scarto, NCC, rapporto, esito; dalla 0.15 anche i picchi misurati prima della decisione (ricerca vicina e su tutto l'intervallo), che servono alla taratura (§15, fase 1, punto 3);
   - S definitivo e dispersione;
   - deriva in ms all'ora e in ms totali;
   - forma di un'eventuale contraddizione;
   - confini del materiale in comune, tratto verificato, copertura;
   - controllo di trasferimento;
   - titoli di coda (dalla 0.41, §4.11): istante di ogni segnale, segnali che concordano, inizio accettato, controllo del finale (§9.7);
   - byte letti.
5. **Scelte** (§10.1): per ognuna, se serve, l'effetto di ogni valore, il valore usato e la sua origine, oppure "in sospeso".
6. **Piano:**
   - caso e quantità all'inizio e alla fine;
   - eccesso tolto o lasciato;
   - intervallo in cui l'italiano è presente;
   - sottotitoli persi ai tagli;
   - tracce italiane prese, con ruolo stimato e motivo;
   - classificazione dei forced.
7. **Controlli:** per ognuno nome, esito, valore misurato, soglia. Poi la decisione e l'elenco dei motivi.
8. **Uscita** (solo merge):
   - percorso, dimensione, durata;
   - tracce finali in ordine con lingua, nome e flag;
   - comandi mkvmerge eseguiti e relativi avvisi;
   - esito di ogni verifica (§9.5).
9. **Avvisi**, con codice (§12).

### 11.3 Il metodo (0.11)

- **Versione del formato:** `format`, un intero, oggi **1**. Si alza solo con una modifica incompatibile: un campo tolto o cambiato di significato. Un campo o un evento nuovo non la alza; chi legge ignora quello che non conosce. Le righe di `--progress json` seguono la stessa versione.
- **Campi,** in quest'ordine:
  1. intestazione: `format`, `dyadrr` (la versione), `mode` (`analyze`, `merge`, `dovi` dalla 0.52, `null` se il comando non si riconosce), `startedAt` e `finishedAt` (ISO 8601, UTC), `durationMs`, `tools` (versioni di mkvmerge, ffprobe e ffmpeg, `null` se non lette), `arguments` (file, `--output`, `--report`, `--original-language`, `--temp-dir`, `--expect`, `--progress`, scelte da opzione e da variabile d'ambiente, dalla 0.36 `--video-check` con la sua origine, dalla 0.50 `donorTracks` e `referenceTracks`, §8.1), `calibration` (versione, tutti i valori, quali sono provvisori);
  2. `decision` e `reasons`: un solo motivo per un rifiuto, un errore (il codice) o un annullamento (`CANCELLED`); nessuno per una coppia idonea. Dalla 0.47 ogni motivo ha `explanation` (§12.1), `null` per un errore o un annullamento; `summary`, il riepilogo di una coppia idonea (§12.1), `null` altrimenti;
  3. `inputs`: i due file nell'ordine in cui sono passati, come li legge Dyadrr (impronta, durate, integrità, video, tracce, italiano sì o no); `null` per un file non letto;
  4. `roles`: indici di riferimento e donatore in `inputs`, con il motivo; il controllo del video; lingua originale e lingua di misura; le coppie di tracce provate;
  5. `measurement`: coppia scelta, ancore con l'esito, diagnosi di velocità, S (dell'ancora, mediana, definitivo, dispersione; dalla 0.36 la fonte, `audio` o `video`), deriva, forma della contraddizione, punti di conferma (posizione richiesta e reale, energia, spostamento, scarto, NCC, rapporto, esito; dalla 0.15 i picchi misurati `local` e `wide`), materiale in comune e copertura, ricerche oltre i confini, trasferimento (dalla 0.17 con ogni traccia provata), spostamento del video (`video`, dalla 0.36, §4.10, con dalla 0.39 le finestre oltre i confini, dalla 0.40 i tratti dell'audio e dalla 0.48 se ogni tratto blocca; `null` se non letto), titoli di coda (`credits`, dalla 0.41, §4.11, con il controllo del finale, §9.7), verifica dei titoli (`creditsCheck`, dalla 0.45, §4.6; `null` se non fatta), byte letti; `null` se un controllo strutturale ha già deciso;
  6. `checks`: tutti i controlli della decisione, con esito, valore, soglia e codice;
  7. `choices`: tutte le scelte, con l'effetto di ogni valore per quelle necessarie; `null` senza piano;
  8. `plan`: il piano (§5) senza scelte e avvisi, che stanno in `choices` e `warnings`; `null` per una coppia non idonea. Dalla 0.50 `selection`, `null` senza un elenco di tracce (§8.1): i due elenchi, l'audio e i sottotitoli in più con il loro intervallo e i loro tagli, le tracce tolte dal riferimento. I sottotitoli persi ai tagli si leggono dal donatore nella costruzione (§6.5): stanno in `output`, solo nel merge;
  9. `expect`: percorso del report confrontato, esito e differenze; `null` senza `--expect`;
  10. `output`, solo nel merge: percorso del file finale, se è stato consegnato, dimensione e durata, la costruzione (tagli, tracce finali, sottotitoli persi, spazio, comandi eseguiti con i loro avvisi), le verifiche (§9.5) e, dalla 0.12, cosa si è fatto degli ingressi (§10.2). Dopo `VERIFY_FAILED` ci sono costruzione e verifiche, e il file non è consegnato;
  11. `warnings`: gli avvisi di decisione, piano, costruzione e verifiche in un solo elenco, ognuno con la fase che l'ha dato (`analysis`, `plan`, `build`, `verify`) e, dalla 0.47, la sua `explanation` (§12.1).
- **Numeri:** l'energia di un tratto tutto a zero è −∞, che in JSON si scrive `null`.
- **Avanzamento** (`--progress json`): su stderr, una riga JSON per evento, con `event`, `phase` ed `elapsedMs` (dall'avvio):
  - `{"event":"phase","phase":…}` all'inizio di ogni fase: `read` (ingressi), `anchors`, `edges` (confini), `checkpoints`, `video` (dalla 0.36, §4.10), `edge-probes` (ricerche oltre i confini), `transfer`, `credits` (dalla 0.41, §4.11; dalla 0.45 anche la verifica dei titoli, §4.6, con `done` e `total` `null`), `plan`, `intermediate`, `merge`, `verify`;
  - `{"event":"progress",…}` dentro una fase: `done` e `total` (`null` se non si sa prima) per l'analisi, con i punti per esito (`outcomes`) nei punti di conferma; `step`, `steps` e `percent` (`null` finché mkvmerge non lo dice) per intermedio e merge;
  - `{"event":"end","decision":…,"exitCode":…}` per ultimo, appena scritto il report.
  - Senza `--progress json` stderr ha solo la domanda delle scelte e, alla fine, una riga leggibile con la decisione e il motivo; dalla 0.47 sotto, rientrati, il riepilogo o la spiegazione del motivo con il consiglio, e la spiegazione di ogni avviso (§12.1).

---

## 12. Codici

Ogni rifiuto, errore e avviso ha un **codice fisso** più un messaggio leggibile in inglese, come il resto di Wayfinderr.

**Rifiuto: questa coppia non va unita**

| Codice | Significato |
|---|---|
| `NO_ITALIAN_AUDIO` | Nessuno dei due file ha audio italiano |
| `BOTH_ITALIAN_AUDIO` | Entrambi hanno audio italiano: il merge è inutile |
| `NO_COMMON_LANGUAGE` | Nessuna lingua di misura in comune |
| `DONOR_BETTER_VIDEO` | Il video del donatore è chiaramente migliore |
| `FPS_MISMATCH` | Velocità diverse (dai metadati o dalla diagnosi di velocità) |
| `PAL_SPEEDUP` | Velocizzazione PAL, riconosciuta dal rapporto misurato e non dalle durate |
| `NO_MATCH` | Nessuna ancora trova una corrispondenza abbastanza somigliante |
| `AMBIGUOUS_MATCH` | Corrispondenze somiglianti ma non uniche |
| `OFFSET_TOO_LARGE` | Spostamento sicuro ma oltre il massimo |
| `CHECKPOINT_CONTRADICTION` | Lo spostamento cambia a metà film: montaggio diverso, master diverso o giunzione nel rip. Il report ne mostra la forma |
| `CHECKPOINT_UNMATCHED` | Un tratto con contenuto non trova corrispondenza da nessuna parte |
| `DRIFT` | Lo spostamento cresce nel tempo |
| `TOO_FEW_CHECKPOINTS` | Punti coerenti troppo pochi o mal distribuiti |
| `LOW_COVERAGE` | Il materiale in comune copre troppo poco del film (dalla 0.41 del film senza i titoli di coda, se riconosciuti) |
| `ENDING_WITHOUT_ITALIAN` | L'italiano si ferma prima dell'inizio dei titoli di coda oltre la tolleranza: il finale del film resterebbe senza italiano (dalla 0.41, §9.7) |

Ogni rifiuto elenca le tracce trovate. Se c'entra un tag di lingua, suggerisce come correggerlo con mkvpropedit.

**Errore: riprovabile o da correggere, mai un giudizio sulla coppia**

| Codice | Significato |
|---|---|
| `BAD_ARGUMENTS` | Parametri non validi, oppure un valore di taratura fuori dai limiti |
| `INPUT_UNREADABLE` | File mancante, illeggibile o non MKV |
| `INPUT_TRUNCATED` | File troncato (§4.8) |
| `INPUT_BUSY` | File ancora in scrittura |
| `INPUT_CHANGED` | Gli ingressi o il piano non coincidono con l'analisi confermata |
| `CHOICE_REQUIRED` | Manca una scelta dell'utente necessaria per questa coppia, e Dyadrr non può chiederla (§10.1) |
| `OUTPUT_EXISTS` | Il file finale esiste già o coincide con un ingresso |
| `OUTPUT_NOT_WRITABLE` | Cartella di uscita non scrivibile |
| `NO_SPACE` | Spazio insufficiente. È riprovabile, e non è un rifiuto: un disco pieno non deve mai far caricare un file senza italiano |
| `TOOL_MISSING`, `TOOL_TOO_OLD` | mkvmerge o ffmpeg mancanti o troppo vecchi |
| `MERGE_FAILED` | mkvmerge fallito (codice 2, crash, errore di I/O) |
| `VERIFY_FAILED` | Una verifica dopo il merge non torna |
| `INTERNAL` | Errore imprevisto |
| `INTERRUPTED` | Nel container, un lavoro finito senza esito: Dyadrr o il container fermati di colpo (§14.1). Riprovabile |

**Annullato:** `CANCELLED`.

**Avviso**

| Codice | Quando scatta |
|---|---|
| `VIDEO_QUALITY_UNCERTAIN` | Video confrontabile solo in modo incerto (§3.2) |
| `ORIGINAL_LANGUAGE_NOT_COMMON` | La lingua originale indicata non è presente in entrambi i file (§3.3) |
| `MEASURE_MIX_DIFFERS` | La somiglianza della coppia di misura è in una fascia bassa ma sufficiente |
| `MAIN_TRACKS_DISAGREE` | Le tracce principali danno un altro S della coppia scelta (§4.2) |
| `ITALIAN_TRANSFER_OFFSET`, `ITALIAN_UNVERIFIED` | Controllo di trasferimento (§4.7) |
| `ITALIAN_TRACKS_SKIPPED` | Solo con `--italian main` |
| `REFERENCE_HAS_ITALIAN_SUBS` | Il riferimento ha già PGS italiani |
| `ITALIAN_SUBS_NOT_PGS` | Sottotitoli italiani né PGS né di testo scartati (§7) |
| `NO_FORCED_ITALIAN_SUBS` | Vedi §7 |
| `SDR_SUBS_ON_HDR` | PGS da un disco SDR sopra un video HDR |
| `SUBTITLES_DROPPED_AT_CUT` | Sottotitoli persi ai tagli |
| `INTRO_MISMATCH`, `OUTRO_MISMATCH` | Intro o code diverse, se si sceglie di tenere l'audio |
| `LONG_GAP_WITHOUT_ITALIAN` | Buco senza italiano oltre la soglia |
| `TAIL_EXCESS_KEPT` | Eccesso in coda lasciato |
| `ABRUPT_START` | Taglio iniziale con audio sopra soglia |
| `MANY_INCONCLUSIVE` | Più del 10% di punti non conclusivi |
| `SUBFRAME_JUMPS` | Salti sotto il fotogramma: ancore, punti o prove oltre i confini oltre la tolleranza ma a meno di un fotogramma da S, con lo scarto più grande (0.24) |
| `EDGE_CONTINUES_ELSEWHERE` | Il film continua a un altro spostamento oltre un confine vicino al bordo (al più 10 min): l'italiano si taglia sul confine, con il tratto del riferimento oltre (0.27) |
| `VIDEO_OFFSET` | Lo S definitivo viene dal video (`--video-check merge`, §4.10): le tracce di misura se ne scostano fino al valore, e i punti senza corrispondenza si sono tollerati (0.36) |
| `MKVMERGE_WARNING` | Avvisi di mkvmerge (codice 1) |
| `OUTPUT_TRANSFER_OFFSET`, `OUTPUT_TRANSFER_UNVERIFIED` | Controllo di trasferimento sul file finale (§4.7, §9.5) |
| `INPUT_NOT_DELETED` | Con `--inputs delete`, un ingresso cambiato dall'inizio o che non si è potuto cancellare: resta dov'è (§10.2) |
| `COMMON_BOUNDARY_IGNORED` | Dalla 0.44: un confine dato con `--common-start` o `--common-end` non vale e resta quello misurato (§4.6). Dalla 0.45 solo se tra il confine misurato e quello dato il film continua a un altro spostamento, o se oltre il confine misurato i due file non hanno film in comune; il messaggio dice quale |
| `COMMON_BOUNDARY_EXTENDED` | Dalla 0.45: un confine dato oltre quello misurato lo allarga; il valore sono i ms presi come materiale in comune senza una verifica (§4.6) |
| `CREDITS_START_DIFFERS` | Dalla 0.43: l'inizio dei titoli dato con `--credits-start` dista più di `creditsAgreementMs` da quello su cui concordano i segnali; vale il valore dato (§4.11) |

**Codici di uscita:** numeri che Node non usa mai da solo (Node usa 1, 3–7, 9, 10, 12–14 e i valori sopra 128 per i segnali). Un crash di Node esce con 1, e sembrerebbe un rifiuto.

| Codice | Esito |
|---|---|
| 0 | Idoneo (analyze) oppure merge completato |
| 20 | Rifiutato |
| 30 | Errore negli ingressi, nell'ambiente o nei parametri (compresi `NO_SPACE` e `CHOICE_REQUIRED`) |
| 40 | Errore interno, merge fallito o verifica fallita |
| 50 | Annullato |

### 12.1 Spiegazioni (0.47)

Il messaggio di un codice dice che cosa ha misurato Dyadrr; per capirlo servono S, il suo segno, i fotogrammi e le fasi. Dalla 0.47 ogni rifiuto e ogni avviso porta anche una **spiegazione**, che dice che cosa significa per il film (TehMaat/dyadrr#91).

- **Forma:** `explanation` con `kind` (un valore fisso), `text` (la frase, in inglese), `facts` (i numeri della frase, con nomi fissi per ogni `kind`) e `advice` (`{ code, text }`, un consiglio con un codice fisso, oppure `null`). Chi legge il report compone la frase nella sua lingua da `kind` e `facts`, senza tradurre `text` (Wayfinderr: TehMaat/wayfinderr#192). I valori di `kind` e di `advice` stanno in `src/explain.ts` e nelle pagine dei codici; il test della documentazione li controlla.
- **Tempi:** istanti in h:mm:ss sulla linea del tempo del riferimento, durate in ms, s, min e h. In `facts` sempre in ms.
- **Segno dei salti:** S = posizione nel riferimento − posizione nel donatore (§4.1). Se dopo un punto S cala di X, nel donatore lo stesso fotogramma arriva X più tardi: l'italiano ha X di film in più (`donor-has-more`). Se cresce, il riferimento ha una scena che l'italiano non ha (`reference-has-more`): lì l'italiano mancherebbe. Un salto sotto `sceneJumpMs` (1 s) è uno scivolamento, non una scena (`small-shift`, `small-shifts`); più salti si sommano per verso (`several-cuts`); il rumore è `erratic-offset`. La forma è quella della contraddizione (§4.5, punto 6), anche quando la danno le ancore.
- **Sfasamento tra voce e labbra:** dove un avviso dice di quanti ms l'italiano è fuori (`SUBFRAME_JUMPS`, `ITALIAN_TRANSFER_OFFSET`, `OUTPUT_TRANSFER_OFFSET`, `MAIN_TRACKS_DISAGREE`, `VIDEO_OFFSET`), `facts.lipSync` dice se si nota: `unnoticed` sotto `lipSyncUnnoticedMs` (40 ms), `noticeable` fino a `lipSyncNoticedMs` (90 ms), `noticed` da lì in su, uguale nei due versi. I valori vengono da quanto si percepisce di solito lo sfasamento labiale; l'audio in anticipo si nota un po' prima di quello in ritardo, ma per semplicità le soglie sono le stesse.
- **Consigli,** solo dove esiste un'azione: correggere il tag della lingua (`fix-language-tag`), rifare il rip tenendo la lingua originale (`keep-original-language`), cercare la stessa edizione del video migliore (`look-for-other-edition`), controllare che sia lo stesso film (`check-same-film`), provare `--video-check merge` (`try-video-check-merge`), segnare i confini o i titoli a mano (`set-common-start`, `set-common-end`, `set-credits-start`), e dalla 0.48 segnare la fine del film in comune prima dei titoli di coda quando il video non ha tagli alla fine (`common-end-before-credits`). Gli errori non hanno spiegazione: il loro messaggio dice già che cosa fare.
- **Il consiglio sul video (0.48, TehMaat/dyadrr#94):** dove il video potrebbe decidere (`small-shift`, `small-shifts`, `erratic-offset` dai punti di conferma, `reference-only-material`) il consiglio dipende da che cosa ha fatto il controllo del video (§4.10): `try-video-check-merge` se il video non si è letto, o in `diagnose` con il video costante e ogni punto entro la fascia (con `merge` la coppia passerebbe); `look-for-other-edition` se il video cambia, o è costante ma un punto è oltre la fascia; `common-end-before-credits` se il video è `insufficient` e manca la finestra valida dell'ultimo tratto dell'audio; nessuno negli altri casi. Le ancore in disaccordo e `too-few-checkpoints` non hanno consiglio sul video: per le ancore il video non si legge, e i punti troppo pochi arrivano solo senza punti che bloccano (con quelli la coppia si ferma prima, e con il video costante la distribuzione non si controlla). Prima della 0.48 il consiglio era sempre `try-video-check-merge`, anche con `merge` già acceso.
- **Riepilogo** di una coppia idonea (`summary`): `same-cut` (S dall'audio: di quanto e in che verso si sposta l'italiano, copertura, punti che confermano) o `same-picture` (S dal video, §4.10).
- **Le parole non decidono:** le soglie delle spiegazioni stanno nella taratura (§9.2) come le altre, ma cambiano solo le frasi.

---

## 13. Requisiti tecnici

- **Nessuna scheda grafica:** il video non viene mai codificato, e si decodifica solo con `--video-check` acceso, ridotto, nelle finestre del controllo del video (dalla 0.36, §4.10): lì la CPU conta, e su 2 vCPU l'analisi di un 4K può durare decine di minuti in più.
- **Programmi esterni:** mkvmerge almeno v57, ffmpeg e ffprobe. Dyadrr controlla le versioni prima di cominciare (`TOOL_TOO_OLD`) e si ferma se un programma manca (`TOOL_MISSING`); le versioni finiscono nel report (§11.2).
  - **ffmpeg almeno 6.1.** Il metodo di lettura delle finestre (§4.3) è provato su ffmpeg 6.1.1 (Ubuntu 24.04) e 7.0.2 (§18), e legge alcuni messaggi di ffmpeg (`ashowinfo`, statistiche di lettura) il cui formato è garantito solo sulle versioni provate. La versione si legge da `ffmpeg -version`; per le build da git ("N-…"), che non hanno un numero di versione, da libavformat (almeno 60.16, quella di ffmpeg 6.1).
  - **ffprobe:** basta che ci sia; serve per i metadati e, nella costruzione, per i pacchetti nei punti di taglio (§6.5).
- **Processore:** carico leggero. Correlare alcuni minuti di audio a 8 kHz richiede secondi.
- **Disco:** è il vero limite.
  - **Analisi:** legge alcuni GB, per i motivi di §4.3.
  - **Merge:** legge l'intero riferimento e scrive l'intero file finale.
- **Spazio libero necessario**, sul disco del file finale: dimensione del riferimento + tracce italiane scelte × 2 (l'intermedio c'è sempre, §6.1) + un margine di 2 GiB, come Wayfinderr (costante del metodo, 0.9). Le dimensioni delle tracce vengono dai tag statistici; se mancano (§3.2), si stima per eccesso con la dimensione intera del donatore.
  - Bastano due copie delle tracce italiane anche con le due passate del taglio iniziale e il taglio finale: ogni intermedio si elimina appena il successivo è scritto (§6.5).
  - Lo spazio si controlla prima di scrivere qualsiasi cosa. Se il disco si riempie lo stesso durante il merge (un altro programma che scrive), è `NO_SPACE` (§6.3).
- **Ingombro totale** durante il lavoro: i due rip più il file finale, cioè 2,5–3 volte un film.

---

## 14. Architettura e repo

- **Repo separato `dyadrr`.** Ha una vita propria (fase sperimentale, soglie da tarare) e non pesa sulle versioni di Wayfinderr, dove ogni PR verso `main` alza la versione.
- **TypeScript/Node, libreria + riga di comando.** La logica sta nella libreria; il contratto è la riga di comando con il report JSON (§11): si annulla con un segnale di stop, l'avanzamento arriva come righe, il report come file JSON.
- **In fase 2 Dyadrr gira in un container separato** (decisione 7, chiusa nella 0.9), con un profilo Compose e un'immagine propria. Wayfinderr gli passa i lavori con un protocollo a file job (sotto), come fa già con il runner MakeMKV. Così:
  - un crash o un esaurimento di memoria di Dyadrr non fa cadere gli upload;
  - ffmpeg e mkvtoolnix hanno le versioni fissate e provate con Dyadrr (§16), indipendenti da quelle del backend, che le prende dai pacchetti di Alpine;
  - chi non usa il merge non scarica né avvia niente;
  - il contratto (§11) resta identico: nel container il runner lancia la riga di comando.
- **Formato del pacchetto:** se in futuro il backend volesse importare la libreria direttamente, servono un punto d'ingresso compatibile CommonJS e nessun `await` al livello principale, perché il backend di Wayfinderr compila in CommonJS.
- **Container separato** (decisione 7):
  - **Servizio** `dyadrr` nel `docker-compose.yml` di Wayfinderr, con un profilo Compose (`profiles: ["merge"]`) come il servizio `makemkv` e un hostname fisso (§14.1). L'init è nell'immagine (§14.2): `init: true` non serve.
  - **Protocollo a file job** su una cartella condivisa, come quello del runner MakeMKV (§19). La cartella sta dentro la cartella di lavoro di Wayfinderr (`.wayfinderr/` nella cartella sorvegliata, ignorata dal watcher), in `dyadrr/jobs/`:
    - `<id>.job`: comando (`analyze` o `merge`), ingressi, uscita e opzioni, una riga `chiave=valore` ciascuno. Wayfinderr lo scrive con un altro nome e poi lo rinomina, così non si legge mai a metà;
    - `<id>.run`: il runner ha preso il lavoro, rinominando il `.job`. Un lavoro alla volta;
    - `<id>.log`: le righe di avanzamento (`--progress json`, §11.1), mentre il lavoro va avanti;
    - `<id>.json`: il report (§11), scritto con un nome temporaneo e poi rinominato;
    - `<id>.exit`: il codice di uscita (§12), quando il lavoro è finito;
    - `<id>.cancel`: lo scrive Wayfinderr per fermare il lavoro. Il runner manda a Dyadrr il segnale di stop, e il report dice "annullato" (§10);
    - `dyadrr.alive`: secondi dall'epoch, riscritti dal runner ogni pochi secondi, per sapere se il container è attivo;
    - `dyadrr.runner.jsonl`: il log del runner, per lo storico dei log di Wayfinderr (0.32, §14.1).
  - **Percorsi:** nel job sono relativi alle cartelle montate, come nel runner MakeMKV: ogni container aggiunge il suo percorso di quella cartella.
  - **Runner:** sta nell'immagine di Dyadrr e lancia la riga di comando con gli argomenti del job. Il protocollo è l'unica cosa nuova oltre al contratto di §11.
  - **Volumi:** la cartella sorvegliata (`MAKEMKV_OUTPUT_DIR`) in scrittura, con gli stessi permessi del backend: lì stanno i job, gli ingressi trattenuti (decisione 4), il file finale (decisione 5) e i temporanei `.dyadrr/`, sullo stesso disco del file finale (§6.4). Gli altri ingressi possibili, per esempio i download, in sola lettura.
- **Immagine Docker** propria, costruita in questo repo:
  - Node 22 su Alpine, come il backend, con ffmpeg ≥ 6.1 e mkvtoolnix ≥ v57 a versioni fissate;
  - un piccolo init per i segnali;
  - amd64 e arm64, come le immagini di Wayfinderr, pubblicata su GitHub Container Registry con gli stessi tag (`latest`, `sha-…`, versione);
  - la suite della fase 1 si ripete sull'immagine (§15, fase 2).
- **Windows:** con Docker Desktop le cartelle Windows montate sono lente per file di decine di GB, e lo sono sia l'analisi (alcuni GB) sia il merge. Se diventa un problema, si tengono i file di prova nel filesystem di WSL2.
- **Licenza MIT**, come Wayfinderr, che così può includere Dyadrr senza vincoli. ffmpeg e mkvtoolnix sono GPL ma vengono lanciati come programmi esterni, quindi non vincolano la licenza di Dyadrr.
- **Repo pubblico (consigliato, motivi rivisti nella 0.9):**
  - con il container separato Dyadrr non sta più nell'immagine del backend, ma la sua immagine la scarica ogni installazione di Wayfinderr che attiva il merge, senza login: deve essere pubblica, e con lei il codice che contiene. Un repo privato non nasconderebbe niente;
  - chi compila Wayfinderr in locale può costruire anche l'immagine di Dyadrr;
  - nessuna credenziale nella CI e nella build.

### 14.1 Il runner dei file job (0.14)

Il protocollo di §14 visto dal runner. Wayfinderr ne scrive l'altra metà (§15, fase 2).

- **Cartelle nel container.** Tutto quello che il container condivide con Wayfinderr sta sotto `/data`, una cartella montata per nome: `/data/watch` è la cartella sorvegliata (in scrittura, obbligatoria: senza, o in sola lettura, il runner non parte), le altre (per esempio `/data/downloads`) si montano con il nome che si vuole, di norma in sola lettura.
- **Percorsi nel job.** Relativi a `/data`, separati da `/`, con il nome della cartella montata come primo elemento: `watch/Film (2).mkv`, `downloads/Film/Film.mkv`. Wayfinderr sostituisce il proprio percorso di ogni cartella con il suo nome. Un percorso assoluto, vuoto o con un elemento vuoto, `.` o `..` è `BAD_ARGUMENTS`: non per sicurezza (Wayfinderr è fidato), ma perché è sempre un errore di chi scrive il job.
  - Il report riporta i percorsi del container (`/data/watch/…`): Wayfinderr fa il cammino inverso. `--expect` non confronta i percorsi (§10), quindi un report di analyze resta valido anche se cambia il punto di montaggio.
- **Cartella dei job:** `/data/watch/.wayfinderr/dyadrr/jobs/`. Il runner la crea se manca.
- **Una cartella sola (0.57, TehMaat/dyadrr#117).** Wayfinderr può montare come `/data` una sola cartella dell'host, con dentro quelle di lavoro e i nomi scelti dall'utente. La variabile `DYADRR_JOBS_DIR` dà allora la cartella dei job (`/data/.wayfinderr/dyadrr/jobs`), e `/data/watch` non serve. I percorsi nei job non cambiano: relativi a `/data`, con una sottocartella come primo elemento. All'avvio la riga `mounted:` dice solo `/data`, perché le sottocartelle possono essere tante e non c'entrare. Senza la variabile tutto resta com'era.
- **Senza Docker (0.58, TehMaat/dyadrr#96).** Su Windows il runner gira direttamente sul sistema, installato con Wayfinderr (TehMaat/wayfinderr#199), e le cartelle stanno dove le ha l'utente, anche su dischi diversi. `--folder <nome>=<percorso>`, ripetibile, dà il percorso di ognuna al posto di `/data/<nome>`; `watch` ci vuole sempre, e `--data` e `DYADRR_JOBS_DIR` non valgono. I job non cambiano. Niente collegamenti tra cartelle al posto dell'opzione: una disinstallazione che li segue può cancellare i film.
- **Il file `<id>.job`.**
  - `<id>`: da 1 a 64 tra lettere ASCII, cifre, `-` e `_`, che comincia con una lettera o una cifra. Wayfinderr usa id che non si ripetono (per esempio un UUID). Un file con un altro nome si ignora: è il nome temporaneo con cui Wayfinderr lo scrive, prima di rinominarlo.
  - UTF-8, una riga `chiave=valore` per riga: la chiave è quello che precede il primo `=`, il valore tutto il resto, spazi compresi. Le righe vuote si ignorano, un CR in fondo alla riga si toglie.
  - Le chiavi sono le opzioni della riga di comando senza i due trattini, più `command` e `input`:

    | Chiave | Valore | Opzione |
    |---|---|---|
    | `command` | `analyze`, `merge` o `dovi` (0.52), obbligatoria | il comando |
    | `input` | un percorso; due righe, una per ingresso | i due file |
    | `output`, `temp-dir`, `expect` | un percorso | `--output`, `--temp-dir`, `--expect` |
    | `original-language` | un codice di lingua | `--original-language` |
    | `tail`, `italian`, `reference-italian-subs`, `edge-mismatch`, `video-offset` | un valore della scelta (§10.1) | le scelte |
    | `video-check` | `off`, `diagnose` o `merge` (0.36, §4.10) | `--video-check` |
    | `donor-tracks`, `reference-tracks` | ID separati da virgole; `none` solo per la seconda (0.50; §8.1) | `--donor-tracks`, `--reference-tracks` |
    | `credits-start`, `common-start`, `common-end` | un istante, `h:mm:ss` o ms (0.43, 0.44; §4.6, §4.11) | `--credits-start`, `--common-start`, `--common-end` |
    | `inputs` | `keep` o `delete` (Wayfinderr passa sempre `keep`, §15) | `--inputs` |

  - Sono `BAD_ARGUMENTS`, decisi dal runner: una riga senza `=`, una chiave sconosciuta, una chiave ripetuta (salvo `input`), `command` mancante o diverso da `analyze`, `merge` e `dovi`, un percorso non valido. Non ci sono `report` e `progress`: li decide il runner. Tutto il resto (numero degli ingressi, valori delle scelte, opzioni solo per merge) lo controlla la riga di comando, come per chi la lancia a mano.
- **Riga di comando:** `dyadrr <command> <ingresso> <ingresso> --<chiave>=<valore>… --report=<jobs>/<id>.json --progress=json`, con i percorsi tradotti, lanciata in `/data` con l'ambiente del container. Le variabili delle scelte nel Compose valgono come preimpostazioni (§10.1), ma Wayfinderr passa comunque sempre le scelte.
- **Un lavoro.**
  1. I `.job` si prendono uno alla volta, dal più vecchio (data di modifica, poi nome). La cartella si guarda ogni secondo: niente notifiche del filesystem, che sulle cartelle montate da Docker Desktop o via rete non sono affidabili.
  2. **Preso:** il `.job` si rinomina in `.run`. Se c'è già un file di quel lavoro (`.run`, `.log`, `.json`, `.exit`) l'id è stato riusato: il `.job` resta dov'è, non si sovrascrive niente, e il runner lo scrive nel suo log.
  3. **`<id>.log`** si crea subito, vuoto; ci finisce lo stderr di Dyadrr man mano: le righe di `--progress json` (§11.3) e, solo quando Dyadrr non può scrivere un report o non legge gli argomenti, un messaggio che non è JSON.
  4. Un job sbagliato, con un `.cancel` già presente o con un ingresso in una cartella che non c'è sotto `/data` non lancia Dyadrr: il report lo scrive il runner (`BAD_ARGUMENTS`, `cancelled` o `INPUT_UNREADABLE`). Per la cartella mancante il messaggio dice il percorso e il motivo, `<cartella> is not mounted in this container (/data/<cartella>)` (0.34): Dyadrr, che non sa delle cartelle montate, direbbe solo che il file non c'è.
  5. **`<id>.cancel`**, controllato ogni secondo: il runner manda SIGTERM a Dyadrr **una volta sola**, perché un secondo segnale lo farebbe uscire senza pulizia (§10). Il contenuto non conta; un `.cancel` dopo la fine non fa niente.
  6. **Fine:** `<id>.json` è il report di Dyadrr. Se Dyadrr finisce senza report (crash di Node, ucciso), il runner ne scrive uno con il solo esito: `INTERRUPTED` se un segnale l'ha ucciso, `INTERNAL` altrimenti. Poi **`<id>.exit`**: il codice di uscita (§12) e un a capo, con un nome temporaneo e una rinomina. **`.exit` è sempre l'ultimo file, e quando c'è c'è anche `.json`**: Wayfinderr aspetta solo lui.
  7. Il runner non cancella mai i file di un lavoro: li cancella Wayfinderr dopo aver letto `.exit`, `.cancel` compreso.
- **Lo stop su Windows (0.58).** Lì non ci sono segnali: fermare un processo lo chiude di colpo, senza pulizia e con ffmpeg o mkvmerge ancora accesi. Il runner (e `dyadrr-pairs`) lancia allora Dyadrr con un canale tra i due processi Node e ci manda un messaggio, che vale il SIGTERM: report `cancelled`, uscita 50. Se il canale si chiude perché il runner è morto, Dyadrr si ferma allo stesso modo, così un servizio chiuso a forza non lascia un merge acceso. Su Linux resta il segnale.
  - Un file ancora aperto su Windows non si cancella né si sostituisce: la pulizia dei temporanei e le scritture con rinomina riprovano per circa 5 s.
- **Runner fermato** (`docker stop`, che manda SIGTERM all'init, §14.2): con un lavoro in corso il runner manda SIGTERM a Dyadrr, aspetta il report `cancelled` (50), scrive `.exit` ed esce. Fermare il container vuol dire annullare il lavoro. Docker aspetta 10 s prima di SIGKILL: di norma bastano, ma il Compose dà `stop_grace_period: 30s`. Un secondo segnale fa uscire il runner subito.
- **All'avvio, i `.run` senza `.exit`:** il container è stato fermato di colpo (SIGKILL, memoria esaurita, corrente) mentre il lavoro andava. Non si rilanciano: potrebbe essere proprio quel lavoro a far cadere il container, e un merge si ripete solo con una conferma nella GUI.
  - Se c'è `<id>.json`, Dyadrr aveva finito: `.exit` si ricava dal report.
  - Altrimenti il runner scrive il report con `INTERRUPTED` (uscita 40, riprovabile) e `.exit`. Nuovo codice di errore (§12).
  - Gli avanzi nella cartella dei temporanei li elimina il lavoro successivo che la usa (§6.4), purché il container abbia sempre lo stesso nome host: per questo il servizio ha `hostname: dyadrr`. Con il nome casuale che Docker dà a ogni container sarebbero di "un altro host" e resterebbero.
- **`dyadrr.alive`:** i secondi dall'epoch e un a capo, riscritti con un nome temporaneo e una rinomina subito all'avvio e poi **ogni 5 s**, anche durante un lavoro. Wayfinderr considera il container spento se il valore è più vecchio di **30 s** (sei scritture mancate): non manda lavori e lo mostra nella GUI. Un lavoro in `.run` con il container spento resta lì finché il container non riparte e lo chiude come sopra.
- **Il log del runner (0.32).** Le righe del runner (avvio, stop, ogni lavoro preso e il suo codice di uscita, id riusati, lavori interrotti, errori) vanno su stderr, per `docker logs`, e anche in **`dyadrr.runner.jsonl`** nella cartella dei job. Wayfinderr non legge i log dei container: raccoglie questo file nel suo storico, con la sua retention (TehMaat/wayfinderr#54).
  - **Nome:** con un punto, come `dyadrr.alive`, così non è mai il file di un lavoro: `runner.log` o `dyadrr.log` sarebbero il `.log` dei lavori `runner` e `dyadrr`, id validi.
  - **Formato:** JSON Lines, in UTF-8. Ogni riga è un oggetto con `time` (ISO 8601 in UTC, con i millisecondi), `level` (`info`, `warn` o `error`), `msg` (il testo di stderr, in inglese, senza `dyadrr-runner:` e senza l'id), `job` (l'id, solo per le righe di un lavoro), `code` (il codice del report, quando c'è) e `version` (di Dyadrr), in quest'ordine. Le righe si aggiungono in fondo, intere, con l'a capo: una riga senza a capo è ancora in scrittura, e chi legge la salta.
  - **Cosa dicono (0.34):** all'avvio, dopo la versione, le cartelle sotto `/data` con `rw` o `ro` (`mounted: watch (rw), downloads (ro)`); per ogni lavoro preso, il comando e gli ingressi come nel job, tra virgolette; per un'uscita con un errore, dopo il codice di uscita, la prima riga del messaggio del report. Un mount mancante si vede così nella pagina dei log di Wayfinderr senza aprire il report (TehMaat/dyadrr#43).
  - **Livelli:** avvio, stop, lavoro preso e uscita 0 sono `info`; un'uscita diversa da 0, un id riusato e un lavoro interrotto sono `warn`; `dyadrr.alive` non scritto e un errore che ferma il runner sono `error`.
  - **Rotazione, non storico:** lo storico lo tiene Wayfinderr. Se aggiungere le righe nuove porterebbe il file oltre **1 MiB**, prima il file si rinomina in `dyadrr.runner.1.jsonl`, sostituendo il precedente, e si ricomincia da un file nuovo. Chi legge per offset, se il file è più corto dell'ultimo offset, finisce prima `dyadrr.runner.1.jsonl`.
  - **Un file che non si scrive** (disco pieno, permessi) non ferma mai il runner né un lavoro: le righe di quel momento vanno solo su stderr, e l'errore si dice su stderr una volta, finché il file non torna scrivibile. Le righe prima che la cartella dei job esista aspettano che il runner la crei; se il runner non parte (manca la cartella sorvegliata), vanno solo su stderr.
- **Un solo runner per cartella dei job.** Due container sulla stessa cartella prenderebbero lavori diversi senza contare lo spazio l'uno dell'altro (§15, concorrenza).
- **Costanti del metodo** (non parametri di taratura, §9.2): la cartella guardata ogni secondo, `dyadrr.alive` ogni 5 s, il limite di 30 s per Wayfinderr, 1 MiB per il log del runner.

### 14.2 L'immagine (0.14)

- **Base:** `alpine:3.22`, con i pacchetti di Alpine `nodejs` 22, `ffmpeg` **6.1.2**, `mkvtoolnix` **92.0** e `tini` 0.19. Dalla 0.52 anche `dovi_tool` **2.3.4**, che Alpine non ha: il binario statico del rilascio, con l'impronta scritta in `scripts/install-dovi-tool.sh` e la licenza (MIT) nell'immagine.
  - **Perché Alpine 3.22 e non l'ultima.** `node:22-alpine` oggi è Alpine 3.24, che ha ffmpeg 8.1 (la 3.23 ha la 8.0). Il metodo di lettura delle finestre è provato su ffmpeg 6.1.1 e 7.0.2 e legge messaggi il cui formato è garantito solo lì (§4.3, §13). La 3.22 ha la 6.1.2: la stessa versione minore della CI (Ubuntu 24.04, 6.1.1). mkvtoolnix 92.0 supera v57; la CI ha v82, e la suite ripetuta sull'immagine copre la differenza.
  - **Node dai pacchetti di Alpine**, non da `node:22-alpine3.22`: le immagini di Node per una versione di Alpine non più recente smettono di essere aggiornate (oggi ferme alla 22.22.3), mentre il pacchetto `nodejs` della 3.22 riceve gli aggiornamenti di sicurezza (22.23.2).
  - **Versioni fissate** con il vincolo `~` di apk sulla versione del programma: la revisione di Alpine (`-rN`) può cambiare per una correzione di sicurezza, la versione no. Se Alpine la cambiasse dentro il ramo, la costruzione dell'immagine fallisce e la si rivede a mano. Le versioni usate finiscono comunque in ogni report (§11.2).
  - **Scadenza:** Alpine 3.22 è supportata fino a maggio 2027. Prima si passa a un ramo nuovo, con ffmpeg 8: serve rifare le prove della lettura delle finestre (§4.3, §18) oltre alla suite.
- **Init:** tini come `ENTRYPOINT`, che inoltra i segnali al runner e raccoglie i processi orfani.
- **Comandi:** per default il runner (`dyadrr-runner`); `dyadrr` è nel `PATH`, per lanciare la riga di comando a mano nel container, e dalla 0.15 anche `dyadrr-pairs`, per le coppie reali della fase 1 (§15).
- **Utente:** quello di default (root). Deve essere lo stesso del backend, così i file scritti da uno si possono cancellare dall'altro (§14, volumi): il backend di Wayfinderr gira come root, quindi nel suo Compose `user:` non serve (0.29); con un backend che gira con un altro utente, il Compose dà quello con `user:`.
- **Costruzione:** il TypeScript si compila una volta sola, sulla piattaforma della build (non ha codice nativo); per arm64 si installano solo i pacchetti di Alpine.
- **Workflow `Image`**, in questo repo, a ogni PR e a ogni push su `main`:
  - costruisce l'immagine per amd64 e arm64;
  - ripete **tutta la suite** (`npm test`) dentro l'immagine amd64: uno stadio di prova che aggiunge all'immagine npm, i sorgenti e i test, con gli stessi Node, ffmpeg e mkvtoolnix;
  - controlla le versioni di Node, ffmpeg e mkvmerge su entrambe le architetture (arm64 in emulazione);
  - su `main` pubblica su GitHub Container Registry, `ghcr.io/tehmaat/dyadrr`, con i tag `latest`, `sha-<7 caratteri del commit>` e la versione di `package.json` (per esempio `0.12.0`), con le credenziali del workflow e nessun segreto.
- **Le coppie reali** (fase 1, punto 3) e la taratura vanno fatte con le versioni dell'immagine: sono quelle con cui Dyadrr girerà in Wayfinderr. Dalla 0.15 con `dyadrr-pairs`, nell'immagine (§15); il workflow `Image` lo prova con un elenco di una coppia.

---

## 15. Piano

### Fase 0: verifiche preliminari (in buona parte già fatte)

Prima di scrivere codice si verificano su file di prova i meccanismi da cui dipende tutto. Molte di queste verifiche sono già state fatte durante questa revisione (§18). Restano da fare:

- [ ] lettura delle finestre su **rip reali di MakeMKV** (l'intreccio audio/video può essere diverso da quello dei file di prova);
- [ ] velocità di lettura su una cartella montata in Docker Desktop;
- [ ] mkvmerge su un **vero file Dolby Vision** (profilo 7 e profilo 8).

### Fase 1: Dyadrr standalone, senza interfaccia grafica

**1a. Test sintetici con risultato noto (meccanica)**
- Da un rip si ricavano due copie: a una si tolgono le tracce italiane con un remux, altrimenti la coppia viene rifiutata già sui ruoli.
- Gli spostamenti noti si creano con mkvmerge `--sync` su tutte le tracce di una copia: valori interi in ms, di entrambi i segni.
- Le code si tagliano con `--split` su intermedi senza video, mai su file con FLAC.
- **Lo spostamento atteso si legge dai timestamp dei file prodotti, non dal valore richiesto.** Un `--split` su un file con video taglia sul fotogramma chiave successivo: nelle prove, 7,500 s richiesti sono diventati 8,008 s.
- Si verificano segno di S, piano di inizio e fine, flag, capitoli e sottotitoli persi, al millisecondo.
- *Stato (Dyadrr 0.5.0):* misura provata su MKV di 120 s generati al volo, in AC3: spostamenti con `--sync` di entrambi i segni (S esatto al decimo di ms, letto dai timestamp dei file prodotti), code tagliate con `--split` su intermedi senza video, intro diverse, silenzi all'inizio e alla fine, `OFFSET_TOO_LARGE`, deriva, velocità 1,001, contenuto ripetitivo, centrale contro L+R su un remix e scelta della coppia.
- *Stato (Dyadrr 0.6.0):* piano di inizio e fine provato sugli stessi file: `--sync` di entrambi i segni, intro diversa con `--edge-mismatch` e `ABRUPT_START`, riferimento con la coda tagliata e `--tail`. Flag, capitoli e sottotitoli persi arrivano con la costruzione.
- *Stato (Dyadrr 0.7.0):* costruzione provata su MKV di 30 s con audio italiano AC3, TrueHD e FLAC e PGS scritti a mano (formato .sup): S positivo con la coda tagliata anche in FLAC, S negativo con il taglio all'inizio del film e TrueHD su un punto di sincronizzazione, tagli sui confini con `--edge-mismatch drop`; ordine, flag default e forced, compressione dei PGS, capitoli, titolo e sottotitoli persi ai tagli, controllati sul file prodotto. Le verifiche dopo il merge arrivano con il loro modulo.
- *Stato (Dyadrr 0.8.0):* verifiche dopo il merge provate sugli stessi file e su file di rumore rosa con l'inglese e l'italiano che condividono musica ed effetti: tracce, video (anche HEVC HDR10), pacchetti, inizio e fine di AC3, TrueHD e FLAC dopo i tagli, durata con l'eccesso in coda tolto e lasciato, trasferimento a zero sul file finale e `OUTPUT_TRANSFER_OFFSET` con uno S sbagliato di 40 ms.
- *Stato (Dyadrr 0.9.0):* riga di comando provata su MKV di 60 s di rumore rosa con due tracce italiane: `analyze` con il report completo e `--italian` in sospeso, `merge --expect` fino al file consegnato e verificato, scelte da variabile d'ambiente e chieste in un terminale, `--progress json`, il processo vero fermato con SIGTERM.

**1b. Test sintetici con un taglio a metà film**
- Si tolgono e si ricuciono parti di una copia, sempre senza ricodifica.
- Esito atteso: `CHECKPOINT_CONTRADICTION` o `CHECKPOINT_UNMATCHED`.
- *Stato (Dyadrr 0.5.0):* 4 s tolti a metà film con `--split` e ricuciti (salto unico di 4032 ms, trovato oltre il confine), circa 100 ms tolti (salto unico di 144 ms tra due punti di conferma), 20 s sostituiti da un altro contenuto (`CHECKPOINT_UNMATCHED`), 30 s di silenzio (punti non conclusivi e punti aggiunti).

**1c. Errore dei codec**
- Si confrontano due codifiche dello stesso mix ottenute solo per remux: TrueHD contro il suo nucleo AC3, DTS-HD MA contro il suo nucleo DTS.
- Lo spostamento vero è zero, quindi qualsiasi valore diverso da zero è l'errore sistematico (§4.9).

**1d. Robustezza della lettura**
- Punti di conferma posti 0–100 ms dopo i fotogrammi chiave, su AC3, FLAC e TrueHD con punti di sincronizzazione rari.
- Un file con `start_time` diverso da zero, una traccia che non parte da zero.
- Richiesti **zero** rifiuti falsi.
- *Stato (Dyadrr 0.4.0):* lettura delle finestre provata su MKV generati al volo: spostamenti noti con `--sync` di entrambi i segni (letti dai timestamp dei file prodotti), finestre 0–100 ms dopo i fotogrammi chiave su AC3, E-AC3, FLAC, TrueHD e DTS, `start_time` diverso da zero, traccia che parte dopo lo zero, centrale contro L+R, file troncato. Errore sotto il millisecondo in tutte le finestre, con ffmpeg 6.1.1 e 7.0.2. Resta da ripetere su rip reali di MakeMKV (fase 0). Dalla 0.5.0 anche con uno `start_time` oltre il pre-roll (6,5 s), che con il metodo della 0.6 dava finestre in ritardo (§18).

**1e. Logica di decisione senza file**
- La decisione è una funzione pura: misure + soglie → report.
- `DRIFT`, `TOO_FEW_CHECKPOINTS`, `AMBIGUOUS_MATCH` e gli avvisi si provano con serie di punti sintetiche.
- `NO_SPACE` con un disco piccolo, `VERIFY_FAILED` con un errore iniettato apposta.
- Una tabella collega **ogni codice** al test che lo produce.
- *Stato (Dyadrr 0.2.0):* funzione di decisione e tabella dei codici fatte (`docs/it/codes.md`, sezione Test). Dalla 0.6.0 anche il piano, funzione pura, con le sue serie sintetiche: casi di inizio e fine, scelte con il loro effetto, tracce prese, forced e avvisi del piano. Dalla 0.7.0 `NO_SPACE` con un disco piccolo (spazio libero simulato) e con un disco che si riempie, `MERGE_FAILED` e `MKVMERGE_WARNING` con un mkvmerge finto, `SUBTITLES_DROPPED_AT_CUT` su file veri. `VERIFY_FAILED` arriva con le verifiche. Dalla 0.8.0 `VERIFY_FAILED` con errori iniettati: il risultato della costruzione alterato (un flag, un inizio previsto) e il file costruito cambiato con mkvpropedit. Dalla 0.9.0 `INPUT_CHANGED` con report confermati alterati (S, piano, una scelta) e con un ingresso copiato, `CANCELLED` durante l'analisi e durante il merge, `BAD_ARGUMENTS` per gli argomenti: ogni codice ha un test.

**2. Casi da rifiutare con file reali**
- Theatrical contro extended, framerate diversi, due film diversi.
- Un file senza lingua in comune, entrambi con audio italiano, donatore con video migliore, un file troncato.
- *Stato (Dyadrr 0.3.0):* lettura degli ingressi provata su piccoli MKV generati con ffmpeg e mkvmerge: tracce in più lingue, tag IETF, file troncato, traccia più corta dei suoi tag, file non MKV, file in scrittura, programmi mancanti o vecchi.

**3. Coppie reali: è qui che si tarano le soglie**

I test sintetici hanno audio identico bit per bit da entrambe le parti: servono a verificare la meccanica, ma non dicono niente sulle soglie. Le coppie reali devono coprire queste categorie:
- UHD Atmos contro vecchio BD 5.1;
- film con lunghi silenzi;
- un Disney o Pixar;
- loghi di distributori diversi;
- cartello del doppiaggio a fine film;
- un film non in lingua inglese;
- un film su due dischi.

Su alcune coppie S va controllato anche a mano.

**Come si misurano (0.15).** Con `dyadrr-pairs`, un terzo eseguibile nell'immagine: lancia `dyadrr analyze` su un elenco di coppie, una alla volta, e ne riassume i report per la taratura (decisione 12). Non decide le soglie: le propone chi legge il riassunto, nella PR che chiude la decisione 12.

- **Dove gira:** nell'immagine pubblicata, perché la taratura vale per le versioni di ffmpeg e mkvtoolnix con cui Dyadrr girerà in Wayfinderr (§14.2): `docker run --rm -v <film>:/data/film -v <taratura>:/data/taratura ghcr.io/tehmaat/dyadrr:<versione> dyadrr-pairs taratura/coppie.txt`. Fuori dall'immagine funziona lo stesso, ma le misure valgono per altre versioni (il riassunto le riporta).
- **L'elenco delle coppie:** un file di testo UTF-8, una sezione per coppia.
  - `[<id>]` apre una coppia. L'id segue le regole dei job (§14.1: da 1 a 64 tra lettere ASCII, cifre, `-` e `_`, che comincia con una lettera o una cifra), è unico nell'elenco e dà il nome ai file dei risultati.
  - Sotto, righe `chiave=valore` come nel job (§14.1): la chiave è quello che precede il primo `=`, il valore tutto il resto; le righe vuote si ignorano, un CR in fondo alla riga si toglie. In più, le righe che cominciano con `#` sono commenti.

    | Chiave | Valore |
    |---|---|
    | `input` | un percorso, due righe, obbligatorie; relativo alla cartella corrente (nel container `/data`), come per la riga di comando |
    | `report` | un report di `dyadrr analyze` già fatto, relativo come `input`: la coppia non si misura (sotto, "Report importati", dalla 0.18) |
    | `expected` | obbligatoria: `eligible` per una coppia buona (lo stesso film nella stessa versione), `refused` per una coppia da rifiutare (punto 2: versioni diverse, velocità diverse, film diversi) |
    | `original-language` | un codice di lingua: `--original-language` (§3.3) |
    | `category` | una categoria (sotto); ripetibile |
    | `offset-ms` | S controllato a mano, in ms |
    | `cause` | per una coppia buona rifiutata, la causa trovata guardandola (si aggiunge dopo la misura) |
    | `note` | testo libero |

  - **Categorie:** le sette del punto 3, `uhd-bd` (UHD Atmos contro vecchio BD 5.1), `long-silences`, `disney-pixar`, `distributor-logos`, `dubbing-card` (cartello del doppiaggio a fine film), `non-english`, `two-discs`; tre del punto 2, `different-cut` (theatrical contro extended), `different-speed` (framerate o velocità diversi), `different-film`; e `other`.
  - Le scelte (§10.1) e `--expect` non ci sono: in `analyze` non cambiano la decisione, e la taratura riguarda la decisione. Le scelte restano in sospeso nel report.
  - Sono errori dell'elenco, `BAD_ARGUMENTS`: una riga che non è una sezione, un commento o `chiave=valore`; una chiave prima della prima sezione; un id non valido o ripetuto; una chiave sconosciuta o ripetuta (salvo `input` e `category`); una coppia senza due `input` o senza `expected`; un ingresso vuoto; un valore non valido di `expected`, `category`, `offset-ms` o `original-language`. L'elenco si controlla tutto prima di misurare: un errore nella diciottesima coppia non deve arrivare dopo ore di misure.
- **Una coppia alla volta,** nell'ordine dell'elenco, con un processo `dyadrr analyze <ingressi> [--original-language …] --report <id>.json --progress json` per coppia, con i percorsi assoluti e la taratura versionata. Un crash o un esaurimento di memoria fanno perdere una coppia, non la serie: se Dyadrr finisce senza report, il report lo scrive `dyadrr-pairs`, come il runner (§14.1: `INTERRUPTED` se un segnale l'ha ucciso, `INTERNAL` altrimenti). Su stderr una riga all'inizio e una alla fine di ogni coppia.
- **I risultati** vanno in una cartella, `--results <dir>`, per default `<nome dell'elenco senza estensione>-results` accanto all'elenco:
  - per ogni coppia `<id>.json`, il report di `analyze` intero, e `<id>.log`, lo stderr di Dyadrr (le righe di `--progress json`, con i tempi di ogni fase);
  - per la serie `summary.json` e `summary.md`, riscritti alla fine di ogni lancio, anche annullato. Su stdout i loro percorsi.
  - **Ripresa:** una serie di venti film dura ore. Un report che c'è già si riusa se ha la stessa versione di Dyadrr e della taratura, gli stessi ingressi e la stessa lingua originale, e se la decisione è `eligible` o `refused`; altrimenti (un errore, un annullamento, un'altra versione) la coppia si rimisura, e i suoi file vecchi si cancellano prima. `--again` rimisura comunque, `--only <id>` (ripetibile) lancia solo quelle coppie. Il riassunto copre sempre tutto l'elenco. Le impronte degli ingressi non si confrontano, perché costerebbero una lettura: un file sostituito con lo stesso nome va rimisurato con `--again`.
  - **Report importati (0.18).** Un rip UHD e il suo BD occupano 60–110 GB: tenerli tutti fino all'ultimo lancio vuol dire più di un terabyte. Con `report` una coppia non si misura mai, nemmeno con `--again`: entra nel riassunto con quel report, letto dal suo percorso a ogni lancio, anche senza gli ingressi. Dopo l'analisi (e il merge) si tengono il report e l'elenco, e i file si possono cancellare.
    - Prima di misurare si leggono tutti i report importati. È un errore dell'elenco (`BAD_ARGUMENTS`) un report che non si legge, non è di un'analisi, non ha misurato (`error`, `cancelled`), è di altri file (si confronta il nome, non il percorso, in qualsiasi ordine: i rip si spostano) o di un'altra lingua originale.
    - È **superato** (verdetto `stale`, non conta tra le misurate) un report di un altro formato, di un'altra versione della taratura, di prima della 0.13.0 (prima di `dyadrr-pairs`, senza i picchi misurati dei punti), o di prima di una versione che ha cambiato l'analisi in un modo che lo tocca.
    - **Le versioni che cambiano l'analisi** (cosa scrive `analyze` sugli stessi file: misure, decisione, avvisi) sono elencate nel codice, ognuna con quello che cambia e quando rende superato un report di prima. La 0.14.0 (studio 0.17) ha cambiato la forma delle contraddizioni ai bordi, che supera i report con una contraddizione, e ha aggiunto `MAIN_TRACKS_DISAGREE` e il trasferimento su ogni traccia, che sono solo differenze. Ogni PR che cambia l'analisi aggiunge la sua voce; un report importato valido ma più vecchio entra con le differenze da oggi, e il riassunto segnala le versioni miste.
  - **L'analisi è rimasta ferma fino al riassunto (0.18–0.21).** Con i rip cancellati una coppia non si rimisura più: un cambio dell'analisi può solo rendere superati i suoi report. Per questo, durante la raccolta delle coppie, misure, regole di decisione e soglie restano quelle della 0.14.0 fino a `dyadrr-pairs` e alla PR della decisione 12. Le correzioni che le coppie suggeriscono (salti sotto il fotogramma, `MAIN_TRACKS_DISAGREE`, `ITALIAN_UNVERIFIED`, `ABRUPT_START`) si raccolgono come decisioni aperte e si fanno con la taratura. Le modifiche che non toccano l'analisi (merge, verifiche, `dyadrr-pairs`) restano possibili. Con la chiusura della fase 1 (0.22) l'analisi si può di nuovo cambiare: ogni PR che lo fa aggiunge la sua voce in `ANALYSIS_CHANGES`, e `dyadrr-pairs` riconosce i report che non valgono più.
  - **Dove restano:** i report contengono percorsi e nomi dei file e restano a chi misura. Nel repo entrano il riassunto (`summary.md` nomina le coppie solo con l'id), nella PR della decisione 12, e le conclusioni, in §18.
- **Annullamento:** un segnale di stop arriva a Dyadrr una volta sola (SIGTERM, come nel runner); la serie si ferma, il riassunto si scrive con le coppie fatte. Un secondo segnale esce subito.
- **Uscita:** 0 se la serie è finita e il riassunto è scritto, qualunque sia la decisione delle coppie; 30 per un elenco o argomenti sbagliati, o una cartella dei risultati che non si crea, prima di misurare; 40 se il riassunto non si scrive; 50 se la serie è annullata.
- **Verdetto di ogni coppia,** dalla decisione e da `expected`:

  | Verdetto | Quando |
  |---|---|
  | `ok` | idonea e attesa idonea, con S entro la tolleranza per punto da `offset-ms` se c'è; oppure rifiutata e attesa rifiutata |
  | `good-refused` | una coppia buona rifiutata: ammesso, da documentare con `cause` |
  | `wrong-merge` | idonea ma attesa rifiutata, oppure S oltre la tolleranza per punto da `offset-ms`: sarebbe un merge sbagliato |
  | `stale` | un report importato superato: da rimisurare con i file (dalla 0.18) |
  | `error` | un errore: da capire e rimisurare |
  | `cancelled` | annullata |
  | `missing` | ancora senza report |

- **Il riassunto di ogni coppia:** decisione, motivo e verdetto; lingua e tracce di misura; S dell'ancora e definitivo, dispersione e differenza da `offset-ms`; ancore con NCC, rapporto ed esito; punti di conferma per esito e quelli aggiunti; deriva, forma della contraddizione, copertura, trasferimento; avvisi; durata e byte letti; versioni di Dyadrr, dei programmi e della taratura. E i **margini** rispetto alle soglie provvisorie:
  - **picchi dei punti di conferma** con energia almeno E_min, in quattro gruppi: sicuri a S (entro la tolleranza per punto dallo S dell'ancora), non sicuri a S, sicuri altrove, non sicuri altrove. Per i sicuri a S il minimo di NCC, rapporto ed energia; per gli altri il massimo di NCC e rapporto. Ogni punto dà al più due picchi: quello della ricerca vicina e, se non è sicuro, quello su tutto l'intervallo. Per questo il report dà anche i picchi misurati (§11.2);
  - **punti sotto E_min:** quanti, e quanti avevano comunque un picco sicuro a S;
  - **integrità:** la differenza più grande nei due ingressi tra la fine di una traccia e i suoi tag statistici, o tra la fine dei cluster e la durata dichiarata (§4.8);
  - **piano:** i buchi senza italiano all'inizio e alla fine e il livello dopo il taglio iniziale.
- **Il riassunto della serie:**
  - il **criterio di uscita** della fase 1 (sotto): coppie con un report (almeno 15), categorie del punto 3 coperte e mancanti, merge sbagliati (zero), coppie buone rifiutate con e senza `cause`, e la quota di coppie `uhd-bd` buone rifiutate per salti di 1–2 fotogrammi (`CHECKPOINT_CONTRADICTION` con uno o più salti, tutti di al più 2 fotogrammi arrotondati);
  - per ogni soglia provvisoria, il valore della taratura accanto ai margini, con la coppia che li dà: per θ_ncc e θ_rapporto il minimo dei picchi sicuri a S nelle coppie buone (quanto si può alzare la soglia), il massimo dei non sicuri a S nelle coppie buone (quanto andrebbe abbassata per recuperarli) e il massimo dei non sicuri altrove in tutte le coppie (sotto quanto non si può scendere); per E_min l'energia più bassa di un picco sicuro a S; per la tolleranza di integrità la differenza più grande; per buco senza italiano e partenza brusca i valori più alti del piano;
  - le versioni di Dyadrr, dei programmi e della taratura, con un avviso se le coppie non le hanno tutte uguali.

**4. Merge reali e lettori**

Verifica a occhio su ogni lettore che usi davvero (app della TV, Plex o Jellyfin in riproduzione diretta e in transcodifica, Kodi, VLC, mpv):
- labiale a inizio, metà e fine film;
- traccia italiana che parte in ritardo, anche tornando indietro dentro il buco iniziale;
- TrueHD con S < 0;
- sottotitoli forced;
- luminosità dei PGS sopra HDR e Dolby Vision.

**Criterio di uscita della fase 1**
- tutti i test 1a–1e superati;
- almeno 15–20 coppie reali che coprano le categorie del punto 3;
- **zero merge sbagliati**. I rifiuti di coppie buone sono ammessi, ma vanno documentati con la causa;
- misurata la quota di coppie UHD + BD italiano rifiutate per salti di 1–2 fotogrammi. È un risultato di fattibilità in sé.

**Esito (0.22, 31 ottobre 2026).** Il riassunto di `dyadrr-pairs` su 25 coppie è in [`docs/fase1/summary.md`](fase1/summary.md), le conclusioni in §18.
- **Test 1a–1e:** superati.
- **Coppie reali:** 25 (16 con il verdetto `ok`, 9 coppie buone rifiutate, tutte con la causa scritta). Il riassunto avvisa che i report sono di versioni diverse (dalla 0.13.1 alla 0.16.0): le differenze tra le versioni sono elencate coppia per coppia e non toccano le decisioni.
- **Categorie del punto 3:** 5 su 7. Coperte `uhd-bd` (15 coppie), `disney-pixar`, `distributor-logos`, `long-silences` e, solo sulla carta, `dubbing-card` (Casa Volante: il cartello sta prima degli outro e la coppia è rifiutata prima dei bordi). **Mancano `non-english` e `two-discs`.**
- **Merge sbagliati:** zero. Nove merge, tutti con le verifiche passate e visti a mano: perfetti.
- **Coppie `uhd-bd` buone rifiutate per salti di 1–2 fotogrammi:** 3 su 15 (20%): Martello di Vetro, Ora Zero e Trenta e Casa Volante. I salti sono tutti sotto il fotogramma e stanno nelle tracce audio dei dischi, non nel video.
- **Il criterio non è soddisfatto alla lettera**, per le due categorie che mancano: dischi così non sono disponibili ora. **La fase 1 si chiude lo stesso, con le due categorie rimandate alla fase 2**, perché il resto del criterio regge: nessun merge sbagliato, ogni rifiuto di una coppia buona è prudente e ha la sua causa, i rifiuti giusti (film diversi, versioni diverse, velocità diverse anche dalla sola diagnosi sull'audio) sono arrivati tutti. La fase 2 parte spenta di default (§15, fase 2): le categorie mancanti si coprono con i dischi veri, e una coppia che le copre entra nell'elenco della fase 1 come le altre.

### Fase 2: integrazione in Wayfinderr, spenta di default

**Come funziona Wayfinderr oggi** (verificato sul codice):
- **Ogni MKV** che compare nella cartella sorvegliata entra **subito** in coda di upload. Non esiste uno stato di attesa.
- **Il controllo lingua è per server:** `SKIP_NO_ITA` (il default) oppure `ALWAYS_UPLOAD`. Salta solo i file che non hanno né audio né sottotitoli italiani. Un file saltato è in uno stato finale.
- **Il disco italiano** passa quindi ogni controllo e viene caricato appena arriva. Con `DELETE_AFTER_UPLOAD` viene poi cancellato, e la pulizia dei torrent ne rimuove il torrent.
- **Un riferimento con PGS italiani** viene caricato subito anche lui.
- **Un MKV estratto da un archivio RAR** viene cancellato a fine upload, anche se l'upload è stato saltato.
- **La pulizia dei torrent** collega un upload a un solo torrent.
- **Il ripper** non rippa in automatico un disco senza audio né sottotitoli italiani: si ferma in attesa di una scelta.
- **I rip automatici** tengono solo l'italiano e la lingua originale (§3.3).
- **Il ripper** dà ai file che consegna un nome mai usato da un upload, aggiungendo " (2)". Un file messo nella cartella in altro modo, con un nome già caricato, viene invece caricato con lo stesso nome e sostituisce quello sul server.

**Cosa serve:**
- **`MERGE_ENABLED`**, spento di default. Va aggiunto alla configurazione del backend, a `docker-compose.yml`, a `.env.example` e alla tabella del README.
- **Ciclo di vita dei due ingressi** (decisione 4, chiusa nella 0.12):
  - con il merge attivo, **entrambi** i file di una possibile coppia vanno trattenuti prima della coda di upload, qualunque sia la politica del server, **finché non arriva il gemello o non li cancelli a mano**: nessun limite di tempo;
  - **quali file (0.29).** Wayfinderr non sa se un file avrà un gemello, quindi lo cerca. Con il merge attivo, per ogni file nuovo della cartella sorvegliata, prima della coda di upload:
    - **senza audio italiano:** si trattiene sempre. È un possibile riferimento, e oggi verrebbe saltato o caricato senza italiano;
    - **con l'audio italiano:** si cerca un gemello dello stesso film tra i file trattenuti, i rip in corso o in attesa e i torrent del client (scaricati o in download), escluso il torrent da cui viene il file stesso. Il film si riconosce dall'ID TMDB del rip, o da titolo e anno nel nome del file; i nomi si confrontano con tutti i titoli TMDB del film, traduzioni e titoli alternativi compresi, come nella pulizia dei torrent. Per esempio il BD di *Altrimenti ci arrabbiamo!* (1974) trova l'UHD tedesco `Zwei.wie.Pech.und.Schwefel.1974`;
    - **gemello certo o dubbio:** il file si trattiene. Nel dubbio la GUI dice quale file o torrent l'ha fatto trattenere, così si rilascia con un clic se non c'entra;
    - **nessun gemello:** il file va in coda di upload come oggi. Se il gemello arriva dopo, vale il caso del gemello già caricato (sotto);
    - nella GUI un file trattenuto si può caricare così com'è, lasciare in attesa o cancellare;
  - se il gemello è già stato caricato (con il merge spento, o prima che il merge si attivasse), il file nuovo si trattiene e si **aspetta sempre una tua scelta nella GUI**, che mostra se il gemello è ancora sul disco: merge (solo se c'è ancora), caricare il file così com'è, aspettare, cancellare;
  - il modo è un nuovo stato di attesa dell'upload, nel database (0.29): il file resta dov'è, nella cartella sorvegliata che vede anche il container di Dyadrr. Una cartella separata avrebbe spostato i file e perso i percorsi originali;
  - i file trattenuti vanno protetti da upload, cancellazione, pulizia degli archivi e pulizia dei torrent finché non vengono abbinati o rilasciati.
- **Ripper:** con il merge attivo deve rippare anche un disco senza italiano, tenendo la lingua originale e l'inglese.
- **Abbinamento:** si lavora sugli upload, non sui rip, perché i file rippati a mano con MakeMKV non hanno un rip associato. È manuale, coerente con P3.
- **Nome del file finale** (decisione 5, chiusa nella 0.12): lo sceglie Wayfinderr e lo passa a Dyadrr con `--output`. È il nome che Wayfinderr darebbe normalmente al film; gli ingressi hanno nomi diversi (il ripper aggiunge già " (2)"), e Dyadrr rifiuta comunque un file finale uguale a un ingresso (`OUTPUT_EXISTS`).
  - Prima di lanciare il merge Wayfinderr controlla se un file con quel nome c'è già, nella cartella sorvegliata o sul server. Se c'è, chiede nella GUI: cancellarlo (o sostituirlo sul server) e andare avanti, oppure fermarsi per verificare.
  - Dyadrr non sovrascrive mai (§6.4): il file che c'è già lo toglie Wayfinderr, dopo la tua conferma.
- **Merge rifiutato** (decisione 3, chiusa nella 0.12): i due file restano trattenuti e la GUI mostra il motivo del rifiuto, con le azioni: caricare il riferimento, caricare il donatore, caricare entrambi, cancellare. Niente si carica da solo. Un errore (per esempio `NO_SPACE`) non è un rifiuto: si può riprovare, e non porta mai a caricare un file senza italiano.
- **Pulizia dopo il merge** (decisione 6, chiusa nella 0.12): un'impostazione nel pannello Dyadrr di Wayfinderr, con due valori:
  - **tenerli**, cancellabili poi dalla GUI;
  - **cancellarli**, dopo un merge riuscito e verificato.
  Wayfinderr li cancella lui (i file e il loro stato nel database sono suoi) e passa a Dyadrr `--inputs keep`. Da riga di comando vale §10.2.
- **Lingua originale:** Wayfinderr la prende da TMDB e la passa con `--original-language` (§3.3).
- **Impostazioni delle scelte** (§10.1): le quattro scelte, ognuna con un valore fisso o "chiedi ogni volta", passate sempre a Dyadrr come opzioni.
- **Pulizia dei torrent** collegata a **entrambi** i torrent di partenza.
- **Interfaccia:**
  - lancio dell'analisi e lettura del report (S, piano, controlli, motivi);
  - conferma, poi merge con `--expect` sul report confermato;
  - avanzamento in tempo reale.
- **Voce di menu** (decisione 11, chiusa nella 0.12): come Rips, sempre visibile; a funzione spenta mostra come attivarla. Il menu resta statico.
- **Concorrenza:** un merge alla volta, in coda con i rip. In alternativa, lo spazio va contato insieme a quello riservato dai lavori in corso: oggi il controllo di spazio del ripper conta solo sé stesso.
- **Lingua:** Dyadrr lavora solo con l'italiano. Il merge si attiva solo se `RIP_LANGUAGE` è `it`.
- **Container Dyadrr** (decisione 7, §14): il servizio con il suo profilo nel `docker-compose.yml`, il runner dei job nell'immagine di Dyadrr, il lato Wayfinderr del protocollo e i volumi.
  - *Stato (Dyadrr 0.12.0):* runner e immagine fatti, in questo repo (§14.1, §14.2). Restano, in Wayfinderr, il servizio nel Compose, i volumi e il lato Wayfinderr del protocollo.
  - *Stato (Wayfinderr 0.19.0):* fatti `MERGE_ENABLED`, il servizio `dyadrr` con il profilo `merge` e l'immagine `ghcr.io/tehmaat/dyadrr` (tag `latest` per default, cambiabile nel `.env` di Wayfinderr), i volumi, il lato Wayfinderr del protocollo (scrittura dei job, percorsi, stato, report, avanzamento, annullamento, `dyadrr.alive`) e la voce di menu "Merge" (TehMaat/wayfinderr#48). Il merge non fa ancora niente: i file trattenuti, l'abbinamento, l'analisi e il merge arrivano nelle versioni successive.
- **Prima di attivarlo:** si ripete la suite della fase 1 sull'immagine dove Dyadrr girerà davvero, con le sue versioni di ffmpeg e mkvtoolnix.
  - *Stato (Dyadrr 0.12.0):* i test sintetici (`npm test`) girano sull'immagine a ogni PR (§14.2). Le coppie reali (fase 1, punto 3) si faranno con l'immagine.

### Fase 3: abbinamento automatico (idea, da discutere)

Non se n'è ancora parlato. L'idea: proporre le coppie in automatico, una con audio italiano e una senza, dello stesso film.
- Se entrambi i file vengono da rip di Wayfinderr, si usa l'ID TMDB del rip.
- Altrimenti si usano titolo e anno dal nome del file, più una ricerca su TMDB.

La conferma resta sempre all'utente.

---

## 16. Rischi e casi limite

| Rischio | Effetto | Cosa si fa |
|---|---|---|
| Stessa versione ma master diverso (per esempio un restauro 4K contro un vecchio BD): possibili salti di 1–2 fotogrammi a metà film. Le giunzioni tra le clip del disco (seamless branching), in un rip fatto bene, lasciano solo scarti di pochi ms, da considerare nella taratura della tolleranza | Rifiuto (corretto per P2) | Il report mostra dove e quanto. In fase 1 si misura quanto è frequente |
| Film su due dischi, uniti da Wayfinderr, con punto di divisione o attacco del secondo disco diversi tra i due rip | Uno scalino nel punto di giunzione: rifiuto (P2). Se la giunzione è pulita, S resta costante e il merge procede | Il report mostra dove e quanto. Non si unisce parte per parte: vorrebbe dire tagliare l'audio italiano, o lasciarci un buco, a metà film |
| PGS SDR sopra video HDR | Sottotitoli troppo luminosi su alcuni lettori | Avviso; impostazioni del lettore; verifica in fase 1 |
| Riferimento estero con scritte localizzate nel video, o inquadratura diversa | Scritte non italiane; forced fuori posto | Non rilevabile; meglio riferimenti con video originale inglese |
| Lettori che gestiscono male una traccia che parte in ritardo (segnalato per alcune versioni di Plex) | Audio italiano assente o fuori sincrono | Matrice di lettori in fase 1 |
| TrueHD con S < 0 | Italiano in anticipo fino a circa 107 ms | Taglio su un punto di sincronizzazione (§6.1) |
| Doppiaggio italiano adattato da un altro master | Sfasamento ereditato dal disco | Controllo di trasferimento (§4.7) |
| Mix molto diversi (Atmos sull'UHD, vecchio 5.1 sul BD) | Confidenza più bassa | Canale centrale, GCC-PHAT, scelta della coppia per misura (§4.2) |
| Film con lunghi silenzi | Molti punti non conclusivi | Punti spostati sul contenuto e aggiunti nei buchi; rifiuto se la copertura non basta |
| File troncati | File finale mezzo vuoto | Controllo di integrità (§4.8) |
| Tag di lingua sbagliati | Ruoli sbagliati o rifiuto | Report delle tracce; correzione con mkvpropedit |
| Cartelle Windows lente in Docker Desktop | Analisi e merge lenti | File nel filesystem di WSL2; in produzione, dischi locali |
| Dolby Vision di un file nel video di un altro (`dyadrr dovi`, P8) | Con un master diverso, un file valido con la luminosità sbagliata | Controlli e rischi in [STUDIO-DOLBY-VISION.md](STUDIO-DOLBY-VISION.md) (§5.3, §10) |
| Poco spazio | Merge impossibile | Controllo dello spazio (errore riprovabile) |
| Versioni diverse di ffmpeg o mkvtoolnix | Comportamenti e soglie diversi | Versioni fissate e scritte nel report; suite ripetuta sull'immagine finale |

---

## 17. Decisioni aperte

Le decisioni 1, 2, 8, 9 e 10 sono chiuse nella 0.3, la 7 nella 0.9, la 3, la 4, la 5, la 6 e la 11 nella 0.12, la 12 nella 0.22. La numerazione resta quella della 0.2.

1. ~~**Eccesso italiano in coda**~~ → **scelta dell'utente** (`--tail`, §10.1). Con FLAC `trim` richiede un remux con ffmpeg (§6.1).
2. ~~**Tracce audio italiane**~~ → **scelta dell'utente** (`--italian`, §10.1).
3. ~~**Merge rifiutato in Wayfinderr**~~ → i due file **restano trattenuti** e la GUI mostra il motivo con le azioni possibili (caricare il riferimento, il donatore, entrambi, cancellare); niente si carica da solo. Gli errori (per esempio `NO_SPACE`) non sono rifiuti e non portano mai a caricare un file senza italiano (§15, fase 2).
4. ~~**Ciclo di vita dei due ingressi in Wayfinderr**~~ → si trattengono **finché non arriva il gemello o non li cancelli a mano**. Se il gemello è già stato caricato si aspetta sempre una tua scelta nella GUI (§15, fase 2).
5. ~~**Nome del file finale e upload**~~ → il **nome normale** che Wayfinderr dà al film, diverso da quelli degli ingressi. Se un file con quel nome c'è già, Wayfinderr chiede se cancellarlo e andare avanti o fermarsi per verificare (§15, fase 2).
6. ~~**Pulizia dopo il merge**~~ → in Wayfinderr un'impostazione del pannello Dyadrr: **tenerli** (cancellabili dalla GUI) o **cancellarli**. Da riga di comando `--inputs keep|delete`: si chiede in un terminale dopo un merge riuscito e verificato, altrimenti si tengono (§10.2).
7. ~~**Dove gira in fase 2**~~ → **container separato** con un profilo Compose (§14). Il contratto è lo stesso della riga di comando. Servono un protocollo a file job su una cartella condivisa, come quello del runner MakeMKV (§19), i volumi giusti (la cartella sorvegliata in scrittura) e un'immagine multi-architettura propria, costruita in questo repo.
8. ~~**Repo pubblico o privato**~~ → **licenza MIT**; repo pubblico consigliato (§14).
9. ~~**PGS italiani già presenti nel riferimento**~~ → **scelta dell'utente** (`--reference-italian-subs`, §10.1).
10. ~~**Audio italiano fuori dal materiale in comune**~~ → **scelta dell'utente** (`--edge-mismatch`, §10.1).
11. ~~**Voce di menu "Merge" in Wayfinderr**~~ → **come Rips**: sempre visibile, a funzione spenta mostra come attivarla (§15, fase 2).
12. ~~**Soglie definitive**~~ → **la taratura resta la versione 4** (0.22). Le 25 coppie della fase 1 (§15, §18) mostrano dove le regole sono troppo severe (salti sotto il fotogramma, picchi giusti ma poco netti, `ABRUPT_START`, la tolleranza del trasferimento), ma non bastano a fissare valori nuovi senza rischiare un merge sbagliato. I valori provvisori restano provvisori (θ_ncc, θ_rapporto, E_min, la fascia di `MEASURE_MIX_DIFFERS`, la lunghezza delle finestre dei punti di conferma, la tolleranza del controllo di integrità, le soglie del piano: buco lungo senza italiano, partenza brusca, forced; §9.2). Le correzioni proposte si fanno in fase 2, ognuna con la sua voce in `ANALYSIS_CHANGES` (o in `CALIBRATION_CHANGES` se cambia la taratura); dalla 0.28 anche più d'una nella stessa PR; l'elenco delle proposte è nella issue della fase 1 (TehMaat/dyadrr#16).

---

## 18. Evidenze sperimentali (fasi 0 e 1)

Durante la revisione sono state fatte prove su **file sintetici** generati con ffmpeg: video di prova, audio AC3, E-AC3, DTS, TrueHD, FLAC e PGS di prova. Strumenti: mkvmerge v82 e ffmpeg 6.1.1. Nessun file reale, nessun codice del progetto.

| Verifica | Risultato |
|---|---|
| `--sync` positivo e negativo su una traccia | ✅ Spostamento esatto. Con valori negativi si scartano solo pacchetti interi e il contenuto resta allineato (errore 0,000 ms) |
| Granularità | ✅ Timestamp al ms. `--sync` accetta solo interi in ms |
| Precisione della misura a 8 kHz | ✅ Uguale a 48 kHz entro 0,013 ms. Su 60 punti, con lettura corretta: errore tra −0,16 e +0,03 ms |
| Lettura ingenua con ffmpeg | ❌ Errore costante di 5–16 ms ed errori su singole finestre fino a 50 ms (§4.3). Corretta con lettura con pre-roll e senza ribasare i timestamp |
| Ritardo dei codec, lettura ingenua | AC3/E-AC3 −5,33 ms, DTS −10,67 ms, TrueHD/FLAC 0. Leggendo i timestamp, l'AC3 di prova scende a circa −0,3 ms. Va misurato su dischi veri (1c) |
| Taglio della coda | ❌ Un `--split` sul file completo non taglia l'italiano. ✅ Funziona su un intermedio senza video |
| FLAC | ❌ mkvmerge rifiuta di dividere le tracce FLAC. ✅ `ffmpeg -c copy -t` funziona |
| TrueHD con taglio iniziale | ❌ L'audio suona 50–67 ms in anticipo nei percorsi basati su ffmpeg. ✅ Il taglio su un punto di sincronizzazione lo riporta a 0 |
| Flag e capitoli predefiniti di mkvmerge | ❌ Due audio predefiniti, due forced predefiniti, capitoli del donatore uniti e non spostati (§6.2) |
| PGS | ✅ Si spostano esattamente. ❌ mkvmerge aggiunge la compressione zlib per default. Un sottotitolo a cavallo del taglio iniziale si perde |
| File troncato | ❌ La durata dichiarata resta piena, ffmpeg e mkvmerge non segnalano niente (§4.8) |
| Differenze di velocità | ❌ Con un rapporto di 1,001 o PAL la correlazione sparisce del tutto: risulta `NO_MATCH`, non `DRIFT` (§4.4) |
| Remix sintetico: stesso dialogo, musica ed effetti diversi | ❌ Il downmix mono completo perde la corrispondenza in tutte le finestre. ✅ La tengono in tutte il solo canale centrale e la correlazione sbiancata (GCC-PHAT) sul downmix (§4.2) |
| HEVC HDR10 dopo il remux | ✅ Pacchetti identici, metadati di colore conservati. Dolby Vision è ancora da provare su un file vero |
| Lettura dal disco | Per leggere N secondi di audio si leggono N secondi di tutto il file (circa 1,15 volte, con il pre-roll) |
| Metodo di lettura della 0.6 (§4.3), ffmpeg 6.1.1 e 7.0.2: 63 finestre da 1 s per codec, 0–100 ms dopo 7 fotogrammi chiave, pre-roll 2 s | ✅ Dispersione dell'errore tra le finestre (il ritardo costante del codec è a parte, §4.9): AC3 ed E-AC3 0,001 ms (ritardo −0,34 ms: il CodecDelay di 5,33 ms che ffmpeg arrotonda a 5), FLAC 0,000 ms, TrueHD 0,66 ms, DTS 1,0 ms (ritardo −10,4 ms). Il resto è l'arrotondamento al ms dei timestamp di Matroska, ±0,5 ms. ❌ La lettura ingenua sugli stessi file: AC3 ed E-AC3 da −5,3 a +14,7 ms, FLAC da 0 a 89 ms, TrueHD 4,7 ms, DTS 9,7 ms. Con pre-roll da 0 a 3 s la dispersione resta sotto 1 ms |
| Buco di 50 ms nei timestamp di una traccia FLAC | ❌ Senza compensazione tutto quello che segue è spostato di −50 ms. ✅ Con la compensazione di `aresample` oltre 2 ms l'errore è 0 (§4.3) |
| File con `start_time` oltre il pre-roll (6,5 s), 0.7 | ❌ Con il metodo della 0.6 la finestra comincia a T + 6,5 s: ffmpeg, con `-copyts`, taglia dopo `-ss` a T − 2 s più lo `start_time`; una finestra di 1 s non ha campioni (`INPUT_UNREADABLE`). ✅ Con `-noaccurate_seek` comincia a T, su ffmpeg 6.1.1 e 7.0.2 (§4.3) |
| Unicità di un motivo ripetuto esattamente, 0.7 | ❌ Rapporto 2,0 sulla correlazione sbiancata: lo spettro a righe, sbiancato, dà un picco che sembra unico. ✅ 1,0 sull'NCC (§4.4) |
| Somiglianza a mezzo campione dal picco, 0.7 | ❌ NCC 0,90 sui campioni, per un segnale identico. ✅ 1,00 con il donatore interpolato (sinc a finestra, §4.4) |
| Correlazione (0.7) su MKV di 120 s in AC3 generati al volo (ancore 10 s, punti 3 s, S_max 5 s), ffmpeg 6.1.1 e 7.0.2 | ✅ `--sync` di +1537 e −263 ms: S esatto, dispersione 0, trasferimento 0. Coda tagliata a 100 s: confine a 99,1 s. Intro diversa fino a 5 s: confine a 4,5 s. 4 s tolti a 60 s: confine a 61,4 s e salto unico di 4032 ms oltre il confine. Circa 100 ms tolti: salto unico di 144 ms. 20 s sostituiti: punti senza corrispondenza. 30 s di silenzio: 3 punti su 20 non conclusivi. Remix con lo stesso centrale: NCC 0,9995 sul centrale, 0,02 su L+R. Velocità 0,3‰: deriva di 1125 ms all'ora. Velocità 1,001: somiglianza 0,45–0,48 con ancore da 10 s, sotto 0,35 con ancore da 30 s; la diagnosi trova 1/1,001. Motivo di 1,5 s ripetuto: rapporto 1,0 |
| `--sync` negativo su TrueHD, 0.9 (mkvmerge v82, ffmpeg 6.1.1) | ❌ mkvmerge tiene i pacchetti dallo zero anche se non sono un punto di sincronizzazione; ffprobe li scarta e dà al primo punto di sincronizzazione il tempo del primo pacchetto scartato (7 ms prima, nella prova). ✅ Con lo zero sul punto di sincronizzazione (−t, poi S + t) il primo blocco è un punto di sincronizzazione e i timestamp seguenti sono quelli del donatore spostati di S, entro 1 ms. mkvmerge segna i punti di sincronizzazione come fotogrammi chiave; nei dati hanno la firma `F8 72 6F BA` |
| `--split parts:` sull'intermedio, 0.9 | `parts:00:00:00-e` tiene i timestamp, anche con uno spostamento positivo, e taglia sul primo pacchetto da e in poi, escluso. Con una sola parte il nome del file resta quello dato. ❌ Un file con una traccia FLAC non si divide ("Splitting tracks of this type is not supported") |
| ffmpeg `-copyts -c copy -to` su FLAC, 0.9 | ✅ Tiene lo spostamento; l'ultimo pacchetto è l'ultimo che comincia prima del taglio |
| PGS ai tagli, 0.9 | Al taglio iniziale si perde il sottotitolo a schermo e resta il blocco che lo toglie; al taglio finale resta il sottotitolo senza il blocco che lo toglie. ffprobe dà i blocchi decompressi anche dai PGS con zlib |
| `--split parts:` su TrueHD, 0.10 (mkvmerge v82) | Il taglio cade sul primo punto di sincronizzazione da e in poi: mkvmerge divide solo sui fotogrammi chiave. Nella prova, con un punto ogni 13 ms, la traccia finisce 4 ms dopo e. Sui Blu-ray i punti possono distare fino a circa 107 ms |
| Unione finale, 0.9 | ✅ Flag default e forced, ordine, `--compression <traccia>:none`, capitoli e titolo del solo riferimento come previsti (§6.2). Un avviso in `--gui-mode` è una riga `#GUI#warning`, con codice di uscita 1 |
| Tempo di calcolo della correlazione, 0.7 | Un'ancora (30 s contro 8,5 min) circa 2 s in Node, tre coppie insieme circa 4 s; una ricerca ampia di un punto (10 s contro 8 min) circa 1,4 s |

### Fase 1: coppie reali (0.22)

Venticinque coppie, quasi tutte da rip di MakeMKV (Robottino R-7 con l'italiano da un remux già fatto, Pattini d'Acciaio con un rip web); alcune costruite senza ricodifica, togliendo o rietichettando tracce, cambiando i timestamp del video o montando un file a mano, misurate con le versioni dalla 0.13.1 alla 0.16.0 e la taratura 4; riassunto in [`docs/fase1/summary.md`](fase1/summary.md). Mkvtoolnix 92.0 e ffmpeg 6.1.2, quelli dell'immagine. I report restano a chi ha misurato.

| Verifica | Risultato |
|---|---|
| Merge | ✅ Nove coppie unite e viste a mano su un lettore: perfette, compresi gli UHD Dolby Vision, un italiano che parte dopo il logo del riferimento, sottotitoli di testo, forced riconosciuti dai blocchi, `--tail trim` ed `--edge-mismatch` nei due valori. Nessun merge sbagliato |
| Rifiuti giusti | ✅ Due film diversi (`NO_MATCH`, NCC massimo 0,031); due versioni con scene in più (`CHECKPOINT_UNMATCHED`, `LOW_COVERAGE`); 24 contro 23,976 fps dai metadati (tre coppie) e dalla sola diagnosi sull'audio, con il video riportato alla stessa velocità nei timestamp (rapporto 0,999) |
| Salti sotto il fotogramma | ❌ Rifiutano tre coppie buone UHD + BD su quindici (`CHECKPOINT_CONTRADICTION`). Su Casa Volante gli spostamenti sono frame DTS interi (10,67 ms), su Robottino R-7 multipli fino a 6; dentro lo stesso UHD le tracce saltano tra loro a frame del loro codec (DTS 10,67 ms, AC-3 32 ms) e il TrueHD Atmos scivola rispetto al 5.1: i salti stanno nelle tracce audio dei dischi, non nel video. Il BD invece tiene le sue tracce insieme, e l'italiano segue l'inglese del BD. Dalla 0.24 sotto il fotogramma è solo un avviso (§9.1) |
| Picchi giusti ma poco netti | ❌ Rifiutano tre coppie buone (`CHECKPOINT_UNMATCHED`; dalla 0.26 sono punti non conclusivi, §4.5): picco proprio a S con NCC 1 e rapporto 1,05–1,42 su sottofondi continui, musica ripetitiva o silenzi (Paese Muto, Lontano con i tag cambiati, un punto di Mostri contro Cacciatori). Alzare la soglia del silenzio non aiuta: a −45 dBFS diventerebbero non conclusivi 17 punti su 30 di Paese Muto |
| Mix diversi | Il TrueHD Atmos dell'UHD non è una copia del 5.1: su Acchiappaspettri un punto con NCC 0,42 (il centrale del mix Atmos è diverso in quel tratto) basta a rifiutare. Su Otto Minuti, a 24 fps tutti e due e uguali all'orecchio, NCC sotto 0,15 con qualsiasi finestra da 1 a 10 s, polarità o velocità vicina a 1, mentre lo spostamento grossolano (−4,5 s) è lo stesso ovunque: un audio rielaborato in uno dei due dischi. `NO_MATCH`, prudente |
| Scarti tra codec | TrueHD contro DTS-HD 27–29 ms (Gina contro tutti, L'allieva del dojo, Acchiappaspettri), con S confermato a mano dalle tracce identiche; le tracce Dolby compresse 20–38 ms dalle tracce senza perdita dello stesso disco. Il trasferimento con la tolleranza di 10 ms avvisa su merge buoni (cinque coppie); su Pesce Smarrito l'italiano sta davvero 30–40 ms dietro l'inglese a parità di codec, e a mano non si vede |
| `ABRUPT_START` | Scattato a −36,5 e −26,7 dBFS su attacchi che non si notano |
| `MAIN_TRACKS_DISAGREE` | Falso allarme ogni volta che è scattato con una causa nota: tracce di formati diversi o un mix Atmos non agganciato al 5.1 |
| Controlli strutturali | ✅ `NO_COMMON_LANGUAGE` su un film con la sola traccia `zxx`; `INPUT_BUSY` su una copia scritta da 20 s; rietichettare una lingua con mkvpropedit basta a dare i ruoli giusti |
| Riproducibilità | ✅ Due analisi della stessa coppia danno gli stessi numeri (Talpa del Mais, Paese Muto) |
| Tempi | Analisi da 1,5 s (rifiuti strutturali) a 7 min su Windows con Docker Desktop (circa 220 MB/s dal disco di Windows); 21 min su un server con il disco lento. Merge di 50–75 GB in circa 25 min |

Restano aperti, per la fase 2: le categorie `non-english` e `two-discs`; un `dubbing-card` con il cartello in fondo al BD italiano, che arrivi ai bordi; due versioni che differiscano solo nel finale, l'unico caso che potrebbe dare un merge sbagliato (ma lì il merge si ferma sulla scelta `--edge-mismatch`, e in automatico con `CHOICE_REQUIRED`); i casi PAL. E una correzione della riga di comando: un'analisi annullata non deve sovrascrivere il report di una finita (fatta nella 0.25, §10).

---

## 19. Riferimenti

**Wayfinderr: file da cui dipende il progetto**

- *Scansione della cartella:* `backend/src/services/fileWatcher.ts`. Regole di esclusione: cartelle o nomi che iniziano con un punto, nomi con `~tmp`; stabilità di 30 s.
- *Lingua, HDR e bitrate:* `backend/src/services/mediaInfo.ts`. Riconoscimento dell'italiano, HDR10/HLG/Dolby Vision, bitrate dai tag statistici.
- *Coda e politica di upload:* `backend/src/services/jobQueue.ts`.
- *Ripper, lingue tenute e consegna nella cartella sorvegliata:*
  - `backend/src/services/ripper/makemkv.ts` (tracce tenute);
  - `backend/src/services/ripper/index.ts` (consegna atomica nella cartella sorvegliata).
- *Esecuzione di mkvmerge:*
  - `backend/src/services/ripper/remux.ts`: avanzamento, flag espliciti per ogni traccia, controllo della lunghezza;
  - `backend/src/services/ripper/join.ts`: codici 0/1 accettati.
- *Protocollo a file job del runner MakeMKV:* `backend/src/services/ripper/runner.ts`.
- *Pagina Rips:* `frontend/app/rips/page.tsx`, con il menu statico in `frontend/components/sidebar.tsx`.
- *Pulizia dei torrent:* `backend/src/services/torrentCleanup.ts`.

**Strumenti con un approccio simile**

- **Sushi:** correlazione audio contro audio per spostare i sottotitoli. Gestisce anche i tagli, che Dyadrr invece deve rifiutare.
- **audio-offset-finder** (BBC) e **syncstart:** misurano lo spostamento tra due registrazioni per correlazione.
- **ffsubsync** è meno vicino: allinea i sottotitoli al parlato rilevato, non un audio a un altro.

---

## 20. Glossario e cronologia

**Glossario**

| Termine | Significato |
|---|---|
| Riferimento | Il file senza audio italiano, da cui si tengono video, capitoli e tutte le tracce; di norma ha il video migliore (il merge si rifiuta solo se il donatore è chiaramente migliore, §3.2) |
| Donatore | Il file con l'audio italiano, da cui si prendono solo le tracce italiane |
| Lingua di misura | La lingua (di norma l'inglese) presente in entrambi i file, usata per misurare S |
| S | Spostamento: posizione nel riferimento − posizione nel donatore |
| Ancora | Tratto usato per la misura iniziale di S |
| Punto di conferma | Tratto usato per verificare S lungo il film; esiti: coerente, non conclusivo, contraddittorio, senza corrispondenza |
| Materiale in comune | Il tratto dei due film allineato con S |
| Copertura | Materiale in comune ÷ durata del video di riferimento |
| Deriva | Pendenza dello spostamento lungo il film, in ms all'ora (§4.5). Le differenze di velocità tipiche (1,001, PAL) non danno deriva ma `NO_MATCH` (§4.4, §18) |
| Remux | Riscrittura del contenitore spostando pacchetti, senza ricodificare |
| PGS | Sottotitoli a immagini dei Blu-ray |
| Forced | Sottotitoli che traducono solo scritte o dialoghi in un'altra lingua |
| Intermedio | File temporaneo con le sole tracce italiane, già spostate e tagliate |

**Cronologia**

- **0.1:** prima stesura dalla conversazione di progetto.
- **0.2:** revisione indipendente (7 revisori, ogni problema controllato da due verificatori, più un controllo di completezza) e prove sperimentali. Modifiche principali:
  - **Definizioni:** "italiano" = audio; lingua di misura generalizzata (§3).
  - **Lettura dell'audio:** regola per leggere le finestre senza errori (§4.3).
  - **Misura iniziale:** ancore multiple, intervallo di ricerca indipendente dalle durate, confidenza su due numeri (§4.4).
  - **Punti di conferma:** quarto esito "senza corrispondenza", deriva come pendenza, copertura per distribuzione dei punti (§4.5, §9.3).
  - **Nuovi controlli:** confini del materiale in comune, controllo di trasferimento, controllo di integrità (§4.6–4.8).
  - **Costruzione del file:** ricetta mkvmerge esplicita (flag, capitoli, compressione dei PGS, TrueHD, FLAC) (§6).
  - **Sottotitoli:** luminosità su HDR e riconoscimento dei forced (§7).
  - **Soglie:** fisse e non modificabili a ogni esecuzione (§9).
  - **Contratto:** report JSON, codici di uscita compatibili con Node, errori separati dai rifiuti (§11–12).
  - **Wayfinderr:** descrizione corretta del suo funzionamento attuale e del ciclo di vita dei file (§15).
  - **Test:** piano riscritto, con le soglie tarate su coppie reali (§15).
  - **Decisioni aperte** passate da 6 a 12 (§17).
  - **Ultimo controllo** di coerenza interna e di fedeltà alle verifiche, con le relative correzioni.
- **0.3:** decisioni dell'utente.
  - **Lingua originale:** non si ricava dai file; si indica con `--original-language` (§3.3).
  - **Scelte dell'utente:** coda, tracce italiane, PGS italiani del riferimento e audio fuori dal materiale in comune si decidono con un'opzione, una variabile d'ambiente o al momento del merge; in Wayfinderr diventano impostazioni della GUI (§10.1). Nuovo errore `CHOICE_REQUIRED`.
  - **Traccia principale** definita (§8).
  - **Licenza:** MIT (§14).
- **0.4:** funzione di decisione.
  - **Taratura:** limiti dei parametri e valori provvisori di θ_ncc, θ_rapporto, E_min e della fascia di `MEASURE_MIX_DIFFERS`; file versionato `src/calibration.json` (§9.2).
  - **Regole della decisione:** ordine e arresto al primo controllo bloccante, picco sicuro, accordo tra le ancore, classificazione dei punti, deriva come retta che spiega tutti i punti, forma della contraddizione, confini, video, controllo di trasferimento (§9.6).
- **0.5:** lettura degli ingressi.
  - **Integrità:** lettura della coda del file senza ffmpeg, fine dei pacchetti, durata dichiarata nelle due letture, tracce controllate (audio e video), casi non verificabili; nuovo parametro `integrityToleranceMs`, provvisorio (§4.8, §9.2, decisione 12).
  - **File in scrittura:** `INPUT_BUSY` anche in analyze, con la finestra `inputBusyMs` di 30 s, le date nel futuro e i cambiamenti durante la lettura (§10).
  - **Programmi esterni:** mkvmerge almeno v57 (`TOOL_TOO_OLD`), ffmpeg e ffprobe presenti (`TOOL_MISSING`); versione minima di ffmpeg rimandata alla lettura delle finestre (§13).
- **0.6:** lettura delle finestre audio.
  - **Metodo provato a mano:** comando ffmpeg, timestamp dei campioni da `ashowinfo`, buchi oltre 2 ms riempiti, passa-basso nel ricampionamento, più tracce nella stessa lettura, byte letti (§4.3, §18).
  - **Canale centrale:** quando una traccia "lo ha", mono e disposizioni sconosciute (§4.2).
  - **Costanti del metodo:** pre-roll 2 s, buchi oltre 2 ms, finestra troppo corta sotto il 90% dei campioni attesi (`INPUT_UNREADABLE`, §4.3, §4.8); non sono parametri di taratura (§9.2).
  - **ffmpeg almeno 6.1** (`TOOL_TOO_OLD`, §13).
- **0.7:** correlazione.
  - **Confidenza dei picchi:** posizione con la correlazione sbiancata nella banda 20 Hz – 3 kHz, rifinitura NCC con parabola, somiglianza con il donatore interpolato tra i campioni, unicità sull'NCC e non sulla correlazione sbiancata (§4.4, §18).
  - **Coppie di tracce:** tutte sulla prima ancora con un picco sicuro, parità entro 0,02 (§4.2).
  - **Ancore:** posizioni, due ancore sicure bastano, diagnosi di velocità sul tratto della prima (§4.4).
  - **Punti di conferma:** finestre di 10 s (provvisorie), ricerca vicina ±1 s, spostamento sul contenuto dentro l'intervallo del punto, punti aggiunti solo per la regola di §9.3 (§4.5).
  - **Confini:** "in comune" vuol dire un picco sicuro vicino a S; prima l'estremo, poi a metà per volta, finestre lunghe e poi brevi, precisione e ricerche oltre i confini (§4.6).
  - **Trasferimento:** 5 punti, traccia italiana principale, L+R o (L − R)/2 (§4.2, §4.7).
  - **Taratura:** `anchorWindowMs`, `checkpointWindowMs` (provvisorio), `exclusionZoneMs`, `checkpointCount`, `maxCheckpointCount`, `searchMarginMs`, con i limiti; le altre costanti della correlazione sono costanti del metodo (§9.2).
  - **Lettura delle finestre:** `-noaccurate_seek`, per i file con uno `start_time` oltre il pre-roll (§4.3, §18).
- **0.8:** piano di inizio e fine.
  - **Casi e tagli:** estremi del film e dell'italiano, caso all'inizio e alla fine, intro e code diverse oltre la precisione dei confini (1 s), punti di taglio, eccesso in coda sotto 1 s che non conta (§5).
  - **Scelte:** effetto di ogni valore; `--tail` non serve con code diverse e `--edge-mismatch drop` (§10.1).
  - **Partenza brusca:** livello nei 250 ms dopo il taglio, il più alto tra centrale e L+R, letto in ogni punto di taglio possibile (§5).
  - **Sottotitoli:** PGS presi, forced riconosciuti per lingua anche nel riferimento, condizioni di `SDR_SUBS_ON_HDR` e `REFERENCE_HAS_ITALIAN_SUBS` (§7).
  - **Tracce audio:** ruolo stimato con il motivo, `ITALIAN_TRACKS_SKIPPED` per traccia (§8).
  - **Taratura:** `longGapWithoutItalianMs` (10 min), `abruptStartDbfs` (−40 dBFS), `forcedSubsFraction` (15%), tutti provvisori, con i limiti; precisione e tratto del livello sono costanti del metodo (§9.2, decisione 12).
- **0.9:** costruzione del file finale e decisione 7.
  - **Taglio iniziale:** sempre con due passate di `--sync`, anche fuori dallo zero e con FLAC; per TrueHD lo zero cade sul punto di sincronizzazione, riconosciuto dalla firma nei dati, al posto di `--split parts:t-` (§6.1, §6.5, §18).
  - **Taglio finale:** `--split parts:` per ogni punto di taglio, ffmpeg per FLAC; un PGS con un sottotitolo a cavallo di un taglio prima della fine del video si taglia all'inizio del sottotitolo (§6.5, §7).
  - **Unione finale:** default sulla traccia video principale, forced dei PGS riconosciuti come forced, compressione a ogni passata, intermedi senza titolo (§6.5).
  - **Esito:** ogni passata di mkvmerge, crash compresi; un disco che si riempie è `NO_SPACE`, non `MERGE_FAILED` (§6.3).
  - **Temporanei:** cartelle di lavoro per host e processo, avanzi eliminati all'avvio, rinomina con un link fisico che non sovrascrive (§6.4).
  - **Sottotitoli persi ai tagli:** dai blocchi PGS dei 30 s prima del taglio (§7).
  - **Costanti del metodo:** margine di spazio 2 GiB, ricerca del punto di sincronizzazione TrueHD 1 s, 30 s per i sottotitoli a schermo (§9.2, §13).
  - **Decisione 7 chiusa:** container separato con profilo Compose, protocollo a file job come il runner MakeMKV, volumi, immagine propria multi-architettura; motivi del repo pubblico rivisti (§14, §17).
- **0.10:** verifiche dopo il merge.
  - **Cosa si legge e si confronta:** il file finale come un ingresso, più dati del codec, metadati video, titolo e capitoli; tracce, video, pacchetti delle tracce del riferimento (dai tag statistici, contati se mancano), inizio e fine dell'italiano, durata (§9.5).
  - **Tolleranze "entro un pacchetto"** per codec, costanti del metodo in `src/verify.ts` (§9.2, §9.5).
  - **Bloccanti e avvisi:** tutte bloccanti tranne il trasferimento sul file finale, che dà `OUTPUT_TRANSFER_OFFSET` e `OUTPUT_TRANSFER_UNVERIFIED` (§4.7, §9.5, §12). Un file finale che non si legge è `VERIFY_FAILED`.
  - **TrueHD alla fine:** mkvmerge divide solo sui punti di sincronizzazione, quindi il taglio finale può cadere fino a circa 107 ms dopo e (§6.5, §18).
- **0.11:** riga di comando e report.
  - **Argomenti e report:** errori degli argomenti, percorso predefinito del report, report scritto sempre (anche per `BAD_ARGUMENTS`), mai al posto di un ingresso o del file finale; `--help` e `--version` senza report (§10).
  - **Ordine:** file finale e temporanei controllati prima di leggere gli ingressi; `--expect` a pezzi, appena si può (§9.4, §10).
  - **`--expect`:** impronte in qualsiasi ordine e senza i percorsi, ruoli, S, piano salvo quello che era in sospeso (§10).
  - **Scelte chieste in un terminale:** solo senza `--progress json`, in un ordine fisso, con il piano ricalcolato dopo ogni risposta (§10, §10.1).
  - **Annullamento:** segnali, report `cancelled`, secondo segnale (§10).
  - **Forma esatta del report**, versione del formato 1, eventi di `--progress json` (§11.3).
- **0.12:** decisioni sull'integrazione con Wayfinderr e ingressi dopo il merge.
  - **Decisione 3 chiusa:** un merge rifiutato lascia i file trattenuti, con il motivo e le azioni nella GUI (§15, §17).
  - **Decisione 4 chiusa:** ingressi trattenuti finché non arriva il gemello o non li cancelli; con il gemello già caricato, sempre una tua scelta (§15, §17).
  - **Decisione 5 chiusa:** nome normale del film; se il file c'è già, Wayfinderr chiede se cancellarlo o fermarsi (§15, §17).
  - **Decisione 6 chiusa:** tenerli o cancellarli, impostazione di Wayfinderr; da riga di comando `--inputs keep|delete`, chiesto in un terminale dopo un merge riuscito, altrimenti si tengono; nuovo avviso `INPUT_NOT_DELETED` (§10, §10.2, §11.3, §12, §17).
  - **Decisione 11 chiusa:** voce di menu sempre visibile, come Rips (§15, §17).
- **0.13:** un file finale che c'è già.
  - **Da riga di comando** in un terminale si chiede se cancellarlo e andare avanti; si cancella solo dopo le verifiche, se è ancora lui, e mai se è un ingresso o un report. Senza terminale `OUTPUT_EXISTS` (§6.4, §10).
- **0.14:** runner dei file job e immagine Docker.
  - **Percorsi:** le cartelle condivise montate sotto `/data` per nome, `/data/watch` la cartella sorvegliata; nel job percorsi relativi a `/data` (§14.1).
  - **File job:** nome, formato `chiave=valore`, chiavi uguali alle opzioni più `command` e `input`; errori del job decisi dal runner, il resto dalla riga di comando (§14.1).
  - **Un lavoro:** dal più vecchio, cartella guardata ogni secondo, `.log` dallo stderr, `.cancel` con un solo SIGTERM, report scritto dal runner se Dyadrr non lo scrive, `.exit` sempre per ultimo e mai senza `.json`; il runner non cancella niente (§14.1).
  - **Lavori interrotti:** all'avvio un `.run` senza `.exit` non si rilancia: `.exit` dal report se c'è, altrimenti il nuovo errore `INTERRUPTED`; hostname fisso perché gli avanzi si eliminino (§6.4, §12, §14.1).
  - **`dyadrr.alive`:** ogni 5 s; per Wayfinderr il container è spento dopo 30 s (§14.1).
  - **Immagine:** Alpine 3.22 con Node 22, ffmpeg 6.1.2 e mkvtoolnix 92.0 dai pacchetti di Alpine, tini come init, amd64 e arm64; workflow che ripete la suite sull'immagine e la pubblica su GHCR con i tag `latest`, `sha-…` e la versione (§10, §14, §14.2).
- **0.15:** strumento per le coppie reali della fase 1.
  - **`dyadrr-pairs`:** un terzo eseguibile nell'immagine, che lancia `dyadrr analyze` su un elenco di coppie, una alla volta e ognuna nel suo processo, e ne riassume i report; si usa con le versioni dell'immagine (§14.2, §15).
  - **Elenco:** una sezione `[<id>]` per coppia con righe `chiave=valore` come nel job: ingressi, lingua originale, esito atteso, categorie del punto 3 e del punto 2, S controllato a mano, causa di un rifiuto, note; controllato tutto prima di misurare (§15).
  - **Risultati:** report e log di ogni coppia, `summary.json` e `summary.md`, in una cartella accanto all'elenco; un report della stessa versione si riusa, così una serie interrotta riprende; i report restano a chi misura, nel repo entrano il riassunto e le conclusioni (§15).
  - **Verdetti e riassunto:** `ok`, `good-refused`, `wrong-merge`, `error`, `cancelled`, `missing`; margini dei picchi rispetto a θ_ncc e θ_rapporto, punti sotto E_min, integrità, buchi e livelli del piano; criterio di uscita della fase 1 calcolato dalla serie (§15).
  - **Report:** i picchi misurati di ogni punto di conferma (`local`, `wide`), un campo nuovo che non alza la versione del formato (§11.2, §11.3).
- **0.16:** verifiche dopo il merge sulla prima coppia vera.
  - **Capitoli:** si confrontano inizi e titoli, non più gli UID. Nel merge di un UHD rippato con MakeMKV mkvmerge ha generato UID nuovi per tutti i capitoli, con inizi e titoli identici, e la verifica dava `VERIFY_FAILED` su un file giusto (§9.5).
- **0.17:** prime coppie vere della fase 1.
  - **Forma della contraddizione:** il primo e l'ultimo tratto possono avere un punto solo; è rumore solo un punto isolato tra due tratti. Su Martello di Vetro due salti, di −27 ms all'inizio e di un fotogramma nei titoli di coda, risultavano rumore (§4.5, §9.6).
  - **Tracce principali:** nuovo avviso `MAIN_TRACKS_DISAGREE` se la coppia scelta non è quella delle tracce principali e queste danno un altro S, come su Gina contro tutti con due commenti identici (§4.2, §9.6, §12).
  - **Controllo di trasferimento:** si provano tutte le tracce della lingua di misura e vale quella con più picchi sicuri, a parità lo stesso codec e la stessa classe dell'italiano; anche sul file finale. Il report elenca le tracce provate (§4.7, §9.5, §11.2).
- **0.18:** report importati e analisi ferma durante la fase 1.
  - **Report importati:** chiave `report` nell'elenco delle coppie; la coppia non si misura ed entra nel riassunto con quel report, anche senza i file. Controllati prima di misurare; verdetto nuovo `stale` per un report superato (§15).
  - **Versioni che cambiano l'analisi:** elencate nel codice, ognuna con quello che cambia e quando rende superato un report di prima; la prima è la 0.14.0 (§15).
  - **Analisi ferma:** misure, regole di decisione e soglie restano quelle della 0.14.0 fino al riassunto della fase 1 e alla PR della decisione 12; le correzioni si raccolgono come decisioni aperte (§15).
- **0.19:** `--expect` e le scelte che si escludono.
  - **Confronto del piano:** una scelta in sospeso nell'analisi che il valore dato a un'altra rende inutile non è più una differenza. Su Tasso Volante 2 l'analisi chiedeva `--edge-mismatch` e `--tail`; con `--edge-mismatch drop` `--tail` non serve, e il merge finiva in `INPUT_CHANGED` (*choice tail: not needed, confirmed needed*) con il piano uguale a quello confermato (§10).
- **0.20:** italiano che parte tardi nel file finale.
  - **Verifica dell'italiano:** mkvmerge -J dà il primo timestamp di una traccia solo se cade nei primi secondi del file (circa 10). Su Tasso Volante 2 l'italiano partiva a 24,7 s, dopo il logo Universal che il BD italiano non ha, e la verifica finiva in `VERIFY_FAILED` (*track 1 starts at none ms*). Se manca, l'inizio si legge dal primo pacchetto con ffprobe, più il ritardo del codec (§9.5).
  - **Ingressi:** lo stesso limite vale per le tracce degli ingressi che cominciano tardi. Lì non si cambia finché l'analisi è ferma (§15): nei rip finora le tracce cominciano tutte dall'inizio.
- **0.21:** sottotitoli italiani di testo.
  - **Quali tracce:** si prendono anche SubRip, SSA/ASS e WebVTT, come i PGS; `ITALIAN_SUBS_NOT_PGS` resta per gli altri formati (VobSub). Su Diventare Volpe, con il BD italiano montato a mano, i due sottotitoli italiani in testo si sarebbero persi (P6, §7).
  - **Tagli:** la riga a schermo al taglio iniziale si perde come per i PGS; al taglio finale resta, perché ha la sua durata (§6.5, §7).
  - **Forced:** i blocchi si confrontano nello stesso formato, perché un sottotitolo PGS è almeno due blocchi e uno di testo uno solo (§7).
  - **Default e compressione:** il primo forced, PGS o di testo; il testo mai compresso (§6.2).
  - **Analisi:** cambiano solo i sottotitoli del piano e i loro avvisi, non misure, decisione e soglie; i report di prima restano validi (§15).
- **0.22:** chiusura della fase 1.
  - **Esito:** 25 coppie reali, zero merge sbagliati, nove coppie buone rifiutate tutte con la causa, 3 coppie `uhd-bd` su 15 rifiutate per salti sotto il fotogramma; riassunto di `dyadrr-pairs` nel repo (`docs/fase1/summary.md`), conclusioni in §18 (§15, §18).
  - **Criterio di uscita:** le categorie `non-english` e `two-discs` mancano e sono rimandate alla fase 2; la fase si chiude lo stesso perché il resto regge e la fase 2 parte spenta di default (§15).
  - **Decisione 12 chiusa:** la taratura resta la versione 4, i valori provvisori restano provvisori; le correzioni proposte dalle coppie (salti sotto il fotogramma, picchi giusti ma poco netti, `ABRUPT_START`, tolleranza del trasferimento, `MAIN_TRACKS_DISAGREE`, scelta della coppia di misura, film senza dialoghi) si fanno in fase 2, una per volta (§9.2, §17).
  - **Analisi di nuovo modificabile:** finisce il fermo della 0.18; ogni cambio ha la sua voce in `ANALYSIS_CHANGES` (§15).
- **0.24:** decisione 1 della fase 1 (TehMaat/dyadrr#16), proposta (b).
  - **Salti sotto il fotogramma:** un'ancora, un punto o una prova oltre i confini a più della tolleranza da S ma a meno di un fotogramma del riferimento non sono più un rifiuto ma un avviso, `SUBFRAME_JUMPS`. Nuovo esito dei punti e delle ancore: spostato (`shifted`). Da un fotogramma in su resta `CHECKPOINT_CONTRADICTION` (§4.5, §9.1, §9.6).
  - **Perché:** il video salta solo di fotogrammi interi; sotto il fotogramma sono le tracce audio dei dischi. Rifiutavano tre coppie UHD + BD buone su quindici (§18).
  - **Distribuzione dei punti:** i punti spostati contano come i coerenti (§9.3); S definitivo resta la mediana dei soli coerenti.
  - **Soglia:** il fotogramma intero, scelto dal maintainer, non metà o un fotogramma meno la tolleranza.
  - **Analisi:** cambia; i report con una contraddizione sono superati (`ANALYSIS_CHANGES`, §15).
- **0.25:** prima correzione della riga di comando della fase 2.
  - **Report:** un report `cancelled` o `error` non sostituisce più un report `eligible` o `refused` con lo stesso nome: va accanto, con la decisione e l'ora nel nome, e stdout dà il percorso scritto. Trovato su Paese Muto, dove un'analisi annullata aveva cancellato quella finita (§10, §18).
- **0.26:** decisione 8 della fase 1 (TehMaat/dyadrr#16), proposta (a).
  - **Picchi giusti ma poco netti:** un punto senza picchi sicuri ma con un picco della ricerca vicina somigliante (NCC almeno θ_ncc) a meno di un fotogramma da S è non conclusivo, non più senza corrispondenza (§4.5, §9.6). Le soglie non cambiano.
  - **Perché:** rifiutava coppie buone con lo S giusto ovunque, su sottofondi continui, musiche ripetitive e tratti quasi muti: Paese Muto, Lontano con i tag cambiati, tre punti di Casa Volante (§18). Alzare la soglia del silenzio non aiutava.
  - **Cosa non recupera:** un punto poco somigliante a S (Acchiappaspettri, mix Atmos diverso dal 5.1 in quel tratto) resta senza corrispondenza.
  - **Sicurezza:** i punti non conclusivi non confermano S e non contano per la distribuzione (§9.3); con tanti l'avviso `MANY_INCONCLUSIVE`.
  - **Analisi:** cambia; i report con un punto senza corrispondenza sono superati (`ANALYSIS_CHANGES`, §15).
- **0.27:** decisione 10 (TehMaat/dyadrr#16), strada (b).
  - **Altro spostamento vicino al bordo:** oltre un confine con al più `longGapWithoutItalianMs` (10 min) di riferimento, un picco sicuro a un altro spostamento non rifiuta più; l'italiano si taglia sul confine di quel lato, senza la scelta `--edge-mismatch`, con l'avviso `EDGE_CONTINUES_ELSEWHERE` (§4.6, §5, §9.6).
  - **Perché:** con la 0.26 Casa Volante e Ora Zero e Trenta superano tutti i punti di conferma e si fermano sui confini: gli outro di Casa Volante 30 s più avanti per i crediti italiani, i titoli di coda di Ora Zero e Trenta spostati di 1,8 s. Il confine cade dove i titoli di coda, solo musica, danno picchi poco netti (§18).
  - **Sicurezza:** l'italiano non va mai fuori sincrono, manca solo oltre il confine; più lontano dal bordo resta il rifiuto, e la copertura resta un limite.
  - **Analisi:** cambia; i report con il controllo dei confini fallito sono superati (`ANALYSIS_CHANGES`, §15).
- **0.28:** decisioni 2, 3, 4, 5, 6 e 7 (TehMaat/dyadrr#16), insieme in una PR (Dyadrr 0.21.0).
  - **2:** `MAIN_TRACKS_DISAGREE` solo se le tracce principali hanno lo stesso formato nei due file (§9.6).
  - **3:** il controllo di trasferimento, nel donatore e nel file finale, tra tracce di formati diversi usa `transferCrossFormatToleranceMs`, 40 ms, nuovo parametro di taratura (§4.7, §9.2, §9.5).
  - **4:** gli avvisi sull'italiano restano avvisi (§4.7).
  - **5:** `ABRUPT_START` a −25 dBFS (§9.2). Taratura 5.
  - **6:** per la taratura solo rip di MakeMKV (§15, `docs/it/pairs.md`).
  - **7:** a parità, la coppia con le tracce principali prima dell'ordine del file (§4.2).
  - **Report importati:** una taratura che cambia solo avvisi non rende superati i report della precedente (`CALIBRATION_CHANGES`); i report la cui coppia di misura cambierebbe sono superati (`ANALYSIS_CHANGES`, §15).
  - **Decisione 9 rimandata:** un solo film per provarla, e senza più i rip.
- **0.29:** quali file trattiene Wayfinderr con il merge attivo (fase 2, §15), deciso dal maintainer.
  - **Senza audio italiano:** sempre trattenuto.
  - **Con l'audio italiano:** trattenuto se ha un gemello, **certo o dubbio**, tra i file trattenuti, i rip e i torrent del client, cercato con tutti i titoli TMDB del film (*Altrimenti ci arrabbiamo!* contro `Zwei.wie.Pech.und.Schwefel.1974`); nel dubbio la GUI dice perché. Senza gemello si carica come prima.
  - **Perché:** lo studio diceva di trattenere "i file di una possibile coppia" senza dire come riconoscerli. Trattenere tutto avrebbe fermato ogni upload con il merge attivo; non trattenere il disco italiano lo avrebbe caricato, e magari cancellato, prima che arrivasse il gemello.
  - **Come:** un nuovo stato dell'upload nel database, non una cartella separata.
  - **Utente del container:** il backend di Wayfinderr gira come root, come l'immagine di Dyadrr: `user:` non serve (§14.2, `docs/it/container.md`).
- **0.30:** il controllo di integrità (§4.8) confrontava in valore assoluto la fine degli ultimi cluster con la durata dichiarata.
  - **Visto:** sulla prima coppia vera della fase 2 in Wayfinderr (Mercante di Varno, rip di MakeMKV del BD italiano) un sottotitolo PGS finisce a 7304334 ms, 1038 ms dopo la durata dichiarata (7303296 ms), con video e audio interi: `INPUT_TRUNCATED` falso.
  - **Ora:** è troncato solo un file la cui fine resta prima della durata dichiarata oltre `integrityToleranceMs`; una fine oltre non è un errore. Il controllo per traccia (audio e video) non cambia.
  - **Analisi:** cambia; i report con un ingresso troncato e la fine letta oltre la durata dichiarata sono superati (`ANALYSIS_CHANGES`, §15).
- **0.31:** punti di conferma deboli allo spostamento S (TehMaat/dyadrr#32), proposta A.
  - **Visto:** su Mercante di Varno (fase 2, Dyadrr 0.21.2) un solo punto senza corrispondenza, a 3761412 ms, rifiuta una coppia con 28 punti su 30 che confermano S. La finestra chiesta era muta e si è spostata di 15,5 s sul tratto più vicino sopra E_min, a −49,23 dBFS; lì il picco c'è, a 24 ms da S e con rapporto 1,62, ma la NCC è 0,4996 contro 0,5.
  - **Ora:** una finestra muta di un punto di conferma si sposta sul tratto più vicino almeno 10 dB sopra E_min (`CONTENT_MARGIN_DB`, costante del metodo); se nell'intervallo non c'è, sul più vicino sopra E_min come prima (§4.5, §9.2). Soglie, esiti e confini non cambiano.
  - **Non si tollerano punti per numero:** MvC, l'unica versione diversa della fase 1 rifiutata da `CHECKPOINT_UNMATCHED`, aveva un solo punto senza corrispondenza. Per Acchiappaspettri (mix Atmos diverso in quel tratto) resta aperta la proposta B di #32: una seconda prova su un'altra coppia di tracce.
  - **Analisi:** cambia; i report con un punto spostato su un tratto sotto E_min + 10 dB sono superati (`ANALYSIS_CHANGES`, §15).
- **0.32:** log del runner su file (TehMaat/dyadrr#35), la metà Dyadrr della pagina dei log di Wayfinderr (TehMaat/wayfinderr#54).
  - **Il problema:** le righe del runner andavano solo su stderr: si leggevano con `docker logs` e si perdevano con il container. Wayfinderr non vede i log dei container, e con Dyadrr parla solo con i file della cartella dei job.
  - **Ora:** il runner le scrive anche in `dyadrr.runner.jsonl`, in JSON Lines con ora, livello, messaggio, lavoro, codice e versione; oltre 1 MiB il file passa a `dyadrr.runner.1.jsonl`. Lo storico e la retention li tiene Wayfinderr. Su stderr le righe restano com'erano (§14.1).
  - **Cosa non cambia:** i file dei lavori (`<id>.log` compreso, che Wayfinderr conserva da sé), `dyadrr.alive`, il report e la sua versione.
- **0.33:** seconda prova su un'altra coppia di tracce (TehMaat/dyadrr#32, proposta B).
  - **Visto:** Acchiappaspettri: Gelo eterno, con la 0.22.0, rifiuta ancora per un solo punto senza corrispondenza a 4704145 ms (−23,1 dBFS, picco a −31 ms con NCC 0,42 e rapporto 0,92) su 30 coerenti. Sull'ancora le due AC-3 stereo danno NCC 1 a 0 ms, la coppia di misura (TrueHD Atmos contro DTS-HD) 0,985 a −29 ms.
  - **Ora:** un punto che resterebbe senza corrispondenza si riprova con le altre coppie della lingua di misura che sull'ancora accettata concordano con S entro un fotogramma, ognuna al suo spostamento; la prima con un picco sicuro decide (§4.5, punto 3; §9.6). Il report lo scrive nel punto: la coppia che ha deciso (`alternatePair`) e tutte quelle provate (`alternates`, in `measurement.checkpoints`).
  - **Sicurezza:** un tratto diverso non corrisponde su nessuna traccia (MvC); soglie e taratura non cambiano.
  - **Analisi:** cambia; i report con un punto senza corrispondenza sono superati (`ANALYSIS_CHANGES`, §15).
- **0.34:** cartelle montate e ingressi nel log del runner (TehMaat/dyadrr#43), per i file letti dove sono in seeding (TehMaat/wayfinderr#86).
  - **Il problema:** Wayfinderr passa ingressi anche da una terza cartella, `/data/seeding`, in sola lettura. Se il backend la vede e il container non la monta, il lavoro finisce con `INPUT_UNREADABLE` `cannot be read (ENOENT)`, e il log del runner diceva solo il comando e il codice di uscita.
  - **Ora:** il log dice all'avvio le cartelle sotto `/data` con `rw` o `ro`, per ogni lavoro gli ingressi, e per un errore il messaggio del report. Un ingresso in una cartella che non c'è sotto `/data` lo riconosce il runner, senza lanciare Dyadrr: `INPUT_UNREADABLE` con `<cartella> is not mounted in this container (/data/<cartella>)`, lo stesso testo nel report e nel log.
  - **Nessun codice nuovo:** `INPUT_UNREADABLE` resta il codice (un file che non si legge, uscita 30); un codice nuovo andrebbe spiegato anche nella pagina del report di Wayfinderr, e il messaggio basta.
  - **Cartella sorvegliata in sola lettura:** il runner ora non parte, come senza la cartella; prima partiva senza poter prendere nessun lavoro né scrivere `dyadrr.alive`.
- **0.35:** un picco a S poco netto non sposta più un confine del materiale in comune (TehMaat/dyadrr#60).
  - **Visto:** Cometa di Latta, BD 1080p AVC contro BD VC-1 italiano, stesso montaggio (durate a 0,2 s, S = −977 ms, 29 punti su 30 che confermano), rifiutata con `LOW_COVERAGE` al 66,8%. Il confine finale è caduto a 98,3 min su 145,9: la prova di metà della ricerca, su una musica continua, aveva il picco a S con NCC 0,96 e rapporto 1,06, contato come un tratto diverso. Gli ultimi 48 minuti non hanno avuto punti di conferma.
  - **Ora:** una prova così si riprova fino a ±60 s, a passi di 20 s, prima verso il bordo; decide la prima prova netta, in un senso o nell'altro. Se nessuna lo è, il confine si sposta come prima (§4.6).
  - **Cosa non cambia:** soglie, taratura, esiti dei punti di conferma, report (le prove dei confini non ci sono, come prima).
  - **Analisi:** cambia; i report con ricerche oltre i confini, cioè con un confine non all'estremo, sono superati (`ANALYSIS_CHANGES`, §15).
- **0.36:** lo spostamento del video dai tagli di scena (TehMaat/dyadrr#59), dopo l'analisi di TehMaat/dyadrr#45 (chiusa).
  - **Visto:** Lanterna Grigia (fase 2, `uhd-bd`) rifiutata con `CHECKPOINT_CONTRADICTION` "18 checkpoint(s) … noise". I tagli di scena, letti con ffmpeg in 10 finestre, danno 129 tagli su 129 a 3253 ms, 78 fotogrammi esatti: il video è lo stesso. Sono i due inglesi (Atmos dell'UHD, TrueHD del BD) a scostarsi dal video da −16 a +121 ms, rullo per rullo. Con lo S dell'ancora (3370 ms) l'italiano sarebbe stato 117 ms fuori posto per buona parte del film; a 3253 ms ha il sincrono che ha sul BD.
  - **Ora:** `--video-check off|diagnose|merge` (`DYADRR_VIDEO_CHECK`, per default `off`). Con un punto contraddittorio o senza corrispondenza si legge il video in 12 finestre (§4.10). `diagnose` lascia il rifiuto e dice che cosa fa il video; `merge`, con il video costante e i punti entro ±200 ms da lui, passa allo spostamento del video, con l'avviso `VIDEO_OFFSET` e la scelta `--video-offset accept`, che conferma sempre l'utente (§9.6, §10.1). Nel report `measurement.video`, `offset.source`, `arguments.videoCheck` e la fase `video` dell'avanzamento; nel runner le chiavi `video-check` e `video-offset` (§14.1).
  - **Decisioni (domande di #59):** codice del rifiuto invariato, con il messaggio nuovo; solo le contraddizioni dei punti di conferma; finestre e soglie provvisorie nella taratura 6; il fotogramma in più alla fine non si cerca; nomi `--video-check`, `--video-offset`, `VIDEO_OFFSET`.
  - **Analisi:** con `off` non cambia; la voce in `ANALYSIS_CHANGES` (§15) non rende superato nessun report. `dyadrr-pairs` non conta tra i salti di 1–2 fotogrammi le coppie con il video costante.
- **0.37:** un picco netto proprio a S ma poco somigliante rende il punto non conclusivo, non più senza corrispondenza (TehMaat/dyadrr#32, strada 2).
  - **Visto:** Cometa di Latta, dopo la 0.35, rifiutata con `CHECKPOINT_UNMATCHED` da due punti con il picco a meno di 1 ms da S, rapporto 5,3 e 8,1, NCC 0,30. I tagli di scena dei due video in quei tratti si accoppiano tutti allo stesso spostamento: è il mix inglese a essere diverso. Provata sui rip con una copia modificata della 0.28.0: `eligible`, copertura 98,8%, 26 punti su 30 che confermano.
  - **Ora:** dopo la seconda prova, un picco della ricerca vicina con rapporto almeno θ_rapporto, entro la tolleranza da S e NCC tra θ_debole e θ_ncc dà un punto non conclusivo (§4.5, punto 3; §9.6). θ_debole (`weakPeakNccMin`) è 0,2, provvisorio, nella taratura 7 (§9.2).
  - **Cosa non cambia:** gli altri esiti, θ_ncc e θ_rapporto, i confini (§4.6), il report (il picco della ricerca vicina c'era già).
  - **Analisi:** cambia; i report con un punto senza corrispondenza che ora sarebbe non conclusivo sono superati (`ANALYSIS_CHANGES`, §15).
- **0.38:** i confini del materiale in comune fin dove il film è ancora a S (TehMaat/dyadrr#27).
  - **Visto:** Cometa di Latta, con la strada 2 di TehMaat/dyadrr#32, `eligible` ma con il confine iniziale a 48,75 s e la scelta `--edge-mismatch` per l'intro: le prove oltre il confine, a 19,4 e 38,8 s, avevano un picco sicuro a S (NCC 0,80 e 0,89, rapporto 12,5 e 13,9). Misurato a mano: i primi 12 s del riferimento sono silenzio digitale, poi una dissolvenza da −100 a −55 dBFS che corrisponde da 16 s in poi. Il confine stava dove l'audio supera E_min (−50 dBFS), non dove il film diventa diverso.
  - **Ora:** nella ricerca dei confini una finestra sotto E_min con un picco sicuro vicino a S è in comune; le prove oltre i confini con un picco sicuro entro la tolleranza da S, una dopo l'altra dal confine, lo spostano fino alla loro finestra; se oltre il confine il riferimento è sotto −70 dBFS l'italiano si taglia al confine senza chiedere (§4.6, §5). Nel report `commonMaterial.extended` e `commonMaterial.silentBeyond`.
  - **Perimetro:** approvato dal maintainer in TehMaat/dyadrr#27. La regola del riferimento muto usa −70 dBFS e non il solo silenzio digitale: su Cometa di Latta tra 12 e 16 s il riferimento è a −100…−85 dBFS, senza un picco sicuro ma non a zero.
  - **Cosa non cambia:** E_min, i punti di conferma (§4.5), le prove oltre i confini a un altro spostamento (§9.6), la distribuzione dei punti (§9.3), che resta sul materiale della ricerca.
  - **Analisi:** cambia; i report con ricerche oltre i confini sono superati (`ANALYSIS_CHANGES`, §15).
- **0.39:** i confini del materiale in comune cercati anche con il video (TehMaat/dyadrr#67).
  - **Visto:** Sciame di Vetro (fase 2, UHD contro BD 1080p con l'italiano), con `--video-check merge`: contraddizioni e punti senza corrispondenza passano con il video (costante a −2044 ms, 49 fotogrammi, 12 finestre su 12, tracce di misura da −39 a +68 ms), ma la coppia è rifiutata con `LOW_COVERAGE`: il materiale in comune finisce a 101,6 min su 129,5 (78,5%). Nell'ultima parte i due mix inglesi si somigliano poco e la ricerca del confine non trova più un picco sicuro; a 115,5 min una prova oltre il confine trova il film a 47 ms dal video, ma la prova accanto al confine, poco netta, ferma lo spostamento, e le prove si confrontavano con lo S dell'audio entro la tolleranza.
  - **Ora:** con `merge` e il video costante le prove oltre i confini spostano il confine entro la fascia dallo spostamento del video, e dove l'audio non basta il confine si cerca con il video, a metà per volta con le finestre di §4.10 (§4.6). Una finestra a un altro spostamento oltre il confine vale come una prova a un altro spostamento (§9.6). Nel report `measurement.video.edges`.
  - **Perimetro:** approvato dal maintainer in TehMaat/dyadrr#67. Le finestre con pochi tagli si riprovano due volte per parte, poi fermano il confine (domanda 2 della issue); con `diagnose` i confini non si cercano con il video (domanda 1: il rifiuto resta, la lettura costerebbe senza cambiare niente); oltre il confine spostato dal video l'italiano resta una scelta `--edge-mismatch` come prima (domanda 3).
  - **Cosa non cambia:** con `off` e `diagnose` niente; soglie, taratura, la ricerca dei confini con l'audio, i punti di conferma, la distribuzione (§9.3), che resta sul materiale della ricerca.
  - **Analisi:** cambia solo con `--video-check merge` e il video costante; la voce in `ANALYSIS_CHANGES` (§15) rende superati i report con il video costante in `merge`.
- **0.40:** una finestra del video per ogni tratto dell'audio, non 12 uniformi (TehMaat/dyadrr#66).
  - **Visto:** Sciame di Vetro, con `--video-check diagnose`: l'analisi dura 28,5 min, contro 2,8 senza il video, quasi tutta decodifica del 4K (HEVC 10 bit, Dolby Vision) in 12 finestre da 60 s. I gradini dell'audio sono 6 (−2017, −2050 dell'ancora, −2083, −2070, −2037, −1976/−1986 ms), e quello a −2083 ms è un punto solo a 32 min: nessuna delle 12 finestre ci cade dentro.
  - **Ora:** i punti di conferma si dividono in tratti, uno per gradino; una finestra per tratto, sul punto più vicino al centro, con una riprova; in più le finestre del buco massimo (§4.10). `constant` vuole una finestra valida per ogni tratto. Nel report `measurement.video.stretches` e `stretch` di ogni finestra.
  - **Taratura 8:** escono `videoWindowCount` e `videoMinWindows` (§9.2); gli altri valori del video restano provvisori e invariati.
  - **Perimetro:** approvato dal maintainer in TehMaat/dyadrr#66. Domanda 1: un tratto lungo ha una finestra sola, più quelle del buco massimo (30 min); niente finestre ogni N minuti dentro il tratto, perché un tratto lungo e uniforme è già confermato dai suoi punti. Domanda 2: un punto non conclusivo non conta per nessun tratto, né lo interrompe.
  - **Cosa non cambia:** quando si legge il video (solo con punti contraddittori o senza corrispondenza), l'accoppiamento dei tagli, le regole della decisione (§9.6), i confini con il video (0.39).
  - **Analisi:** cambia con il video letto; la voce in `ANALYSIS_CHANGES` (§15) rende superati i report con `measurement.video`.

- **0.41:** i titoli di coda e il controllo del finale (TehMaat/dyadrr#69).
  - **Visto:** su una coppia vista dal maintainer l'italiano è stato tagliato circa 5 minuti prima della fine del film, oltre il confine del materiale in comune, e la coppia passava: 5 minuti su due ore stanno dentro il 10% che `minCoverage` lascia non verificato. Su Sciame di Vetro i titoli durano circa 11 minuti su 129,5 e contano come film non verificato: il materiale in comune arriva a 1:41:38, i titoli cominciano verso 1:58:30.
  - **Ora:** su ogni coppia che arriva al controllo di trasferimento si stima l'inizio dei titoli di coda del riferimento da sottotitoli (dall'indice del MKV), ultimo capitolo, canale centrale rispetto a L+R e fotogrammi chiave scuri con pochi tagli (§4.11). L'inizio vale se almeno due segnali concordano entro 60 s e il video è tra questi, ed è il più tardo dei segnali che concordano. La copertura si calcola sul film senza i titoli (§4.6, §9.3); dopo il piano l'italiano non deve fermarsi prima dei titoli di più di 60 s, altrimenti `ENDING_WITHOUT_ITALIAN` (§9.7). Nel report `measurement.credits`, `commonMaterial.creditsExcluded` e il controllo `ending`; fase `credits` nell'avanzamento.
  - **Taratura 9:** `creditsAgreementMs`, `creditsMaxMs`, `creditsMaxFraction`, `creditsCenterDb`, `creditsDarkLuma`, `creditsSceneThreshold`, `creditsMaxCutsPerMin`, `endingToleranceMs`, tutti provvisori (§9.2).
  - **Perimetro:** approvato dal maintainer in TehMaat/dyadrr#69. Domanda 1: il video sempre tra i segnali che concordano (gli esempi della issue: con «due qualsiasi» un finale muto farebbe riconoscere i titoli 4 minuti prima). Domanda 2: `ENDING_WITHOUT_ITALIAN` è un rifiuto senza scelte. Il video si legge sul riferimento e non sul file più leggero, come proponeva la issue: i titoli sono la parte in cui i dischi differiscono, e si leggono solo i fotogrammi chiave. Le funzioni di luminosità stanno in `src/credits.ts` e non in `src/video.ts`: leggono altri fotogrammi (solo i chiave) e altri valori (luminosità, non i soli tagli). Solo titoli di coda, non di testa.
  - **Cosa non cambia:** confini, punti di conferma, controllo del video, piano e costruzione. Senza titoli riconosciuti la decisione è quella di prima.
  - **Analisi:** cambia; la voce in `ANALYSIS_CHANGES` (§15) rende superati i report senza `measurement.credits`: le coppie si rianalizzano. Coppie che passavano con l'italiano tagliato prima dei titoli ora si rifiutano.

- **0.42:** i titoli di coda sui rip di MakeMKV (TehMaat/dyadrr#81).
  - **Visto:** su Sciame di Vetro (rip di MakeMKV, analisi con Dyadrr 0.33.0) i titoli non vengono riconosciuti, con il motivo `no video signal (dark frames with few cuts until the end)`. La finestra va da 1:54:28 alla fine (2:09:28). I sottotitoli non danno niente: i due file hanno cinque tracce complete, ma l'indice ha solo il video. L'ultimo capitolo (1:52:57) cade prima della finestra. Per l'audio la musica dei titoli resta forte sul centrale: fino a 1:59 il centrale sta da +6 a +17 dB sopra L+R, dopo da −1 a +7, e tutti i campioni sono dialogo tranne l'ultimo, quasi muto, a 2:09:13, che diventa il segnale. Il video allora si legge solo da 2:07:13: tutto scuro, nessun tratto chiaro, niente segnale. I titoli veri cominciano intorno a 1:58:30 (0.41), dove finiscono i sottotitoli.
  - **Ora:** una traccia di sottotitoli che l'indice non ha si legge dalle intestazioni dei blocchi, dalla finestra alla fine del file (nel report `source`: `index` o `blocks`). Dopo l'ultimo tratto di dialogo servono almeno 2 campioni non di dialogo. Un tratto di video tutto scuro si allunga indietro di 4 min alla volta fino all'inizio della finestra. Il motivo di un video senza segnale dice quale condizione manca (§4.11).
  - **Taratura:** invariata. `creditsCenterDb` resta −10 dB: su Sciame di Vetro il cambio si vede (da circa +10 a circa +4 dB), ma una soglia relativa al film andrebbe tarata su più coppie. Lì l'audio ora non dà segnale invece di darne uno sbagliato.
  - **Perimetro:** approvato dal maintainer in TehMaat/dyadrr#81. Dei rimedi proposti dalla issue: i sottotitoli dai blocchi e non dai tag di statistica (li scrive chi ha fatto il file, e non è detto che `DURATION` sia la fine dell'ultimo evento), né con ffprobe (leggerebbe anche il contenuto di tutti i blocchi del tratto); per l'audio non «un campione muto non conta» ma «un campione solo non basta», che tiene i titoli in silenzio.
  - **Cosa non cambia:** l'accordo (il video deve esserci, almeno due segnali), la durata massima, il controllo del finale (§9.7), la copertura.
  - **Analisi:** cambia; la voce in `ANALYSIS_CHANGES` (§15) rende superati i report con i titoli non riconosciuti o senza la fine di nessun sottotitolo: le coppie si rianalizzano.

- **0.43:** l'inizio dei titoli di coda indicato a mano (TehMaat/dyadrr#83).
  - **Visto:** su Sciame di Vetro i titoli non si riconoscevano (0.42), e chi guarda i fotogrammi vede subito dove cominciano (verso 1:58:30). Ma non c'era modo di dirlo a Dyadrr: il controllo del finale non si faceva, e la copertura si contava su tutto il video. Lo stesso vale per i titoli sopra le immagini, che i segnali non riconoscono mai (§4.11).
  - **Ora:** `--credits-start <h:mm:ss>` (anche `mm:ss`, con i decimali, o i millisecondi) prende il posto dell'inizio riconosciuto per la copertura e per il controllo del finale. I segnali si misurano lo stesso; nel report `measurement.credits.origin` e `measuredStartMs`, e `arguments.creditsStartMs`. Nuovo avviso `CREDITS_START_DIFFERS` quando i segnali concordano a più di `creditsAgreementMs` dal valore dato. `--expect` confronta anche `--credits-start`. Chiave `credits-start` nei file job (§14.1).
  - **Taratura:** invariata; l'avviso usa `creditsAgreementMs`, la stessa tolleranza dell'accordo tra i segnali.
  - **Perimetro:** approvato dal maintainer in TehMaat/dyadrr#83, senza risposte alle due domande aperte; scelte fatte qui: l'avviso c'è (se l'inizio a mano e i segnali non vanno d'accordo, il report deve dirlo); un valore vale in tutto il video del riferimento, anche vicino alla fine (titoli brevi). Nessuna variabile d'ambiente.
  - **Cosa non cambia:** il riconoscimento dei titoli, l'accordo, la durata massima, le regole del finale. Senza l'opzione tutto è come prima.
  - **Analisi:** non cambia; nessuna voce in `ANALYSIS_CHANGES` (§15): senza l'opzione i report restano quelli di prima.

- **0.44:** i confini del materiale in comune indicati a mano (TehMaat/dyadrr#85).
  - **Visto:** chi guarda la timeline dei fotogrammi in Wayfinderr vede dove due edizioni smettono di essere uguali (un outro diverso, una scena in più alla fine), ma i confini li dava solo la misura (§4.6). Quando un tratto diverso vicino al bordo contraddice i punti di conferma, o il confine cade troppo in là, l'unica strada era la taratura, che per una coppia sola non si cambia (§9).
  - **Ora:** `--common-start` e `--common-end` (gli stessi formati di `--credits-start`) restringono il materiale in comune: dentro quello della ricerca prima dei punti di conferma, che si mettono tra i confini dati; dentro quello spostato dalle prove, alla fine. Su un lato con il confine dato niente prove oltre il confine né ricerca con il video, le prove già fatte non dicono che il film continua altrove, e l'italiano si taglia al confine senza chiedere. Un valore fuori dal materiale misurato non vale: nuovo avviso `COMMON_BOUNDARY_IGNORED`. Nel report `commonMaterial.given`, `manual`, `measuredStartMs`, `measuredEndMs`, e `arguments.commonStartMs`, `commonEndMs`. `--expect` li confronta. Chiavi `common-start` e `common-end` nei file job (§14.1).
  - **Taratura:** invariata: copertura, distribuzione dei punti e controllo del finale restano quelli di prima.
  - **Perimetro:** approvato dal maintainer in TehMaat/dyadrr#85, con la proposta che un confine dato possa solo restringere; scelte fatte qui per le domande aperte: si restringe soltanto (un confine fuori vale come non dato, con l'avviso, perché allargare vorrebbe dire tenere italiano non verificato); oltre un confine dato prima dei punti non si legge niente (meno letture, e quel tratto per chi lo ha indicato è diverso). Nessuna variabile d'ambiente.
  - **Cosa non cambia:** la ricerca dei confini, i punti di conferma, le soglie. Senza le opzioni tutto è come prima.
  - **Analisi:** non cambia; nessuna voce in `ANALYSIS_CHANGES` (§15): senza le opzioni i report restano quelli di prima.

- **0.45:** i titoli di coda verificati con la musica e le immagini, e un confine dato a mano oltre quello misurato (TehMaat/dyadrr#87).
  - **Visto:** su Sciame di Vetro (fase 2) l'italiano finiva a 1:59:02, 15 s prima dei titoli segnati dall'utente a 1:59:17 e riconosciuti anche da Dyadrr. Il confine si fermava alla fine dell'ultima finestra del video con i tagli: nei 15 s dopo il centrale dei due dischi è diverso e i titoli sono su nero, senza tagli. Con `--edge-mismatch drop` il tratto non verificato si toglieva, e il controllo del finale (§9.7) lo tollerava (15 s, sotto `endingToleranceMs`): l'ultima battuta e un sottotitolo andavano persi. L'utente sapeva dove cominciano i titoli e che i due film sono uguali fino in fondo, ma `--common-end` poteva solo restringere.
  - **Ora:** con il confine finale vicino ai titoli (riconosciuti o dati), il tratto fino alla fine del film in comune si confronta su L+R, una finestra al minuto; se la musica non è conclusiva, con le immagini, tutti i fotogrammi di prove di 3 s a 256×144 (§4.6). Confermato, il materiale in comune arriva alla fine. Un confine dato oltre quello misurato lo allarga, se in mezzo nessuna prova (oltre i confini, del video, dei titoli) dice che il film continua a un altro spostamento: nuovo avviso `COMMON_BOUNDARY_EXTENDED`; `COMMON_BOUNDARY_IGNORED` dice perché un confine dato non vale. Nel report `measurement.creditsCheck`, `commonMaterial.extendedByHand` e `creditsVerified`.
  - **Taratura:** versione 10, con `creditsImageNccMin` (0,6) e `creditsImageMargin` (0,1), **provvisori**: tarati su una scritta che scorre sintetica, a due risoluzioni diverse; si rivedono sulle coppie della fase 2.
  - **Perimetro:** approvato dal maintainer in TehMaat/dyadrr#87, con le due verifiche e le immagini solo se la musica non è conclusiva. Scelte fatte qui: la musica su L+R (nei titoli c'è la colonna sonora, il centrale può essere un altro mix); una prova a un altro spostamento nei titoli conta vicino al bordo anche oltre `longGapWithoutItalianMs` (i titoli possono durare più di 10 minuti, e non sono film); senza titoli la verifica non si fa, perché un tratto diverso prima dei titoli è film, e lì vale la scelta `--edge-mismatch`.
  - **Cosa non cambia:** ricerca dei confini, punti di conferma, prove oltre i confini, video, copertura e controllo del finale. Un confine dato dentro quello misurato restringe come prima.
  - **Analisi:** cambia; la voce in `ANALYSIS_CHANGES` (§15) rende superati i report con i titoli riconosciuti, senza `measurement.creditsCheck` e con il materiale in comune che finisce più di 2 s prima della fine del film: le coppie si rianalizzano. La voce della taratura 10 non rende superato niente: i due valori servono solo alle immagini.

- **0.46:** `--expect-scope inputs`, il merge che confronta solo gli ingressi (TehMaat/dyadrr#89).
  - **Visto:** Wayfinderr salva i segni a mano sulla coppia senza rianalizzarla a ogni segno, e li verifica il merge, che analizza comunque di nuovo (TehMaat/wayfinderr#175). Con `--expect` e segni diversi da quelli confermati il merge si fermava con `INPUT_CHANGED`; senza `--expect` si perdeva il controllo che i file siano ancora quelli analizzati, che Wayfinderr ha rifatto da sé.
  - **Ora:** con `--expect-scope inputs` il merge confronta solo le impronte degli ingressi; segni, ruoli, S e piano vengono dalla sua analisi (§10). Il default `all` è il confronto di prima. Il report scrive lo scope in `arguments.expectScope` e in `expect.scope` (§11); il runner accetta la chiave `expect-scope` (§14.1).
  - **Perimetro:** approvato dal maintainer in TehMaat/dyadrr#89.
  - **Cosa non cambia:** l'analisi, la decisione, le scelte, la taratura, il confronto con `all`.
  - **Analisi:** non cambia; nessuna voce in `ANALYSIS_CHANGES` (§15).

- **0.47:** le spiegazioni dei rifiuti e degli avvisi, con un consiglio, e il riepilogo delle coppie idonee (TehMaat/dyadrr#91).
  - **Visto:** un rifiuto diceva «3 checkpoint(s) match at another offset… a single jump of −60000 ms (1440 frames) between 3730000 and 3870000 ms». Per capire che l'italiano ha un minuto di film in più a metà del secondo tempo il maintainer ha dovuto chiederlo.
  - **Ora:** ogni rifiuto e ogni avviso ha `explanation` (`kind`, `text`, `facts`, `advice`); le coppie idonee hanno `summary`; la riga finale della riga di comando li stampa sotto la decisione (§11.3, §12.1).
  - **Taratura:** versione 11, con `lipSyncUnnoticedMs` (40 ms), `lipSyncNoticedMs` (90 ms) e `sceneJumpMs` (1 s). Cambiano solo le parole: per `dyadrr-pairs` la taratura 11 non rende superato niente.
  - **Perimetro:** approvato dal maintainer in TehMaat/dyadrr#91: la spiegazione nasce in Dyadrr e Wayfinderr la mostra nelle due lingue; tutti i rifiuti e gli avvisi in un solo giro, con il riepilogo; soglie 40 e 90 ms, uguali nei due versi; un consiglio solo dove esiste un'azione; gli errori restano come sono. Scelta fatta qui: la soglia di 1 s tra una scena e uno scivolamento, nella taratura come le altre.
  - **Cosa non cambia:** misure, decisione, codici, messaggi, piano, merge. Il formato del report resta 1: i campi sono nuovi.
  - **Analisi:** non cambia; nessuna voce in `ANALYSIS_CHANGES` (§15).

- **0.48:** una finestra valida del video solo nei tratti che bloccano, e il consiglio sul video secondo il controllo (TehMaat/dyadrr#93, TehMaat/dyadrr#94).
  - **Visto:** Bussola Muta (fase 2, UHD contro BD 1080p con l'italiano), con `--video-check merge`: il video è costante a −1001 ms (24 fotogrammi) in 8 finestre valide su 8, dal minuto 7 all'82; i due mix inglesi se ne scostano a tratti, da −22 a +32 ms, tutti entro la fascia e sotto `lipSyncUnnoticedMs`. La coppia è rifiutata con `CHECKPOINT_CONTRADICTION`: l'ultimo tratto dell'audio è un punto solo a 88:20, spostato sotto il fotogramma rispetto all'ancora, e le sue due finestre cadono nei titoli di coda, senza nessun taglio nei due file; un tratto senza finestra valida rendeva il video `insufficient`. Il consiglio era «Try --video-check merge», con `merge` già acceso. Con `--credits-start` a 86:50 il report non cambia: i titoli si misurano dopo i punti di conferma e il video.
  - **Ora:** un tratto blocca se ha un punto contraddittorio o senza corrispondenza; `constant` vuole una finestra valida solo nei tratti che bloccano (§4.10). Il consiglio dove il video potrebbe decidere dipende dal controllo: `try-video-check-merge`, `look-for-other-edition`, il nuovo `common-end-before-credits` o nessuno (§12.1). Nel report `blocking` di ogni tratto (§11).
  - **Perimetro:** approvato dal maintainer in TehMaat/dyadrr#93 e TehMaat/dyadrr#94. Domanda di #93: la regola «ogni tratto ha una finestra valida» si allenta solo per i tratti che l'audio conferma già; le finestre non si riprovano più in là (la riprova resta una, come dalla 0.40): un tratto che blocca senza tagli resta `insufficient`, e il consiglio lo dice se è l'ultimo. Scelte fatte qui: i tratti che non bloccano si leggono lo stesso (una finestra valida lì conta, e un video che cambia lì si vede); nessun consiglio sul video per le ancore e per `too-few-checkpoints`, dove il video non si legge mai.
  - **Cosa non cambia:** quando si legge il video, le finestre lette, l'accoppiamento dei tagli, il buco massimo, la fascia, la taratura; senza `--video-check` tutto è come prima.
  - **Analisi:** cambia con il video letto e `insufficient`; la voce in `ANALYSIS_CHANGES` (§15) rende superati quei report.

- **0.49:** il punto di sincronizzazione TrueHD anche a metà di un blocco con più fotogrammi (TehMaat/dyadrr#97).
  - **Visto:** Cenere di Marzo (fase 2, remux 1080p con l'italiano TrueHD, fatto da un altro programma), con S < 0: il merge si ferma con `INPUT_UNREADABLE`, «no sync point within 1000 ms after the cut». Tra 5,1 e 7,1 s del donatore ffprobe legge 2484 pacchetti TrueHD, circa 1200 al secondo, con 20 punti di sincronizzazione, uno ogni 100 ms circa; solo 2 hanno un tempo (5088 e 6080 ms), gli altri 18 no. Il file mette più fotogrammi in un blocco (lacing), senza durata: ffmpeg dà il tempo solo al primo fotogramma del blocco, e la lettura scartava gli altri.
  - **Ora:** i fotogrammi senza tempo di una traccia TrueHD prendono il tempo del primo del blocco più un'unità per ogni fotogramma prima; quelli prima del primo con un tempo, e quelli degli altri codec, si scartano come prima (§6.5). mkvmerge, che legge il file per l'intermedio, dà a quei fotogrammi lo stesso tempo: nelle prove su un donatore riscritto a gruppi di 7 il primo blocco TrueHD del file finale è il punto trovato, entro il millisecondo, anche quando il punto è il secondo fotogramma del blocco e il taglio al millisecondo di `--sync` cade sul fotogramma prima (mkvmerge lo scarta).
  - **Perimetro:** approvato dal maintainer in TehMaat/dyadrr#97. Scelta fatta qui: la durata di un fotogramma dalla frequenza della traccia, non dalla distanza tra due blocchi, perché è quella che usa mkvmerge.
  - **Cosa non cambia:** la ricerca entro 1 s, la firma, il primo punto letto che non conta, le due passate di `--sync`, il taglio finale, le verifiche, la taratura.
  - **Analisi:** non cambia; nessuna voce in `ANALYSIS_CHANGES` (§15).
- **0.50:** le tracce del merge scelte una per una (TehMaat/dyadrr#101).
  - **Prima:** dal donatore si prendevano solo le tracce italiane, tutte o la principale, e dal riferimento si toglievano solo i PGS italiani. Chi voleva anche l'audio originale del donatore, o un file finale con meno tracce, doveva rifare il file a mano dopo il merge.
  - **Ora:** `--donor-tracks` e `--reference-tracks`, solo nel merge, dicono l'elenco completo delle tracce audio e dei sottotitoli dei due file (§8.1). Il piano resta quello dell'italiano scelto; le altre tracce del donatore vanno allo stesso S e agli stessi tagli, mai predefinite, in coda al loro tipo. `--expect` accetta l'elenco (§10), il runner ha le chiavi `donor-tracks` e `reference-tracks` (§14.1), il report scrive l'elenco in `arguments` e le tracce in `plan.selection` (§11). Il formato resta 1: sono campi nuovi.
  - **Perimetro:** approvato dal maintainer in TehMaat/dyadrr#101. Scelte fatte qui: l'audio in più dopo quello del riferimento, non dopo l'italiano, perché le tracce di sempre non si spostino; il valore prudente con origine `default` solo per una scelta che il piano senza elenco non chiede.
  - **Cosa non cambia:** i ruoli, il video, la misura, la taratura, e ogni merge senza le due opzioni.
  - **Analisi:** non cambia; nessuna voce in `ANALYSIS_CHANGES` (§15).
- **0.51:** studio del Dolby Vision senza ricodifica (TehMaat/dyadrr#99), in un documento a sé: [STUDIO-DOLBY-VISION.md](STUDIO-DOLBY-VISION.md).
  - **Premessa nuova, P8** (§2.1): del video si possono cambiare solo i metadati dinamici, mai le slice. P1 non cambia.
  - **Provato su file sintetici:** da P7 a 8.1 e l'ibrido da due file, con slice e tempi identici; lo spostamento in fotogrammi si trova dai cambi di scena scritti nella RPU, senza audio.
  - **Manca:** le prove su file veri, che lancia il maintainer con `scripts/dovi-prove.mjs`. Decidono le soglie e se l'ibrido con un disco è affidabile.
  - **Cosa non cambia:** il codice, il metodo, la taratura e i report di oggi.
- **0.52:** il Dolby Vision di un WEB-DL nel video HDR10 o HDR10+ di un altro dello stesso servizio (TehMaat/dyadrr#103, dalla 0.42.0): comando `dovi`. Metodo e limiti in [STUDIO-DOLBY-VISION.md](STUDIO-DOLBY-VISION.md) (§8).
  - **P8 ora vale nel codice**, solo per questo comando: nel merge il video resta identico, Dolby Vision compreso.
  - **Perimetro:** approvato dal maintainer in TehMaat/dyadrr#103. Solo due file, il secondo in P5 o P8; le tracce che ha solo il secondo restano fuori, con un avviso. P7, passaggio unico con l'audio italiano e HDR10+ dal secondo file vengono dopo.
  - **Taratura:** versione 12, valori `dovi…` tutti provvisori (una sola coppia vera). Il master diverso è un avviso, non un rifiuto.
  - **Report:** campo nuovo `dovi`, fasi `rpu`, `align`, `extract` e `inject`; il formato resta 1.
  - **Immagine:** dovi_tool 2.3.4, dal suo rilascio con l'impronta controllata (§14.2).
  - **Cosa non cambia:** analyze, merge e i loro report. Nessuna voce in `ANALYSIS_CHANGES` (§15).
- **0.53:** l'HDR10+ si riconosce (TehMaat/dyadrr#104, dalla 0.42.1). La regola di §3.2 non cambia, ma finora non poteva scattare: a ffprobe si chiedevano i side data del primo fotogramma in un modo che li dà vuoti, e un HDR10+ risultava HDR10.
  - **Effetto sulla decisione**, a parità di risoluzione: un donatore HDR10+ con un riferimento HDR10 ora è `DONOR_BETTER_VIDEO`; un riferimento HDR10+ con un donatore Dolby Vision ora è alla pari, e non si rifiuta più.
  - **Verifiche dopo il merge** (§9.5): dei metadati del primo fotogramma ora si confrontano i valori, prima solo quanti erano.
  - **Analisi:** voce in `ANALYSIS_CHANGES` (§15). Sono superati solo i report in cui un HDR10 letto come HDR10+ cambierebbe il controllo del video.
- **0.54:** un file scritto da ffmpeg non finisce più in `VERIFY_FAILED` (TehMaat/dyadrr#107, dalla 0.42.2). Trovato con `dovi` sulla prima coppia vera: il video era identico, ma non due dati del contenitore.
  - **Monitor di mastering:** ffmpeg lo scrive in doppia precisione, mkvmerge lo riscrive in singola. Le verifiche confrontano quei valori come numeri, entro una parte su un milione; tutto il resto deve restare identico.
  - **Ordine dei campi:** mkvmerge non copia `FlagInterlaced`. Se il video lo dichiarava e il file finale non lo dichiara più, si rimette con mkvpropedit, sia in `merge` sia in `dovi`.
  - **Cosa non cambia:** l'analisi, la taratura e i report.
- **0.55:** la verifica della durata (§9.5) ammette un fotogramma del video oltre al millisecondo di arrotondamento (TehMaat/dyadrr#109, dalla 0.42.3).
  - **Visto:** su un UHD con il TrueHD giapponese tenuto e l'AC-3 scartato, un file buono finiva in `VERIFY_FAILED` dopo 4 ore di merge, per 0,292 ms. Il video finisce a 7486479 ms esatti, ma l'inizio dell'ultimo fotogramma, scritto al millisecondo, dà 7486478,708; mkvmerge dichiara 7486480. Due arrotondamenti opposti superano 1 ms. L'AC-3, che finisce 17 ms dopo il video, di solito lo nasconde.
  - **Perché un fotogramma:** è il margine che la verifica del video ammette già sulla fine della traccia, e `dovi` sulla durata. Un file tronco lo scoprono il numero di pacchetti di ogni traccia del riferimento e la fine di ogni traccia italiana.
  - **Cosa non cambia:** l'analisi, la taratura e il formato del report; `minMs` e `maxMs` della verifica sono più larghi.
- **0.56:** `dovi` dice a che punto è anche mentre legge il Dolby Vision (fase `rpu`, TehMaat/dyadrr#111, dalla 0.43.0). Sono due letture intere, una per file, e ognuna pesa quanto il suo file: la percentuale viene da mkvextract con `--gui-mode`. Non cambiano i controlli, la taratura e il report.
- **0.57:** una sola cartella montata come `/data` (§14.1, TehMaat/dyadrr#117, per TehMaat/wayfinderr#284).
  - **Perché:** tra mount separati spostare un file vuol dire copiarlo; con una radice sola è una rinomina, e i nomi delle cartelle li sceglie Wayfinderr nelle sue impostazioni.
  - **Perché una variabile:** riconoscere da soli la disposizione non è sicuro, il runner può partire prima che Wayfinderr crei la sua cartella. Così un'immagine nuova va anche con il Compose vecchio.
  - **Cosa cambia in cambio:** i download e i film in seeding non sono più protetti da un mount in sola lettura. Dyadrr non sovrascrive mai un file e cancella gli ingressi solo con `inputs=delete`, che Wayfinderr non usa.
- **0.58:** Dyadrr su Windows senza Docker (§14.1, TehMaat/dyadrr#96, dalla 0.45.0), per l'installatore di Wayfinderr (TehMaat/wayfinderr#199).
  - **Cosa cambia:** lo stop con un messaggio invece del segnale, `--folder`, e in `dovi` una named pipe al posto della FIFO.
  - **ffmpeg:** resta la 6.1, quella su cui è provato il metodo; su Windows la 6.1.1. Con la 8.0 il video HDR10 dei test si legge SDR.
  - **CI:** la suite gira anche su Windows, con i programmi veri.
  - **Cosa non cambia:** il metodo, la taratura, i job, i report e tutto quello che succede su Linux.
