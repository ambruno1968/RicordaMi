import {
  FREQUENCY_MONTHS_MAP,
  type AveragePeriod,
  type EntryType,
  type OccasionalEntry,
  type RecurringItem,
} from './types.ts'
import {
  entryHasUtilityCategory,
  getCategoryGroupColor,
  getCategoryGroupLabel,
  getEntryCategoryGroupKey,
  isIncludedInAverage,
} from './categories.ts'

const IT_MONTHS_SHORT = [
  'Gen',
  'Feb',
  'Mar',
  'Apr',
  'Mag',
  'Giu',
  'Lug',
  'Ago',
  'Set',
  'Ott',
  'Nov',
  'Dic',
]

export function getMonthShortLabel(monthIndex0: number): string {
  return IT_MONTHS_SHORT[monthIndex0] || ''
}

export function formatCurrency(value: number, showSign = false): string {
  const safe = Number.isFinite(value) ? value : 0
  const abs = Math.abs(safe)
  const formatted = new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(abs)
  if (safe < -0.004) return `-${formatted}`
  if (showSign && safe > 0.004) return `+${formatted}`
  return formatted
}

export function parseItalianAmount(raw: string): number {
  const cleaned = raw.trim().replace(/€/g, '').replace(/\s+/g, '')
  if (!cleaned) return NaN
  // Gestisce sia "1.234,56" che "1234.56" che "125,50"
  if (cleaned.includes(',') && cleaned.includes('.')) {
    const lastComma = cleaned.lastIndexOf(',')
    const lastDot = cleaned.lastIndexOf('.')
    if (lastComma > lastDot) {
      return Number(cleaned.replace(/\./g, '').replace(',', '.'))
    }
    return Number(cleaned.replace(/,/g, ''))
  }
  if (cleaned.includes(',')) {
    return Number(cleaned.replace(',', '.'))
  }
  return Number(cleaned)
}

export function formatDateIT(isoDate: string): string {
  if (!isoDate || isoDate.length < 10) return isoDate || ''
  const [y, m, d] = isoDate.slice(0, 10).split('-')
  if (!y || !m || !d) return isoDate
  return `${d}/${m}/${y}`
}

export function todayIsoDate(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`
}

export function getMonthlyEquivalent(item: Pick<RecurringItem, 'amount' | 'frequency'>): number {
  const divisor = FREQUENCY_MONTHS_MAP[item.frequency] || 1
  return item.amount / divisor
}

export function getAnnualEquivalent(item: Pick<RecurringItem, 'amount' | 'frequency'>): number {
  return getMonthlyEquivalent(item) * 12
}

/**
 * Restituisce true se la voce ricorrente è attiva e ricade nel mese YYYY-MM indicato
 * (rispettando `startDate` di decorrenza e `endDate` di scadenza).
 */
export function isRecurringActiveInYm(
  item: Pick<RecurringItem, 'active' | 'startDate' | 'endDate'>,
  ym: string
): boolean {
  if (!item.active) return false
  if (item.startDate && /^\d{4}-\d{2}/.test(item.startDate)) {
    if (ym < item.startDate.slice(0, 7)) return false
  }
  if (item.endDate && /^\d{4}-\d{2}/.test(item.endDate)) {
    if (ym > item.endDate.slice(0, 7)) return false
  }
  return true
}

/**
 * Restituisce true se la voce ricorrente è attiva alla data specifica (YYYY-MM-DD, default oggi).
 */
export function isRecurringActiveOnDate(
  item: Pick<RecurringItem, 'active' | 'startDate' | 'endDate'>,
  isoDate = todayIsoDate()
): boolean {
  if (!item.active) return false
  const day = isoDate.slice(0, 10)
  if (item.startDate && /^\d{4}-\d{2}-\d{2}/.test(item.startDate)) {
    if (day < item.startDate.slice(0, 10)) return false
  }
  if (item.endDate && /^\d{4}-\d{2}-\d{2}/.test(item.endDate)) {
    if (day > item.endDate.slice(0, 10)) return false
  }
  return true
}

export function isRecurringExpired(
  item: Pick<RecurringItem, 'endDate'>,
  isoDate = todayIsoDate()
): boolean {
  if (!item.endDate || !/^\d{4}-\d{2}-\d{2}/.test(item.endDate)) return false
  return item.endDate.slice(0, 10) < isoDate.slice(0, 10)
}

export function isRecurringNotStarted(
  item: Pick<RecurringItem, 'startDate'>,
  isoDate = todayIsoDate()
): boolean {
  if (!item.startDate || !/^\d{4}-\d{2}-\d{2}/.test(item.startDate)) return false
  return item.startDate.slice(0, 10) > isoDate.slice(0, 10)
}

/**
 * Restituisce il giorno precedente in formato YYYY-MM-DD (utile per chiudere una voce
 * il giorno prima dell'inizio della nuova).
 */
export function previousIsoDate(isoDate: string): string {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return todayIsoDate()
  const dt = new Date(y, m - 1, d - 1)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`
}

