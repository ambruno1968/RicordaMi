import React, { useState } from 'react'
import { Zap, BarChart3, PieChart } from 'lucide-react'
import {
  formatCurrency,
  type CategoryBreakdownItem,
  type MonthlySeriesPoint,
  type UtilityStatItem,
} from './calculations.ts'

interface MonthlyChartProps {
  series: MonthlySeriesPoint[]
  year: number
  avgIncome: number
  avgExpense: number
  onSelectMonth?: (ym: string) => void
}

export const MonthlyBarChart: React.FC<MonthlyChartProps> = ({
  series,
  year,
  avgIncome,
  avgExpense,
  onSelectMonth,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null)
  const maxVal = Math.max(
    100,
    ...series.map((p) => Math.max(p.totalIncome, p.totalExpense)),
    avgIncome,
    avgExpense
  )

  const hovered = hoveredIdx !== null ? series[hoveredIdx] : null

  return (
    <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-cyan-100 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
              Andamento mensile {year}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Quota fissa mensile + occasionali/utenze registrate nel mese
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs font-bold">
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
            Entrate
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" />
            Uscite
          </span>
        </div>
      </div>

      {/* Tooltip / dettaglio mese selezionato */}
      <div className="min-h-[34px] px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        {hovered ? (
          <>
            <span className="font-extrabold text-slate-800 dark:text-slate-100">
              {hovered.label} {year}
            </span>
            <div className="flex flex-wrap items-center gap-3 tabular-nums">
              <span className="text-emerald-700 dark:text-emerald-300 font-bold">
                Entrate: {formatCurrency(hovered.totalIncome)}
              </span>
              <span className="text-rose-700 dark:text-rose-300 font-bold">
                Uscite: {formatCurrency(hovered.totalExpense)}
              </span>
              <span
                className={`font-extrabold ${
                  hovered.net >= 0
                    ? 'text-cyan-700 dark:text-cyan-300'
                    : 'text-rose-700 dark:text-rose-300'
                }`}
              >
                Saldo: {formatCurrency(hovered.net, true)}
              </span>
            </div>
          </>
        ) : (
          <span className="text-slate-500 dark:text-slate-400">
            Clicca un mese per aprire la <strong>situazione puntuale</strong> (entrate, uscite e movimenti effettivi, senza medie).
          </span>
        )}
      </div>

      {/* Barre 12 mesi */}
      <div className="overflow-x-auto pb-1">
        <div className="min-w-[460px] h-44 sm:h-48 grid grid-cols-12 gap-1.5 sm:gap-2 items-end pt-3 px-1">
          {series.map((p, idx) => {
            const incPct = Math.max(p.totalIncome > 0 ? 3 : 0, (p.totalIncome / maxVal) * 100)
            const expPct = Math.max(p.totalExpense > 0 ? 3 : 0, (p.totalExpense / maxVal) * 100)
            const isActive = hoveredIdx === idx
            return (
              <button
                key={p.ym}
                type="button"
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onFocus={() => setHoveredIdx(idx)}
                onClick={() => {
                  setHoveredIdx(idx)
                  onSelectMonth?.(p.ym)
                }}
                title={`Apri situazione puntuale di ${p.label} ${year}`}
                className={`flex flex-col items-center h-full justify-end gap-1.5 rounded-xl px-0.5 py-1 transition cursor-pointer ${
                  isActive ? 'bg-cyan-50/90 dark:bg-cyan-950/40 ring-1 ring-cyan-300/70' : 'hover:bg-slate-100/70 dark:hover:bg-slate-800/50'
                }`}
                aria-label={`${p.label} ${year}: entrate ${formatCurrency(p.totalIncome)}, uscite ${formatCurrency(p.totalExpense)}`}
              >
                <div className="w-full flex-1 flex items-end justify-center gap-0.5 sm:gap-1 min-h-0">
                  <div
                    className="w-2.5 sm:w-3 rounded-t-md bg-gradient-to-t from-emerald-600 to-emerald-400 transition-all duration-300"
                    style={{ height: `${incPct}%` }}
                  />
                  <div
                    className="w-2.5 sm:w-3 rounded-t-md bg-gradient-to-t from-rose-600 to-rose-400 transition-all duration-300"
                    style={{ height: `${expPct}%` }}
                  />
                </div>
                <span
                  className={`text-[10px] sm:text-[11px] font-bold ${
                    isActive
                      ? 'text-cyan-700 dark:text-cyan-300'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {p.label}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

interface CategoryBreakdownCardProps {
  title: string
  subtitle: string
  items: CategoryBreakdownItem[]
  emptyText: string
}

export const CategoryBreakdownCard: React.FC<CategoryBreakdownCardProps> = ({
  title,
  subtitle,
  items,
  emptyText,
}) => {
  return (
    <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-3">
      <div className="flex items-center gap-2">
        <div className="p-2 rounded-xl bg-violet-100 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300">
          <PieChart className="w-4 h-4" />
        </div>
        <div>
          <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
            {title}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 py-4 text-center">
          {emptyText}
        </p>
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => (
            <div key={item.categoryId} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="font-bold text-slate-800 dark:text-slate-100 truncate">
                    {item.label}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-400 shrink-0 tabular-nums">
                    {item.sharePct.toFixed(1)}%
                  </span>
                </div>
                <span className="font-extrabold text-slate-900 dark:text-white shrink-0 tabular-nums">
                  {formatCurrency(item.totalMonthly)}
                  <span className="text-[11px] font-semibold text-slate-400">/mese</span>
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(100, Math.max(2, item.sharePct))}%`,
                    backgroundColor: item.color,
                  }}
                />
              </div>
              {item.fixedMonthly > 0.004 && item.occasionalMonthlyAvg > 0.004 && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                  Fisso: {formatCurrency(item.fixedMonthly)} · Occasionale/utenze: {formatCurrency(item.occasionalMonthlyAvg)}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

interface UtilitiesCardProps {
  items: UtilityStatItem[]
  totalInWindow: number
  monthlyAvg: number
  divisorMonths: number
}

export const UtilitiesSummaryCard: React.FC<UtilitiesCardProps> = ({
  items,
  totalInWindow,
  monthlyAvg,
  divisorMonths,
}) => {
  return (
    <div className="glass-panel rounded-2xl p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
              Media utenze &amp; bollette occasionali
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Calcolata su {divisorMonths} {divisorMonths === 1 ? 'mese' : 'mesi'}
            </p>
          </div>
        </div>
        <div className="text-right tabular-nums">
          <p className="text-sm sm:text-base font-black text-amber-700 dark:text-amber-300">
            {formatCurrency(monthlyAvg)}
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">/mese</span>
          </p>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Totale periodo: {formatCurrency(totalInWindow)}
          </p>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 py-3 text-center">
          Nessuna bolletta o utenza occasionale registrata nel periodo selezionato.
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {items.map((u) => (
            <div
              key={u.categoryId}
              className="rounded-xl p-3 bg-slate-50/90 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: u.color }}
                  />
                  <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                    {u.label}
                  </span>
                </div>
                <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 shrink-0">
                  {u.count} {u.count === 1 ? 'voce' : 'voci'}
                </span>
              </div>
              <p className="text-base font-black text-slate-900 dark:text-white tabular-nums">
                {formatCurrency(u.monthlyAvg)}
                <span className="text-xs font-semibold text-slate-400">/mese</span>
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                Totale: {formatCurrency(u.totalInWindow)}
                {u.usesCoveredMonths ? ` · ${u.coveredMonths} mesi coperti` : ''}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
