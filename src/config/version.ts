// Configurazione Versione, Crediti e Storylog RicordaMi
// Standard SemVer (Semantic Versioning 2.0.0)

export const APP_VERSION = 'v2.5.0'

export interface AppCredits {
  appName: string
  version: string
  releaseDate: string
  developedBy: string
  organization: string
  description: string
  copyright: string
  repositoryUrl?: string
}

export interface StorylogEntry {
  version: string
  date: string
  title: string
  type: 'major' | 'minor' | 'patch'
  changes: string[]
}

export const APP_CREDITS: AppCredits = {
  appName: 'RicordaMi',
  version: '2.5.0',
  releaseDate: '31 Dicembre 2026',
  developedBy: 'Bruno Astemio (bam@68)',
  organization: 'RicordaMi',
  description:
    'PWA Agenda, Cose da Fare (To-Do), Note Post-it & Allegati sincronizzabili con il proprio Account Google personale',
  copyright: '© 2026 RicordaMi • Sviluppato da Bruno Astemio (bam@68)',
  repositoryUrl: 'https://github.com/ambruno1968/RicordaMi',
}

export const APP_STORYLOG: StorylogEntry[] = [
  {
    version: '2.5.0',
    date: '31/12/2026',
    title: 'Snapshot Locale Solo all\'Avvio (bootCache), Scadenze Spese Fisse & Avvio su HOME',
    type: 'minor',
    changes: [
      'Aggiunto uno snapshot locale bootCache (IndexedDB v4) letto una sola volta all\'avvio per Calendar, Task e Spese per evitare la schermata vuota in attesa del cloud; ad ogni risposta cloud i dati vengono sostituiti e la bootCache viene riscritta (mai usata come fallback o merge durante la sessione).',
      'Spese Fisse: aggiunte date opzionali di inizio (decorrenza) e scadenza (fine conteggio) con calcolo mensile e storico accurati in Panoramica, grafico, Dettaglio mese ed export Excel/JSON.',
      'Aggiunto il pulsante "Chiudi e crea nuova voce" sulle spese/entrate fisse attive per chiudere la voce precedente e crearne una nuova in modo atomico su Drive senza alterare i mesi passati, oltre al filtro stato (Attive / Scadute).',
      'Impostata la vista iniziale predefinita sulla dashboard HOME (Oggi), mantenendo l\'apertura automatica del modale Scadenze quando ci sono impegni, task o file per domani.',
    ],
  },
  {
    version: '2.4.1',
    date: '30/12/2026',
    title: 'Flag "Pagato" per Scadenze Documenti & Badge "Oggi"',
    type: 'patch',
    changes: [
      'Aggiunto il flag Pagato (expiryPaid, salvato su Google Drive come ricordami_exp_paid) nei dettagli del documento quando è presente una data di scadenza.',
      'I documenti segnati come Pagato vengono esclusi da "Oggi", "Scadenze & Impegni Imminenti" e dal conteggio in navbar, mostrando il badge verde Pagato in lista File, anteprima e Registro Protocollo.',
      'Il badge per i documenti in scadenza oggi mostra "Oggi" al posto di "0g".',
    ],
  },
  {
    version: '2.4.0',
    date: '30/12/2026',
    title: 'Archivio Storico Documenti, Anteprime ≥ 250 KB, PDF Diretti & Fix Task Duplicati',
    type: 'minor',
    changes: [
      'Nuovo Archivio Storico (AppRicordami/Archivio_Storico): pulsante Archivia su ogni file Drive, pulsante Archivio nella barra File con caricamento solo su richiesta, ricerca, anteprima, Ripristina e continuità ID protocollo (maxDocNumber in _settings.json).',
      'Soglia anteprime immagini fissata a 250 KB (sotto i 250 KB nessun file duplicato in Archivio_Anteprime).',
      'PDF e documenti Office su Google Drive aperti direttamente con /preview senza scaricare prima l\'intero file (il download completo parte solo premendo Scarica).',
      'Paginazione automatica con nextPageToken in listDriveFiles() oltre il limite precedente di 200 file.',
      'Risolta la race condition che poteva duplicare un task come task_... e gtask_...: salvataggio su Drive anticipato, blocco sync durante il salvataggio e deduplica automatica per googleTaskId.',
    ],
  },
  {
    version: '2.3.5',
    date: '30/12/2026',
    title: 'Fix Duplicati _settings.json in Archivio_Allegati',
    type: 'patch',
    changes: [
      'Aggiunti _settings.json e _spese_data.json al filtro dei file di sistema di Google Drive (isSystemOrIgnoredDriveFile) e _spese_data.json in isRealAttachment per impedire che _settings.json venga spostato in Archivio_Allegati e ricreato a ogni sessione.',
      'Aggiunta pulizia automatica e sicura (paginata) in reorganizeDriveFolders: ripristina in AppRicordami la copia più recente se mancante in radice e sposta nel Cestino di Drive i duplicati rimasti in Archivio_Allegati.',
    ],
  },
  {
    version: '2.3.4',
    date: '30/12/2026',
    title: 'Modifica Inline delle Annotazioni del Diario',
    type: 'patch',
    changes: [
      'Aggiunto il pulsante modifica (matita) accanto al cestino sulle annotazioni manuali del Diario per modificare titolo, descrizione, data, orario e categoria direttamente inline.',
    ],
  },
  {
    version: '2.3.3',
    date: '30/12/2026',
    title: 'Spese: Medie Legate alla Spunta Utenza / Bolletta',
    type: 'patch',
    changes: [
      'Solo le spese con spunta "Segna come utenza / bolletta" attiva entrano nelle medie statistiche (con pro-rata per mesi coperti).',
      'Le spese non spuntate e le entrate occasionali restano visibili solo sul mese effettivo senza alterare medie e proiezioni annue.',
    ],
  },
  {
    version: '2.3.2',
    date: '30/12/2026',
    title: 'Fix Media Mensile Bollette Plurimensili (Pro-Rata)',
    type: 'patch',
    changes: [
      'Le bollette con più mesi coperti vengono ora ripartite pro-rata nei calcoli di media, andamento mensile e riepilogo utenze (es. 434,96 € / 2 mesi = 217,48 €/mese), mantenendo l\'importo effettivo nel dettaglio puntuale del mese.',
      'Aggiunta l\'anteprima della quota mensile nella modale utenza e nell\'elenco Utenze & Occasionali.',
    ],
  },
  {
    version: '2.3.1',
    date: '30/12/2026',
    title: 'Condivisione Agenda Semplificata (Solo Card Immagine)',
    type: 'patch',
    changes: [
      'Rinominati i pulsanti "Seleziona per Calendario WS" e "Condividi Calendario WS" in "Condividi".',
      'Semplificata la finestra di condivisione lasciando solo il pulsante blu "Condividi", che invia esclusivamente la card immagine PNG come allegato.',
    ],
  },
  {
    version: '2.3.0',
    date: '30/12/2026',
    title: 'Spese: Excel (.xlsx), Multiselezione Utenze, Dettaglio Mensile & Cambio Anno',
    type: 'minor',
    changes: [
      'Sostituito l\'export CSV con esportazione nativa Excel (.xlsx) a 3 fogli: Riepilogo, Fisse e Ricorrenti, Utenze e Occasionali.',
      'Aggiunta la multiselezione nei preset utenze (es. Luce + Gas come bolletta unica) con raggruppamento senza doppi conteggi.',
      'Aggiunto il modale Situazione puntuale del mese cliccando qualsiasi mese nel grafico Andamento mensile (no medie, navigazione ←/→ e promemoria fisse non mensili).',
      'Barra titolo Spese & Bilancio resa più sottile con solo titolo e orario sync nel menù ⋮.',
      'Aggiornamento automatico dell\'anno selezionato al primo accesso di un nuovo anno solare, mantenendo lo storico consultabile.',
    ],
  },
  {
    version: '2.2.0',
    date: '30/12/2026',
    title: 'Nuova Sezione "Spese & Bilancio" (Solo Google Drive)',
    type: 'minor',
    changes: [
      'Aggiunta la scheda Spese in barra desktop e mobile con modulo completamente isolato in src/spese/ e lazy-loading dedicato.',
      'Gestione di spese/entrate fisse periodiche (mensile, bimestrale, trimestrale, quadrimestrale, semestrale, annuale) e di bollette/utenze o movimenti occasionali.',
      'Panoramica con media mensile reale (3m, 6m, 12m, Anno, Tutto), saldo medio, accantonamento per fisse non mensili, grafico 12 mesi, statistiche utenze e ripartizione per categoria.',
      'Salvataggio esclusivo su Google Drive nella sottocartella dedicata AppRicordami/Archivio_Spese/_spese_data.json (nessun dato salvato in locale) con backup JSON/CSV.',
    ],
  },
  {
    version: '2.1.2',
    date: '29/12/2026',
    title: 'Fix Lettura AI Gemini OCR (Thinking Parts, Fallback Rete & MIME)',
    type: 'patch',
    changes: [
      'Aggiunto extractResponseText per ignorare i blocchi thought dei modelli Gemini 2.5+ ed estrarre sempre il JSON/testo effettivo.',
      'Esteso il fallback automatico dei modelli OCR anche a errori di rete e HTTP 500/502/503/504, con deduzione MIME da estensione file e reset cache modelli al cambio chiave.',
    ],
  },
  {
    version: '2.1.1',
    date: '29/12/2026',
    title: 'Scanner Fotocamera In-App per Tablet, Smartphone e PC',
    type: 'patch',
    changes: [
      'Aggiunto CameraScannerModal basato su WebRTC (getUserMedia) sul pulsante Scansiona in Nuovo Documento: sui tablet apre direttamente la fotocamera in diretta con cornice guida e cambio fotocamera invece del file explorer.',
      'Mantenuto il fallback automatico al selettore file/sistema in caso di permessi negati o assenza di fotocamera.',
    ],
  },
  {
    version: '2.1.0',
    date: '29/12/2026',
    title: 'Sezione File Autonoma, Scadenze File & Pallini solo Oggi',
    type: 'minor',
    changes: [
      'Rimossa la gestione degli allegati da Agenda (EventModal, CalendarView), Task (TaskModal, TaskListView) e dai task completati nel Diario: i file risiedono ora esclusivamente nella sezione autonoma dedicata (le Note vocali restano attive).',
      'Rimossa la logica di origine incrociata (Agenda/Task/Note/Documenti) e i relativi badge da App, AttachmentsView e AttachmentModal.',
      'Rinominata la sezione "Documenti" in "File" nella barra di navigazione (desktop e mobile), in Home (TodayView), Diario e Ricerca veloce.',
      'Aggiunte le scadenze dei File (expiryDate) in "Scadenze & Impegni Imminenti" (Domani, Scaduti, Questa Settimana, Settimana Prossima e prossimi 30 giorni) con apertura diretta dell\'anteprima.',
      'Pallini nella navbar aggiornati: su Task solo per scadenze effettive del giorno (esclusi task ripetitivi); su File solo per file in scadenza oggi.',
    ],
  },
  {
    version: '2.0.4',
    date: '29/12/2026',
    title: 'Fix Allegati da Task/Eventi Sempre Visibili in Documenti & Deduzione Origine',
    type: 'patch',
    changes: [
      'Garantito che ogni allegato collegato a un Task o a un Evento compaia sempre nella sezione Documenti anche se non ancora restituito dalla query Drive.',
      'Deduzione automatica dell\'icona origine (Task o Agenda) anche per gli allegati caricati in precedenza.',
    ],
  },
  {
    version: '2.0.3',
    date: '29/12/2026',
    title: 'Ripetizione Task, Fix ID Duplicati, Origine Documento & Spunta Semplificata',
    type: 'patch',
    changes: [
      'Aggiunta la ripetizione per Giorno, Settimana, Mese e Anno nella creazione dei task (con numero di occorrenze personalizzabile e collegamento automatico all\'eliminazione selettiva della serie).',
      'Risolto il problema degli ID documento duplicati: reserveNextDocNumber verifica anche gli ID presenti su Google Drive e assignMissingDocNumbers deduplica automaticamente eventuali collisioni esistenti.',
      'Aggiunta icona origine documento (Agenda, Task, Note, Documenti) nell\'elenco compatto e nell\'anteprima, salvata anche su Google Drive (ricordami_source).',
      'Rimossa la spunta duplicata nel modale Task: resta solo il pulsante chiaro Da fare / Eseguita.',
    ],
  },
  {
    version: '2.0.2',
    date: '29/12/2026',
    title: 'Fix Scanner/OCR Gemini (Resize 1600px, Fallback, JSON Safe) & Navbar Semplificata',
    type: 'patch',
    changes: [
      'Ridimensionamento automatico immagini a max 1600px JPEG q=0.82 prima dell\'invio a Gemini OCR per evitare errori payload/timeout sulle foto da cellulare (originale ad alta definizione preservato su Drive).',
      'Filtrati modelli non adatti (audio, live, robotics, dialog), parsing JSON robusto (parseJsonSafe), gestione fallback su 400/404/429, avviso errore direttamente sotto il pulsante AI e indicazione del modello utilizzato.',
      'Rimossi i badge numerici da Agenda, Diario, Note e Documenti nella barra di navigazione: resta solo un puntino verde discreto su Task quando ci sono attività da completare.',
    ],
  },
  {
    version: '2.0.1',
    date: '29/12/2026',
    title: 'Fix Mobile: Home Oggi, Pulsante Scansiona Fotocamera & Registro Responsive',
    type: 'patch',
    changes: [
      'Aggiunto il tasto Home ("Oggi") nella barra inferiore mobile (6 tab compatte: Oggi, Agenda, Diario, Task, Note, Doc.).',
      'Aggiunto il pulsante "Scansiona" (fotocamera mobile capture="environment") nel popup Nuovo Documento e reso sempre chiaro il suggerimento/tasto "Compila con Gemini AI".',
      'Reso sempre visibile il pulsante "Registro" su cellulare e aggiunta la vista a schede compatte nel Registro Protocollo per smartphone.',
    ],
  },
  {
    version: '2.0.0',
    date: '29/12/2026',
    title: 'RicordaMi 2.0: Dashboard Oggi, OCR Gemini, Registro Protocollo, Scadenze, Sync Tipologie, Backup & Code-Splitting',
    type: 'major',
    changes: [
      'Nuova Dashboard "Oggi" (icona Home in barra) con appuntamenti di oggi, task in scadenza/scaduti con spunta rapida, note recenti, ultimi documenti protocollati e avvisi scadenza documenti.',
      'Scanner & OCR con Gemini AI nel popup Nuovo Documento per estrarre automaticamente titolo, data, scadenza, tipologia e nota da immagini e PDF.',
      'Registro Protocollo stampabile ed esportabile CSV (ordinabile per ID XX/XXXXX, titolo, data o scadenza, filtrabile per Cartacei/Digitali).',
      'Scadenza documenti facoltativa (expiryDate) con sincronizzazione Google Drive e badge giallo/rosso per documenti in scadenza entro 30 giorni o scaduti.',
      'Sincronizzazione automatica delle tipologie di documento su Google Drive (_doc_types.json) e Backup Completo 1-click in JSON dal menù a tre puntini (⋮).',
      'Code-splitting con React.lazy e Suspense sulle viste principali e su GeminiAssistantModal per un avvio più rapido su mobile e desktop.',
    ],
  },
  {
    version: '1.14.0',
    date: '29/12/2026',
    title: 'Sottocartella Archivio_Anteprime & Download Originale ad Alta Definizione',
    type: 'minor',
    changes: [
      'Aggiunta la sottocartella dedicata "Archivio_Anteprime" in AppRicordami su Google Drive per salvare miniature JPEG leggere (~15-30 KB, max 480px) di tutte le immagini caricate.',
      'In anteprima e sincronizzazione viene caricata e salvata in cache solo l\'anteprima leggera; il pulsante "Scarica" recupera sempre il file originale ad alta definizione da Archivio_Allegati.',
      'Generazione automatica dell\'anteprima in background anche per le immagini già caricate in passato ed eliminazione automatica della miniatura quando si cancella l\'originale.',
    ],
  },
  {
    version: '1.13.2',
    date: '29/12/2026',
    title: 'Nuova Icona & Logo App "Clean Light"',
    type: 'patch',
    changes: [
      'Rinnovate tutte le icone PWA (logo barra superiore, 192px, 512px, maskable Android, Apple Touch Icon, brand logo e favicon SVG) con il nuovo stile minimale Clean Light (sfondo crema, testata corallo e nastro spunta "R" blu).',
      'Aggiornati i parametri cache-busting ?v=1.13.2 per forzare l\'aggiornamento dell\'icona sui dispositivi.',
    ],
  },
  {
    version: '1.13.1',
    date: '29/12/2026',
    title: 'Pulizia Dead Code, Rimozione Backend server/ & Migrazione Legacy',
    type: 'patch',
    changes: [
      'Rimosso l\'asset inutilizzato hero.png, la cartella backend server/ non più necessaria e 114 pacchetti npm inutilizzati (clsx, tailwind-merge, express, googleapis, ecc.).',
      'Eliminata la pulizia legacy memotralci_* e il codice di migrazione RicordaMi_Archivio ora che tutti i dati sono su AppRicordami.',
      'Avvio diretto su cartella unica AppRicordami con meno chiamate API.',
    ],
  },
  {
    version: '1.13.0',
    date: '29/12/2026',
    title: 'Cartella Unica Google Drive "AppRicordami" & Migrazione Automatica',
    type: 'minor',
    changes: [
      'Unificata la cartella di archiviazione su Google Drive in una sola cartella canonica chiamata "AppRicordami".',
      'Aggiunta migrazione automatica e sicura al primo avvio: rinomina la cartella RicordaMi_Archivio canonica in AppRicordami, trasferisce tutti i file e le sottocartelle da eventuali cartelle duplicate (conservando il file JSON di sistema più recente) e sposta nel cestino le sole cartelle rimaste completamente vuote.',
    ],
  },
  {
    version: '1.12.4',
    date: '29/12/2026',
    title: 'Formato ID Protocollo Anno/Numero (XX/XXXXX)',
    type: 'patch',
    changes: [
      'Aggiornato il formato dell\'ID sequenziale dei documenti in stile protocollo anno/numero XX/XXXXX (es. 26/00001) ricavato dalla data del documento.',
      'Applicato il nuovo formato in elenco Documenti, anteprima, popup Nuovo Documento, Diario, ricerca e nomi file delle schede cartacee.',
    ],
  },
  {
    version: '1.12.3',
    date: '29/12/2026',
    title: 'Modifica Completa Metadati in Anteprima & Categorie nell\'Elenco Compatto',
    type: 'patch',
    changes: [
      'Espanso il pulsante "Dettagli" nell\'anteprima documento per modificare direttamente ID sequenziale, formato Digitale/Cartaceo, data, titolo, nota, tipologia e categorie.',
      'Aggiunti i badge compatti delle categorie su ogni riga dell\'elenco Documenti.',
    ],
  },
  {
    version: '1.12.2',
    date: '29/12/2026',
    title: 'Assegnazione Automatica ID ai Documenti Esistenti & Protezione in Modifica',
    type: 'patch',
    changes: [
      'Assegnato automaticamente un ID sequenziale (#001, #002...) in ordine cronologico a tutti i documenti già presenti privi di ID, salvandolo in locale e su Google Drive.',
      'Protetto il campo ID in modifica: salvare i dettagli senza modificare l\'ID non lo azzera mai.',
    ],
  },
  {
    version: '1.12.1',
    date: '29/12/2026',
    title: 'Fix Cancellazione Categorie, Elenco Documenti Compatto & Anteprima Completa con ID',
    type: 'patch',
    changes: [
      'Risolto il bug per cui le categorie cancellate riapparivano automaticamente dopo la sincronizzazione: deletedIds ora registra sia ID sia nome e syncFromUsedCategories lo rispetta sempre.',
      'Ridisegnato l\'elenco Documenti in formato compatto a righe singole (icona, ID, titolo, tipologia, formato, data e azioni rapide).',
      'Arricchita la finestra di anteprima documento con barra metadati completa (ID #001, Digitale/Cartaceo, tipologia, data, Google Drive/Locale e categorie) e aggiunto il badge ID anche nel Diario.',
    ],
  },
  {
    version: '1.12.0',
    date: '29/12/2026',
    title: 'Nuovo Documento con ID Sequenziale, Tipologie Manuali, Cartaceo/Digitale & Menù a Tre Puntini',
    type: 'minor',
    changes: [
      'Sostituito il pulsante "Carica" nella sezione Documenti con "Nuovo", che apre il popup dedicato con Titolo, Data, Tipologia, ID sequenziale (#001, #002...), opzione Digitale/Cartaceo, area drag & drop, Nota/Ubicazione e Categorie.',
      'Aggiunto l\'elenco essenziale delle tipologie di documento gestibile manualmente (Aggiungi, Rinomina, Elimina e Ripristina predefiniti).',
      'Possibilità di catalogare documenti cartacei di casa anche senza allegare un file (salvati come scheda sincronizzata); i documenti caricati da Task, Eventi e Note vocali restano invariati e ricevono automaticamente un ID sequenziale con formato predefinito Digitale.',
      'Riorganizzata la barra superiore spostando Account Google, Sincronizza, Tema, Installa PWA e Guida rapida nel nuovo menù a tre puntini (⋮) per evitare sovrapposizioni con il logo RicordaMi.',
    ],
  },
  {
    version: '1.11.0',
    date: '28/12/2026',
    title: 'Sync Cloud-Only (Calendario & Task), Pulizia Dead Code & Restyling Grafico',
    type: 'minor',
    changes: [
      'Calendario e attività (Task) sono ora esclusivamente cloud-only (Google Calendar, Google Drive e Google Tasks), eliminando copie locali obsolete e conflitti multi-dispositivo.',
      'Risolti bug di sincronizzazione su Google Tasks (paginazione completa, propagazione eliminazioni, rollback su errori e applyDriveTaskChanges atomico).',
      'Rimosso dead code e asset non più utilizzati (file di template Vite, fallback /api non usati, store IndexedDB events/tasks obsoleti).',
      'Migliorata la grafica con sfondo pastello sfumato, barra di navigazione traslucida frosted-glass, pillole attive con gradiente e focus ring migliorati.',
    ],
  },
  {
    version: '1.10.0',
    date: '18/12/2026',
    title: 'Impegni Provvisori con Pressione Prolungata & Sync Google Calendar',
    type: 'minor',
    changes: [
      'Tenendo premuto su un impegno nelle viste Giorno, Settimana, Mese o Agenda è ora possibile commutare tra stato Provvisorio e Occupato.',
      'Gli impegni provvisori mostrano sfondo e bordo tratteggiati con icona dedicata riconoscibile.',
      'Stato memorizzato su Google Calendar (transparency + extendedProperties) e in locale, con blocco e avviso "Calendario di sola lettura" sui calendari non modificabili.',
    ],
  },
  {
    version: '1.9.0',
    date: '16/12/2026',
    title: 'Frame Scorrevole Indipendente, Pannelli Comprimibili & Sigla RMI Mobile',
    type: 'minor',
    changes: [
      'Inseriti i contenuti di Agenda, Diario, Task, Note e Documenti in un frame scorrevole indipendente dall\'intestazione.',
      'Nascosti di default i pannelli superiori ingombranti su schermi piccoli, sostituiti da una barra compatta con pulsante Strumenti/Annota per richiamarli solo quando serve.',
      'Evitato il troncamento del titolo nella testata: su schermi stretti viene mostrata la sigla RMI.',
    ],
  },
  {
    version: '1.8.0',
    date: '16/12/2026',
    title: 'Eliminazione Selettiva Attività Ripetitive (Singola, Future o Tutte)',
    type: 'minor',
    changes: [
      'Aggiunto dialogo di scelta per l\'eliminazione delle attività ripetitive: solo questa occorrenza, questa e tutte le future, oppure tutte le occorrenze della serie.',
      'Aggiunta eliminazione batch atomica su IndexedDB, Google Drive (_tasks_index.json e singoli file task) e Google Tasks.',
    ],
  },
  {
    version: '1.7.5',
    date: '16/12/2026',
    title: 'Fix Diario: Ora Completamento Task, Rimozione alla Riapertura & Deduplica',
    type: 'patch',
    changes: [
      'Aggiunto il timestamp reale di completamento (completedAt) con visualizzazione dell\'ora esatta nel Diario al momento della spunta.',
      'Le modifiche successive a un\'attività già completata non creano duplicati e non spostano la data nel Diario; se l\'attività viene riaperta (non più completata) o un evento viene eliminato, spariscono automaticamente dal Diario.',
    ],
  },
  {
    version: '1.7.4',
    date: '16/12/2026',
    title: 'Nascondi Attività Eseguite nel Giorno & Spunta Stato nel Modale Task',
    type: 'patch',
    changes: [
      'Nascoste le attività già completate (spuntate) dalle viste Giorno, Settimana e Mese dell\'Agenda (restano consultabili nella sezione Task e nel Diario).',
      'Aggiunta la spunta di stato (Da fare / Eseguita) direttamente nel modale Modifica / Nuova Attività e preservato il collegamento googleTaskId al salvataggio.',
    ],
  },
  {
    version: '1.7.3',
    date: '16/12/2026',
    title: 'Fix Sincronizzazione Cloud-First, Timeout & Aggiornamento Task',
    type: 'patch',
    changes: [
      'Aggiunti timeout di rete alle chiamate Google API e ottimizzato l\'aggiornamento dei task su Drive per evitare blocchi o rotazioni infinite dello spinner di sincronizzazione.',
      'Risolto il mancato aggiornamento dei task spuntati su PC (confronto numerico dei timestamp, protezione da clock skew per modifiche esplicite e blocco sovrascritture da polling in background).',
      'Rafforzata la priorità al cloud su tutte le sincronizzazioni (Task, Google Tasks, Categorie, Note, Diario, Eventi e Allegati) con serializzazione delle operazioni.',
    ],
  },
  {
    version: '1.7.2',
    date: '11/12/2026',
    title: 'Area Drag & Drop Allegati Solo su PC / ChromeOS',
    type: 'patch',
    changes: [
      'Nascosta la fascia "Trascina qui qualsiasi file" nella vista Allegati sui dispositivi touch/cellulari per recuperare spazio verticale, mantenendola visibile su PC e ChromeOS (e durante il caricamento).',
    ],
  },
  {
    version: '1.7.2',
    date: '11/12/2026',
    title: 'Memoria Locale Ultima Vista Agenda',
    type: 'patch',
    changes: [
      'Memorizzata in locale (localStorage) l\'ultima vista selezionata nell\'Agenda (Giorno, Settimana, Mese o Agenda) per riaprirla automaticamente al successivo accesso.',
    ],
  },
  {
    version: '1.7.2',
    date: '11/12/2026',
    title: 'Avvio Istantaneo Cache-First & Sync Cloud in Background',
    type: 'minor',
    changes: [
      'Avvio immediato dell\'app caricando istantaneamente eventi, task, note, diario e allegati dalla cache locale IndexedDB senza schermata di attesa.',
      'Sincronizzazione cloud automatica in background con Google Calendar & Drive che invia eventuali modifiche offline e aggiorna la cache locale.',
      'Rimossa la pulizia automatica delle cache PWA/Drive ad ogni nuovo avvio di sessione (mantenuta solo su collegamento OAuth o sync manuale).',
    ],
  },
  {
    version: '1.6.0',
    date: '11/12/2026',
    title: 'Grafica Stile Any.do & Sync Chiave Gemini Multi-Dispositivo',
    type: 'minor',
    changes: [
      'Nuova grafica ispirata ad Any.do: sfondo pulito, spunte circolari, pillole blu elettrico, quick-add arrotondato e banner My Day.',
      'Sincronizzazione automatica della Gemini API Key su Google Drive privato (_settings.json) per usarla su tutti i dispositivi collegati.',
      'Sincronizzazione rapida automatica calendari e task ogni 12s e al ritorno sull\'app.',
    ],
  },
  {
    version: '1.5.0',
    date: '11/12/2026',
    title: 'Assistente Gemini AI, Sync Google Tasks & Stile Any.do',
    type: 'minor',
    changes: [
      'Aggiunto Assistente AI Gemini integrato (stile Any.do) con comandi in linguaggio naturale, input vocale e creazione rapida di eventi e attività.',
      'Sincronizzazione bidirezionale con Google Tasks (@default) per condividere attività e promemoria con l\'app Gemini del proprio account Google.',
      'Risolta la selezione dei calendari su PC (cache locale calendari e avviso con rinnovo sessione se il token è scaduto).',
      'Aggiunti filtri rapidi temporali in stile Any.do (Oggi, Domani, Prossimi 7 giorni, Senza scadenza) nella vista Task.',
    ],
  },
  {
    version: '1.4.3',
    date: '09/12/2026',
    title: 'Cartella Drive Unica su Tutti i Dispositivi',
    type: 'patch',
    changes: [
      'Rimossa la scelta del nome cartella Google Drive: tutti i dispositivi usano sempre RicordaMi_Archivio.',
      'Eventuali nomi personalizzati salvati in precedenza vengono azzerati automaticamente.',
    ],
  },
  {
    version: '1.4.2',
    date: '04/12/2026',
    title: 'Allineamento Esatto Colori tra Impostazioni, Calendario & Multi-Dispositivo',
    type: 'patch',
    changes: [
      'Unificata la funzione di calcolo dei colori predefiniti tra Impostazioni Google e vista Calendario (eliminata la discrepanza con i colori Google originali).',
      'Assegnazione automatica esplicita dei colori standard su _settings.json al primo avvio v2 e mappatura sincronizzata tra primary e email account.',
    ],
  },
  {
    version: '1.4.0',
    date: '04/12/2026',
    title: 'Tavolozza Fissa Condivisa Colori Calendari & Sync v2 Azzerato',
    type: 'minor',
    changes: [
      'Sostituita la ruota dei colori di sistema con una tavolozza fissa condivisa da 10 colori vivaci identica su PC e cellulare.',
      'Azzeramento automatico ai colori standard condivisi (schema v2 in _settings.json) con pulsante "Colori standard" e mappatura unificata tra primary e email calendario.',
    ],
  },
  {
    version: '1.3.1',
    date: '04/12/2026',
    title: 'Fix Sincronizzazione Immediata Colori & Calendari Selezionati su Cloud',
    type: 'patch',
    changes: [
      'Risolta la mancata creazione iniziale di _settings.json per chi aveva già impostato colori e calendari prima della v1.3.0.',
      'Attesa effettiva (await) del salvataggio su Drive ad ogni cambio di calendario o colore, con aggiornamento immediato della vista Agenda e del modale Impostazioni.',
    ],
  },
  {
    version: '1.3.0',
    date: '04/12/2026',
    title: 'Sincronizzazione Unificata Preferenze & Impostazioni su Cloud (_settings.json)',
    type: 'minor',
    changes: [
      'Tutte le preferenze utente (calendari visualizzati, calendario predefinito, colori dei calendari e tema chiaro/scuro) sono ora salvate in un unico file _settings.json su Google Drive quando connesso, e gestite in locale offline.',
      'Sincronizzazione automatica multi-dispositivo tra PC e smartphone sullo stesso account Google.',
    ],
  },
  {
    version: '1.2.2',
    date: '04/12/2026',
    title: 'Sync Automatico ogni 5 Minuti & Aggiornamento Forzato PWA Mobile',
    type: 'patch',
    changes: [
      'Aggiunta sincronizzazione automatica periodica con Google Calendar & Drive ogni 5 minuti.',
      'Forzato aggiornamento immediato del Service Worker PWA (skipWaiting, clientsClaim, check al ritorno in primo piano e reload automatico).',
      'Aggiunto pulsante "Forza Aggiornamento App" nella scheda Gestione.',
    ],
  },
  {
    version: '1.2.1',
    date: '04/12/2026',
    title: 'Fix Sincronizzazione Multi-Dispositivo Task, Note, Diario & Auto-Refresh',
    type: 'patch',
    changes: [
      'Risolto il problema dei task eliminati da un dispositivo che ricomparivano sull\'altro: Google Drive è ora fonte di verità con coda separata per le sole modifiche offline.',
      'Rafforzata la sincronizzazione di Note e Diario con attesa salvataggio su Drive, filtro per cartella dedicata e bypass della cache HTTP (no-store).',
      'Aggiunto aggiornamento automatico al ritorno in primo piano della finestra/scheda.',
    ],
  },
  {
    version: '1.2.0',
    date: '04/12/2026',
    title: 'Scelta & Spostamento Calendario, Duplica Evento, Allineamento Categorie & Scheda Gestione',
    type: 'minor',
    changes: [
      'Scelta del calendario di destinazione in creazione, modifica (con spostamento automatico su Google Calendar) e duplicazione eventi.',
      'Nuova funzione Duplica con modifica sia nel modale evento (anche per calendari condivisi in sola lettura) sia nel menù a tre puntini (⋮).',
      'Allineamento automatico delle categorie realmente usate nei calendari e azzeramento di quelle inutilizzate.',
      'Nuova scheda "Gestione" in Novità & Versioni per gestione categorie, verifica utilizzi e strumenti futuri.',
    ],
  },
  {
    version: '1.1.2',
    date: '04/12/2026',
    title: 'Cache-Busting Icone Manifest PWA per Installazione Mobile',
    type: 'patch',
    changes: [
      'Aggiunto parametro di versione (?v=1.1.2) alle icone nel manifest PWA (icon-192, icon-512, icon-maskable-512) e allineato theme-color in index.html per forzare il ricaricamento immediato dell\'icona su Android.',
    ],
  },
  {
    version: '1.1.1',
    date: '04/12/2026',
    title: 'Icona PWA Adaptive/Maskable per Cellulare con Colori Vivaci',
    type: 'patch',
    changes: [
      'Ridisegnata l\'icona dell\'app con safe-zone al 66% e variante dedicata maskable (icon-maskable-512.png) così non fuoriesce dal cerchio sui launcher mobile.',
      'Colori dell\'icona e del tema PWA aggiornati a tonalità vivaci ad alto contrasto.',
    ],
  },
  {
    version: '1.1.0',
    date: '04/12/2026',
    title: 'Multi-Calendario con Colori Personalizzabili, Note Vocali Rapide & Tema Bianco/Nero Vivace',
    type: 'minor',
    changes: [
      'Supporto multi-calendario simultaneo in Agenda, inclusi i calendari condivisi in sola lettura, con colori corrispondenti per ogni calendario e selettore colore personalizzabile.',
      'Nuovo tasto microfono discreto in Note & Post-it ("premi e parla") per registrare note vocali rapide con trascrizione automatica e riascolto.',
      'Grafica del calendario più lineare e professionale con menù laterali a tre puntini (⋮), tema chiaro su base bianca, tema scuro su base nera e colori vivaci ad alto contrasto.',
      'Post-it compressi su cellulare al solo titolo con espansione al tocco; rimossa etichetta colore nella condivisione Note.',
      'Risolta la creazione di cartelle duplicate su Google Drive (cartella unica canonica RicordaMi_Archivio e blocco salvataggio JSON in radice).',
    ],
  },
  {
    version: '1.0.0',
    date: '03/12/2026',
    title: 'Prima Release Ufficiale RicordaMi con OAuth 2.0 Google Cloud Integrato',
    type: 'major',
    changes: [
      'Integrato il Client ID OAuth 2.0 ufficiale Google Cloud dell\'applicazione per l\'accesso diretto e personale al proprio Account Google.',
      'Consolidate tutte le sezioni principali: Agenda & Calendario, Diario automatico delle attività svolte, Task, Note Post-it, Documenti & Allegati e Ricerca Veloce.',
    ],
  },
  {
    version: '0.11.0',
    date: '02/12/2026',
    title: 'Diario Automatico Completo, Testate Compatte & Fix Duplicazione Task',
    type: 'minor',
    changes: [
      'Registrazione automatica nel Diario degli appuntamenti passati, dei task completati (sia per data completamento che scadenza) e delle note inserite nel giorno.',
      'Testate superiori compattate su Agenda, Diario, Task, Note e Documenti con caratteri e spaziature ridimensionati.',
      'Risolto il bug di duplicazione/triplicazione dei task al completamento con deduplicazione automatica su server e client.',
    ],
  },
  {
    version: '0.10.1',
    date: '02/12/2026',
    title: 'Diario dopo Agenda e Scheda Allegati rinominata in Documenti',
    type: 'patch',
    changes: [
      'Spostata la scheda "Diario" subito dopo "Agenda" nella barra di navigazione desktop e mobile (ordine: Agenda, Diario, Task, Note, Documenti).',
      'Rinominata la scheda "Allegati" in "Documenti" nella barra di navigazione.',
    ],
  },
  {
    version: '0.10.0',
    date: '02/12/2026',
    title: 'Diario Attività Svolte, Ricerca Veloce, Testata Fissa & Allegati con Titolo, Nota e Data',
    type: 'minor',
    changes: [
      'Nuova sezione "Diario" per annotare giorno per giorno le attività svolte (con orario, categoria e note) e rivedere automaticamente i task completati e i documenti caricati nella giornata.',
      'Gestione Allegati potenziata con inserimento/modifica di Titolo personalizzato, Nota descrittiva e Data documento (salvati anche su Google Drive), con registrazione automatica di un task completato "Documento caricato".',
      'Barra di ricerca generale veloce (Cerca... / Ctrl+K) sempre accessibile nella testata superiore per cercare istantaneamente tra Agenda, Task, Diario, Note e Allegati.',
      'Testata superiore bloccata fissa in alto: scorre esclusivamente il corpo della pagina.',
      'QR Code PWA rigenerato ad alta leggibilità con ingrandimento a tutto schermo e copia rapida dell\'indirizzo nella scheda Crediti & QR.',
    ],
  },
  {
    version: '0.9.0',
    date: '02/12/2026',
    title: 'Primo Rilascio RicordaMi (v0.9.0): Restyling Pastello, Caratteri Grandi & Account Google Personale',
    type: 'minor',
    changes: [
      'Nuova identità applicativa RicordaMi con logo, icone PWA pastello e QR Code dedicati.',
      'Rimozione completa di qualsiasi account Google pre-memorizzato: ogni utente può usare l\'app in locale oppure collegare il proprio account Google personale (Google Calendar e cartella RicordaMi_Archivio su Google Drive).',
      'Predisposizione per le credenziali identificative ufficiali Google Cloud dell\'app (VITE_GOOGLE_CLIENT_ID o configurazione diretta nelle Impostazioni Google).',
      'Nuova interfaccia grafica con colori pastello rilassanti ad alto contrasto e caratteri ingranditi per la massima leggibilità su PC, smartphone e tablet.',
      'Gestione integrata di Agenda (Giorno, Mese, Settimana, Agenda), Cose da Fare con checklist, Note Post-it, Allegati, Note Vocali e condivisione WhatsApp.',
    ],
  },
]