/**
 * Restituisce il giorno successivo in formato YYYY-MM-DD (utile per far partire la nuova
 * voce il giorno dopo la chiusura della precedente).
 */
export function nextIsoDate(isoDate: string): string {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return todayIsoDate()
  const dt = new Date(y, m - 1, d + 1)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`
}

/**
 * Restituisce il primo giorno del mese successivo in formato YYYY-MM-DD.
 */
export function firstDayOfNextMonthIso(referenceDate = new Date()): string {
  const dt = new Date(referenceDate.getFullYear(), referenceDate.getMonth() + 1, 1)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-01`
}

function getRecurringMonthlyWeight(
  item: RecurringItem,
  period: AveragePeriod,
  selectedYear: number,
  referenceDate = new Date()
): number {
  if (!item.active) return 0
  const curYear = referenceDate.getFullYear()
  if (period === 'year' && selectedYear !== curYear) {
    let activeMonths = 0
    for (let m = 1; m <= 12; m++) {
      const ym = `${selectedYear}-${String(m).padStart(2, '0')}`
      if (isRecurringActiveInYm(item, ym)) activeMonths += 1
    }
    return activeMonths / 12
  }
  const refIso = `${referenceDate.getFullYear()}-${String(referenceDate.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(referenceDate.getDate()).padStart(2, '0')}`
  return isRecurringActiveOnDate(item, refIso) ? 1 : 0
}

export function getOccasionalCoveredMonths(
  entry: Pick<OccasionalEntry, 'billingPeriodMonths'>
): number {
  const m = entry.billingPeriodMonths
  if (typeof m === 'number' && Number.isFinite(m) && m >= 1) {
    return Math.round(m)
  }
  return 1
}

export function getOccasionalMonthlyEquivalent(
  entry: Pick<OccasionalEntry, 'amount' | 'billingPeriodMonths'>
): number {
  return entry.amount / getOccasionalCoveredMonths(entry)
}

function monthKeyFromDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function parseYearMonth(ym: string): { year: number; month: number } {
  const [y, m] = ym.split('-').map(Number)
  return { year: y || 0, month: m || 1 }
}

function shiftYm(ym: string, deltaMonths: number): string {
  const { year, month } = parseYearMonth(ym)
  const d = new Date(year, month - 1 + deltaMonths, 1)
  return monthKeyFromDate(d)
}

function monthsBetweenInclusive(startYm: string, endYm: string): number {
  const a = parseYearMonth(startYm)
  const b = parseYearMonth(endYm)
  const diff = (b.year - a.year) * 12 + (b.month - a.month) + 1
  return Math.max(1, diff)
}

export interface OccasionalMonthlySlice {
  ym: string // YYYY-MM
  amount: number
  entry: OccasionalEntry
}

/**
 * Distribuisce una bolletta multi-mese (es. 2 mesi = bimestrale) pro-rata
 * sui mesi coperti che terminano nel mese della data indicata.
 * Es: 434,96 € datata 31/12/2026 con billingPeriodMonths=2 ->
 *     217,48 € su 2026-11 + 217,48 € su 2026-12.
 */
export function expandOccasionalToMonthlySlices(
  occasional: OccasionalEntry[]
): OccasionalMonthlySlice[] {
  const slices: OccasionalMonthlySlice[] = []
  for (const entry of occasional) {
    const endYm = (entry.date || '').slice(0, 7)
    if (!/^\d{4}-\d{2}$/.test(endYm)) continue
    const months = getOccasionalCoveredMonths(entry)
    const perMonth = entry.amount / months
    for (let i = 0; i < months; i++) {
      slices.push({
        ym: shiftYm(endYm, -i),
        amount: perMonth,
        entry,
      })
    }
  }
  return slices
}

export interface PeriodWindow {
  label: string
  divisorMonths: number
  startYm: string | null // inclusive YYYY-MM
  endYm: string | null // inclusive YYYY-MM
  entries: OccasionalEntry[]
  slices: OccasionalMonthlySlice[]
}

