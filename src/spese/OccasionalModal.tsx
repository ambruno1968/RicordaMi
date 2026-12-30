import React, { useState, useEffect } from 'react'
import { X, Zap, Trash2, Check } from 'lucide-react'
import type { EntryType, OccasionalEntry } from './types.ts'
import {
  getCategoriesForType,
  getEntryCategories,
  getShortCategoryLabel,
  isUtilityCategory,
} from './categories.ts'
import { formatCurrency, parseItalianAmount, todayIsoDate } from './calculations.ts'

interface OccasionalModalProps {
  entry: OccasionalEntry | null
  defaultType?: EntryType
  defaultUtility?: boolean
  defaultDate?: string
  onClose: () => void
  onSave: (entry: OccasionalEntry) => Promise<void> | void
  onDelete?: (id: string) => Promise<void> | void
}

const UTILITY_QUICK_PRESETS = [
  { label: 'Luce', category: 'luce' },
  { label: 'Gas', category: 'gas' },
  { label: 'Acqua', category: 'acqua' },
  { label: 'Internet', category: 'telefonia' },
  { label: 'TARI', category: 'rifiuti' },
  { label: 'Condominio', category: 'condominio' },
]

function buildUtilityAutoName(selectedCats: string[]): string {
  const ordered = UTILITY_QUICK_PRESETS.map((p) => p.category).filter((id) =>
    selectedCats.includes(id)
  )
  const rest = selectedCats.filter((id) => !ordered.includes(id))
  const finalIds = [...ordered, ...rest]
  if (finalIds.length === 0) return ''
  if (finalIds.length === 1 && finalIds[0] === 'condominio') return 'Quota Condominio'
  const labels = finalIds.map(getShortCategoryLabel)
  return `Bolletta ${labels.join(' + ')}`
}

