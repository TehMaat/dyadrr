# Dyadrr

<!-- standard:inizio · TehMaat/unified-docs v1.3.0 · non modificare qui: si cambia in TehMaat/unified-docs -->
## Standard comune

Queste regole valgono in tutti i repo di TehMaat e arrivano da `TehMaat/unified-docs`. Non si cambiano qui: per cambiarne una si apre una issue su `TehMaat/unified-docs`. Se in questo repo una regola non va bene, l'eccezione si scrive, con il motivo, nella parte locale di questo file (sezione «Eccezioni allo standard»). I file comuni sono elencati in `.github/standard/file.txt` e non si modificano qui; la CI lo controlla. I dettagli stanno in `.github/standard/`: aprili solo quando servono.

- **Lingua**: con il maintainer, nelle issue, nelle PR e nei commit si scrive in italiano. README e docs in due lingue: `README.md` e `docs/en/` in inglese, `README.it.md` e `docs/it/` in italiano. L'interfaccia è in italiano e in inglese, con i testi nei file di traduzione e mai scritti nel codice. Il CHANGELOG è solo in inglese. Dettagli in `lingue.md`.
- **Proposte → issue**: ogni proposta del maintainer (funzione, modifica, problema, idea) diventa una issue con le sezioni dei moduli in `.github/ISSUE_TEMPLATE/` e l'etichetta `da-approvare`. Prima si cerca una issue aperta sullo stesso tema. Dai il link e **fermati**: si scrive codice solo dopo l'okay (etichetta `approvata` o un commento), oppure subito se la proposta dice esplicitamente «vai». Le idee nate durante il lavoro diventano issue nuove. Dettagli in `processo.md`.
- **PR**: un branch per issue. La PR segue `.github/pull_request_template.md`, scrive `Closes #N` e la versione. Codice, test, docs nelle due lingue, screenshot e CHANGELOG cambiano nella stessa PR.
- **Versione**: sta in `VERSION`. Ogni PR che cambia l'app la alza con `python3 .github/standard/bump.py patch|minor` (patch per sole correzioni, minor per novità o cambi di comportamento, major solo se lo chiede il maintainer). Le PR di sole docs, test, CI o Dependabot non la cambiano. Al merge la CI crea tag e release. Dettagli in `versioni.md`.
- **CHANGELOG**: `CHANGELOG.md` nella radice, in inglese, per chi usa l'app. Le voci vanno in `## [Unreleased]`, sotto `### New`, `### Fixed` e `### Upgrade notes`, con il numero della issue o della PR.
- **Commit**: una riga breve in italiano; il corpo solo se serve spiegare un perché.
- **Dati inventati**: negli esempi, nei test, nelle docs e negli screenshot mai nomi, indirizzi, email, host, chiavi o titoli veri. Domini `example.org`, IP `192.0.2.x`, `198.51.100.x`, `203.0.113.x`. Dettagli in `dati.md`.
- **README e docs**: in cima al README ci sono il banner, i badge (con Full Vibe Coded) e l'avviso Full Vibe Coded, seguiti da sezioni fisse; le pagine sono uguali in `docs/en/` e `docs/it/`; le immagini stanno in `docs/img/`. Dettagli in `readme.md`.
- **Branch**: si cancellano da soli dopo il merge e, se abbandonati, dopo 30 giorni. Mai quelli con una PR aperta o un commit negli ultimi 7 giorni; mai quelli `keep/…`.
- **Altri repo**: le loro issue si citano come `TehMaat/<repo>#N`.
<!-- standard:fine -->

## Questo progetto

Dyadrr unisce l'audio italiano di un rip al video migliore di un altro, senza ricodificare. Il progetto è descritto in `docs/STUDIO-DI-FATTIBILITA.md`, che è la fonte delle decisioni: se il codice deve scostarsene, si aggiorna prima lo studio (con una voce nella cronologia, §20).

- **Nessuna ricodifica, mai** (premessa P1). ffmpeg e mkvtoolnix si lanciano come programmi esterni; nessuna dipendenza a runtime senza un motivo forte.
- **Soglie**: non si cambiano a ogni esecuzione (studio §9), stanno nel file di taratura versionato.
- **Lingue nel codice**: commenti in italiano; codici, messaggi d'errore e valori del report in inglese.
- **Versione**: sta in `package.json` e `VERSION`; si alza con `python3 .github/standard/bump.py patch|minor`. `npm run check:version -- origin/main` controlla che una PR che cambia l'app (`src/`, `Dockerfile`, `package.json`) la alzi.
- **Test**: `npm test` deve passare; comprende `test/docs.test.ts`, che confronta la documentazione con il codice.
- **Documentazione** nella stessa PR, secondo la tabella «Documentazione» di `CONTRIBUTING.md` (CLI, report, codici, architettura, stato delle voci previste, studio):
  - un comando, un'opzione, una variabile, il report o l'uscita di `dyadrr-pairs` cambiano → `npm run build && npm run docs:screens` e si committano le schermate (la CI fallisce se sono vecchie);
  - un flusso, una fase, un modulo, un workflow o una regola cambiano → il diagramma in `docs/diagrams/<nome>.<lingua>.mmd`, nelle due lingue, e `npm run docs:diagrams`;
  - installazione, requisiti, variabili → `installation.md` di `docs/it/` e `docs/en/`, e l'avvio rapido dei due README; un errore frequente → `faq.md`.
- **Banner e anteprima del link**: dati in `.github/progetto.json`, `node .github/standard/immagini.mjs`.
- **Nomi inventati**: mai titoli veri dei film, nomi di persone, utenti, host o percorsi personali (`docs/it/README.md`, «Nomi»).

## Eccezioni allo standard

- **Lo studio resta in italiano**: `docs/STUDIO-DI-FATTIBILITA.md`, `docs/STUDIO-DOLBY-VISION.md` (e i resoconti in `docs/fase1/`) sono documenti di lavoro; tradurli e tenerli allineati costerebbe più di quanto serve. Le pagine per chi usa Dyadrr sono in `docs/it/` e `docs/en/`.
- **Interfaccia solo in inglese**: Dyadrr è una CLI e i suoi codici, messaggi e valori del report sono in inglese (sono un formato, letto anche da Wayfinderr); per lo stesso motivo le schermate del terminale (`docs/img/screens/`) sono le stesse nelle due lingue.
- **CHANGELOG**: le voci fino alla 0.26.0 restano in italiano; dalla versione successiva si scrivono in inglese.