export function getOccasionalWindow(
  occasional: OccasionalEntry[],
  period: AveragePeriod,
  selectedYear: number,
  referenceDate = new Date()
): PeriodWindow {
  const curYm = monthKeyFromDate(referenceDate)
  const curYear = referenceDate.getFullYear()
  const curMonth = referenceDate.getMonth() + 1
  // Nelle medie statistiche entrano solo le spese spuntate come "utenza / bolletta"
  const averageEligible = occasional.filter(isIncludedInAverage)
  const allSlices = expandOccasionalToMonthlySlices(averageEligible)

  if (period === '3m' || period === '6m' || period === '12m') {
    const count = period === '3m' ? 3 : period === '6m' ? 6 : 12
    const startDate = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth() - (count - 1),
      1
    )
    const startYm = monthKeyFromDate(startDate)
    const slices = allSlices.filter((s) => s.ym >= startYm && s.ym <= curYm)
    const entries = averageEligible.filter((e) => {
      const ym = (e.date || '').slice(0, 7)
      return ym >= startYm && ym <= curYm
    })
    return {
      label: `Ultimi ${count} mesi`,
      divisorMonths: count,
      startYm,
      endYm: curYm,
      entries,
      slices,
    }
  }

  if (period === 'year') {
    const startYm = `${selectedYear}-01`
    const endYm = `${selectedYear}-12`
    const slices = allSlices.filter((s) => s.ym.slice(0, 4) === String(selectedYear))
    const entries = averageEligible.filter(
      (e) => (e.date || '').slice(0, 4) === String(selectedYear)
    )
    const divisorMonths = selectedYear === curYear ? Math.max(1, curMonth) : 12
    return {
      label:
        selectedYear === curYear
          ? `Anno ${selectedYear} (${divisorMonths} ${divisorMonths === 1 ? 'mese' : 'mesi'} trascorsi)`
          : `Anno ${selectedYear} (12 mesi)`,
      divisorMonths,
      startYm,
      endYm,
      entries,
      slices,
    }
  }

  // 'all': tutto lo storico (considerando solo le voci incluse in media e i relativi mesi coperti)
  if (allSlices.length === 0) {
    return {
      label: 'Tutto lo storico',
      divisorMonths: 1,
      startYm: null,
      endYm: null,
      entries: [],
      slices: [],
    }
  }
  const yms = allSlices.map((s) => s.ym).sort()
  const startYm = yms[0]
  const endYm = yms[yms.length - 1]
  const divisorMonths = monthsBetweenInclusive(startYm, endYm)
  return {
    label: `Tutto lo storico (${divisorMonths} ${divisorMonths === 1 ? 'mese' : 'mesi'})`,
    divisorMonths,
    startYm,
    endYm,
    entries: averageEligible,
    slices: allSlices,
  }
}

export interface SpeseSummary {
  fixedIncomeMonthly: number
  fixedExpenseMonthly: number
  currentFixedIncomeMonthly: number // fisse attive ad oggi (indipendente dall'anno selezionato)
  currentFixedExpenseMonthly: number // fisse attive ad oggi (indipendente dall'anno selezionato)
  nonMonthlyFixedReserve: number // accantonamento mensile per spese fisse non mensili
  occasionalIncomeTotal: number
  occasionalExpenseTotal: number
  occasionalIncomeMonthlyAvg: number
  occasionalExpenseMonthlyAvg: number
  totalIncomeMonthlyAvg: number
  totalExpenseMonthlyAvg: number
  netMonthlyAvg: number
  annualIncomeProjection: number
  annualExpenseProjection: number
  annualNetProjection: number
  divisorMonths: number
  windowLabel: string
  activeRecurringCount: number
  windowOccasionalCount: number
  savingsRate: number | null // % di entrate risparmiate
}

