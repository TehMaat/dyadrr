# Changelog

Every notable change of Dyadrr, one section per version, newest first. Versions follow [semver](https://semver.org); the rules are in [CONTRIBUTING.md](CONTRIBUTING.md#versioning). Entries up to 0.26.0 are in Italian.

## [Unreleased]

## [0.45.0] - 2027-01-02

### New

- **Windows without Docker**: `analyze`, `merge`, `dovi` and the job runner now work on Windows, with ffmpeg, MKVToolNix and dovi_tool in the `PATH`. Cancelling a job, or stopping the runner, closes Dyadrr cleanly there too: no program left running, no temporary files left (#96).
- **`dyadrr-runner --folder <name>=<path>`**: gives each shared folder its own path, for example `--folder watch=D:\Films --folder downloads=E:\Downloads`, instead of subfolders of `/data`. With Docker nothing changes (#96).

## [0.44.0] - 2027-01-01

### New

- **A single shared folder**: with `DYADRR_JOBS_DIR` the job runner takes the jobs from any folder, for example `/data/.wayfinderr/dyadrr/jobs`, and no longer needs `/data/watch`. So one folder of the host can be mounted as `/data`, with any names inside. Without the variable nothing changes (#117).

## [0.43.0] - 2026-12-24

### New

- **`dovi`**: with `--progress json`, the reading of the Dolby Vision (`rpu`) now says how far it is, in percent. It is one of the longest phases on a film, and looked stuck (#111).

## [0.42.3] - 2026-12-23

### Fixed

- **Checks after the merge**: a good final file is no longer discarded with `VERIFY_FAILED` ("declared duration … ms, expected …") because its duration is a fraction of a millisecond over the limit. It could happen when the longest track of the better video, often the AC-3, is left out with `--reference-tracks` and a TrueHD track is kept. The duration can now differ by one video frame, as `dovi` already allowed (#109).

## [0.42.2] - 2026-12-23

### Fixed

- **Files written by ffmpeg**: `dovi` and `merge` no longer discard the final file with `VERIFY_FAILED` when the video to keep comes from an MKV written by ffmpeg. The mastering display values, which mkvmerge rewrites with fewer digits, are compared as numbers, and the progressive or interlaced flag, which mkvmerge drops, is put back (#107).

## [0.42.1] - 2026-12-23

### Fixed

- **HDR10+**: an HDR10+ video is now recognized as such; it was always reported as HDR10. So the rule on the better video works as documented, at the same resolution: a file with the Italian audio in HDR10+ and the other in HDR10 is now refused with `DONOR_BETTER_VIDEO`, as already happened with Dolby Vision, and an HDR10+ video is no longer refused when the file with the Italian audio is Dolby Vision (#104).
- **Checks after the merge**: the HDR10 and HDR10+ metadata of the first frame are now compared by value; only their number was compared (#104).

### Upgrade notes

- `dyadrr-pairs`: reports where an HDR10 video could really be HDR10+ and change which file is better are `stale` and must be measured again (#104).

## [0.42.0] - 2026-12-23

### New

- **Dolby Vision from another file**: the new command `dyadrr dovi <video.mkv> <dv.mkv> --output <file>` puts the Dolby Vision of a WEB-DL (profile 5 or 8) into the HDR10 or HDR10+ video of another WEB-DL from the same service, without re-encoding. The result is profile 8.1: Dolby Vision on a compatible TV, the original HDR10 or HDR10+ everywhere else. The two videos are aligned to the exact frame on their scene changes; extra frames at the start or at the end are fine, a lost frame in the middle is refused. Video, audio, subtitles, chapters and title are those of the first file; the tracks only the second has are left out, with a warning. Before the file is delivered the picture, the timestamps and the HDR10+ are checked to be identical bit by bit, and the Dolby Vision is read back. New refusals `DOVI_BASE_NOT_HDR10`, `DOVI_MISSING`, `DOVI_FRAMING_DIFFERS`, `DOVI_NOT_ALIGNED`, `DOVI_FRAMES_DIFFER`; new warnings `DOVI_MASTER_DIFFERS`, `DOVI_POOR_RPU`, `DOVI_BARS_VARY`, `DOVI_TRACKS_LEFT_OUT`. The job runner accepts `command=dovi`; the report has the new `dovi` field and the phases `rpu`, `align`, `extract` and `inject` (#103).

### Upgrade notes

- The Docker image now includes dovi_tool 2.3.4 (MIT). From source it is needed only for `dyadrr dovi`: `sudo sh scripts/install-dovi-tool.sh /usr/local/bin` (#103).
- Calibration version 12: the `dovi…` values, all provisional. `analyze` and `merge` don't read them: no `dyadrr-pairs` report becomes stale (#103).

## [0.41.0] - 2026-12-22

### New

- **Tracks chosen one by one**: `merge` has two new options, `--donor-tracks <id,id,…>` and `--reference-tracks <id,id,…>|none`, with the full list of the audio tracks and subtitles to take from the file with the Italian audio and to keep of the one with the better video. So the final file can also have, for example, the original audio of the Italian disc or its English subtitles, or fewer tracks of the better video. The IDs are the ones in the `analyze` report (`inputs[].tracks[].id`); at least one Italian audio track is needed, and the video never changes. The added tracks go at the same offset and with the same cuts as the Italian, are never default and come after the others of their type. `--expect` accepts the lists: it still compares inputs, roles, offset and common material, not what depends on the tracks. The job keys are `donor-tracks` and `reference-tracks`; in the report `arguments.donorTracks`, `arguments.referenceTracks` and `plan.selection` are new fields. Without the options nothing changes (#101).

## [0.40.1] - 2026-12-18

### Fixed

- **Build**: a TrueHD Italian track that has to be cut at the start no longer stops the merge with `INPUT_UNREADABLE` ("no sync point within 1000 ms after the cut") when the file packs several TrueHD frames in one block (lacing), as some remuxes not made with MakeMKV do. ffmpeg gives a time only to the first frame of each block, and the sync points in the middle of a block were skipped; now they get the time of the block plus 1/1200 s for each frame before them, the same time mkvmerge gives them (#97).

## [0.40.0] - 2026-12-16

### Fixed

- **Video check**: with `--video-check merge` a constant video no longer turns `insufficient` because a stretch of the audio has no scene cuts when that stretch has no contradictory or unmatched checkpoints: there the audio already confirms the offset. End credits without cuts, with the last checkpoint in them, refused a pair whose picture was at the same offset in every window. In the report each entry of `measurement.video.stretches` has `blocking` (#93).
- **Explanations**: the advice "Try --video-check merge" now depends on what the video check did: it stays when the video wasn't read, or with `diagnose` and a constant video within the band; it becomes `look-for-other-edition` when the video changes or is beyond the band, the new `common-end-before-credits` when the video has too few scene cuts in the last stretch of the audio, and none otherwise. Disagreeing anchors and `TOO_FEW_CHECKPOINTS` have no advice about the video any more: the video is never read for them (#94).

### Upgrade notes

- `dyadrr-pairs`: reports with the video read and `insufficient` are `stale` and must be measured again (#93).

## [0.39.0] - 2026-12-15

### New

- **Explanations**: every refusal and every warning now also says what it means for the film, in plain words and with times in h:mm:ss on the better video, and, where something can be done, an advice. For example, instead of only "a single jump of −60000 ms (1440 frames) between 3730000 and 3870000 ms": "Between 1:02:10 and 1:04:30 the Italian file has 1 min more: from there the same frame comes 1 min later in it. Probably another edition", with "Look for the same edition of the film as the better video". Offsets in ms say whether they show on the lips (below 40 ms not noticeable, from 90 ms noticeable). An eligible pair gets a summary ("Same cut: the Italian is moved 1.2 s later; 98% of the film in common, 42 of 44 points agree"). In the report `explanation` on `reasons` and `warnings`, with a fixed `kind`, the numbers in `facts` and `advice`, and the new `summary` field; the final lines of the command line print them (#91).

### Upgrade notes

- Calibration version 11: `lipSyncUnnoticedMs` (40 ms), `lipSyncNoticedMs` (90 ms) and `sceneJumpMs` (1 s), the thresholds of the explanations. They change only the words, never the decision: no `dyadrr-pairs` report becomes stale (#91).
- Without `--progress json`, stderr now has a few indented lines under the final line. The report format stays 1: `explanation` and `summary` are new fields (#91).

## [0.38.0] - 2026-12-13

### New

- **`--expect-scope inputs`**: with `merge --expect`, compares only the fingerprints of the two inputs; the marks by hand (`--credits-start`, `--common-start`, `--common-end`), roles, offset and plan come from the analysis the merge makes anyway. For a caller that changed the marks after the confirmed analysis and lets the merge check them. The default `all` compares everything as before. The report writes it in `arguments.expectScope` and `expect.scope`; the runner takes the job key `expect-scope` (#89).

## [0.37.0] - 2026-12-13

### New
- **End credits checked to the end of the film**: when the end of the common material stops near the end credits (recognized, or given with `--credits-start`), the stretch up to the end of the film is compared with the donor again, first on the music (L+R, one window a minute) and, only if the music is inconclusive, on the pictures (every frame of a few seconds, in grayscale, at the same offset). When the credits are confirmed the common material, and the Italian, reach the end of the film: the last lines before the credits are no longer cut because the credits on black have no scene cuts to compare. In the report `measurement.creditsCheck` and `commonMaterial.creditsVerified`; the `credits` progress phase reports each probe (#87).
- **`--common-start` and `--common-end` beyond the measured boundary**: a boundary given beyond the measured common material now widens it up to there (or as far as the two files have film in common), with the new warning `COMMON_BOUNDARY_EXTENDED` giving the milliseconds taken without a check, and `commonMaterial.extendedByHand` in the report. It is still not applied if a probe in between says the film continues at another offset, or if the two files have no film in common beyond the measured boundary: `COMMON_BOUNDARY_IGNORED` now says which (#87).

### Upgrade notes
- Calibration version 10: `creditsImageNccMin` (0.6) and `creditsImageMargin` (0.1), provisional, used only by the picture check of the credits (#87).
- `dyadrr-pairs`: imported reports with the end credits recognized and the common material ending more than 2 s before the end of the film are `stale` and must be measured again (#87).
- The analysis reads a few more minutes of audio, and sometimes of video, near the end credits: a little longer (#87).

## [0.36.0] - 2026-12-12

### New

- **Common material boundaries given by hand**: `--common-start <h:mm:ss>` and `--common-end <h:mm:ss>` (the same values as `--credits-start`) say where the common material of the two files starts and ends, on the reference video, when you see on the frames where the two editions stop being the same. They can only narrow the measured common material: inside the boundaries the search found, the checkpoints are placed between them and nothing is probed beyond; on that side the Italian is cut at the boundary without asking for `--edge-mismatch`, and the film beyond doesn't count as continuing at another offset. A boundary outside the measured common material is not applied (new warning `COMMON_BOUNDARY_IGNORED`). The coverage and the ending check don't change. In the report `arguments.commonStartMs` and `commonEndMs`, and in `measurement.commonMaterial` `given`, `manual`, `measuredStartMs`, `measuredEndMs`. `--expect` compares them, and job files take the `common-start` and `common-end` keys (#85).

## [0.35.0] - 2026-12-11

### New

- **End credits start given by hand**: `--credits-start <h:mm:ss>` (also `mm:ss`, with decimals, or milliseconds) says where the end credits of the reference video start, when Dyadrr doesn't recognize them or recognizes them in the wrong place. It is used for the coverage and the ending check instead of the measured start; the signals are still measured and stay in the report (`measurement.credits.origin` and `measuredStartMs`, `arguments.creditsStartMs`). New warning `CREDITS_START_DIFFERS` when the signals agree on a start more than `creditsAgreementMs` away. `--expect` compares it too, and job files take a `credits-start` key (#83).

## [0.34.0] - 2026-12-11

### Fixed
- **End credits on MakeMKV rips**: MakeMKV puts only the video in the MKV index, so the end of the subtitles was never read and the subtitle signal was always missing. A subtitle track the index lacks is now read from the block headers of the credits window, skipping their content (#81).
- **End credits with the music on the center channel**: a single sample after the last dialogue (the music fading out, the silence after the last note) is no longer taken as the start of the credits; at least two are needed (#81).
- **End credits read too narrowly**: when the video read around the other signals is all dark, the credits start earlier, and Dyadrr now reads further back, 4 minutes at a time, up to the start of the credits window. When there is no video signal, the reason in the report says which condition fails (#81).
- **Report**: each subtitle end in `measurement.credits.subtitles` says where it comes from, `source` `index` or `blocks` (#81).

### Upgrade notes
- `dyadrr-pairs`: imported reports with the end credits not recognized, or without any subtitle end, are `stale` and must be measured again (#81).
- On a MakeMKV rip the analysis reads the block headers of the last minutes of the files with subtitles, and, with an all-dark video, more keyframes: a little longer (#81).

## [0.33.0] - 2026-12-11

### New
- **Films that end without Italian are refused**: Dyadrr now recognizes where the end credits of the reference start, from four independent signals: the end of the subtitles (read from the MKV index), the last chapter, the center channel dropping against L+R (only music) and dark keyframes with few cuts (text on black). The start counts only when at least two signals agree within 60 s and the video is one of them; it is the latest of the agreeing signals. If the Italian of the plan stops more than one minute before the credits, the pair is refused with the new code `ENDING_WITHOUT_ITALIAN`, with the minutes of film left without Italian in the message. With a pending `--edge-mismatch` or `--tail`, a value that would leave the ending without Italian is refused at the merge (#69).
- **Coverage on the film**: when the end credits are recognized, `LOW_COVERAGE` looks at how much of the film before the credits is verified; the credits no longer count as unverified film (#69).
- **End credits in the report**: `measurement.credits` (the instant of each signal, the agreeing ones, the accepted start or the reason it was not recognized, and the ending check in `ending`), `commonMaterial.creditsExcluded`, the check `ending` and the progress phase `credits` (#69).

### Upgrade notes
- Pairs that passed with the Italian cut before the end credits are now refused with `ENDING_WITHOUT_ITALIAN`: analyze them again before merging (#69).
- Calibration 9: new provisional values `creditsAgreementMs`, `creditsMaxMs`, `creditsMaxFraction`, `creditsCenterDb`, `creditsDarkLuma`, `creditsSceneThreshold`, `creditsMaxCutsPerMin` and `endingToleranceMs`; a calibration file without them is `BAD_ARGUMENTS` (#69).
- `dyadrr-pairs`: imported reports without `measurement.credits` are `stale` and must be measured again (#69).
- Every analysis reads a few more seconds of audio and the keyframes of a few minutes of video at the end of the reference (#69).

## [0.32.0] - 2026-12-11

### Fixed
- **A short step of the audio could be missed by the video check**: with `--video-check`, the video was read in 12 windows spread evenly over the common material, so a step of the audio lasting a few minutes could fall between two windows and the video was called constant without being looked at there. Now the checkpoints are split into stretches, one for each step of the audio (points at the same offset, or unmatched points), and each stretch gets its own window, on the point nearest its centre, tried again once if it has few cuts. A stretch without a valid window makes the result `insufficient` (#66).

### New
- **Faster video check**: windows are read only for the steps of the audio, plus one in the middle of any part of the common material left without windows for more than 30 min. With a single jump that's usually 2–4 windows instead of 12, so much less 4K decoding (#66).
- **Stretches in the report**: `measurement.video.stretches` (first and last point, audio offset, points) and `stretch` in each window (#66).

### Upgrade notes
- Calibration 8: `videoWindowCount` and `videoMinWindows` are gone; a calibration file that still has them is `BAD_ARGUMENTS` (#66).
- `dyadrr-pairs`: imported reports with `measurement.video` are `stale` and must be measured again (#66).

## [0.31.0] - 2026-12-11

### Fixed
- **Same film refused with `LOW_COVERAGE` for a different mix at the end**: with `--video-check merge` and a constant video, the searches beyond the boundaries of the common material were still compared with the offset of the audio, within the tolerance, and the boundaries were searched with the audio only. When the two discs mix the measure language differently in the last part of the film, the common material stopped there and the pair was refused even though the film is the same. Now the searches beyond the boundaries move them within the ±200 ms band of the video offset, and where the audio is not enough the boundaries are searched with the scene cuts, halving the stretch each time: a window at the video offset is common material, one with few cuts (end credits, black) is tried again nearby and then stops the boundary, one at another offset counts as the film continuing elsewhere (#67).

### New
- **Video windows beyond the boundaries in the report**: `measurement.video.edges`, with the side and the outcome of each window (#67).

### Upgrade notes
- `dyadrr-pairs`: imported reports with a constant video in `merge` are `stale` and must be measured again (#67).

## [0.30.0] - 2026-12-09

### Fixed
- **A quiet intro taken for a different one**: the search for the common material skipped every window below the silence threshold (−50 dBFS), so a slow fade-in that is the same film moved the start boundary where the sound gets louder, and `--edge-mismatch` was asked for an intro that isn't different. A quiet window with a confident peak at the offset now counts as common material (#27).
- **Common material stopped short of the end credits**: when the searches beyond a boundary find the film still at the offset, one after the other from the boundary, the boundary moves up to them (#27).

### New
- **No choice where the reference is silent**: if beyond a boundary the reference is below −70 dBFS (center and L+R), the Italian is cut at the boundary without asking `--edge-mismatch`, as with `drop`: nothing audible is lost. The report marks it in `commonMaterial.silentBeyond`, and the moved boundaries in `commonMaterial.extended` (#27).

### Upgrade notes
- `dyadrr-pairs`: imported reports from before 0.30.0 whose common material does not reach an edge of the film are `stale` and must be measured again (#27).

## [0.29.0] - 2026-12-09

### Fixed
- **Same film refused for a different mix**: a good pair could be refused with `CHECKPOINT_UNMATCHED` when, in a stretch, the two discs mix the measure language differently: the peak is unique and right at the offset, but with little similarity. Such a checkpoint is now inconclusive, as long as the peak is within the tolerance of the offset, sharp (ratio at least `peakRatioMin`) and its similarity at least the new `weakPeakNccMin` (0.2, provisional); it doesn't confirm the offset and counts for `MANY_INCONCLUSIVE`. It applies after the second try on the other track pairs (#32).

### Upgrade notes
- Calibration 7 adds `weakPeakNccMin` (#32).
- `dyadrr-pairs`: imported reports with an unmatched checkpoint are `stale` and must be measured again (#32).

## [0.28.0] - 2026-12-07

### New
- **Video check** (#59): with `--video-check diagnose` (or `DYADRR_VIDEO_CHECK`), when the checkpoints contradict each other or have no match, Dyadrr reads the scene cuts of the two videos in 12 windows of one minute and says in the refusal whether the video is at a constant offset, changes, or has too few cuts. Off by default: it decodes the video, slow on machines with few CPUs.
- **Offset from the video** (#59): with `--video-check merge`, a constant video and every matched checkpoint within ±200 ms of it, the pair is eligible with the offset of the video and the `VIDEO_OFFSET` warning; the merge needs the new choice `--video-offset accept`, which has no environment variable.
- **Report**: `arguments.videoCheck`, `measurement.video`, `measurement.offset.source` (`audio` or `video`) and the `video` progress phase (#59).

### Upgrade notes
- Calibration 6 adds the provisional values of the video check (`video…`); reports of calibration 5 stay valid for `dyadrr-pairs` (#59).
- Without `--video-check` (the default) the analysis is unchanged (#59).

## [0.27.0] - 2026-12-07

### New
- **Documentation in English and Italian**: `README.md` and `docs/en/` in English, `README.it.md` and `docs/it/` in Italian, with banner, badges and diagrams in both languages (#47).

### Fixed
- **Common material cut short by music**: a good pair could be refused with `LOW_COVERAGE` when the search for the end (or start) of the common material landed on continuous music or a steady background, where the film matches at the offset but the peak is not unique. That test now counts as neither a match nor a mismatch: Dyadrr tries again up to 60 s away, first towards the edge of the film, and the first clear answer moves the boundary; only if every try is still ambiguous does the boundary move as before (#60).

### Upgrade notes
- `dyadrr-pairs`: imported reports from before 0.27.0 whose common material does not reach an edge of the film (with searches beyond a boundary) are `stale` and must be measured again (#60).

## [0.26.1] - 2026-11-30

### New
- **License**: Dyadrr is released under the [AGPL-3.0](LICENSE); versions up to 0.26.0 stay under MIT (#46).

## [0.26.0] - 2026-11-17

### Aggiunto
- Il log del runner dice di più (TehMaat/dyadrr#43), per i film letti dove
  sono in seeding (TehMaat/wayfinderr#86): all'avvio le cartelle montate sotto
  `/data` con `rw` o `ro` (`mounted: watch (rw), downloads (ro), seeding
  (ro)`); per ogni lavoro preso, oltre al comando, gli ingressi come nel job;
  per un errore, dopo il codice di uscita, il messaggio del report
- Un ingresso in una cartella non montata nel container (per esempio
  `seeding/…` senza `/data/seeding`) lo riconosce il runner, senza lanciare
  Dyadrr: `INPUT_UNREADABLE` (uscita 30) con `seeding is not mounted in this
  container (/data/seeding)`, lo stesso testo nel report e nel log. Nessun
  codice nuovo

### Modificato
- Il runner non parte se `/data/watch` è in sola lettura (`… is not writable:
  mount the watched folder read-write`): prima partiva senza poter prendere
  nessun lavoro
- `docs/it/container.md`, `docs/it/installation.md`, `docs/it/faq.md`, `docs/it/codes.md`
  e lo studio (0.34, §14.1): le righe nuove del log, il mount di
  `/data/seeding` (`SEEDING_DIR`) e cosa fare se manca

## [0.25.1] - 2026-11-17

### Modificato
- Ogni proposta del maintainer diventa prima una issue con l'analisi
  (contesto, proposta, cosa cambia, criteri di accettazione, domande aperte),
  e il lavoro comincia solo al suo via; la PR chiude la issue con `Closes #N`
  (`CLAUDE.md`, `CONTRIBUTING.md`)

## [0.25.0] - 2026-11-16

### Aggiunto
- README e documentazione rifatti (TehMaat/dyadrr#40): badge, indice, avvio
  rapido, tabella di tutte le variabili `DYADRR_*`, codici di uscita in breve.
  Documenti nuovi: `docs/it/installation.md` (requisiti, Docker, Docker Compose
  con Wayfinderr, da sorgente, variabili, aggiornare e disinstallare),
  `docs/it/workflow.md`, `docs/it/faq.md`, `docs/it/glossary.md`; indice dei
  documenti per chi li legge
- Diagrammi come immagini, chiare e scure: flusso, fasi dell'analisi con i
  rifiuti, merge, moduli, un lavoro con Wayfinderr, workflow, pulizia dei
  branch. Sorgenti Mermaid in `docs/diagrams/`, SVG generati con
  `npm run docs:diagrams`
- Schermate del terminale (`docs/img/screens/`), generate con
  `npm run docs:screens` lanciando i veri `dyadrr` e `dyadrr-pairs` su film
  sintetici con nomi inventati; la CI le rigenera e fallisce se sono vecchie
- "Full Vibe Coded" nel README, nell'indice dei documenti e in
  `CONTRIBUTING.md` (TehMaat/dyadrr#38)
- Workflow **Branch cleanup** (TehMaat/dyadrr#39): alla chiusura di una PR
  mergiata ne cancella il branch; ogni lunedì, e a mano con una prova a vuoto,
  applica le regole a tutti i branch (PR mergiata, già in `main`, PR chiusa da
  più di 14 giorni, nessuna PR né commit da più di 30). Regole in
  `scripts/branch-cleanup.mjs`, numeri ed eccezioni in
  `.github/branch-cleanup.json`
- `test/docs.test.ts` controlla anche variabili del README, link e ancore,
  immagini, diagrammi rigenerati, assenza di diagrammi ASCII, la dicitura Full
  Vibe Coded e i nomi inventati; `test/branch-cleanup.test.ts` le regole dei
  branch

### Cambiato
- Nomi inventati ovunque: i film delle prove reali (studio, CHANGELOG,
  riassunto della fase 1, commenti e test) hanno un titolo di fantasia, come
  gli esempi e i percorsi. Le misure restano quelle reali
- `CONTRIBUTING.md` e `CLAUDE.md`: schermate, diagrammi, installazione, FAQ e
  nomi inventati da aggiornare in ogni PR; sezione "Branch"

## [0.24.0] - 2026-11-09

### Cambiato
- Punti di conferma, seconda prova su un'altra coppia di tracce
  (TehMaat/dyadrr#32, proposta B): un punto che sulla coppia di misura non
  trova corrispondenza si riprova, nello stesso tratto, con le altre coppie
  della lingua di misura che sull'ancora accettata concordano con S entro un
  fotogramma, ognuna al suo spostamento su quell'ancora. La prima con un picco
  sicuro decide il punto, con il suo scarto riportato su S; se nessuna lo ha,
  il punto resta senza corrispondenza. Su Acchiappaspettri: Gelo eterno un
  solo punto con il mix Atmos diverso dal 5.1 (NCC 0,42) rifiutava lo stesso
  film, mentre le due AC-3 stereo dei dischi sono identiche. Un tratto
  davvero diverso non corrisponde su nessuna traccia e resta rifiutato.
  Soglie e taratura non cambiano
- Report: nei punti di conferma `alternatePair` (la coppia che ha deciso,
  `null` per la coppia di misura) e, in `measurement.checkpoints`,
  `alternates` (le coppie riprovate con il picco). Campi nuovi: il formato
  resta 1
- Voce in `ANALYSIS_CHANGES`: i report con un punto senza corrispondenza
  sono superati
- Documentazione: studio di fattibilità 0.33 (§4.5, §9.6, §20),
  `docs/it/report.md`, `docs/it/pairs.md`

## [0.23.0] - 2026-11-06

### Aggiunto
- `dyadrr-runner`: le righe del runner vanno anche in
  `dyadrr.runner.jsonl`, nella cartella dei job, in JSON Lines con ora,
  livello (`info`, `warn`, `error`), messaggio, lavoro, codice del report e
  versione. Wayfinderr le raccoglie nel suo storico dei log
  (TehMaat/wayfinderr#54), perché non vede i log dei container. Oltre 1 MiB
  il file passa a `dyadrr.runner.1.jsonl`; un file che non si scrive non
  ferma il runner e si dice una volta su stderr (TehMaat/dyadrr#35)

### Cambiato
- Le righe di avvio, stop ed errore le scrive il runner (`runRunner`), non
  più il processo: su stderr restano le stesse
- Documentazione: studio di fattibilità 0.32 (§14, §14.1, §20),
  `docs/it/container.md`, `docs/it/architecture.md`

## [0.22.0] - 2026-11-03

### Cambiato
- Punti di conferma: una finestra muta si sposta sul tratto più vicino almeno
  10 dB sopra la soglia del silenzio (`CONTENT_MARGIN_DB`, costante del
  metodo); se nell'intervallo non c'è, sul più vicino sopra la soglia come
  prima. Prima finiva per costruzione su un tratto quasi muto: su Mercante di Varno
  un punto spostato a −49,23 dBFS, con il picco a 24 ms da S ma NCC 0,4996
  contro 0,5, rifiutava una coppia buona con `CHECKPOINT_UNMATCHED`
  (TehMaat/dyadrr#32). Soglie, esiti e ricerca dei confini non cambiano.
  Voce in `ANALYSIS_CHANGES`: i report con un punto spostato su un tratto
  sotto la soglia + 10 dB sono superati
- Documentazione: studio di fattibilità 0.31 (§4.5, §9.2, §20),
  `docs/it/calibration.md`, `docs/it/pairs.md`

## [0.21.2] - 2026-11-02

### Corretto
- Controllo di integrità (`INPUT_TRUNCATED`): la fine degli ultimi cluster si
  confrontava in valore assoluto con la durata dichiarata, quindi un file con
  un blocco che finisce dopo l'ultimo fotogramma risultava troncato. Sulla
  prima coppia vera in Wayfinderr (Mercante di Varno, rip di MakeMKV del BD
  italiano) un sottotitolo PGS si chiude 1038 ms dopo la durata dichiarata,
  con video e audio interi. Ora è troncato solo un file che finisce prima
  della durata dichiarata oltre la tolleranza; il controllo per traccia non
  cambia. Voce in `ANALYSIS_CHANGES`
- Documentazione: studio di fattibilità 0.30 (§4.8, §20), `docs/it/pairs.md`

## [0.21.1] - 2026-11-01

### Cambiato
- Solo documentazione: studio di fattibilità 0.29 (§14.2, §15). Con il merge
  attivo Wayfinderr trattiene i file senza audio italiano e quelli con un
  gemello, certo o dubbio, tra i file trattenuti, i rip e i torrent del
  client, cercato con tutti i titoli TMDB del film; senza gemello il file si
  carica come prima. I file trattenuti hanno un nuovo stato nel database
- `docs/it/container.md`: il lato Wayfinderr c'è dalla 0.19.0 di Wayfinderr; nel
  Compose `user:` non serve, perché il backend di Wayfinderr gira come root
  come l'immagine; esempio con `DYADRR_TAG` e le cartelle del Compose di
  Wayfinderr
- README: stato della fase 2 e taratura 5

## [0.21.0] - 2026-11-01

### Cambiato
- Decisioni 2–7 della fase 1, insieme:
  - `MAIN_TRACKS_DISAGREE` solo tra tracce principali dello stesso formato:
    tra TrueHD e DTS-HD dava falsi allarmi (Gina contro tutti, L'allieva del
    dojo)
  - controllo di trasferimento, nel donatore e nel file finale: tra tracce di
    formati diversi la tolleranza è 40 ms (nuovo parametro
    `transferCrossFormatToleranceMs`); tra lo stesso formato resta 10 ms. Nel
    report `transfer.sameFormat`
  - `ABRUPT_START` sopra −25 dBFS invece di −40
  - gli avvisi sull'italiano restano avvisi; per la taratura solo rip di
    MakeMKV (solo documentazione)
  - a parità di somiglianza si misura sulla coppia con le tracce principali
    prima dell'ordine del file
- Taratura 5. Per `dyadrr-pairs` un report della taratura 4 resta valido, con
  la differenza: una taratura che cambia solo avvisi non rende superato niente
  (`CALIBRATION_CHANGES`)
- L'analisi cambia: voci 0.21.0 in `ANALYSIS_CHANGES`; superati solo i report
  la cui coppia di misura cambierebbe, ricalcolata dai picchi delle coppie
  provate che il report conserva
- Documentazione: studio di fattibilità 0.28 (§4.2, §4.7, §9.2, §9.5, §9.6,
  §17, §20), TARATURA, CODICI, REPORT, COPPIE

## [0.20.0] - 2026-11-01

### Cambiato
- Titoli di coda e outro (decisione 10): se oltre un confine del materiale in
  comune il riferimento ha al più 10 min (`longGapWithoutItalianMs`) e lì il
  film continua a un altro spostamento, la coppia non si rifiuta più. Su quel
  lato l'italiano si taglia sempre sul confine, senza la scelta
  `--edge-mismatch`, e scatta l'avviso nuovo `EDGE_CONTINUES_ELSEWHERE`. Più
  lontano dal bordo resta `CHECKPOINT_CONTRADICTION`. Rifiutava Casa Volante (outro 30 s
  più avanti per i crediti italiani) e Ora Zero e Trenta (titoli di coda
  spostati di 1,8 s)
- Nel report `commonMaterial.continuesElsewhere`, con i lati interessati
- L'analisi cambia: voce 0.20.0 in `ANALYSIS_CHANGES`, i report con il
  controllo dei confini fallito sono superati
- Documentazione: studio di fattibilità 0.27 (§4.6, §9.6, §12, §20)

## [0.19.0] - 2026-11-01

### Cambiato
- Picchi giusti ma poco netti (decisione 8 della fase 1): un punto di
  conferma senza picchi sicuri, ma con un picco della ricerca vicina
  somigliante (NCC almeno θ_ncc) a meno di un fotogramma da S, è non
  conclusivo invece che senza corrispondenza. Rifiutava coppie buone con lo S
  giusto ovunque su sottofondi continui, musiche ripetitive e tratti quasi
  muti: Paese Muto, Lontano, tre punti di Casa Volante. Le soglie non cambiano; un
  picco poco somigliante o lontano da S resta `CHECKPOINT_UNMATCHED`
- L'analisi cambia: voce 0.19.0 in `ANALYSIS_CHANGES`, i report con un punto
  senza corrispondenza sono superati e vanno rimisurati
- Documentazione: studio di fattibilità 0.26 (§4.5, §9.6, §18, §20)

## [0.18.1] - 2026-10-31

### Corretto
- Un'analisi o un merge annullati, o finiti in errore, non sostituiscono più
  il report di un'esecuzione finita (`eligible` o `refused`) con lo stesso
  `--report`: il loro report va accanto,
  `<nome>-<decisione>-<AAAAMMGG>T<HHMMSS>Z.json`, e stdout dà il percorso
  scritto. Su Paese Muto un'analisi annullata aveva cancellato quella
  finita. L'analisi non cambia
- Documentazione: studio di fattibilità 0.25 (§10, §18, §20)

## [0.18.0] - 2026-10-31

### Cambiato
- Salti sotto il fotogramma (decisione 1 della fase 1): un'ancora, un punto di
  conferma o una prova oltre i confini a più della tolleranza da S ma a meno
  di un fotogramma del riferimento non rifiutano più la coppia. Il punto è
  `shifted` e scatta l'avviso nuovo `SUBFRAME_JUMPS`, con lo scarto più grande
  dallo S definitivo; da un fotogramma in su resta `CHECKPOINT_CONTRADICTION`.
  Il video salta solo di fotogrammi interi: sotto sono le tracce audio dei
  dischi, che rifiutavano Ora Zero e Trenta e Casa Volante
- I punti spostati contano per la distribuzione dei punti (§9.3); S definitivo
  resta la mediana dei soli punti coerenti
- Nel report l'esito `shifted` per ancore e punti, e nelle righe di
  `--progress json`; nel riassunto di `dyadrr-pairs` la colonna dei punti
  diventa c/s/i/x/u
- L'analisi cambia: voce 0.18.0 in `ANALYSIS_CHANGES`, i report con una
  contraddizione sono superati e vanno rimisurati
- Documentazione: studio di fattibilità 0.24 (§4.5, §9.1, §9.3, §9.6, §12,
  §18, §20)

## [0.17.0] - 2026-10-31

### Cambiato
- Chiusa la fase 1 sulle coppie reali (decisione 12). Su 25 coppie nessun
  merge sbagliato; nove coppie buone rifiutate, tutte con la causa scritta; 3
  coppie UHD + BD su 15 rifiutate per salti sotto il fotogramma. Le categorie
  `non-english` e `two-discs` mancano e passano alla fase 2
- La taratura resta la versione 4: i valori provvisori restano provvisori e si
  rivedono in fase 2, uno alla volta
- L'analisi si può di nuovo cambiare: finisce il fermo deciso nella 0.15.0
  (studio 0.18); ogni cambio ha la sua voce in `ANALYSIS_CHANGES`
- Documentazione: studio di fattibilità 0.22 (§9.2, §15, §17, §18), il
  riassunto di `dyadrr-pairs` in `docs/fase1/summary.md`, stato in README,
  COPPIE.md e TARATURA.md
- CI: i test girano su Ubuntu 24.04 fissata (ffmpeg 6.1.1, come dice lo
  studio, §14.2) e non più su `ubuntu-latest`, passata a 26.04 con ffmpeg 8.0

## [0.16.0] - 2026-10-25

### Aggiunto
- Sottotitoli italiani di testo del donatore (SubRip, SSA/ASS, WebVTT): si
  prendono come i PGS, spostati di S senza toccarli. Al taglio iniziale la
  riga a schermo si perde come per i PGS (`SUBTITLES_DROPPED_AT_CUT`); al
  taglio finale resta, perché ha la sua durata. Nel file finale non sono mai
  compressi; il primo forced, PGS o di testo, è predefinito. Nel report il
  campo `text` dei sottotitoli. Per Diventare Volpe, con i sottotitoli italiani in
  SubRip in un file montato a mano
- Documentazione: studio di fattibilità 0.21 (P6, §6, §7)

### Cambiato
- `ITALIAN_SUBS_NOT_PGS` scatta solo per i sottotitoli italiani né PGS né di
  testo, per esempio VobSub
- Forced riconosciuti dai blocchi: il confronto è con la traccia più grande
  della stessa lingua e dello stesso formato, perché un sottotitolo PGS è
  almeno due blocchi e uno di testo uno solo
- `NO_FORCED_ITALIAN_SUBS` conta anche i forced di testo
- L'analisi cambia solo nei sottotitoli del piano e nei loro avvisi: voce
  0.16.0 in `ANALYSIS_CHANGES`, i report di prima restano validi per
  `dyadrr-pairs`

## [0.15.2] - 2026-10-25

### Corretto
- Verifiche dopo il merge: l'inizio di una traccia italiana che parte dopo i
  primi 10 s circa del file finale. mkvmerge -J non lo riporta, e il merge
  finiva in `VERIFY_FAILED` (*track 1 starts at none ms*); ora si legge il
  primo pacchetto con ffprobe, più il ritardo del codec. Trovato su Tasso
  Volante 2, con l'italiano a 24,7 s dopo il logo dello studio. L'analisi non
  cambia
- Documentazione: studio di fattibilità 0.20 (§9.5)

## [0.15.1] - 2026-10-25

### Corretto
- `merge --expect`: una scelta in sospeso nell'analisi che il valore dato a
  un'altra rende inutile non è più una differenza. Con code diverse e
  `--edge-mismatch drop` `--tail` non serve, e il merge finiva in
  `INPUT_CHANGED` (*choice tail: not needed, confirmed needed*) anche con il
  piano uguale a quello confermato. Trovato su Tasso Volante 2. L'analisi non
  cambia
- Documentazione: studio di fattibilità 0.19 (§10)

## [0.15.0] - 2026-10-24

### Aggiunto
- `dyadrr-pairs`: chiave `report` nell'elenco delle coppie, il percorso di un
  report di `dyadrr analyze` già fatto. La coppia non si misura: entra nel
  riassunto con quel report, anche se i file non ci sono più. Così dopo
  l'analisi (e il merge) i rip si possono cancellare: restano il report e
  l'elenco. Si controlla prima di misurare che il report sia un'analisi
  `eligible` o `refused`, degli stessi file (per nome) e con la stessa lingua
  originale; altrimenti `BAD_ARGUMENTS`
- Verdetto `stale`: un report importato che non vale più, perché di un altro
  formato, di un'altra taratura, di prima della 0.13.0 o di una versione che
  una modifica successiva dell'analisi rende superata. Non conta tra le coppie
  misurate
- Riassunto: `imported` per ogni coppia (versione del report e differenze da
  oggi); in `summary.md` l'elenco dei report importati
- Elenco nel codice delle versioni che hanno cambiato l'analisi
  (`ANALYSIS_CHANGES` in `src/pairs.ts`), con la 0.14.0: una PR che cambia cosa
  scrive `analyze` ci aggiunge la sua versione, così `dyadrr-pairs` riconosce i
  report superati
- Documentazione: studio di fattibilità 0.18 (§15)

## [0.14.0] - 2026-10-21

### Aggiunto
- Avviso `MAIN_TRACKS_DISAGREE`: la coppia di misura non è quella delle tracce
  principali (più canali, poi lossless), e le tracce principali danno un altro
  S oltre la tolleranza. Su Gina contro tutti la misura era su due commenti
  identici, a 0 ms, mentre il film dava 27 e 80 ms
- Report: `measurement.transfer.candidates` e
  `output.verification.transfer.candidates`, ogni traccia della lingua di
  misura provata nel controllo di trasferimento, con spostamento e picchi
  sicuri

### Modificato
- Controllo di trasferimento, nel donatore e nel file finale: prova tutte le
  tracce della lingua di misura e usa quella con più picchi sicuri; a parità
  lo stesso codec dell'italiano, poi la stessa classe (con o senza perdite),
  poi la traccia della misura. Prima usava solo la traccia della coppia
  scelta: con un commento dava `ITALIAN_UNVERIFIED`, e contro un TrueHD
  segnalava lo scarto di circa 23 ms tra tracce lossy e lossless
- Documentazione: studio di fattibilità 0.17 (§4.2, §4.5, §4.7, §9.5, §9.6)

### Corretto
- Forma della contraddizione: un tratto di un punto solo all'inizio o alla
  fine del film è un salto, non rumore. Su Martello di Vetro due salti di −27 ms
  e di un fotogramma risultavano `noise`, e `dyadrr-pairs` non li contava tra
  i salti di 1–2 fotogrammi

## [0.13.1] - 2026-10-19

### Corretto
- Verifiche dopo il merge: i capitoli si confrontano su inizi e titoli, non
  più sugli UID. Nel merge di un UHD rippato con MakeMKV mkvmerge ha generato
  UID nuovi per tutti i capitoli, e un file giusto finiva in `VERIFY_FAILED`
  (*the final file is not the planned one: layout (chapters …)*)
- Documentazione: studio di fattibilità 0.16 (§9.5)

## [0.13.0] - 2026-10-19

### Aggiunto
- `dyadrr-pairs`, per le coppie reali della fase 1 e la taratura delle
  soglie: lancia `dyadrr analyze` su un elenco di coppie, una alla volta e
  ognuna nel suo processo, e ne riassume i report. Nell'immagine è nel
  `PATH`: `docker run … ghcr.io/tehmaat/dyadrr dyadrr-pairs coppie.txt`
- Elenco delle coppie: una sezione `[<id>]` per coppia, con `input` (due),
  `expected` (`eligible` o `refused`), `original-language`, `category` (le
  categorie dello studio), `offset-ms` (S controllato a mano), `cause` e
  `note`; controllato tutto prima di misurare (`BAD_ARGUMENTS`, uscita 30)
- Risultati in `<elenco>-results/` (o `--results`): `<id>.json` e `<id>.log`
  per coppia, `summary.json` e `summary.md` per la serie. Un report della
  stessa versione di Dyadrr e della taratura si riusa, così una serie
  interrotta riprende; `--again` rimisura, `--only <id>` lancia solo quella
  coppia
- Riassunto: verdetto di ogni coppia (`ok`, `good-refused`, `wrong-merge`,
  `error`, `cancelled`, `missing`), S e differenza da quello a mano, punti
  per esito, margini dei picchi rispetto a θ_ncc e θ_rapporto, punti sotto
  E_min, integrità, buchi e livelli del piano; criterio di uscita della fase
  1 (coppie, categorie, merge sbagliati, rifiuti senza causa, quota di
  coppie UHD + BD rifiutate per salti di 1–2 fotogrammi)
- Report: i picchi misurati di ogni punto di conferma prima della decisione
  (`measurement.checkpoints[].local` e `.wide`). Il formato resta 1
- Libreria: `runPairs`, `parsePairList`, `summarizePair`, `summarizeSeries`,
  `summaryMarkdown`
- Documentazione: [COPPIE.md](docs/it/pairs.md); studio di fattibilità 0.15 (§15)

### Modificato
- Workflow **Image**: controlla anche `dyadrr-pairs --version` e lancia un
  elenco di una coppia nell'immagine

### Corretto
- `dyadrr-runner`: due scritture di `dyadrr.alive` insieme, su un disco
  lento, potevano lasciarlo vuoto o a metà per un attimo; ora se ne fa una
  alla volta

## [0.12.0] - 2026-10-19

### Aggiunto
- Immagine Docker `ghcr.io/tehmaat/dyadrr` per Wayfinderr, amd64 e arm64:
  Alpine 3.22 con Node 22, ffmpeg 6.1.2, mkvtoolnix 92.0 e tini come init.
  Tag `latest`, `sha-…` e la versione, pubblicati a ogni push su `main`
- `dyadrr-runner`, il comando di default dell'immagine: prende i file job di
  Wayfinderr da `/data/watch/.wayfinderr/dyadrr/jobs/`, uno alla volta, e
  lancia la riga di comando. `<id>.job` → `<id>.run` → `<id>.log` →
  `<id>.json` → `<id>.exit`; `<id>.cancel` ferma il lavoro; `dyadrr.alive`
  ogni 5 s. Percorsi nel job relativi alle cartelle montate sotto `/data`
- `INTERRUPTED`: un lavoro nel container finito senza esito (Dyadrr ucciso,
  o trovato interrotto all'avvio del runner). Uscita 40, riprovabile
- Workflow **Image**: a ogni PR costruisce l'immagine, ci ripete tutta la
  suite, controlla le versioni e fa girare un job con il runner
- Libreria: `runRunner`, `parseJob`, `jobArguments`, `writeOutcomeReport`
- Documentazione: [CONTAINER.md](docs/it/container.md); studio di fattibilità 0.14
  (§14.1, §14.2)

## [0.11.0] - 2026-10-18

### Aggiunto
- `merge` con un `--output` che esiste già: in un terminale si chiede se
  cancellarlo e andare avanti. Il file vecchio si cancella solo dopo che il
  nuovo è costruito e verificato, e solo se è ancora lo stesso file; se il
  merge fallisce, è rifiutato o annullato, resta. Senza terminale, o con
  "no", `OUTPUT_EXISTS` come prima. Un ingresso o un report non si
  cancellano mai
- Report: `output.build.replace` e `output.build.replaced`
- Libreria: `existingOutput`, `BuildRequest.replace`; `commitBuild` cancella
  il file da sostituire subito prima del link fisico
- Studio di fattibilità 0.13 (§6.4)

## [0.10.0] - 2026-10-18

### Aggiunto
- `merge --inputs keep|delete` (o `DYADRR_INPUTS`): cosa fare dei due
  ingressi dopo un merge riuscito, verificato e consegnato. Senza opzione né
  variabile si chiede in un terminale; altrimenti gli ingressi si tengono.
  Un rifiuto, un errore o un annullamento non li toccano mai
- `INPUT_NOT_DELETED`: un ingresso cambiato da quando è stato letto, o che
  non si è potuto cancellare, resta dov'è; il merge resta consegnato
- Report: `output.inputs` (valore, origine, file cancellati) e la fase
  `inputs` negli avvisi
- Studio di fattibilità 0.12: chiuse le decisioni 3 (merge rifiutato: file
  trattenuti e scelta nella GUI), 4 (ingressi trattenuti finché non arriva il
  gemello o non li cancelli), 5 (nome normale del film, con un controllo se
  il file c'è già), 6 (tenere o cancellare gli ingressi) e 11 (voce di menu
  come Rips). Resta aperta la 12, le soglie definitive

## [0.9.0] - 2026-10-18

### Aggiunto
- Riga di comando `dyadrr analyze` e `dyadrr merge` (eseguibile `dist/bin.js`):
  - `merge` analizza, chiede o legge le scelte, costruisce, verifica e
    consegna il file finale; `--output` e la cartella dei temporanei si
    controllano prima di leggere gli ingressi;
  - opzioni `--output`, `--report`, `--original-language`, `--temp-dir`,
    `--expect`, `--progress json` e le quattro scelte, da opzione o da
    variabile d'ambiente; `--help` e `--version`;
  - su stdout solo il percorso del report; codici di uscita 0, 20, 30, 40, 50;
  - argomenti sbagliati: `BAD_ARGUMENTS`, con il report comunque scritto
- Report JSON, versione del formato 1 ([REPORT.md](docs/it/report.md)): intestazione
  con versioni, argomenti e taratura; decisione e motivo; ingressi; ruoli;
  misura; controlli; scelte con l'effetto di ogni valore; piano; confronto con
  `--expect`; costruzione e verifiche; avvisi di tutte le fasi in un solo
  elenco. Scritto con un nome temporaneo e poi rinominato, mai al posto di un
  ingresso o del file finale
- `--progress json`: una riga JSON per evento su stderr, con le fasi
  dell'analisi (ancore, confini, punti di conferma con i punti per esito,
  ricerche oltre i confini, trasferimento, piano) e del merge (intermedio,
  unione con la percentuale, verifiche)
- Scelte chieste in un terminale interattivo, con l'effetto di ogni valore e
  il piano ricalcolato dopo ogni risposta; senza terminale `CHOICE_REQUIRED`
- `--expect <report>`: impronte, ruoli, S e piano dell'analisi confermata,
  confrontati appena si conoscono; ogni differenza è `INPUT_CHANGED`, con
  l'elenco nel report
- Annullamento con SIGINT, SIGTERM o SIGHUP: programmi esterni terminati,
  temporanei eliminati, report `cancelled` (`CANCELLED`, uscita 50)
- Libreria: `runCli`, `Report` e il confronto di `--expect` (`src/cli.ts`,
  `src/report.ts`); `checkBuildTarget`; avanzamento della misura
  (`MeasureProgress`); ogni lettura con programmi esterni interrompibile con
  un `AbortSignal`
- Studio di fattibilità 0.11: forma del report e sua versione, eventi di
  `--progress json`, confronto di `--expect`, richiesta delle scelte,
  annullamento

## [0.8.0] - 2026-10-18

### Aggiunto
- Libreria: verifiche dopo il merge (`verifyBuild`), tra `buildMerge` e
  `commitBuild`. Il file costruito si legge come un ingresso e si confronta
  con il riferimento e con il risultato della costruzione:
  - tracce: numero, ordine, codec, lingue, nomi, flag default e forced,
    compressione dei PGS; titolo e capitoli del riferimento;
  - video identico al riferimento: dati del codec, metadati del flusso e del
    primo fotogramma (HDR10, HDR10+, Dolby Vision), fotogrammi, primo e
    ultimo timestamp entro un fotogramma;
  - stesso numero di pacchetti in ogni traccia del riferimento, dai tag
    statistici o, se il riferimento non li ha, contati con ffprobe;
  - inizio e fine di ogni traccia audio italiana entro un pacchetto del suo
    codec (AC-3 32 ms, DTS 11 ms, TrueHD 107 ms, FLAC 96 ms, altri 100 ms);
  - durata del file: la fine del riferimento o quella prevista
    dell'italiano, entro un pacchetto
- `VERIFY_FAILED`: una verifica bloccante fallita, o un file finale che non si
  legge; la cartella di lavoro si elimina e l'errore porta l'esito di ogni
  verifica (`VerifyFailedError`)
- Controllo di trasferimento sul file finale, tra l'italiano principale e la
  lingua di misura del riferimento: solo avvisi, `OUTPUT_TRANSFER_OFFSET`
  (con il valore) e `OUTPUT_TRANSFER_UNVERIFIED`
- Studio di fattibilità 0.10: metodo delle verifiche, tolleranze per codec,
  cosa è bloccante e cosa è un avviso

### Modificato
- Studio: con `--split` il taglio finale di una traccia TrueHD cade sul primo
  punto di sincronizzazione dopo il punto di taglio, fino a circa 107 ms dopo

## [0.7.0] - 2026-10-18

### Aggiunto
- Libreria: costruzione del file finale (`buildMerge`, poi `commitBuild` o
  `discardBuild`), dal piano senza scelte in sospeso. Il file resta nella
  cartella temporanea fino alla rinomina, che arriverà dopo le verifiche
- Intermedio con le sole tracce italiane prese: spostamento di S, taglio
  iniziale con due passate di `--sync` (anche sui confini e con FLAC), TrueHD
  che riparte da un punto di sincronizzazione, coda tagliata con
  `--split parts:` o, per FLAC, con ffmpeg senza ricodificare
- Unione finale: riferimento per primo, capitoli, tag e titolo solo del
  riferimento, ordine delle tracce esplicito, flag default e forced espliciti
  per ogni traccia, PGS non compressi come nell'originale
- `SUBTITLES_DROPPED_AT_CUT`: i sottotitoli a schermo in un punto di taglio,
  letti dai blocchi PGS; alla fine, se il taglio cade prima della fine del
  video, il sottotitolo si toglie tutto invece di restare a schermo
- Esito di mkvmerge: `MKVMERGE_WARNING` per ogni avviso, `MERGE_FAILED` con
  il codice 2 o un crash, `NO_SPACE` se il disco si riempie durante il merge
- Prima di scrivere: `NO_SPACE` (riferimento, tracce italiane due volte e
  2 GiB), `OUTPUT_EXISTS`, `OUTPUT_NOT_WRITABLE`, cartella dei temporanei
  con un punto e sullo stesso disco (`BAD_ARGUMENTS`), ingressi cambiati
  dall'analisi (`INPUT_BUSY`)
- Temporanei in `.dyadrr/` accanto al file finale, una cartella di lavoro per
  host e processo, avanzi di un'interruzione brusca eliminati all'avvio;
  rinomina con un link fisico, che non sovrascrive mai; annullamento con un
  `AbortSignal`
- Avanzamento di ogni comando dalle righe `#GUI#progress` di mkvmerge
- Studio di fattibilità 0.9: metodo della costruzione, con le prove su
  mkvmerge v82 e ffmpeg 6.1.1, e decisione 7 chiusa: in fase 2 Dyadrr gira in
  un container separato con profilo Compose, protocollo a file job come il
  runner MakeMKV e immagine propria multi-architettura

### Modificato
- Studio: il taglio di TrueHD si fa con due passate di `--sync` invece di
  `--split parts:t-`, che non vale fuori dallo zero né con una traccia FLAC

## [0.6.0] - 2026-10-18

### Aggiunto
- Libreria: piano di inizio e fine (`planMerge`, funzione pura, e `planPair`).
  `analyzePair` lo calcola per ogni coppia idonea, con le scelte indicate
  (`choices`), dallo spostamento definitivo e dai confini del materiale in
  comune
- Casi all'inizio e alla fine: il riferimento o il donatore hanno più intro o
  più coda, intro e code diverse (oltre 1 s fuori dal materiale in comune),
  punti di taglio, intervallo in cui l'italiano è presente, tratti senza
  italiano
- Scelte necessarie per la coppia, con l'effetto di ogni valore: intervallo
  dell'italiano, tracce prese, PGS italiani del riferimento tenuti, avvisi.
  `--tail` non serve con code diverse e `--edge-mismatch drop`
- Tracce italiane: ruolo stimato di ogni traccia audio (principale, commento o
  audiodescrizione, altra) con il motivo; PGS presi; forced riconosciuti dal
  flag, dal nome o dai pochi blocchi rispetto alla traccia più grande della
  stessa lingua, anche nel riferimento
- Avvisi del piano: `ITALIAN_TRACKS_SKIPPED`, `REFERENCE_HAS_ITALIAN_SUBS`,
  `ITALIAN_SUBS_NOT_PGS`, `NO_FORCED_ITALIAN_SUBS`, `SDR_SUBS_ON_HDR`,
  `INTRO_MISMATCH`, `OUTRO_MISMATCH`, `LONG_GAP_WITHOUT_ITALIAN`,
  `TAIL_EXCESS_KEPT` e `ABRUPT_START`, con il livello dell'italiano letto nei
  250 ms dopo ogni possibile taglio iniziale
- Taratura (versione 4 del file): `longGapWithoutItalianMs` (10 min),
  `abruptStartDbfs` (−40 dBFS) e `forcedSubsFraction` (15%), tutti
  provvisori, con i loro limiti
- Studio di fattibilità 0.8: metodo del piano, parametri e costanti

## [0.5.0] - 2026-10-18

### Aggiunto
- Libreria: misura della coppia (`measurePair`) e analisi completa
  (`analyzePair`: controlli strutturali, misura, decisione). Senza i controlli
  strutturali passati l'audio non si legge
- Correlazione senza dipendenze, con una FFT propria: posizione con la
  correlazione sbiancata (GCC-PHAT), rifinitura NCC al decimo di
  millisecondo, somiglianza indipendente da dove cade il picco tra i
  campioni, unicità sull'NCC fuori da una zona di esclusione di ±25 ms
- Coppie di tracce nella lingua di misura: tutte provate sulla prima ancora
  nella stessa lettura, esclusi commenti e audiodescrizioni; a parità due
  tracce lossless, poi lo stesso codec
- Ancore al 15/25/35/50% del film, cercate nel donatore entro ±(S_max + 60 s);
  diagnosi di velocità (1,001 e PAL) quando nessuna ancora corrisponde
- Confini del materiale in comune, al secondo, e ricerca oltre i confini di
  un film che continua a un altro spostamento
- Punti di conferma: finestre mute spostate sul contenuto restando nel loro
  intervallo, nuova ricerca su tutto l'intervallo per i punti senza
  corrispondenza, punti aggiunti nei tratti scoperti fino a 60
- Controllo di trasferimento in 5 punti, sulla traccia italiana principale:
  L+R, oppure (L − R)/2 quando le tracce non hanno il centrale
- Taratura (versione 3 del file): `anchorWindowMs` (30 s),
  `checkpointWindowMs` (10 s, provvisorio), `exclusionZoneMs` (25 ms),
  `checkpointCount` (30), `maxCheckpointCount` (60), `searchMarginMs` (60 s),
  con i limiti che legano i numeri di punti
- Riconoscimento di commenti e audiodescrizioni dal nome, anche in inglese, e
  traccia italiana principale
- Studio di fattibilità 0.7: metodo di correlazione, parametri e costanti

### Corretto
- Lettura delle finestre: con un file il cui primo timestamp è oltre i 2 s
  di pre-roll, la finestra cominciava tardi di quel tanto, o non aveva
  campioni (`INPUT_UNREADABLE`)

## [0.4.0] - 2026-10-18

### Aggiunto
- Libreria: lettura delle finestre audio (`readAudioWindow`). Una sola
  lettura con ffmpeg per finestra, anche di più tracce dello stesso file;
  timestamp delle tracce non ribasati, 2 s di pre-roll, taglio sui timestamp
  decodificati. Ogni finestra riporta il suo inizio reale (con il decimale),
  i campioni a 8 kHz con passa-basso a 3 kHz, l'energia in dBFS e i byte
  letti dal file
- Segnale di analisi: solo il canale centrale se entrambe le tracce della
  coppia lo hanno (`analysisMix`), altrimenti la media di L e R, senza LFE;
  AC3 ed E-AC3 senza compressione dinamica. I buchi nei timestamp oltre 2 ms
  si riempiono di silenzio, così ogni campione cade al suo istante
- `INPUT_UNREADABLE` anche per una finestra che decodifica meno del 90% dei
  campioni attesi, per esempio oltre il punto in cui un file è troncato;
  `INPUT_BUSY` se il file cambia tra la lettura degli ingressi e quella
  dell'audio
- `TOOL_TOO_OLD` anche per ffmpeg più vecchio di 6.1 (per le build da git
  conta la versione di libavformat)
- Ingressi: disposizione dei canali e indice del flusso di ogni traccia
- Studio di fattibilità 0.6: metodo di lettura delle finestre provato a mano
  su AC3, E-AC3, FLAC, TrueHD e DTS con ffmpeg 6.1.1 e 7.0.2 (errore di
  lettura entro ±0,5 ms, contro fino a 89 ms della lettura ingenua),
  costanti del metodo e versione minima di ffmpeg

### Modificato
- Requisiti: ffmpeg almeno 6.1

## [0.3.0] - 2026-10-18

### Aggiunto
- Libreria: lettura degli ingressi (`readInput`). Da mkvmerge -J le tracce con
  ID, tipo, lingua (campo classico e IETF), codec, canali, nome, flag default,
  forced, commento e non vedenti, compressione e primo timestamp; da ffprobe
  risoluzione, framerate, HDR (SDR, HLG, HDR10, HDR10+, Dolby Vision con il
  profilo) e tag statistici (fotogrammi, bitrate, durata, byte). Il risultato
  si passa direttamente alla decisione
- Impronta di ogni ingresso: dimensione, data di modifica, hash SHA-256 del
  primo e dell'ultimo MiB
- Controllo di integrità: Dyadrr legge da sé la coda del file e confronta la
  fine dei pacchetti con la durata dichiarata e con i tag statistici di ogni
  traccia audio e video. Un file troncato dà `INPUT_TRUNCATED`
- Errori `INPUT_UNREADABLE` (file mancante, non MKV o senza video),
  `INPUT_BUSY` (file modificato negli ultimi 30 s, con una data nel futuro o
  cambiato durante la lettura), `TOOL_MISSING` e `TOOL_TOO_OLD` (mkvmerge
  più vecchio di v57), con i loro test
- Taratura (versione 2 del file): `integrityToleranceMs` (1 s, provvisoria) e
  `inputBusyMs` (30 s)
- Studio di fattibilità 0.5: regole del controllo di integrità, di
  `INPUT_BUSY` e dei programmi esterni

### Modificato
- `INPUT_BUSY` vale anche per `analyze`, non solo per `merge`
- Per sviluppare e lanciare i test servono ffmpeg e mkvtoolnix; la CI li
  installa

## [0.2.0] - 2026-10-18

### Aggiunto
- Libreria: funzione di decisione pura (`decide`) che dalle misure e dalla
  taratura dà decisione, controlli in ordine, motivi e avvisi; S definitivo,
  deriva, forma di una contraddizione (un salto, più salti, rumore), confini
  del materiale in comune e copertura
- Codici prodotti dalla decisione: tutti i 14 codici di rifiuto, da
  `NO_ITALIAN_AUDIO` a `LOW_COVERAGE`; errori `INPUT_TRUNCATED` e `INTERNAL`;
  avvisi `VIDEO_QUALITY_UNCERTAIN`, `ORIGINAL_LANGUAGE_NOT_COMMON`,
  `MEASURE_MIX_DIFFERS`, `MANY_INCONCLUSIVE`, `ITALIAN_TRANSFER_OFFSET` e
  `ITALIAN_UNVERIFIED`
- Taratura: file versionato `src/calibration.json` con limiti fissi nel codice;
  un valore fuori dai limiti è `BAD_ARGUMENTS`. θ_ncc, θ_rapporto, E_min e la
  fascia di `MEASURE_MIX_DIFFERS` hanno valori provvisori
- Documentazione: [TARATURA.md](docs/it/calibration.md) con valori, limiti e stato dei
  parametri; in [CODICI.md](docs/it/codes.md) la tabella che collega ogni codice al
  test che lo produce, controllata dai test
- Studio di fattibilità 0.4: limiti della taratura, valori provvisori e regole
  della decisione (§9.6)

## [0.1.0] - 2026-10-18

### Aggiunto
- Studio di fattibilità 0.3: lingua originale con `--original-language`;
  coda, tracce italiane, PGS italiani del riferimento e audio su intro o code
  diverse come scelte dell'utente (opzione, variabile d'ambiente o scelta al
  merge); nuovo errore `CHOICE_REQUIRED`; licenza MIT
- Libreria: codici di rifiuto, errore e avviso con i codici di uscita
- Libreria: riconoscimento delle lingue (ISO 639-1, 639-2/B e /T, IETF),
  dell'italiano e scelta della lingua di misura
- Libreria: lettura e validazione delle scelte, con precedenza tra opzione e
  variabile d'ambiente
- Documentazione: riga di comando, codici, architettura, guida per chi
  contribuisce; test che la tengono allineata al codice
- Versioning: controllo della versione e del CHANGELOG nelle PR, tag e
  release GitHub automatici al merge su `main`
