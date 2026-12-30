# Storylog & Changelog — RicordaMi

**Applicazione:** RicordaMi — Agenda, Note, Cose da Fare & Allegati  
**Sviluppato da:** **Bruno Astemio (bam@68)**  
**Repository:** https://github.com/ambruno1968/RicordaMi  
**Standard di Versionamento:** [SemVer 2.0.0](https://semver.org/lang/it/)

---

## [v2.4.1] — 30 Dicembre 2026
### Flag "Pagato" per Scadenze Documenti & Badge "Oggi"
- **Flag `Pagato` (`expiryPaid`):** aggiunta la spunta **Pagato (ignora scadenza)** nei dettagli del documento (`AttachmentsView` e `AttachmentModal`), salvata anche su Google Drive (`appProperties.ricordami_exp_paid`).
- **Esclusione dagli avvisi:** i documenti segnati come **Pagato** non compaiono più tra le scadenze in **Oggi**, **Scadenze & Impegni Imminenti** né nel conteggio in navbar; restano evidenziati dal badge verde **Pagato** in lista `File`, anteprima e Registro Protocollo.
- **Chiarezza badge:** i documenti in scadenza oggi mostrano **`Oggi`** al posto di `0g`.

---

## [v2.4.0] — 30 Dicembre 2026
### Archivio Storico Documenti, Anteprime ≥ 250 KB, PDF Diretti & Fix Task Duplicati
- **Archivio Storico (`AppRicordami/Archivio_Storico`):** nuova sottocartella dedicata esclusa dal caricamento iniziale; pulsante **Archivia** su ogni file Google Drive, pulsante **Archivio** nella barra `File` (caricato solo su richiesta) con ricerca, anteprima, eliminazione e **Ripristina**, più continuità ID protocollo (`maxDocNumber` in `_settings.json`).
- **Soglia anteprime `250 KB`:** le miniature leggere JPEG in `Archivio_Anteprime` vengono generate solo per immagini da `250 KB` in su; sotto i `250 KB` si evita di duplicare file su Drive.
- **PDF e documenti Office diretti (Opzione A):** in `AttachmentModal` i PDF/Office su Drive si aprono subito via `/preview` senza scaricare prima l'intero file (download completo solo premendo **Scarica**); aggiunto `thumbnailLink` nelle query Drive.
- **Paginazione Drive oltre 200 file:** `listDriveFiles()` e `listArchivedDriveFiles()` usano `nextPageToken` (fino a 5.000 file).
- **Fix duplicazione task (`task_...` / `gtask_...`):** `saveTask()` salva prima su Drive e poi sincronizza con Google Tasks, `getTasks()` evita di sovrapporre la sync durante un salvataggio in corso, e `syncGoogleTasks()` deduplica automaticamente eventuali copie che condividono lo stesso `googleTaskId` (conservando l'ID originale non-`gtask_`).

---

## [v2.3.5] — 30 Dicembre 2026
### Fix Duplicati `_settings.json` in `Archivio_Allegati`
- **Filtro file di sistema allineato:** aggiunti `_settings.json` e `_spese_data.json` a `isSystemOrIgnoredDriveFile()` in `googleClientSide.ts` (e `_spese_data.json` a `isRealAttachment()` in `api.ts`), impedendo a `reorganizeDriveFolders()` di spostare `_settings.json` dentro `Archivio_Allegati` e farne creare una nuova copia a ogni sessione.
- **Pulizia automatica sicura:** in `reorganizeDriveFolders()` aggiunta rimozione paginata dei `_settings.json` finiti per errore in `Archivio_Allegati` (ripristina la copia più recente in `AppRicordami` se assente in radice, altrimenti sposta nel Cestino di Drive i duplicati).

---

## [v2.3.4] — 30 Dicembre 2026
### Modifica Inline delle Annotazioni del Diario
- **Pulsante modifica (`Pencil`) in `DiaryView`:** aggiunta la modifica inline di **titolo, descrizione, data, orario e categoria** su ogni annotazione manuale del Diario (con `Salva`, `Annulla` e tasto `Esc`), sincronizzata automaticamente con IndexedDB e Google Drive.

---

## [v2.3.3] — 30 Dicembre 2026
### Spese: Medie Legate alla Spunta "Utenza / Bolletta"
- **Regola esplicita tramite spunta:** solo le uscite con **"Segna come utenza / bolletta"** attiva (`isUtility === true`) entrano nelle medie statistiche (con ripartizione pro-rata per mesi coperti).
- **Esclusione occasionali:** le uscite non spuntate e le entrate occasionali compaiono **solo nel mese** della loro data e non alterano le medie statistiche né l'export Excel Riepilogo.
- **Chiarezza nella modale:** aggiunto sottotitolo dinamico sotto la casella (`Inclusa nelle medie statistiche` / `Esclusa dalle medie (solo sul mese)`).

---

## [v2.3.2] — 30 Dicembre 2026
### Fix Media Mensile Bollette Plurimensili (Pro-Rata)
- **Ripartizione automatica per mesi coperti:** le bollette con `billingPeriodMonths > 1` (es. bimestrali) vengono ripartite pro-rata sui mesi coperti nel calcolo delle medie, nella serie 12 mesi e nel riepilogo utenze (es. `434,96 €` su 2 mesi → `217,48 €/mese`), lasciando intatto l'importo effettivo pagato nel popup puntuale del mese.
- **Anteprima chiara:** aggiunta la quota mensile equivalente sia nella modale di modifica utenza sia sotto l'importo in elenco `Utenze & Occasionali`.

---

## [v2.3.1] — 30 Dicembre 2026
### Condivisione Agenda Semplificata (Solo Card Immagine)
- **Pulsanti rinominati:** `"Seleziona per Calendario WS"` e `"Condividi Calendario WS"` rinominati in `"Condividi"` in `CalendarView` (e `"Seleziona"` / `"Esci da selezione"` nei menù).
- **Finestra di condivisione (`ShareEventModal`):** lasciato esclusivamente il pulsante blu rinominato `"Condividi"`, che invia unicamente la **card immagine PNG** allegata (senza testo aggiuntivo), con download diretto come fallback sui browser desktop.

---

## [v2.3.0] — 30 Dicembre 2026
### Spese: Export Excel (.xlsx), Bollette Uniche Multiselezione, Situazione Puntuale & Cambio Anno Automatico
- **Esportazione solo Excel (`.xlsx`):** rimosso CSV e aggiunta generazione nativa multi-foglio (`Riepilogo`, `Fisse e Ricorrenti`, `Utenze e Occasionali`) tramite `write-excel-file/browser` con valuta `€`, date `dd/mm/yyyy` e totali.
- **Multiselezione utenze (bolletta unica):** selezione multipla sui chip utenze (es. `Luce + Gas`) con titolo automatico dinamico e raggruppamento senza doppi conteggi nei grafici, nelle statistiche e nell'Excel.
- **Situazione puntuale del mese:** cliccando su un mese in *Andamento mensile* si apre `MonthDetailModal` con entrate, uscite e saldo effettivi (sole fisse mensili + movimenti del mese, nessuna media), frecce `←`/`→`, modifica rapida e promemoria separato per fisse non mensili.
- **Barra titolo compatta:** header di `Spese & Bilancio` ridotto al solo titolo, con orario ultimo aggiornamento spostato nel menù `⋮`.
- **Cambio anno automatico:** al primo accesso di un nuovo anno `selectedYear` avanza automaticamente all'anno corrente, mantenendo sempre selezionabili gli anni precedenti per consultare lo storico.

---

## [v2.2.0] — 30 Dicembre 2026
### Nuova Sezione Isolata "Spese & Bilancio" (Solo Google Drive)
- **Nuovo modulo indipendente `src/spese/`:** aggiunta la scheda **Spese** nel menù desktop e mobile (`grid-cols-7`) con code-splitting dedicato, senza interferire con le altre sezioni dell'app.
- **Gestione Spese Fisse/Entrate & Utenze/Occasionali:** supporta voci fisse con frequenza (`mensile`, `bimestrale`, `trimestrale`, `quadrimestrale`, `semestrale`, `annuale`) e movimenti occasionali/bollette (Luce, Gas, Acqua, Internet/Telefonia, TARI, Condominio, ecc.).
- **Medie Mensili & Grafici:** calcolo automatico della media mensile reale su `3 mesi`, `6 mesi`, `12 mesi`, `Anno` o `Tutto`, saldo medio, tasso di risparmio, accantonamento consigliato per fisse non mensili, grafico 12 mesi, riepilogo utenze e ripartizione per categoria.
- **Archiviazione esclusiva su Google Drive:** tutti i dati e le preferenze sono salvati esclusivamente in `AppRicordami/Archivio_Spese/_spese_data.json` (nessun dato in locale), con esportazione/importazione JSON e CSV (Excel).

---

## [v2.1.2] — 29 Dicembre 2026
### Fix Lettura AI Gemini OCR (Thinking Parts, Fallback Rete & MIME)
- **Estrazione JSON/testo sicura (`extractResponseText`):** ignora le parti `thought` dei modelli Gemini 2.5+ e legge correttamente la risposta effettiva.
- **Fallback robusto:** esteso il fallback modelli OCR anche a errori di rete e HTTP `500/502/503/504`, deduzione MIME da estensione file, gestione `blockReason` e reset cache modelli al cambio chiave.

---

## [v2.1.1] — 29 Dicembre 2026
### Scanner Fotocamera In-App per Tablet, Smartphone e PC
- **Fotocamera in Diretta (`CameraScannerModal`):** premendo **Scansiona** si apre la fotocamera posteriore via WebRTC (`getUserMedia`) con cornice guida e pulsante cambia fotocamera, risolvendo l'apertura del file explorer sui tablet.
- **Fallback Sicuro:** mantenuto il pulsante/fallback **Da file** in caso di permesso negato o dispositivo senza fotocamera.

---

## [v2.1.0] — 29 Dicembre 2026
### Sezione File Autonoma, Scadenze File & Pallini solo Oggi
- **Sezione File Autonoma:** rimossa la gestione degli allegati da Agenda (`EventModal`, `CalendarView`), Task (`TaskModal`, `TaskListView`) e dai task completati in Diario. Rimossa la logica e i badge di origine incrociata. Le Note vocali restano invariate.
- **Rinomina in "File":** scheda `"Documenti"` rinominata in `"File"` in navigazione desktop/mobile, Home, Diario e Ricerca veloce.
- **Scadenze File in "Scadenze & Impegni Imminenti":** i file con `expiryDate` compaiono in Domani, Scaduti, Questa Settimana, Settimana Prossima e nei prossimi 30 giorni con anteprima al tocco.
- **Pallini Navbar solo Oggi:** pallino su `Task` solo per scadenze effettive del giorno (esclusi task ripetitivi); pallino su `File` solo per file in scadenza oggi.

---

## [v1.4.1] — 4 Dicembre 2026
### Allineamento Esatto Colori tra Impostazioni, Calendario & Multi-Dispositivo
- **Colori Identici Ovunque:** unificata la logica di fallback tra il pannello Impostazioni Google e le viste del Calendario, usando sempre la tavolozza standard condivisa.
- **Popolamento Automatico `_settings.json`:** se su Drive mancano i colori v2, vengono assegnati e salvati esplicitamente per tutti i calendari (inclusa la corrispondenza tra `primary` e l'email principale).

---

## [v1.4.0] — 4 Dicembre 2026
### Tavolozza Fissa Condivisa Colori Calendari & Sync v2 Azzerato
- **Tavolozza Fissa Condivisa:** 10 colori vivaci identici su PC e smartphone al posto della ruota colori di sistema.
- **Azzeramento & Colori Standard:** schema `_settings.json` v2 con assegnazione automatica dei colori standard e pulsante **Colori standard** in Impostazioni Google.

---

## [v1.3.1] — 4 Dicembre 2026
### Fix Sincronizzazione Immediata Colori & Calendari Selezionati su Cloud
- **Migrazione Automatica Preferenze:** al primo avvio con Drive collegato, le scelte già esistenti di calendari e colori vengono caricate automaticamente in `_settings.json`.
- **Salvataggio & Aggiornamento Immediato:** attesa effettiva del salvataggio su Drive ad ogni modifica di colore o spunta calendario e ricaricamento immediato degli eventi in Agenda.

---

## [v1.3.0] — 4 Dicembre 2026
### Sincronizzazione Unificata Preferenze & Impostazioni su Cloud (_settings.json)
- **Impostazioni Unificate su Cloud:** salvataggio centralizzato in `_settings.json` dentro `RicordaMi_Archivio` di calendari selezionati, calendario predefinito, colori personalizzati dei calendari e tema chiaro/scuro (con fallback 100% locale quando scollegato).
- **Allineamento Multi-Dispositivo:** PC e smartphone condividono automaticamente le stesse scelte di visualizzazione sullo stesso account Google.

---

## [v1.2.2] — 4 Dicembre 2026
### Sync Automatico ogni 5 Minuti & Aggiornamento Forzato PWA Mobile
- **Sync Periodico Cloud:** sincronizzazione automatica ogni 5 minuti con Google Calendar & Drive.
- **Aggiornamento PWA Forzato:** attivazione immediata del nuovo Service Worker su mobile/desktop (`skipWaiting`, `clientsClaim`, controllo al ritorno in primo piano e reload automatico).
- **Manutenzione Rapida:** pulsante **Forza Aggiornamento App** nella scheda **Gestione**.

---

## [v1.2.1] — 4 Dicembre 2026
### Fix Sincronizzazione Multi-Dispositivo Task, Note, Diario & Auto-Refresh
- **Sincronizzazione Eliminazioni Task:** risolto il bug per cui un task eliminato da telefono ricompariva su PC; Drive è ora fonte di verità per tutti i dispositivi.
- **Note & Diario:** attesa effettiva del salvataggio su Drive, lettura filtrata nella sottocartella dedicata e cache `no-store`.
- **Auto-Refresh:** risincronizzazione automatica al ritorno sulla scheda/finestra dell'app.

---

## [v1.2.0] — 4 Dicembre 2026
### Scelta & Spostamento Calendario, Duplica Evento, Allineamento Categorie & Scheda Gestione
- **Calendario di Destinazione & Spostamento:** selezione del calendario scrivibile in creazione, modifica (con spostamento automatico su Google Calendar) e duplicazione.
- **Duplica con Modifica:** pulsante **Duplica** nel modale evento (anche su eventi condivisi in sola lettura) e voce nel menù `⋮`.
- **Allineamento Categorie dai Calendari:** importazione automatica delle categorie utilizzate nei vari calendari e azzeramento delle categorie inutilizzate.
- **Scheda Gestione:** nuova scheda dedicata nel modale Info/Versioni per gestione categorie, conteggio utilizzi e future funzioni amministrative.

---

## [v1.1.2] — 4 Dicembre 2026
### Cache-Busting Icone Manifest PWA per Installazione Mobile
- **Aggiornamento Immediato Icona:** aggiunto `?v=1.1.2` agli URL delle icone dentro `manifest.webmanifest` (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`) e aggiornato `theme-color` in `index.html`.

---

## [v1.1.1] — 4 Dicembre 2026
### Icona PWA Adaptive/Maskable per Cellulare con Colori Vivaci
- **Icona Mobile Idonea:** aggiunta variante `maskable` (`icon-maskable-512.png`) e centraggio entro la safe-zone al 66% per evitare tagli sui launcher circolari Android.
- **Colori Vivaci:** icona ridisegnata con palette blu/indaco/viola vivace e dettagli ad alto contrasto.

---

## [v1.1.0] — 4 Dicembre 2026
### Multi-Calendario con Colori Personalizzabili, Note Vocali Rapide & Tema Bianco/Nero Vivace
- **Multi-Calendario Google & Colori:** visualizzazione simultanea di più calendari (anche condivisi in sola lettura), colori eventi allineati al calendario e selettore colore personalizzabile per ciascun calendario.
- **Note Vocali Rapide ("Premi e parla"):** tasto microfono discreto in **Note & Post-it** per registrare note vocali con trascrizione live e riascolto diretto.
- **Grafica Lineare & Tema Bianco/Nero:** calendario più lineare con menù laterali a tre puntini (`⋮`), base bianca (tema chiaro), base nera (tema scuro) e colori vivaci ad alto contrasto.
- **Post-it Mobile & Condivisione:** su cellulare i Post-it restano compressi al solo titolo e si espandono al tocco; rimossa la dicitura del colore nella condivisione Note.
- **Fix Cartella Unica Google Drive:** risolto il problema delle cartelle duplicate con lock di risoluzione e blocco salvataggio JSON nella radice di Drive.

---

## [v1.0.0] — 3 Dicembre 2026
### Prima Release Ufficiale RicordaMi con OAuth 2.0 Google Cloud Integrato
- **Autenticazione Google OAuth 2.0 Ufficiale:** integrato il Client ID Google Cloud dell'app per il riconoscimento diretto e il collegamento sicuro con il proprio account Google personale.
- **Suite Completa RicordaMi:** Agenda & Calendario, Diario automatico delle attività svolte, Task, Note Post-it, Documenti & Allegati con titolo/nota/data e Ricerca Generale Veloce.

---

## [v0.11.0] — 2 Dicembre 2026
### Diario Automatico Completo, Testate Compatte & Fix Duplicazione Task
- **Diario Automatico:** registrazione automatica nella giornata degli appuntamenti passati, dei task completati e delle note inserite nel giorno.
- **Testate Compatte:** ridimensionamento di caratteri, padding e spaziature delle testate superiori in tutte le sezioni.
- **Fix Task:** risolto il problema di duplicazione dei task al completamento con upsert e deduplicazione su server (`POST/GET /api/tasks`) e client.

---

## [v0.10.1] — 2 Dicembre 2026
### Diario dopo Agenda e Scheda Allegati rinominata in Documenti
- **Ordine Schede:** spostata la scheda **Diario** subito dopo **Agenda** (sia su desktop/tablet sia nella barra inferiore mobile).
- **Rinomina Scheda:** rinominata la scheda **Allegati** in **Documenti**.

---

## [v0.10.0] — 2 Dicembre 2026
### Diario Attività Svolte, Ricerca Veloce, Testata Fissa & Allegati con Titolo, Nota e Data
- **Nuova Sezione Diario:** annotazione giornaliera delle attività svolte con orario, categoria e note, più riepilogo automatico dei task completati e dei documenti caricati nel giorno (con sync su `Archivio_Diario/_diary.json`).
- **Allegati con Titolo, Nota e Data:** inserimento e modifica di Titolo, Nota e Data documento su ogni allegato (locale e Google Drive), con creazione automatica del task completato `"Documento caricato"`.
- **Ricerca Generale Veloce:** pulsante `Cerca... (Ctrl+K)` in testata per cercare istantaneamente su Agenda, Task, Diario, Note e Allegati.
- **Testata Superiore Fissa & QR Code:** barra superiore fissa con scorrimento del solo corpo; QR Code PWA rigenerato ad alta leggibilità con zoom a schermo intero.

---

## [v0.9.0] — 2 Dicembre 2026
### Primo Rilascio RicordaMi: Grafica Pastello Leggibile, Caratteri Grandi & Account Google Personale
- **Nuova Identità RicordaMi:**
  - Rinomina completa del progetto in **RicordaMi**, con nuove icone PWA pastello, manifesto PWA isolato (`ricordami-pwa-v0.9.0`) e nuovi QR Code ufficiali (`https://ambruno1968.github.io/RicordaMi/`).
- **Collegamento al Proprio Account Google Personale:**
  - Eliminato qualsiasi riferimento a vecchi account, email, cartelle o Client ID pre-memorizzati.
  - Gestione dell'autenticazione personale OAuth 2.0 verso il proprio Google Calendar (con selettore calendario) e creazione automatica della cartella `RicordaMi_Archivio` sul proprio Google Drive.
  - Predisposizione per il Client ID OAuth 2.0 Google Cloud (`VITE_GOOGLE_CLIENT_ID` e pannello di configurazione integrato).
- **Restyling Grafico Pastello & Alta Leggibilità:**
  - Nuova palette colori pastello rilassante ad alto contrasto su sfondi, testate, calendario, attività, post-it e card di condivisione.
  - Ingrandimento generale dei caratteri e delle spaziature per una lettura nitida e riposante su PC e dispositivi mobili.
- **Server Locale Univoco:**
  - Configurate porte locali dedicate (`5188` frontend Vite, `3088` server API) per testare l'applicazione su PC senza sovrapposizioni.
