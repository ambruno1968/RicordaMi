# RicordaMi — Agenda, Note, Diario, Cose da Fare, File & Spese (v2.3.4)

**RicordaMi** è un'applicazione **PWA (Progressive Web App)** moderna, ad alta leggibilità e installabile su PC, smartphone e tablet, progettata per gestire in un unico spazio **Agenda & Calendario**, **Cose da Fare (To-Do & Checklist)**, **Note Post-it** e **Documenti / Allegati / Note Vocali**.

L'app funziona immediatamente **Offline-First** sul dispositivo (tramite `IndexedDB`) e permette a ciascun utente di **collegare il proprio account Google personale** per sincronizzare impegni e file con il proprio **Google Calendar** e **Google Drive**.

- **Versione attuale:** `2.3.4`
- **Repository GitHub:** https://github.com/ambruno1968/RicordaMi
- **PWA GitHub Pages:** https://ambruno1968.github.io/RicordaMi/

---

## Caratteristiche Principali

- **Grafica Pastello ad Alta Leggibilità**:
  - Palette cromatica pastello rilassante ad alto contrasto e **caratteri ingranditi** per una lettura confortevole su qualsiasi schermo (con supporto modalità Chiara Pastello e modalità Scura).
- **Agenda & Calendario**:
  - Viste interattive **Giorno**, **Mese**, **Settimana** e **Agenda Cronologica**.
  - Condivisione rapida di singoli eventi, dell'intera giornata o di selezioni multiple su WhatsApp e tramite card PNG.
- **Cose da Fare (To-Do & Checklist)**:
  - Attività con priorità, scadenze, categorie multiple, sotto-attività spuntabili e conversione 1-Click in evento calendario.
- **Note Post-it**:
  - Bacheca di appunti rapidi in 6 tonalità pastello, fissaggio in alto (`Pin`) e condivisione grafica.
- **Allegati, Documenti & Note Vocali**:
  - Upload Drag & Drop, registrazione vocale integrata dal microfono e anteprima immediata per PDF, immagini, audio, video e testo.
- **Collegamento al Proprio Account Google**:
  - Nessun account Google pre-memorizzato: ogni utente collega in autonomia il proprio account Google personale.
  - Predisposta per il **Client ID OAuth 2.0 Web** di Google Cloud (`VITE_GOOGLE_CLIENT_ID` oppure configurabile direttamente dal pannello *Account Google* nell'interfaccia).

---

## Avvio Locale Univoco su PC

Per evitare conflitti con altre applicazioni locali, **RicordaMi** utilizza porte dedicate univoche:
- **Client Web / PWA (Vite):** `http://localhost:5188`
- **API Server Locale (Express):** `http://localhost:3088`

```bash
# Installazione dipendenze
npm install

# Avvio completo in sviluppo (Client 5188 + Server 3088)
npm run dev

# Solo Client Vite PWA (porta 5188)
npm run client:dev

# Compilazione di distribuzione PWA in /docs
npm run build
```

---

## Configurazione Credenziali Google Cloud (OAuth 2.0)

Quando saranno disponibili le credenziali identificative ufficiali dell'app da Google Cloud Console:
1. Creare un **ID client OAuth 2.0** di tipo *Applicazione Web* abilitando **Google Calendar API** e **Google Drive API**.
2. Aggiungere tra le *Origini JavaScript autorizzate*:
   - `https://ambruno1968.github.io`
   - `http://localhost:5188`
3. Impostare il Client ID in `.env` (`VITE_GOOGLE_CLIENT_ID=...`) prima della build, oppure incollarlo direttamente nel pannello **Collega Google > Credenziali Identificative App** dell'applicazione.