export function computeSummary(
  recurring: RecurringItem[],
  occasional: OccasionalEntry[],
  period: AveragePeriod,
  selectedYear: number
): SpeseSummary {
  const now = new Date()
  const todayIso = todayIsoDate()

  let fixedIncomeMonthly = 0
  let fixedExpenseMonthly = 0
  let currentFixedIncomeMonthly = 0
  let currentFixedExpenseMonthly = 0
  let nonMonthlyFixedReserve = 0
  let activeRecurringCount = 0

  for (const r of recurring) {
    const monthly = getMonthlyEquivalent(r)
    const isActiveToday = isRecurringActiveOnDate(r, todayIso)
    if (isActiveToday) {
      if (r.type === 'income') currentFixedIncomeMonthly += monthly
      else currentFixedExpenseMonthly += monthly
    }

    const weight = getRecurringMonthlyWeight(r, period, selectedYear, now)
    if (weight <= 0) continue
    activeRecurringCount += 1
    const weightedMonthly = monthly * weight
    if (r.type === 'income') {
      fixedIncomeMonthly += weightedMonthly
    } else {
      fixedExpenseMonthly += weightedMonthly
      if (r.frequency !== 'mensile') {
        nonMonthlyFixedReserve += weightedMonthly
      }
    }
  }

  const window = getOccasionalWindow(occasional, period, selectedYear, now)
  // Solo le spese con spunta "Segna come utenza / bolletta" entrano nelle medie
  let occasionalExpenseTotal = 0
  for (const s of window.slices) {
    occasionalExpenseTotal += s.amount
  }

  const occasionalIncomeMonthlyAvg = 0
  const occasionalExpenseMonthlyAvg = occasionalExpenseTotal / window.divisorMonths

  const totalIncomeMonthlyAvg = fixedIncomeMonthly
  const totalExpenseMonthlyAvg = fixedExpenseMonthly + occasionalExpenseMonthlyAvg
  const netMonthlyAvg = totalIncomeMonthlyAvg - totalExpenseMonthlyAvg

  const savingsRate =
    totalIncomeMonthlyAvg > 0 ? (netMonthlyAvg / totalIncomeMonthlyAvg) * 100 : null

  return {
    fixedIncomeMonthly,
    fixedExpenseMonthly,
    currentFixedIncomeMonthly,
    currentFixedExpenseMonthly,
    nonMonthlyFixedReserve,
    occasionalIncomeTotal: 0,
    occasionalExpenseTotal,
    occasionalIncomeMonthlyAvg,
    occasionalExpenseMonthlyAvg,
    totalIncomeMonthlyAvg,
    totalExpenseMonthlyAvg,
    netMonthlyAvg,
    annualIncomeProjection: totalIncomeMonthlyAvg * 12,
    annualExpenseProjection: totalExpenseMonthlyAvg * 12,
    annualNetProjection: netMonthlyAvg * 12,
    divisorMonths: window.divisorMonths,
    windowLabel: window.label,
    activeRecurringCount,
    windowOccasionalCount: window.entries.length,
    savingsRate,
  }
}

export interface MonthlySeriesPoint {
  monthIndex: number // 0..11
  label: string
  ym: string
  fixedIncome: number
  fixedExpense: number
  occasionalIncome: number
  occasionalExpense: number
  totalIncome: number
  totalExpense: number
  net: number
}

export function computeMonthlySeries(
  recurring: RecurringItem[],
  occasional: OccasionalEntry[],
  year: number
): MonthlySeriesPoint[] {
  const buckets = Array.from({ length: 12 }, (_, idx) => {
    const ym = `${year}-${String(idx + 1).padStart(2, '0')}`
    let fixedIncome = 0
    let fixedExpense = 0
    for (const r of recurring) {
      if (!isRecurringActiveInYm(r, ym)) continue
      const monthly = getMonthlyEquivalent(r)
      if (r.type === 'income') fixedIncome += monthly
      else fixedExpense += monthly
    }
    return {
      fixedIncome,
      fixedExpense,
      occasionalIncome: 0,
      occasionalExpense: 0,
    }
  })

  // Grafico andamento mensile:
  // - Spese con spunta utenza/bolletta: ripartite pro-rata sui mesi coperti
  // - Altre uscite ed entrate occasionali: mostrate solo nel mese della loro data
  for (const entry of occasional) {
    if (isIncludedInAverage(entry)) {
      const slices = expandOccasionalToMonthlySlices([entry])
      for (const s of slices) {
        if (s.ym.slice(0, 4) !== String(year)) continue
        const monthNum = Number(s.ym.slice(5, 7))
        if (monthNum < 1 || monthNum > 12) continue
        buckets[monthNum - 1].occasionalExpense += s.amount
      }
      continue
    }
    const ym = (entry.date || '').slice(0, 7)
    if (ym.slice(0, 4) !== String(year)) continue
    const monthNum = Number(ym.slice(5, 7))
    if (monthNum < 1 || monthNum > 12) continue
    if (entry.type === 'income') {
      buckets[monthNum - 1].occasionalIncome += entry.amount
    } else {
      buckets[monthNum - 1].occasionalExpense += entry.amount
    }
  }

  return buckets.map((b, idx) => {
    const totalIncome = b.fixedIncome + b.occasionalIncome
    const totalExpense = b.fixedExpense + b.occasionalExpense
    return {
      monthIndex: idx,
      label: IT_MONTHS_SHORT[idx],
      ym: `${year}-${String(idx + 1).padStart(2, '0')}`,
      fixedIncome: b.fixedIncome,
      fixedExpense: b.fixedExpense,
      occasionalIncome: b.occasionalIncome,
      occasionalExpense: b.occasionalExpense,
      totalIncome,
      totalExpense,
      net: totalIncome - totalExpense,
    }
  })
}

