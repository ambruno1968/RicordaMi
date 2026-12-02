// Configurazione Versione, Crediti e Storylog RicordaMi
// Standard SemVer (Semantic Versioning 2.0.0)

export const APP_VERSION = 'v0.9.0'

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
  version: '0.9.0',
  releaseDate: '2 Dicembre 2026',
  developedBy: 'Bruno Astemio (bam@68)',
  organization: 'RicordaMi',
  description:
    'PWA Agenda, Cose da Fare (To-Do), Note Post-it & Allegati sincronizzabili con il proprio Account Google personale',
  copyright: '© 2026 RicordaMi • Sviluppato da Bruno Astemio (bam@68)',
  repositoryUrl: 'https://github.com/ambruno1968/RicordaMi',
}

export const APP_STORYLOG: StorylogEntry[] = [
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
