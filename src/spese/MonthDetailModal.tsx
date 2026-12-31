import React, { useEffect, useMemo } from 'react'
import {
  X,
  ChevronLeft,
  ChevronRight,
  Calendar,
  TrendingUp,
  TrendingDown,
  Wallet,
  Repeat,
  Zap,
  Plus,
  Pencil,
  Info,
} from 'lucide-react'
import {
  FREQUENCY_OPTIONS,
  type OccasionalEntry,
  type RecurringItem,
} from './types.ts'
import {
  entryHasUtilityCategory,
  getCategoryMeta,
  getEntryCategories,
} from './categories.ts'
import { formatCurrency, formatDateIT, isRecurringActiveInYm } from './calculations.ts'

const MONTH_NAMES_IT = [
  'Gennaio',
  'Febbraio',
  'Marzo',
  'Aprile',
  'Maggio',
  'Giugno',
  'Luglio',
  'Agosto',
  'Settembre',
  'Ottobre',
  'Novembre',
  'Dicembre',
]

interface MonthDetailModalProps {
  ym: string // YYYY-MM
  recurring: RecurringItem[]
  occasional: OccasionalEntry[]
  onClose: () => void
  onChangeMonth: (nextYm: string) => void
  onEditRecurring: (item: RecurringItem) => void
  onEditOccasional: (entry: OccasionalEntry) => void
  onAddOccasionalInMonth: (ym: string) => void
}

