import React, { useState, useEffect } from 'react'
import { X, Repeat, Trash2, Check, ArrowRightLeft, AlertCircle } from 'lucide-react'
import {
  FREQUENCY_OPTIONS,
  type EntryType,
  type RecurrenceFrequency,
  type RecurringItem,
} from './types.ts'
import { getCategoriesForType } from './categories.ts'
import {
  firstDayOfNextMonthIso,
  formatCurrency,
  formatDateIT,
  getAnnualEquivalent,
  getMonthlyEquivalent,
  isRecurringExpired,
  nextIsoDate,
  parseItalianAmount,
  previousIsoDate,
} from './calculations.ts'

interface RecurringModalProps {
  item: RecurringItem | null
  renewFrom?: RecurringItem | null
  defaultType?: EntryType
  onClose: () => void
  onSave: (item: RecurringItem) => Promise<void> | void
  onRenew?: (oldItem: RecurringItem, closeDate: string, newItem: RecurringItem) => Promise<void> | void
  onDelete?: (id: string) => Promise<void> | void
}

export const RecurringModal: React.FC<RecurringModalProps> = ({
  item,
  renewFrom = null,
  defaultType = 'expense',
  onClose,
  onSave,
  onRenew,
  onDelete,
}) => {
  const isRenewMode = Boolean(renewFrom)
  const seed = renewFrom ?? item
  const defaultNextStart = isRenewMode ? firstDayOfNextMonthIso() : ''
  const defaultClosePrev = isRenewMode ? previousIsoDate(defaultNextStart) : ''

  const [type, setType] = useState<EntryType>(seed?.type ?? defaultType)
  const [name, setName] = useState(seed?.name ?? '')
  const [amountStr, setAmountStr] = useState(
    seed ? seed.amount.toFixed(2).replace('.', ',') : ''
  )
  const [frequency, setFrequency] = useState<RecurrenceFrequency>(seed?.frequency ?? 'mensile')
  const [category, setCategory] = useState(
    seed?.category ?? (defaultType === 'income' ? 'stipendio' : 'casa')
  )
  const [dueDayStr, setDueDayStr] = useState(seed?.dueDay ? String(seed.dueDay) : '')
  const [closePrevDate, setClosePrevDate] = useState(defaultClosePrev)
  const [startDate, setStartDate] = useState(
    isRenewMode ? defaultNextStart : (item?.startDate ?? '')
  )
  const [endDate, setEndDate] = useState(isRenewMode ? '' : (item?.endDate ?? ''))
  const [active, setActive] = useState(isRenewMode ? true : item ? item.active : true)
  const [note, setNote] = useState(seed?.note ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [startDateTouched, setStartDateTouched] = useState(false)

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [onClose])

  const categories = getCategoriesForType(type)

  function handleTypeChange(nextType: EntryType) {
    setType(nextType)
    const nextCats = getCategoriesForType(nextType)
    if (!nextCats.some((c) => c.id === category)) {
      setCategory(nextCats[0].id)
    }
  }

  const parsedAmount = parseItalianAmount(amountStr)
  const previewMonthly =
    Number.isFinite(parsedAmount) && parsedAmount > 0
      ? getMonthlyEquivalent({ amount: parsedAmount, frequency })
      : 0
  const previewAnnual =
    Number.isFinite(parsedAmount) && parsedAmount > 0
      ? getAnnualEquivalent({ amount: parsedAmount, frequency })
      : 0

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const trimmedName = name.trim()
    if (!trimmedName) {
      setError('Inserisci un nome descrittivo (es. Affitto, Stipendio, Assicurazione).')
      return
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Inserisci un importo valido maggiore di 0.')
      return
    }
    let dueDay: number | undefined
    if (dueDayStr.trim()) {
      const parsedDay = Number(dueDayStr.trim())
      if (!Number.isInteger(parsedDay) || parsedDay < 1 || parsedDay > 31) {
        setError('Il giorno di scadenza deve essere compreso tra 1 e 31.')
        return
      }
      dueDay = parsedDay
    }

    const cleanStart = startDate.trim() || undefined
    const cleanEnd = endDate.trim() || undefined

    if (isRenewMode && renewFrom) {
      const cleanClose = closePrevDate.trim()
      if (!cleanClose) {
        setError('Indica la data di chiusura della voce precedente.')
        return
      }
      if (renewFrom.startDate && cleanClose < renewFrom.startDate) {
        setError(
          `La data di chiusura non può precedere la data di inizio della voce precedente (${formatDateIT(
            renewFrom.startDate
          )}).`
        )
        return
      }
      if (cleanStart && cleanStart < cleanClose) {
        setError('La data di decorrenza della nuova voce deve essere uguale o successiva alla chiusura della precedente.')
        return
      }
    }

    if (cleanStart && cleanEnd && cleanEnd < cleanStart) {
      setError('La data di scadenza non può precedere la data di inizio.')
      return
    }

    const nowIso = new Date().toISOString()
    const payload: RecurringItem = {
      id:
        !isRenewMode && item?.id
          ? item.id
          : `rec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type,
      name: trimmedName,
      amount: Math.round(parsedAmount * 100) / 100,
      frequency,
      category,
      dueDay,
      startDate: cleanStart,
      endDate: cleanEnd,
      active,
      note: note.trim() || undefined,
      createdAt: !isRenewMode && item?.createdAt ? item.createdAt : nowIso,
      updatedAt: nowIso,
    }

    setSaving(true)
    try {
      if (isRenewMode && renewFrom && onRenew) {
        await onRenew(renewFrom, closePrevDate.trim(), payload)
      } else {
        await onSave(payload)
      }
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
            <div className="p-2 rounded-xl bg-cyan-100 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 shrink-0">
              {isRenewMode ? <ArrowRightLeft className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
            </div>
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
              {isRenewMode
                ? 'Chiudi e crea nuova voce'
                : item
                  ? 'Modifica voce fissa'
                  : 'Nuova spesa o entrata fissa'}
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
          {isRenewMode && renewFrom && (
            <div className="rounded-2xl p-3.5 bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 space-y-2.5">
              <div className="flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <p>
                  La voce <strong>&ldquo;{renewFrom.name}&rdquo;</strong> ({formatCurrency(renewFrom.amount)}) verrà{' '}
                  <strong>chiusa nello storico</strong> alla data indicata sotto, senza modificare i mesi passati.
                </p>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  Chiudi voce precedente il *
                </label>
                <input
                  type="date"
                  value={closePrevDate}
                  onChange={(e) => {
                    const nextClose = e.target.value
                    setClosePrevDate(nextClose)
                    if (!startDateTouched && nextClose) {
                      setStartDate(nextIsoDate(nextClose))
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 text-sm font-bold text-slate-900 dark:text-white focus:border-cyan-500"
                />
              </div>
            </div>
          )}

          {!isRenewMode && item && isRecurringExpired(item) && (
            <div className="rounded-2xl px-3.5 py-2.5 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-slate-500" />
              <span>
                Voce scaduta il <strong>{formatDateIT(item.endDate!)}</strong>: non rientra nei conteggi attuali ma resta nello storico.
              </span>
            </div>
          )}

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
              Uscita fissa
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
              Entrata fissa
            </button>
          </div>

          {/* Nome */}
          <div className="space-y-1">
            <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Descrizione *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                type === 'income'
                  ? 'es. Stipendio, Pensione, Affitto box'
                  : 'es. Mutuo casa, Fibra, Assicurazione auto'
              }
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-cyan-500"
            />
          </div>

          {/* Importo + Frequenza */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Importo (€ per rata) *
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                placeholder="es. 650,00"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-extrabold tabular-nums text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-cyan-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Frequenza
              </label>
              <select
                value={frequency}
                onChange={(e) => setFrequency(e.target.value as RecurrenceFrequency)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white focus:border-cyan-500"
              >
                {FREQUENCY_OPTIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Anteprima quota mensile / annua */}
          {previewMonthly > 0 && (
            <div className="px-3.5 py-2.5 rounded-xl bg-cyan-50/80 dark:bg-cyan-950/35 border border-cyan-200/80 dark:border-cyan-800/70 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
              <span className="font-bold text-cyan-900 dark:text-cyan-200">
                Equivalente mensile:{' '}
                <strong className="font-black tabular-nums">
                  {formatCurrency(previewMonthly)}/mese
                </strong>
              </span>
              <span className="font-semibold text-cyan-800/80 dark:text-cyan-300/80 tabular-nums">
                Annuo: {formatCurrency(previewAnnual)}
              </span>
            </div>
          )}

          {/* Categoria + Giorno scadenza */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Categoria
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white focus:border-cyan-500"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Giorno (1-31)
              </label>
              <input
                type="number"
                min={1}
                max={31}
                value={dueDayStr}
                onChange={(e) => setDueDayStr(e.target.value)}
                placeholder="opz."
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-cyan-500"
              />
            </div>
          </div>

          {/* Periodo di validità: Data inizio e Scadenza (fine conteggio) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isRenewMode ? 'Nuova voce attiva dal *' : 'Data inizio (opz.)'}
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDateTouched(true)
                  setStartDate(e.target.value)
                }}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white focus:border-cyan-500"
              />
              <p className="text-[11px] text-slate-400">
                Prima di questa data non viene conteggiata
              </p>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Scadenza / Fine conteggio (opz.)
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white focus:border-cyan-500"
              />
              <p className="text-[11px] text-slate-400">
                Oltre questa data termina il conteggio
              </p>
            </div>
          </div>

          {/* Note */}
          <div className="space-y-1">
            <label className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Note (opzionale)
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Dettagli contratto, IBAN, scadenza rinnovo..."
              className="w-full px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-cyan-500 resize-none"
            />
          </div>

          {/* Stato attiva/sospesa */}
          <button
            type="button"
            onClick={() => setActive((v) => !v)}
            className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-sm font-bold transition cursor-pointer ${
              active
                ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
            }`}
          >
            <span>{active ? 'Attiva (inclusa nella media mensile)' : 'Sospesa (esclusa dalla media)'}</span>
            <span
              className={`w-5 h-5 rounded-md flex items-center justify-center ${
                active
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-200 dark:bg-slate-700 text-transparent'
              }`}
            >
              <Check className="w-3.5 h-3.5" />
            </span>
          </button>

          {error && (
            <p className="text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-800">
              {error}
            </p>
          )}

          {/* Azioni */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            {!isRenewMode && item && onDelete ? (
              <button
                type="button"
                onClick={async () => {
                  if (window.confirm(`Eliminare "${item.name}"?`)) {
                    await onDelete(item.id)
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
                {saving
                  ? 'Salvataggio...'
                  : isRenewMode
                    ? 'Chiudi e crea nuova'
                    : item
                      ? 'Salva modifiche'
                      : 'Aggiungi'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
