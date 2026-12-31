// Tipi isolati per il modulo Spese (nessuna dipendenza dal resto di RicordaMi)

export type EntryType = 'income' | 'expense'

export type RecurrenceFrequency =
  | 'mensile'
  | 'bimestrale'
  | 'trimestrale'
  | 'quadrimestrale'
  | 'semestrale'
  | 'annuale'

export interface FrequencyMeta {
  id: RecurrenceFrequency
  label: string
  shortLabel: string
  monthsPerCycle: number
}

export const FREQUENCY_OPTIONS: FrequencyMeta[] = [
  { id: 'mensile', label: 'Mensile', shortLabel: '/mese', monthsPerCycle: 1 },
  { id: 'bimestrale', label: 'Bimestrale (ogni 2 mesi)', shortLabel: '/2 mesi', monthsPerCycle: 2 },
  { id: 'trimestrale', label: 'Trimestrale (ogni 3 mesi)', shortLabel: '/3 mesi', monthsPerCycle: 3 },
  { id: 'quadrimestrale', label: 'Quadrimestrale (ogni 4 mesi)', shortLabel: '/4 mesi', monthsPerCycle: 4 },
  { id: 'semestrale', label: 'Semestrale (ogni 6 mesi)', shortLabel: '/6 mesi', monthsPerCycle: 6 },
  { id: 'annuale', label: 'Annuale', shortLabel: '/anno', monthsPerCycle: 12 },
]

export const FREQUENCY_MONTHS_MAP: Record<RecurrenceFrequency, number> = {
  mensile: 1,
  bimestrale: 2,
  trimestrale: 3,
  quadrimestrale: 4,
  semestrale: 6,
  annuale: 12,
}

export interface RecurringItem {
  id: string
  type: EntryType
  name: string
  amount: number
  frequency: RecurrenceFrequency
  category: string
  dueDay?: number // 1..31
  startDate?: string // YYYY-MM-DD opzionale (decorrenza: evita di alterare i mesi passati quando si crea una nuova voce)
  endDate?: string // YYYY-MM-DD opzionale (scadenza: oltre questa data termina il conteggio)
  active: boolean
  note?: string
  createdAt: string
  updatedAt: string
}

export interface OccasionalEntry {
  id: string
  type: EntryType
  name: string
  amount: number
  date: string // YYYY-MM-DD
  category: string // categoria primaria (compatibilità retroattiva)
  categories?: string[] // multi-selezione opzionale (es. ['luce', 'gas'])
  isUtility?: boolean
  billingPeriodMonths?: number // opzionale: mesi coperti dalla bolletta (es. 2)
  note?: string
  createdAt: string
  updatedAt: string
}

export type AveragePeriod = '3m' | '6m' | '12m' | 'year' | 'all'

export interface SpeseSettings {
  averagePeriod: AveragePeriod
  selectedYear: number
}

export interface SpeseExportPayload {
  app: 'RicordaMi-Spese'
  schemaVersion: 1
  exportedAt: string
  recurring: RecurringItem[]
  occasional: OccasionalEntry[]
  settings?: SpeseSettings
}

export type SpeseSubTab = 'overview' | 'recurring' | 'occasional'