function shiftYm(ym: string, deltaMonths: number): string {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(y || new Date().getFullYear(), (m || 1) - 1 + deltaMonths, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function formatMonthTitle(ym: string): string {
  const [y, m] = ym.split('-').map(Number)
  const name = MONTH_NAMES_IT[(m || 1) - 1] || ''
  return `${name} ${y}`
}

export const MonthDetailModal: React.FC<MonthDetailModalProps> = ({
  ym,
  recurring,
  occasional,
  onClose,
  onChangeMonth,
  onEditRecurring,
  onEditOccasional,
  onAddOccasionalInMonth,
}) => {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft') onChangeMonth(shiftYm(ym, -1))
      if (e.key === 'ArrowRight') onChangeMonth(shiftYm(ym, 1))
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [ym, onClose, onChangeMonth])

  const detail = useMemo(() => {
    const activeRecurring = recurring.filter((r) => isRecurringActiveInYm(r, ym))

    // Voci fisse STRETTAMENTE mensili (importo reale del mese, nessuna media)
    const monthlyFixedIncome = activeRecurring
      .filter((r) => r.type === 'income' && r.frequency === 'mensile')
      .sort((a, b) => (a.dueDay ?? 99) - (b.dueDay ?? 99) || b.amount - a.amount)

    const monthlyFixedExpense = activeRecurring
      .filter((r) => r.type === 'expense' && r.frequency === 'mensile')
      .sort((a, b) => (a.dueDay ?? 99) - (b.dueDay ?? 99) || b.amount - a.amount)

    // Altre voci fisse non mensili (solo promemoria informativo, escluse dal totale puntuale)
    const nonMonthlyFixed = activeRecurring
      .filter((r) => r.frequency !== 'mensile')
      .sort((a, b) => {
        if (a.type !== b.type) return a.type === 'expense' ? -1 : 1
        return b.amount - a.amount
      })

    // Movimenti occasionali e utenze con data esattamente in questo YYYY-MM
    const monthOccasional = occasional
      .filter((e) => (e.date || '').slice(0, 7) === ym)
      .sort((a, b) => (a.date || '').localeCompare(b.date || ''))

    const monthOccIncome = monthOccasional.filter((e) => e.type === 'income')
    const monthOccExpense = monthOccasional.filter((e) => e.type === 'expense')

    const fixedIncomeSum = monthlyFixedIncome.reduce((s, r) => s + r.amount, 0)
    const fixedExpenseSum = monthlyFixedExpense.reduce((s, r) => s + r.amount, 0)
    const occIncomeSum = monthOccIncome.reduce((s, e) => s + e.amount, 0)
    const occExpenseSum = monthOccExpense.reduce((s, e) => s + e.amount, 0)

    const totalIncome = fixedIncomeSum + occIncomeSum
    const totalExpense = fixedExpenseSum + occExpenseSum
    const net = totalIncome - totalExpense

    return {
      monthlyFixedIncome,
      monthlyFixedExpense,
      nonMonthlyFixed,
      monthOccIncome,
      monthOccExpense,
      fixedIncomeSum,
      fixedExpenseSum,
      occIncomeSum,
      occExpenseSum,
      totalIncome,
      totalExpense,
      net,
    }
  }, [ym, recurring, occasional])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-2xl max-h-[92dvh] flex flex-col bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        {/* Header con navigazione mese */}
        <div className="shrink-0 flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 bg-gradient-to-r from-cyan-600 to-teal-600 text-white">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <button
              type="button"
              onClick={() => onChangeMonth(shiftYm(ym, -1))}
              className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 transition cursor-pointer"
              title="Mese precedente"
              aria-label="Mese precedente"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 px-1 min-w-0">
              <Calendar className="w-4 h-4 shrink-0 text-cyan-100" />
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-black leading-tight truncate">
                  {formatMonthTitle(ym)}
                </h2>
                <p className="text-[11px] font-semibold text-cyan-100/90 leading-tight">
                  Situazione puntuale (no medie)
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onChangeMonth(shiftYm(ym, 1))}
              className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 transition cursor-pointer"
              title="Mese successivo"
              aria-label="Mese successivo"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onAddOccasionalInMonth(ym)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white text-cyan-900 hover:bg-cyan-50 text-xs font-extrabold transition cursor-pointer shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Aggiungi</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 transition cursor-pointer"
              aria-label="Chiudi"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Corpo scorrevole */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4">
          {/* KPI puntuali del mese */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="rounded-2xl p-3 bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-900/60 tabular-nums">
              <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                <span>Entrate effettive</span>
                <TrendingUp className="w-3.5 h-3.5" />
              </div>
              <p className="text-xl font-black text-emerald-800 dark:text-emerald-200 mt-1">
                {formatCurrency(detail.totalIncome)}
              </p>
              <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 mt-0.5">
                Fisse: {formatCurrency(detail.fixedIncomeSum)} · Occ.:{' '}
                {formatCurrency(detail.occIncomeSum)}
              </p>
            </div>

            <div className="rounded-2xl p-3 bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-900/60 tabular-nums">
              <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                <span>Uscite effettive</span>
                <TrendingDown className="w-3.5 h-3.5" />
              </div>
              <p className="text-xl font-black text-rose-800 dark:text-rose-200 mt-1">
                {formatCurrency(detail.totalExpense)}
              </p>
              <p className="text-[11px] text-rose-700/80 dark:text-rose-300/80 mt-0.5">
                Fisse: {formatCurrency(detail.fixedExpenseSum)} · Occ./Ut.:{' '}
                {formatCurrency(detail.occExpenseSum)}
              </p>
            </div>

            <div
              className={`rounded-2xl p-3 border tabular-nums ${
                detail.net >= 0
                  ? 'bg-cyan-50 dark:bg-cyan-950/35 border-cyan-200 dark:border-cyan-900/60'
                  : 'bg-amber-50 dark:bg-amber-950/35 border-amber-200 dark:border-amber-900/60'
              }`}
            >
              <div
                className={`flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider ${
                  detail.net >= 0
                    ? 'text-cyan-700 dark:text-cyan-300'
                    : 'text-amber-700 dark:text-amber-300'
                }`}
              >
                <span>Saldo del mese</span>
                <Wallet className="w-3.5 h-3.5" />
              </div>
              <p
                className={`text-xl font-black mt-1 ${
                  detail.net >= 0
                    ? 'text-cyan-900 dark:text-cyan-100'
                    : 'text-rose-700 dark:text-rose-300'
                }`}
              >
                {formatCurrency(detail.net, true)}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Solo voci mensili + registrate nel mese
              </p>
            </div>
          </div>

          {/* Sezione: Occasionali & Utenze del mese */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-500" />
                <span>
                  Utenze &amp; occasionali in {formatMonthTitle(ym)} (
                  {detail.monthOccExpense.length + detail.monthOccIncome.length})
                </span>
              </h3>
            </div>

            {detail.monthOccExpense.length === 0 && detail.monthOccIncome.length === 0 ? (
              <div className="rounded-2xl p-4 bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 text-center">
                Nessuna bolletta o spesa/entrata occasionale registrata in questo mese.
              </div>
            ) : (
              <div className="space-y-1.5">
                {[...detail.monthOccIncome, ...detail.monthOccExpense]
                  .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
                  .map((entry) => {
                    const entryCats = getEntryCategories(entry)
                    const cat = getCategoryMeta(entryCats[0])
                    const isUtil = entryHasUtilityCategory(entry)
                    return (
                      <div
                        key={entry.id}
                        className="rounded-xl px-3.5 py-2.5 bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <span
                            className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                            style={{ backgroundColor: cat.color }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                                {entry.name}
                              </span>
                              {entryCats.map((catId) => {
                                const meta = getCategoryMeta(catId)
                                return (
                                  <span
                                    key={catId}
                                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${meta.badgeClass}`}
                                  >
                                    {meta.label}
                                  </span>
                                )
                              })}
                              {isUtil && entry.type === 'expense' && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200">
                                  Utenza{entry.billingPeriodMonths ? ` ${entry.billingPeriodMonths}m` : ''}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {formatDateIT(entry.date)}
                              {entry.note ? ` · ${entry.note}` : ''}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`text-sm font-black tabular-nums ${
                              entry.type === 'income'
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {entry.type === 'income' ? '+' : '-'}
                            {formatCurrency(entry.amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onEditOccasional(entry)}
                            className="p-1.5 rounded-lg text-slate-400 hover:bg-cyan-50 dark:hover:bg-cyan-950/50 hover:text-cyan-700 dark:hover:text-cyan-300 transition cursor-pointer"
                            title="Modifica movimento"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )
                  })}
              </div>
            )}
          </div>

          {/* Sezione: Fisse mensili effettive */}
          <div className="space-y-2">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
              <Repeat className="w-3.5 h-3.5 text-cyan-600" />
              <span>
                Voci fisse mensili (
                {detail.monthlyFixedIncome.length + detail.monthlyFixedExpense.length})
              </span>
            </h3>

            {detail.monthlyFixedIncome.length === 0 && detail.monthlyFixedExpense.length === 0 ? (
              <div className="rounded-2xl p-4 bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 text-center">
                Nessuna spesa o entrata fissa mensile attiva.
              </div>
            ) : (
              <div className="space-y-1.5">
                {[...detail.monthlyFixedIncome, ...detail.monthlyFixedExpense].map((item) => {
                  const cat = getCategoryMeta(item.category)
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl px-3.5 py-2.5 bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <span
                          className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                              {item.name}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${cat.badgeClass}`}
                            >
                              {cat.label}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Mensile{item.dueDay ? ` · giorno ${item.dueDay}` : ''}
                            {item.startDate ? ` · dal ${formatDateIT(item.startDate)}` : ''}
                            {item.endDate ? ` · fino al ${formatDateIT(item.endDate)}` : ''}
                            {item.note ? ` · ${item.note}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`text-sm font-black tabular-nums ${
                            item.type === 'income'
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {item.type === 'income' ? '+' : '-'}
                          {formatCurrency(item.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onEditRecurring(item)}
                          className="p-1.5 rounded-lg text-slate-400 hover:bg-cyan-50 dark:hover:bg-cyan-950/50 hover:text-cyan-700 dark:hover:text-cyan-300 transition cursor-pointer"
                          title="Modifica voce fissa"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Nota informativa: fisse non mensili (NON spalmate/mediate nel totale puntuale!) */}
          {detail.nonMonthlyFixed.length > 0 && (
            <div className="rounded-2xl p-3.5 bg-indigo-50/60 dark:bg-indigo-950/25 border border-indigo-200/70 dark:border-indigo-900/50 space-y-2">
              <div className="flex items-start gap-2 text-xs text-indigo-900 dark:text-indigo-200">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-indigo-600 dark:text-indigo-400" />
                <p>
                  <strong>Promemoria fisse non mensili</strong> (escluse dal totale puntuale di{' '}
                  {formatMonthTitle(ym)} per evitare medie; quando le paghi registrale in{' '}
                  <em>Utenze &amp; Occasionali</em> se vuoi vederle nel mese esatto):
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5 pl-6">
                {detail.nonMonthlyFixed.map((r) => {
                  const freq = FREQUENCY_OPTIONS.find((f) => f.id === r.frequency)
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => onEditRecurring(r)}
                      className="text-[11px] font-bold px-2 py-1 rounded-lg bg-white/90 dark:bg-slate-800 border border-indigo-200/80 dark:border-indigo-800/70 text-slate-700 dark:text-slate-200 hover:border-indigo-400 transition cursor-pointer tabular-nums"
                    >
                      {r.name}: {formatCurrency(r.amount)} {freq?.shortLabel || ''}
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
