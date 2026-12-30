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

function monthKeyFromDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function parseYearMonth(ym: string): { year: number; month: number } {
  const [y, m] = ym.split('-').map(Number)
  return { year: y || 0, month: m || 1 }
}

function monthsBetweenInclusive(startYm: string, endYm: string): number {
  const a = parseYearMonth(startYm)
  const b = parseYearMonth(endYm)
  const diff = (b.year - a.year) * 12 + (b.month - a.month) + 1
  return Math.max(1, diff)
}

export interface PeriodWindow {
  label: string
  divisorMonths: number
  startYm: string | null // inclusive YYYY-MM
  endYm: string | null // inclusive YYYY-MM
  entries: OccasionalEntry[]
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

  if (period === '3m' || period === '6m' || period === '12m') {
    const count = period === '3m' ? 3 : period === '6m' ? 6 : 12
    const startDate = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - (count - 1), 1)
    const startYm = monthKeyFromDate(startDate)
    const entries = occasional.filter((e) => {
      const ym = (e.date || '').slice(0, 7)
      return ym >= startYm && ym <= curYm
    })
    return {
      label: `Ultimi ${count} mesi`,
      divisorMonths: count,
      startYm,
      endYm: curYm,
      entries,
    }
  }

  if (period === 'year') {
    const startYm = `${selectedYear}-01`
    const endYm = `${selectedYear}-12`
    const entries = occasional.filter((e) => (e.date || '').slice(0, 4) === String(selectedYear))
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
    }
  }

  // 'all': tutto lo storico
  if (occasional.length === 0) {
    return {
      label: 'Tutto lo storico',
      divisorMonths: 1,
      startYm: null,
      endYm: null,
      entries: [],
    }
  }
  const yms = occasional
    .map((e) => (e.date || '').slice(0, 7))
    .filter((ym) => /^\d{4}-\d{2}$/.test(ym))
    .sort()
  if (yms.length === 0) {
    return {
      label: 'Tutto lo storico',
      divisorMonths: 1,
      startYm: null,
      endYm: null,
      entries: occasional,
    }
  }
  const startYm = yms[0]
  const endYm = yms[yms.length - 1]
  const divisorMonths = monthsBetweenInclusive(startYm, endYm)
  return {
    label: `Tutto lo storico (${divisorMonths} ${divisorMonths === 1 ? 'mese' : 'mesi'})`,
    divisorMonths,
    startYm,
    endYm,
    entries: occasional,
  }
}

export interface SpeseSummary {
  fixedIncomeMonthly: number
  fixedExpenseMonthly: number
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
  const activeRecurring = recurring.filter((r) => r.active)

  let fixedIncomeMonthly = 0
  let fixedExpenseMonthly = 0
  let nonMonthlyFixedReserve = 0

  for (const r of activeRecurring) {
    const monthly = getMonthlyEquivalent(r)
    if (r.type === 'income') {
      fixedIncomeMonthly += monthly
    } else {
      fixedExpenseMonthly += monthly
      if (r.frequency !== 'mensile') {
        nonMonthlyFixedReserve += monthly
      }
    }
  }

  const window = getOccasionalWindow(occasional, period, selectedYear)
  let occasionalIncomeTotal = 0
  let occasionalExpenseTotal = 0

  for (const e of window.entries) {
    if (e.type === 'income') {
      occasionalIncomeTotal += e.amount
    } else {
      occasionalExpenseTotal += e.amount
    }
  }

  const occasionalIncomeMonthlyAvg = occasionalIncomeTotal / window.divisorMonths
  const occasionalExpenseMonthlyAvg = occasionalExpenseTotal / window.divisorMonths

  const totalIncomeMonthlyAvg = fixedIncomeMonthly + occasionalIncomeMonthlyAvg
  const totalExpenseMonthlyAvg = fixedExpenseMonthly + occasionalExpenseMonthlyAvg
  const netMonthlyAvg = totalIncomeMonthlyAvg - totalExpenseMonthlyAvg

  const savingsRate =
    totalIncomeMonthlyAvg > 0 ? ((netMonthlyAvg / totalIncomeMonthlyAvg) * 100) : null

  return {
    fixedIncomeMonthly,
    fixedExpenseMonthly,
    nonMonthlyFixedReserve,
    occasionalIncomeTotal,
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
    activeRecurringCount: activeRecurring.length,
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
  const activeRecurring = recurring.filter((r) => r.active)
  const fixedIncome = activeRecurring
    .filter((r) => r.type === 'income')
    .reduce((acc, r) => acc + getMonthlyEquivalent(r), 0)
  const fixedExpense = activeRecurring
    .filter((r) => r.type === 'expense')
    .reduce((acc, r) => acc + getMonthlyEquivalent(r), 0)

  const buckets = Array.from({ length: 12 }, () => ({
    occasionalIncome: 0,
    occasionalExpense: 0,
  }))

  for (const e of occasional) {
    if ((e.date || '').slice(0, 4) !== String(year)) continue
    const monthNum = Number((e.date || '').slice(5, 7))
    if (monthNum < 1 || monthNum > 12) continue
    if (e.type === 'income') {
      buckets[monthNum - 1].occasionalIncome += e.amount
    } else {
      buckets[monthNum - 1].occasionalExpense += e.amount
    }
  }

  return buckets.map((b, idx) => {
    const totalIncome = fixedIncome + b.occasionalIncome
    const totalExpense = fixedExpense + b.occasionalExpense
    return {
      monthIndex: idx,
      label: IT_MONTHS_SHORT[idx],
      ym: `${year}-${String(idx + 1).padStart(2, '0')}`,
      fixedIncome,
      fixedExpense,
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

  for (const r of recurring) {
    if (!r.active || r.type !== type) continue
    const cur = map.get(r.category) || { fixed: 0, occ: 0 }
    cur.fixed += getMonthlyEquivalent(r)
    map.set(r.category, cur)
  }

  for (const e of window.entries) {
    if (e.type !== type) continue
    const key = getEntryCategoryGroupKey(e)
    const cur = map.get(key) || { fixed: 0, occ: 0 }
    cur.occ += e.amount / window.divisorMonths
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
}

export function computeUtilitiesStats(
  occasional: OccasionalEntry[],
  period: AveragePeriod,
  selectedYear: number
): { items: UtilityStatItem[]; totalInWindow: number; monthlyAvg: number; divisorMonths: number } {
  const window = getOccasionalWindow(occasional, period, selectedYear)
  const map = new Map<string, { total: number; count: number }>()

  for (const e of window.entries) {
    if (e.type !== 'expense') continue
    if (!entryHasUtilityCategory(e)) continue
    const key = getEntryCategoryGroupKey(e)
    const cur = map.get(key) || { total: 0, count: 0 }
    cur.total += e.amount
    cur.count += 1
    map.set(key, cur)
  }

  const items = Array.from(map.entries())
    .map(([categoryId, v]) => ({
      categoryId,
      label: getCategoryGroupLabel(categoryId),
      color: getCategoryGroupColor(categoryId),
      totalInWindow: v.total,
      monthlyAvg: v.total / window.divisorMonths,
      count: v.count,
    }))
    .sort((a, b) => b.monthlyAvg - a.monthlyAvg)

  const totalInWindow = items.reduce((s, i) => s + i.totalInWindow, 0)
  return {
    items,
    totalInWindow,
    monthlyAvg: totalInWindow / window.divisorMonths,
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