export interface CategoryBreakdownItem {
  categoryId: string
  label: string
  color: string
  fixedMonthly: number
  occasionalMonthlyAvg: number
  totalMonthly: number
  sharePct: number
}

export function computeCategoryBreakdown(
  recurring: RecurringItem[],
  occasional: OccasionalEntry[],
  type: EntryType,
  period: AveragePeriod,
  selectedYear: number
): CategoryBreakdownItem[] {
  const map = new Map<string, { fixed: number; occ: number }>()
  const window = getOccasionalWindow(occasional, period, selectedYear)

  const now = new Date()
  for (const r of recurring) {
    if (r.type !== type) continue
    const weight = getRecurringMonthlyWeight(r, period, selectedYear, now)
    if (weight <= 0) continue
    const cur = map.get(r.category) || { fixed: 0, occ: 0 }
    cur.fixed += getMonthlyEquivalent(r) * weight
    map.set(r.category, cur)
  }

  for (const s of window.slices) {
    if (s.entry.type !== type) continue
    const key = getEntryCategoryGroupKey(s.entry)
    const cur = map.get(key) || { fixed: 0, occ: 0 }
    cur.occ += s.amount / window.divisorMonths
    map.set(key, cur)
  }

  const totalAll = Array.from(map.values()).reduce((sum, v) => sum + v.fixed + v.occ, 0)

  return Array.from(map.entries())
    .map(([categoryId, v]) => {
      const totalMonthly = v.fixed + v.occ
      return {
        categoryId,
        label: getCategoryGroupLabel(categoryId),
        color: getCategoryGroupColor(categoryId),
        fixedMonthly: v.fixed,
        occasionalMonthlyAvg: v.occ,
        totalMonthly,
        sharePct: totalAll > 0 ? (totalMonthly / totalAll) * 100 : 0,
      }
    })
    .filter((item) => item.totalMonthly > 0.004)
    .sort((a, b) => b.totalMonthly - a.totalMonthly)
}

export interface UtilityStatItem {
  categoryId: string
  label: string
  color: string
  totalInWindow: number
  monthlyAvg: number
  count: number
  coveredMonths: number
  usesCoveredMonths: boolean
}

export function computeUtilitiesStats(
  occasional: OccasionalEntry[],
  period: AveragePeriod,
  selectedYear: number
): { items: UtilityStatItem[]; totalInWindow: number; monthlyAvg: number; divisorMonths: number } {
  const window = getOccasionalWindow(occasional, period, selectedYear)
  const map = new Map<
    string,
    { total: number; count: number; coveredMonths: number; hasExplicitMulti: boolean }
  >()

  for (const e of window.entries) {
    if (e.type !== 'expense') continue
    if (!entryHasUtilityCategory(e)) continue
    const key = getEntryCategoryGroupKey(e)
    const cur = map.get(key) || {
      total: 0,
      count: 0,
      coveredMonths: 0,
      hasExplicitMulti: false,
    }
    const months = getOccasionalCoveredMonths(e)
    cur.total += e.amount
    cur.count += 1
    cur.coveredMonths += months
    if (months > 1) cur.hasExplicitMulti = true
    map.set(key, cur)
  }

  const items = Array.from(map.entries())
    .map(([categoryId, v]) => {
      const usesCoveredMonths = v.hasExplicitMulti && v.coveredMonths > 0
      const divisor = usesCoveredMonths ? v.coveredMonths : window.divisorMonths
      return {
        categoryId,
        label: getCategoryGroupLabel(categoryId),
        color: getCategoryGroupColor(categoryId),
        totalInWindow: v.total,
        monthlyAvg: v.total / Math.max(1, divisor),
        count: v.count,
        coveredMonths: v.coveredMonths,
        usesCoveredMonths,
      }
    })
    .sort((a, b) => b.monthlyAvg - a.monthlyAvg)

  const totalInWindow = items.reduce((s, i) => s + i.totalInWindow, 0)
  const monthlyAvg = items.reduce((s, i) => s + i.monthlyAvg, 0)
  return {
    items,
    totalInWindow,
    monthlyAvg,
    divisorMonths: window.divisorMonths,
  }
}

export function getAvailableYears(occasional: OccasionalEntry[]): number[] {
  const currentYear = new Date().getFullYear()
  const years = new Set<number>([currentYear, currentYear - 1])
  for (const e of occasional) {
    const y = Number((e.date || '').slice(0, 4))
    if (y >= 2000 && y <= 2100) years.add(y)
  }
  return Array.from(years).sort((a, b) => b - a)
}
