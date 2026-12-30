import type { EntryType } from './types.ts'

export interface SpeseCategoryMeta {
  id: string
  label: string
  color: string // hex color for charts & dots
  badgeClass: string
  isUtilityDefault?: boolean
}

export const EXPENSE_CATEGORIES: SpeseCategoryMeta[] = [
  {
    id: 'casa',
    label: 'Casa / Affitto / Mutuo',
    color: '#4f46e5',
    badgeClass: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200',
  },
  {
    id: 'luce',
    label: 'Luce (Elettricità)',
    color: '#f59e0b',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200',
    isUtilityDefault: true,
  },
  {
    id: 'gas',
    label: 'Gas / Riscaldamento',
    color: '#f97316',
    badgeClass: 'bg-orange-100 text-orange-800 dark:bg-orange-950/60 dark:text-orange-200',
    isUtilityDefault: true,
  },
  {
    id: 'acqua',
    label: 'Acqua',
    color: '#06b6d4',
    badgeClass: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-200',
    isUtilityDefault: true,
  },
  {
    id: 'telefonia',
    label: 'Internet / Telefonia',
    color: '#0ea5e9',
    badgeClass: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-200',
    isUtilityDefault: true,
  },
  {
    id: 'rifiuti',
    label: 'Rifiuti / TARI',
    color: '#84cc16',
    badgeClass: 'bg-lime-100 text-lime-800 dark:bg-lime-950/60 dark:text-lime-200',
    isUtilityDefault: true,
  },
  {
    id: 'condominio',
    label: 'Condominio',
    color: '#6366f1',
    badgeClass: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200',
    isUtilityDefault: true,
  },
  {
    id: 'abbonamenti',
    label: 'Abbonamenti & Servizi',
    color: '#a855f7',
    badgeClass: 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-200',
  },
  {
    id: 'assicurazioni',
    label: 'Assicurazioni',
    color: '#ec4899',
    badgeClass: 'bg-pink-100 text-pink-800 dark:bg-pink-950/60 dark:text-pink-200',
  },
  {
    id: 'tasse',
    label: 'Tasse & Tributi',
    color: '#e11d48',
    badgeClass: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200',
  },
  {
    id: 'auto',
    label: 'Auto & Trasporti',
    color: '#14b8a6',
    badgeClass: 'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-200',
  },
  {
    id: 'salute',
    label: 'Salute & Farmacia',
    color: '#10b981',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200',
  },
  {
    id: 'manutenzione',
    label: 'Manutenzione & Riparazioni',
    color: '#64748b',
    badgeClass: 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200',
  },
  {
    id: 'spesa',
    label: 'Spesa alimentare & Varie',
    color: '#8b5cf6',
    badgeClass: 'bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-200',
  },
  {
    id: 'altro_uscita',
    label: 'Altro',
    color: '#94a3b8',
    badgeClass: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
]

export const INCOME_CATEGORIES: SpeseCategoryMeta[] = [
  {
    id: 'stipendio',
    label: 'Stipendio',
    color: '#10b981',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200',
  },
  {
    id: 'pensione',
    label: 'Pensione',
    color: '#059669',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200',
  },
  {
    id: 'affitto_attivo',
    label: 'Affitto attivo',
    color: '#0d9488',
    badgeClass: 'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-200',
  },
  {
    id: 'extra',
    label: 'Entrate extra / Freelance',
    color: '#06b6d4',
    badgeClass: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-950/60 dark:text-cyan-200',
  },
  {
    id: 'rimborso',
    label: 'Rimborso / Bonus',
    color: '#0ea5e9',
    badgeClass: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-200',
  },
  {
    id: 'altro_entrata',
    label: 'Altre entrate',
    color: '#64748b',
    badgeClass: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  },
]

export const UTILITY_CATEGORY_IDS = EXPENSE_CATEGORIES.filter((c) => c.isUtilityDefault).map(
  (c) => c.id
)

const ALL_CATEGORIES_MAP = new Map<string, SpeseCategoryMeta>(
  [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES].map((c) => [c.id, c])
)

export function getCategoriesForType(type: EntryType): SpeseCategoryMeta[] {
  return type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
}

export function getCategoryMeta(id: string): SpeseCategoryMeta {
  return (
    ALL_CATEGORIES_MAP.get(id) || {
      id,
      label: id || 'Altro',
      color: '#94a3b8',
      badgeClass: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    }
  )
}

export function isUtilityCategory(categoryId: string): boolean {
  return UTILITY_CATEGORY_IDS.includes(categoryId)
}

const SHORT_CATEGORY_LABELS: Record<string, string> = {
  luce: 'Luce',
  gas: 'Gas',
  acqua: 'Acqua',
  telefonia: 'Internet',
  rifiuti: 'TARI',
  condominio: 'Condominio',
  casa: 'Casa',
  abbonamenti: 'Abbonamenti',
  assicurazioni: 'Assicurazioni',
  tasse: 'Tasse',
  auto: 'Auto',
  salute: 'Salute',
  manutenzione: 'Manutenzione',
  spesa: 'Varie',
  altro_uscita: 'Altro',
}

export function getShortCategoryLabel(id: string): string {
  return SHORT_CATEGORY_LABELS[id] || getCategoryMeta(id).label
}

export function getEntryCategories(entry: { category: string; categories?: string[] }): string[] {
  const raw =
    Array.isArray(entry.categories) && entry.categories.length > 0
      ? entry.categories
      : [entry.category]
  const clean = Array.from(
    new Set(raw.filter((c) => typeof c === 'string' && c.trim().length > 0).map((c) => c.trim()))
  )
  return clean.length > 0 ? clean : [entry.category]
}

export function getEntryCategoryGroupKey(entry: {
  category: string
  categories?: string[]
}): string {
  const cats = getEntryCategories(entry)
  return cats.length === 1 ? cats[0] : [...cats].sort().join('+')
}

export function getCategoryGroupLabel(groupKey: string): string {
  const parts = groupKey.split('+').filter(Boolean)
  if (parts.length <= 1) return getCategoryMeta(groupKey).label
  return parts.map(getShortCategoryLabel).join(' + ')
}

export function getCategoryGroupColor(groupKey: string): string {
  const first = groupKey.split('+')[0] || groupKey
  return getCategoryMeta(first).color
}

/**
 * Un movimento è trattato come utenza/bolletta (e incluso nelle medie statistiche)
 * solo quando la spunta "Segna come utenza / bolletta" è attiva (isUtility === true).
 */
export function entryHasUtilityCategory(entry: {
  category: string
  categories?: string[]
  isUtility?: boolean
}): boolean {
  return entry.isUtility === true
}

export function isIncludedInAverage(entry: {
  type: EntryType
  isUtility?: boolean
}): boolean {
  return entry.type === 'expense' && entry.isUtility === true
}