export const OccasionalModal: React.FC<OccasionalModalProps> = ({
  entry,
  defaultType = 'expense',
  defaultUtility = false,
  defaultDate,
  onClose,
  onSave,
  onDelete,
}) => {
  const initialCategory =
    entry?.category ??
    (defaultType === 'income' ? 'rimborso' : defaultUtility ? 'luce' : 'manutenzione')
  const initialCategories = entry ? getEntryCategories(entry) : [initialCategory]

  const [type, setType] = useState<EntryType>(entry?.type ?? defaultType)
  const [name, setName] = useState(entry?.name ?? '')
  const [autoNameDirty, setAutoNameDirty] = useState<boolean>(Boolean(entry))
  const [amountStr, setAmountStr] = useState(
    entry ? entry.amount.toFixed(2).replace('.', ',') : ''
  )
  const [date, setDate] = useState(entry?.date ?? defaultDate ?? todayIsoDate())
  const [selectedCategories, setSelectedCategories] = useState<string[]>(initialCategories)
  const [isUtility, setIsUtility] = useState<boolean>(
    entry
      ? entry.isUtility === true
      : defaultType === 'expense' && defaultUtility
  )
  const [billingMonthsStr, setBillingMonthsStr] = useState(
    entry?.billingPeriodMonths ? String(entry.billingPeriodMonths) : ''
  )
  const [note, setNote] = useState(entry?.note ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [onClose])

  const categories = getCategoriesForType(type)
  const primaryCategory = selectedCategories[0] || categories[0].id
  const hasMultipleSelected = selectedCategories.length > 1

  function handleTypeChange(nextType: EntryType) {
    setType(nextType)
    const nextCats = getCategoriesForType(nextType)
    const validCurrent = selectedCategories.filter((id) => nextCats.some((c) => c.id === id))
    if (validCurrent.length === 0) {
      const nextCat = nextCats[0].id
      setSelectedCategories([nextCat])
      setIsUtility(nextType === 'expense' && isUtilityCategory(nextCat))
    } else {
      setSelectedCategories(validCurrent)
      if (nextType === 'income') setIsUtility(false)
    }
  }

  function handleSingleCategoryChange(nextCat: string) {
    setSelectedCategories([nextCat])
  }

  function handleToggleUtilityPreset(catId: string) {
    const onlyUtilities = selectedCategories.filter(isUtilityCategory)
    const isAlreadySelected = onlyUtilities.includes(catId)

    let next: string[]
    if (isAlreadySelected) {
      next = onlyUtilities.filter((id) => id !== catId)
      if (next.length === 0) {
        // Mantiene almeno una voce selezionata se è l'ultima
        return
      }
    } else {
      next = [...onlyUtilities, catId]
    }

    // Ordine coerente con i chip (es. Luce + Gas invece di Gas + Luce)
    const ordered = UTILITY_QUICK_PRESETS.map((p) => p.category).filter((id) => next.includes(id))
    const finalSelection = ordered.length > 0 ? ordered : next

    setSelectedCategories(finalSelection)
    setIsUtility(true)
    if (!autoNameDirty || !name.trim() || name.startsWith('Bolletta ') || name === 'Quota Condominio') {
      setName(buildUtilityAutoName(finalSelection))
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('Inserisci una descrizione (es. Bolletta Luce + Gas, Tagliando auto, Rimborso).')
      return
    }
    const parsedAmount = parseItalianAmount(amountStr)
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Inserisci un importo valido maggiore di 0.')
      return
    }
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('Seleziona una data valida.')
      return
    }

    let billingPeriodMonths: number | undefined
    if (billingMonthsStr.trim()) {
      const m = Number(billingMonthsStr.trim())
      if (Number.isInteger(m) && m >= 1 && m <= 24) {
        billingPeriodMonths = m
      }
    }

    const finalCategories =
      selectedCategories.length > 0 ? selectedCategories : [primaryCategory]
    const nowIso = new Date().toISOString()
    const payload: OccasionalEntry = {
      id: entry?.id ?? `occ_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type,
      name: trimmedName,
      amount: Math.round(parsedAmount * 100) / 100,
      date,
      category: finalCategories[0],
      categories: finalCategories.length > 1 ? finalCategories : undefined,
      isUtility: type === 'expense' ? isUtility : false,
      billingPeriodMonths: type === 'expense' && isUtility ? billingPeriodMonths : undefined,
      note: note.trim() || undefined,
      createdAt: entry?.createdAt ?? nowIso,
      updatedAt: nowIso,
    }

    setSaving(true)
    try {
      await onSave(payload)
      onClose()
    } catch {
      setError('Errore durante il salvataggio. Riprova.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150">
      <div className="w-full max-w-lg max-h-[92dvh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800">
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 shrink-0">
              <Zap className="w-4 h-4" />
            </div>
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
              {entry ? 'Modifica movimento' : 'Nuova utenza o movimento occasionale'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            aria-label="Chiudi"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Tipo: Uscita / Entrata */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              className={`py-2 rounded-xl text-sm font-extrabold transition cursor-pointer ${
                type === 'expense'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Uscita / Bolletta
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('income')}
              className={`py-2 rounded-xl text-sm font-extrabold transition cursor-pointer ${
                type === 'income'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Entrata occasionale
            </button>
          </div>

          {/* Preset rapidi utenze — multi-selezione (es. Luce + Gas bolletta unica) */}
          {type === 'expense' && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  Scelta rapida utenze (multiselezione)
                </p>
                {hasMultipleSelected && (
                  <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                    Bolletta unica ({selectedCategories.length})
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {UTILITY_QUICK_PRESETS.map((p) => {
                  const isActive = isUtility && selectedCategories.includes(p.category)
                  return (
                    <button
                      key={p.category}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => handleToggleUtilityPreset(p.category)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                        isActive
                          ? 'bg-amber-100 dark:bg-amber-950/60 border-amber-400 dark:border-amber-600 text-amber-900 dark:text-amber-200 shadow-2xs'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      {isActive && <Check className="w-3 h-3 shrink-0" />}
                      <span>{p.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Descrizione */}
          <div className="space-y-1">
            <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Descrizione *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                setAutoNameDirty(true)
              }}
              placeholder={
                type === 'income'
                  ? 'es. Rimborso 730, Vendita usato, Bonus'
                  : 'es. Bolletta Luce + Gas, Riparazione caldaia'
              }
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-cyan-500"
            />
          </div>

          {/* Importo + Data */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Importo (€) *
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="es. 138,40"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-extrabold tabular-nums text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-cyan-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Data *
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white focus:border-cyan-500"
              />
            </div>
          </div>

          {/* Categoria */}
          <div className="space-y-1">
            <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {hasMultipleSelected ? 'Categorie selezionate (bolletta unica)' : 'Categoria'}
            </label>
            {hasMultipleSelected ? (
              <div className="w-full px-3.5 py-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-extrabold text-amber-900 dark:text-amber-200">
                  {selectedCategories.map(getShortCategoryLabel).join(' + ')}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedCategories([selectedCategories[0]])}
                  className="text-xs font-bold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer"
                >
                  Torna a singola
                </button>
              </div>
            ) : (
              <select
                value={primaryCategory}
                onChange={(e) => handleSingleCategoryChange(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white focus:border-cyan-500"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Flag utenza + mesi coperti */}
          {type === 'expense' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
              <button
                type="button"
                onClick={() => {
                  setIsUtility((v) => {
                    const next = !v
                    if (!next && selectedCategories.length > 1) {
                      setSelectedCategories([selectedCategories[0]])
                    }
                    return next
                  })
                }}
                className={`sm:col-span-2 flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-bold transition cursor-pointer ${
                  isUtility
                    ? 'bg-amber-50 dark:bg-amber-950/35 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 text-left">
                  <Zap className="w-4 h-4 shrink-0" />
                  <span>
                    <span className="block leading-tight">Segna come utenza / bolletta</span>
                    <span className="block text-[10px] font-semibold opacity-80 leading-tight">
                      {isUtility
                        ? 'Inclusa nelle medie statistiche'
                        : 'Esclusa dalle medie (solo sul mese)'}
                    </span>
                  </span>
                </span>
                <span
                  className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${
                    isUtility
                      ? 'bg-amber-500 text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-transparent'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                </span>
              </button>

              {isUtility && (
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={billingMonthsStr}
                  onChange={(e) => setBillingMonthsStr(e.target.value)}
                  placeholder="Mesi (es. 2)"
                  title="Numero mesi coperti dalla bolletta (usato per calcolare la media mensile effettiva)"
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-cyan-500"
                />
              )}
            </div>
          )}

          {/* Anteprima media mensile per bolletta plurimensile */}
          {type === 'expense' &&
            isUtility &&
            (() => {
              const amt = parseItalianAmount(amountStr)
              const m = Number(billingMonthsStr.trim())
              if (!Number.isFinite(amt) || amt <= 0 || !Number.isInteger(m) || m < 2 || m > 24) {
                return null
              }
              return (
                <div className="px-3.5 py-2 rounded-xl bg-amber-50/80 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-800/70 text-xs sm:text-sm font-bold text-amber-900 dark:text-amber-200 tabular-nums">
                  Quota mensile effettiva:{' '}
                  <strong className="font-black">{formatCurrency(amt / m)}/mese</strong>{' '}
                  <span className="text-xs font-semibold opacity-80">
                    ({formatCurrency(amt)} ÷ {m} mesi coperti)
                  </span>
                </div>
              )
            })()}

          {/* Note */}
          <div className="space-y-1">
            <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Note (opzionale)
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Fornitore, numero fattura, consumo kWh/Smc..."
              className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-cyan-500 resize-none"
            />
          </div>

          {error && (
            <p className="text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-800">
              {error}
            </p>
          )}

          {/* Azioni */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            {entry && onDelete ? (
              <button
                type="button"
                onClick={async () => {
                  if (window.confirm(`Eliminare "${entry.name}"?`)) {
                    await onDelete(entry.id)
                    onClose()
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Elimina</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl text-sm font-extrabold bg-gradient-to-r from-cyan-600 to-teal-500 text-white shadow-sm hover:opacity-95 transition cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Salvataggio...' : entry ? 'Salva modifiche' : 'Registra'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
