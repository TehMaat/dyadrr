# Dolby Vision senza ricodifica: studio

Stato: bozza 0.2, dicembre 2026 (TehMaat/dyadrr#99). **Nel codice dalla 0.42.0 l'unione di due WEB-DL dello stesso servizio** (`dyadrr dovi`, TehMaat/dyadrr#103), provata su una coppia vera. Il resto è previsto: mancano le prove su altri file veri (§9), che decidono anche le soglie.

È una parte dello [studio di fattibilità](STUDIO-DI-FATTIBILITA.md) (qui «studio principale»), in un documento a sé perché lavora sul video e non sull'audio. I nomi di file sono inventati.

---

## 0. Esito in breve

**Si può fare senza toccare un bit dell'immagine.** Sulla coppia sintetica la catena completa dà un file riconosciuto come profilo 8.1, con le slice del video, i tempi dei fotogrammi e tutto il resto del flusso identici all'originale; la RPU riletta dal file finale è identica a quella preparata.

| Caso | Che cos'è | Esito |
|---|---|---|
| **P7 → 8.1** | Un file: si toglie il livello di miglioramento e si converte la RPU | Provato su un campione. Semplice, senza allineamento |
| **Ibrido** (casi 1 e 3 della issue) | Due file: il Dolby Vision (P5, P7 o P8) di uno nel video HDR10/HDR10+ dell'altro | Provato su coppie sintetiche con logo, coda e bande diverse, e su un episodio vero dello stesso servizio (§12). **Nel codice** (§8). Con un disco è da provare |

**Le tre cose imparate:**
1. **L'allineamento si trova senza audio.** I cambi di scena sono scritti nella RPU: basta farli combaciare con i tagli del video da tenere. Dà lo spostamento in fotogrammi esatti, e trova anche un solo fotogramma perso a metà film.
2. **`dovi_tool` non si ferma quando i fotogrammi non tornano.** Avvisa soltanto, poi allunga o taglia la RPU: il conto lo deve fare Dyadrr.
3. **Il video grezzo perde tempi, nome, lingua e ritaglio.** Vanno presi dal file originale e rimessi.

**Quello che le prove sintetiche non dicono**, e che va visto su file veri:
- se la luminosità scritta nella RPU (L1) permette di riconoscere un **master diverso** (§5.3);
- il risultato su un lettore;
- i tempi su un UHD intero.

---

## 1. Premesse

Quelle dello studio principale (§2.1) valgono tutte. Se ne aggiunge una:

> **P8.** Del video si possono aggiungere, sostituire o togliere **solo i metadati dinamici**: la RPU e il livello di miglioramento del Dolby Vision (NAL 62 e 63) e i messaggi HDR10+. Le slice del livello base restano identiche bit per bit, con gli stessi tempi, e una verifica bloccante lo controlla. Vale solo quando la funzione è accesa; spenta, il video resta identico come oggi.

- **P1** (mai ricodificare) non cambia: il livello base non si decodifica mai per scriverlo, solo per l'analisi.
- **P2, P3** valgono sui fotogrammi: differenze solo all'inizio e alla fine.
- **P5** vale per la velocità del film. Si lavora per numero di fotogramma, quindi due file con 23,976 e 24 dichiarati e gli stessi fotogrammi si allineano lo stesso; un 25 con fotogrammi diversi no.

### Decisioni già prese (22/12/2026, TehMaat/dyadrr#99)

- Dentro Dyadrr, **spento per default**, su tutti e tre i casi della issue.
- Per l'8.1 basta una destinazione HDR10. L'HDR10+ del WEB-DL si porta quando il video da tenere non ce l'ha.
- **MEL** si converte; un **FEL** resta P7 finché il maintainer non lo conferma per quel film.
- RPU povera (solo L1): si unisce, con un avviso.
- Audio italiano e Dolby Vision dallo stesso WEB-DL: **un passaggio solo**.
- I file di partenza li gestisce Wayfinderr (TehMaat/wayfinderr#238). Per il P7 originale si sceglie film per film se tenerlo.

---

## 2. I termini

| Termine | Significato |
|---|---|
| Livello base | L'immagine vera e propria. In P7 e P8.1 è HDR10, e si vede bene anche senza Dolby Vision; in P5 no: senza RPU i colori sono sbagliati |
| RPU | I metadati del Dolby Vision, uno per fotogramma |
| Livello di miglioramento | Il secondo flusso video del P7. **MEL**: vuoto, si toglie senza perdere niente. **FEL**: contiene immagine vera, e toglierlo la perde |
| L1 | Luminosità minima, media e massima di ogni scena |
| L2, L8 | Le correzioni del colorista per i diversi televisori. Se mancano la RPU è «povera» |
| L5 | Le bande nere, in pixel |
| L6 | I valori statici dell'HDR10, ripetuti nella RPU |
| Video da tenere, file con il Dolby Vision | I due ingressi dell'ibrido |

---

## 3. Metodo: P7 → 8.1

1. **Controllo.** Profilo 7 secondo ffprobe; `dovi_tool info --summary` sulla RPU dice `7 (MEL)` o `7 (FEL)`. FEL senza conferma: rifiuto.
2. **Conversione in un passaggio.** `mkvextract` scrive in una FIFO, `dovi_tool -m 2 convert --discard` la legge e scrive il video nuovo. Un solo temporaneo.
3. **Remux** (§6) e **verifiche** (§7).

- **Perché non ffmpeg nella pipe:** `hevc_mp4toannexb` ripete VPS, SPS e PPS prima di ogni fotogramma chiave (4 invece di 2 nel campione). È innocuo, ma non è «solo il Dolby Vision». Con mkvextract tutto il resto del flusso è identico, se l'originale le ripete già. Se le ha solo nel contenitore, anche mkvextract le ripete a ogni fotogramma chiave: cambia quante volte ci sono, non i valori (§7).
- **Perché non l'MKV diretto in `convert`:** lo stesso `dovi_tool` lo dichiara sperimentale, e il risultato è diverso da quello della pipe.

---

## 4. Metodo: l'ibrido

1. **Controllo degli ingressi.** Il video da tenere deve avere un livello base **HDR10** (PQ): un P5, un HLG e un SDR si rifiutano. L'altro deve avere una RPU. Dyadrr lo controlla anche quando Wayfinderr dice già quale file è quale.
2. **RPU in 8.1.** Estratta dalla pipe, con `-m 3` se è P5 e `-m 2` se è P7 o P8.
3. **Allineamento** (§5): spostamento in fotogrammi, uguale in tutte le finestre.
4. **RPU lunga quanto il video:**
   - le voci in più, prima e dopo, si tolgono (`remove`);
   - i fotogrammi del video che la RPU non copre (loghi, coda) ricevono una RPU **propria**, con la luminosità misurata su quei fotogrammi, e i pezzi si uniscono in ordine;
   - L5 dalle bande misurate nel video da tenere; L6 dai valori statici del video da tenere.
5. **HDR10+**, se si porta: `hdr10plus_tool` con le stesse righe tolte e aggiunte, **prima** della RPU, che resta così l'ultimo NAL del fotogramma.
6. **Iniezione**, con `--no-add-aud`: altrimenti `dovi_tool` aggiunge un NAL a ogni fotogramma.
7. **Remux** (§6) e **verifiche** (§7).

**Perché non duplicare la prima e l'ultima voce**, come si fa di solito a mano: la prima voce del film è un cambio di scena, e duplicandola ogni fotogramma del logo diventa una scena (73 scene invece di 38 nella prova). L'opzione `scene_cuts` non lo corregge, perché `dovi_tool` duplica per ultimo. In più il logo avrebbe la luminosità della prima scena del film.

### 4.1 Audio italiano e Dolby Vision insieme

Quando il WEB-DL porta tutti e due, il merge resta uno: gli intermedi dell'audio e il video con la RPU entrano nello stesso mkvmerge finale (studio principale §6.2), al posto del video del riferimento. Un solo file finale, una sola serie di verifiche.

Lo spostamento dell'audio (S) serve da **controllo incrociato**: i fotogrammi trovati sui cambi di scena devono corrispondere a S entro un fotogramma. Se non tornano, l'audio si unisce e il Dolby Vision no.

### 4.2 Le serie

Due versioni dello stesso episodio dallo stesso servizio (TehMaat/wayfinderr#238) sono il caso più facile. Restano gli stessi controlli: riassunto, sigla o anteprima diversi sono fotogrammi in più all'inizio o alla fine; se la differenza è in mezzo (una sigla diversa dopo il prologo) lo spostamento cambia e l'episodio si rifiuta. Un episodio è un lavoro: il runner li fa in fila, senza cambiare protocollo.

---

## 5. Allineamento e stesso master

### 5.1 Lo spostamento

- Si decodificano, solo per l'analisi, alcune finestre del video da tenere (nello script 8 da 60 s) e se ne trovano i tagli di scena con la stessa soglia del controllo del video (0,12; studio principale §4.10).
- I tagli si confrontano con gli inizi di scena della RPU, provando ogni spostamento entro ±300 s. Vale quello con più tagli combacianti.
- Una finestra è **valida** se combaciano almeno 3 tagli e almeno il doppio del secondo spostamento migliore (valori provvisori).
- Lo spostamento deve essere **identico, al fotogramma**, in tutte le finestre valide.

Provato sulla coppia sintetica:

| Prova | Risultato |
|---|---|
| Stesso film, 37 fotogrammi di logo e 50 di coda in più | +37 in tutte le finestre, tutti i tagli combacianti (8/8, 5/5, 5/5, 9/9) |
| RPU spostata di 1, 2 o 5 fotogrammi | 0 cambi di scena su 37 cadono su un taglio, contro 34 allo spostamento giusto |
| Il file con il Dolby Vision ha logo e coda, il video no | −37, voci tolte prima e dopo |
| Un fotogramma perso a metà del WEB-DL | +37 prima, +38 dopo: rifiutato |
| Un altro film | Nessuna finestra valida: rifiutato |
| Tempi del contenitore irregolari e inizio a 500 ms | +37, tempi del file finale identici |

### 5.2 Le bande nere

Si misurano con `cropdetect` nelle stesse finestre; vale l'immagine più grande. Se le misure cambiano da finestra a finestra (formati IMAX) un valore solo di L5 non basta: per ora avviso, da decidere sulle prove. Se la **forma** dell'immagine è diversa tra i due file (open matte), la RPU descrive un'altra inquadratura: rifiuto.

### 5.3 Lo stesso master

Un master diverso è il rischio peggiore: il file si apre bene e ha la luminosità sbagliata. Il controllo proposto confronta, scena per scena, la media di L1 con quella misurata sul video (il massimo tra R, G e B di ogni punto, dentro l'immagine, sulla scala PQ da 0 a 4095).

| Prova | Scarto mediano | Dispersione | Correlazione |
|---|---|---|---|
| Stesso master | 0 | 1 | 0,982 |
| Toni medi schiariti (gamma 0,7) | 352 | 141 | 0,971 |

- **La correlazione da sola non basta**: resta alta anche con il master diverso. Contano lo scarto e la dispersione.
- **È una prova a metà.** L'L1 della coppia sintetica è stato scritto con la stessa formula che poi lo controlla: dimostra che il confronto vede una gradazione diversa, non che l'L1 di un film vero coincida con la misura. Lo dicono i casi 3–8 di §9, e solo dopo si fissano le soglie. Fino ad allora è un numero nel report, non un rifiuto.
- Altri segnali, solo come avviso: MaxCLL o display di mastering diversi tra i due file.

---

## 6. Il remux

Il video grezzo non ha contenitore: quello che ci stava scritto si rimette dal file originale.

| Cosa | Come |
|---|---|
| Tempi dei fotogrammi | `mkvextract timestamps_v2` → `mkvmerge --timestamps`. L'ultima riga è la **fine** dell'ultimo fotogramma, non un fotogramma in più |
| Durata dichiarata di un fotogramma | `mkvpropedit --set default-duration`. Con `--timestamps` mkvmerge la ricava dai tempi arrotondati al millisecondo, e un 23,976 diventa 23,810 anche passando `--default-duration` |
| Video progressivo o interlacciato | `mkvpropedit --set interlaced`, se il primo file lo dichiarava: mkvmerge non lo copia (TehMaat/dyadrr#107) |
| Nome, lingua, flag, ritaglio | Opzioni esplicite, come per le altre tracce (studio principale §6.2) |
| Valori HDR10 del contenitore | Opzioni esplicite, se l'originale li ha: nella prova andavano persi |
| Configurazione Dolby Vision | La scrive mkvmerge leggendo la RPU: profilo 8, compatibilità 1 |
| Audio, sottotitoli, capitoli, allegati | Dall'originale, come oggi |

---

## 7. Verifiche dopo il merge

Tutte bloccanti, in aggiunta a quelle dello studio principale (§9.5). La verifica `video` di oggi, che vuole lo stesso Dolby Vision del riferimento, cambia solo per questi lavori.

1. **Slice e tempi.** L'impronta di ogni fotogramma con le sole slice, e il suo tempo, uguali nell'originale e nel finale. Si fa con ffmpeg (`filter_units=remove_types=32-63`, `framemd5`), senza decodificare. Un solo bit cambiato si vede.
2. **Tutto il resto del flusso**, tranne NAL 32–35, 62 e 63: identico, a meno che si sia aggiunto l'HDR10+. VPS, SPS e PPS (NAL 32–34) si confrontano a parte e senza doppioni, contando anche quelli del contenitore: gli stessi valori, anche se ripetuti un numero diverso di volte.
3. **RPU.** Riletta dal file finale, identica a quella preparata (ibrido); una per fotogramma.
4. **Configurazione.** Profilo 8.1, nessun livello di miglioramento.
5. **HDR10+**, se portato: un messaggio per fotogramma.

---

## 8. Come entra in Dyadrr

**Fatto (0.42.0, TehMaat/dyadrr#103):** l'ibrido con un file in P5 o P8, come comando a sé. Le parti «previste» si confermano con le loro issue.

| Riga di comando | Uso | Stato |
|---|---|---|
| `dyadrr dovi <video.mkv> <dv.mkv> --output <file>` | Ibrido | fatto |
| `dyadrr dovi <film.mkv>` | P7 → 8.1 | previsto |
| `dyadrr merge … --dovi off\|merge` | Audio italiano e Dolby Vision insieme (predefinito `off`) | previsto |
| `--fel refuse\|convert` | Il FEL si converte solo se confermato (predefinito `refuse`) | previsto |

Nel protocollo dei job è `command=dovi`; il resto non cambia (studio principale §14.1). Chi lo usa: [CLI](it/cli.md#dolby-vision-da-un-altro-file).

**Dove il codice si scosta dallo script di prova:**
- **Spostamento cercato entro ±180 s** (`maxOffsetMs`), non ±300. Poi conta la differenza agli estremi, al massimo 30 s: oltre, il montaggio può essere un altro.
- **Almeno 4 finestre valide su 8**: con una sola, un fotogramma perso altrove non si vedrebbe.
- **L5 del secondo file resta com'è** se descrive già l'immagine del video da tenere: è più preciso della misura e segue i cambi di formato. Altrimenti vale l'immagine più grande misurata, con l'avviso `DOVI_BARS_VARY` se cambia.
- **Se L5 non dichiara bande**, si misurano anche nel secondo file: molte RPU non le dichiarano. Se sono le stesse del video da tenere va bene, altrimenti è un rifiuto.
- **Il numero di fotogrammi si confronta prima dell'iniezione**, e un avviso di `dovi_tool` su lunghezze diverse è un errore (§0, punto 2).

**Codici.**

| Codice | Tipo | Quando | Stato |
|---|---|---|---|
| `DOVI_BASE_NOT_HDR10` | rifiuto | Il video da tenere non è HEVC in HDR10 o HDR10+ | fatto |
| `DOVI_MISSING` | rifiuto | Il secondo file non ha Dolby Vision, o non in P5 o P8 | fatto |
| `DOVI_NOT_ALIGNED` | rifiuto | Troppo poche finestre valide: montaggi diversi | fatto |
| `DOVI_FRAMES_DIFFER` | rifiuto | Lo spostamento cambia lungo il film, o troppa differenza agli estremi | fatto |
| `DOVI_FRAMING_DIFFERS` | rifiuto | Risoluzioni o inquadrature diverse | fatto |
| `DOVI_MASTER_DIFFERS` | avviso; rifiuto solo dopo la taratura | L1 lontano dall'immagine | fatto, provvisorio |
| `DOVI_POOR_RPU` | avviso | Solo L1, senza L2 né L8 | fatto |
| `DOVI_BARS_VARY` | avviso | Bande diverse lungo il film, non dichiarate | fatto |
| `DOVI_TRACKS_LEFT_OUT` | avviso | Audio o sottotitoli che ha solo il secondo file | fatto |
| `DOVI_FEL` | rifiuto | P7 FEL senza conferma | previsto |

**Report.** Il campo `dovi`: profilo, versione e livelli del secondo file, fotogrammi, spostamento e finestre, fotogrammi aggiunti e tolti, bande, confronto L1, tracce lasciate fuori, spazio, comandi e verifiche ([Report](it/report.md#campi)).

**Immagine.** `dovi_tool` 2.3.4, licenza MIT: il binario statico del rilascio per amd64 e arm64, a versione fissata e con l'impronta in `scripts/install-dovi-tool.sh`. `hdr10plus_tool` 1.7.2 servirà solo per portare l'HDR10+ da un file all'altro (previsto). `analyze` e `merge` non cercano `dovi_tool`, così chi li usa da sorgente non deve installarlo.

**Spazio.** Sul disco di lavoro, al massimo, con V la dimensione del video e F quella del file:

| Lavoro | Massimo occupato |
|---|---|
| P7 → 8.1 | V + F |
| Ibrido | il maggiore tra 2V e V + F (l'iniezione vuole un file, non una pipe) |

Per un film da 60 GB sono circa 120 GB, più i due ingressi.

**Tempi.** Misurati su un flusso da 2,9 GB, 4 CPU, disco veloce:

| Passo | Secondi per GB |
|---|---|
| Estrazione del video | 1,4 |
| Iniezione della RPU | 4,8 |
| Conversione da P7, in pipe | 3,4 |
| Remux | 4,0 |

Circa 10 s per GB per l'ibrido e 7 per il P7, più verifiche e finestre: su 60 GB una decina di minuti di calcolo. Su dischi meccanici o di rete comanda il disco: l'ibrido scrive il film tre volte e lo rilegge di più.

---

## 9. Prove su file veri (fase 0)

Le lancia il maintainer con `scripts/dovi-prove.mjs`: fa tutta la catena di §3–§7, non tocca gli ingressi e scrive un resoconto senza nomi né percorsi, da incollare in TehMaat/dyadrr#99.

### 9.1 Preparazione

Servono Docker e spazio libero per due volte il film. In una cartella nuova, da un terminale Linux o WSL2:

```bash
mkdir -p prove-dv/bin prove-dv/film && cd prove-dv
```

```bash
curl -fsSL https://github.com/quietvoid/dovi_tool/releases/download/2.3.4/dovi_tool-2.3.4-x86_64-unknown-linux-musl.tar.gz | tar -xz -C bin
```

```bash
curl -fsSL https://github.com/quietvoid/hdr10plus_tool/releases/download/1.7.2/hdr10plus_tool-1.7.2-x86_64-unknown-linux-musl.tar.gz | tar -xz -C bin
```

```bash
curl -fsSLO https://raw.githubusercontent.com/TehMaat/dyadrr/main/scripts/dovi-prove.mjs
```

Poi si copiano (o si collegano con un hard link) i film in `film/`, e si apre una shell nell'immagine di Dyadrr, che ha già ffmpeg e mkvtoolnix alle versioni giuste:

```bash
docker run --rm -it -v "$PWD:/prove" -w /prove -e PATH=/prove/bin:/usr/local/bin:/usr/bin:/bin ghcr.io/tehmaat/dyadrr:latest sh
```

### 9.2 I casi

Nella shell del container, cambiando i nomi dei file. Per i casi 1, 2 e 3 servono anche il file finale e un lettore.

| # | Caso | Comando |
|---|---|---|
| 1 | P7 MEL | `node dovi-prove.mjs p7 film/a.mkv --nome mel` |
| 2 | P7 FEL | `node dovi-prove.mjs p7 film/b.mkv --nome fel` |
| 3 | P5 + HDR10, stesso servizio (film o episodio) | `node dovi-prove.mjs ibrido film/hdr.mkv film/dv.mkv --nome stesso-servizio` |
| 4 | P5 + HDR10+, stesso servizio | come il 3, `--nome hdr10plus` |
| 5 | P5 WEB-DL + disco HDR10 | come il 3, `--nome disco` |
| 6 | P8 WEB-DL + disco HDR10+ | come il 3, `--nome p8` |
| 7 | Bande o logo diversi | come il 3, `--nome bande` |
| 8 | Master diverso, da rifiutare | come il 3, più `--solo-misura`, `--nome altro-master` |

Con `--solo-misura` lo script si ferma prima di scrivere il video: bastano pochi minuti e quasi niente spazio. È il modo più rapido per raccogliere molte coppie per §5.3.

**Il minimo per decidere:** 1, 3, 5 e 8. Gli altri si aggiungono quando capita il film giusto.

### 9.3 Che cosa guardare sul lettore

- Il televisore segnala **Dolby Vision** e non HDR10.
- Nessun salto di luminosità ai cambi di scena, all'inizio e alla fine del film.
- La stessa scena scura e la stessa scena chiara, confrontate con il WEB-DL originale: luminosità simile.
- Per il FEL, la stessa scena sul P7 originale, se un lettore lo legge.

---

## 10. Rischi

| Rischio | Effetto | Cosa si fa |
|---|---|---|
| Master diverso | File valido con luminosità sbagliata | Confronto L1 (§5.3), non ancora provato su film veri. Finché non lo è, l'ibrido con un disco va guardato a mano |
| Cambi di scena della RPU non affidabili (una RPU automatica può averne pochi o nessuno) | Nessuna finestra valida | Rifiuto; S dell'audio può dare lo spostamento, ma senza un controllo al fotogramma |
| Fotogramma perso tra due finestre e recuperato prima della successiva | Un tratto breve sfasato, non visto | Limite accettato: la finestra dopo torna giusta |
| FEL | Si perde immagine vera | Conferma film per film |
| Spazio | 120 GB per un UHD grande | Controllo prima di cominciare, come oggi (§13 dello studio principale) |
| mkvtoolnix 82 nelle prove, 92 nell'immagine | Comportamenti diversi | Le prove di §9 girano nell'immagine |
| Lettori | L5 e 8.1 letti ognuno a modo suo | Prova su più di un lettore |

---

## 11. Piano

1. **Fase 0:** le prove di §9. Danno le soglie di §5 e dicono se l'ibrido con un disco è affidabile.
2. **P7 → 8.1:** comando, job, codici, report, `dovi_tool` nell'immagine. Un solo file, nessuna soglia: si può fare per primo.
3. **Ibrido:** allineamento, bande, L1: fatto per due WEB-DL (0.42.0, TehMaat/dyadrr#103), prima del punto 2 perché aveva già una prova su file veri. Mancano l'HDR10+ da un file all'altro e le soglie per un disco.
4. **Passaggio unico** con l'audio italiano.
5. **Wayfinderr:** TehMaat/wayfinderr#238 per le coppie, e una issue nuova per il P7 dei dischi.

Le issue degli altri punti si aprono con i risultati della fase 0.

---

## 12. Evidenze sperimentali

22 dicembre 2026: `dovi_tool` 2.3.4, `hdr10plus_tool` 1.7.2, mkvtoolnix 82.0, ffmpeg 6.1.1.

- **Coppia sintetica:** 36 scene, 1360 fotogrammi. Il «disco» è 960×540 HDR10 con bande di 66 pixel, 37 fotogrammi di logo e 50 di coda; il «WEB-DL» è 960×408 con una RPU P5 generata. Le due codifiche sono diverse.
- **P7:** un flusso di prova di `dovi_tool` con livello di miglioramento e RPU MEL (259 fotogrammi, 256×144). Per il FEL è provato solo il riconoscimento e la conversione della RPU, non di un video.
- **Rifiuti provati:** P5 come destinazione, file senza Dolby Vision, altro film, fotogramma perso a metà.
- **`inject-rpu` con numeri diversi:** «mismatched lengths. video 1447, RPU 1360», poi scrive comunque ed esce con 0.
- **Immagini decodificate** identiche prima e dopo l'iniezione, oltre alle slice.
- **Primo caso su file veri** (caso 4 di §9.2, nell'immagine di Dyadrr: mkvtoolnix 92, ffmpeg 6.1.2): un episodio di 28 minuti, 39955 fotogrammi, P5 e HDR10+ dello stesso servizio.
  - Spostamento 0 in 8 finestre su 8. Slice, tempi, HDR10+ e RPU riletta identici. 235 secondi in tutto.
  - Il televisore segnala Dolby Vision, profilo 8.
  - L1 contro il video: media, scarto mediano 11, dispersione 113, correlazione 0,733; massimo, scarto mediano −86. La correlazione è più bassa che nella coppia sintetica con un altro master: le soglie di §5.3 non si possono fissare sui file sintetici.
  - Sul televisore la luminosità è simile a quella del WEB-DL originale (confronto a occhio). Quindi, almeno in questa coppia, una dispersione di 113 e una correlazione di 0,733 non indicano un master diverso.

## 13. Riferimenti

- `dovi_tool`: <https://github.com/quietvoid/dovi_tool>; `hdr10plus_tool`: <https://github.com/quietvoid/hdr10plus_tool>
- Le decisioni e il caso d'uso: TehMaat/dyadrr#99, TehMaat/wayfinderr#236, TehMaat/wayfinderr#237, TehMaat/wayfinderr#238
