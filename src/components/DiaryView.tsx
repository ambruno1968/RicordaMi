import React, { useState, useEffect } from 'react'
import {
  BookHeart,
  ChevronLeft,
  ChevronRight,
  Plus,
  Clock,
  CheckCircle2,
  Trash2,
  Paperclip,
  Calendar,
  CalendarDays,
  MapPin,
  StickyNote,
  Sparkles,
  SunMedium,
  ChevronUp,
  Pencil,
  Check,
  X,
} from 'lucide-react'
import type { AppDiaryEntry } from '../types/diary.ts'
import type { AppCalendarEvent } from '../types/event.ts'
import type { AppTaskItem } from '../types/task.ts'
import type { AppNoteItem } from '../types/note.ts'
import type { UploadedAttachment } from '../types/attachment.ts'
import { formatDocId } from '../types/attachment.ts'
import { categoryService, type AppCategoryItem, normalizeCategories } from '../services/categoryService.ts'
import { format, addDays, subDays, formatDateSafe, formatTimeSafe, isToday } from '../utils/date.ts'

interface DiaryViewProps {
  diaryEntries: AppDiaryEntry[]
  events: AppCalendarEvent[]
  tasks: AppTaskItem[]
  notes: AppNoteItem[]
  attachments: UploadedAttachment[]
  onSaveDiaryEntry: (entry: AppDiaryEntry) => Promise<void>
  onDeleteDiaryEntry: (id: string) => Promise<void>
  onOpenEventModal: (event?: AppCalendarEvent) => void
  onOpenTaskModal: (task?: AppTaskItem) => void
  onOpenNoteModal: (note?: AppNoteItem) => void
  onPreviewAttachment: (att: UploadedAttachment) => void
}

export const DiaryView: React.FC<DiaryViewProps> = ({
  diaryEntries,
  events,
  tasks,
  notes,
  attachments,
  onSaveDiaryEntry,
  onDeleteDiaryEntry,
  onOpenEventModal,
  onOpenTaskModal,
  onOpenNoteModal,
  onPreviewAttachment,
}) => {
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    format(new Date(), 'yyyy-MM-dd')
  )
  const [quickTitle, setQuickTitle] = useState('')
  const [quickTime, setQuickTime] = useState(() => format(new Date(), 'HH:mm'))
  const [quickDescription, setQuickDescription] = useState('')
  const [quickCategory, setQuickCategory] = useState<string>('')
  const [categories, setCategories] = useState<AppCategoryItem[]>(categoryService.getCategories())
  const [showHeaderPanel, setShowHeaderPanel] = useState(false)

  // Stato modifica inline di un'annotazione del Diario
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editTime, setEditTime] = useState('')
  const [editDate, setEditDate] = useState('')
  const [editCategory, setEditCategory] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)

  function startEditEntry(entry: AppDiaryEntry) {
    setEditingEntryId(entry.id)
    setEditTitle(entry.title)
    setEditDescription(entry.description || '')
    setEditTime(entry.time || '')
    setEditDate(entry.date)
    const cats = normalizeCategories(entry)
    setEditCategory(cats[0] || '')
  }

  function cancelEditEntry() {
    setEditingEntryId(null)
    setEditTitle('')
    setEditDescription('')
    setEditTime('')
    setEditDate('')
    setEditCategory('')
  }

  async function handleSaveEdit(entry: AppDiaryEntry) {
    const cleanTitle = editTitle.trim()
    if (!cleanTitle) return
    setSavingEdit(true)
    try {
      const updated: AppDiaryEntry = {
        ...entry,
        title: cleanTitle,
        description: editDescription.trim() || undefined,
        time: editTime.trim() || undefined,
        date: editDate || entry.date,
        categories: editCategory ? [editCategory] : [],
        category: editCategory || undefined,
        updatedAt: new Date().toISOString(),
      }
      await onSaveDiaryEntry(updated)
      cancelEditEntry()
    } finally {
      setSavingEdit(false)
    }
  }

  useEffect(() => {
    return categoryService.subscribe(setCategories)
  }, [])

  const currentDateObj = new Date(`${selectedDate}T12:00:00`)
  const isSelectedToday = isToday(currentDateObj)

  function handlePrevDay() {
    setSelectedDate(format(subDays(currentDateObj, 1), 'yyyy-MM-dd'))
  }

  function handleNextDay() {
    setSelectedDate(format(addDays(currentDateObj, 1), 'yyyy-MM-dd'))
  }

  function handleToday() {
    setSelectedDate(format(new Date(), 'yyyy-MM-dd'))
  }

  async function handleQuickSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!quickTitle.trim()) return

    const now = new Date().toISOString()
    const newEntry: AppDiaryEntry = {
      id: `diary_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      date: selectedDate,
      time: quickTime || undefined,
      title: quickTitle.trim(),
      description: quickDescription.trim() || undefined,
      categories: quickCategory ? [quickCategory] : [],
      category: quickCategory || undefined,
      source: 'manual',
      createdAt: now,
      updatedAt: now,
    }

    await onSaveDiaryEntry(newEntry)
    setQuickTitle('')
    setQuickDescription('')
    setShowHeaderPanel(false)
  }

  function extractLocalDateStr(isoOrDate?: string): string {
    if (!isoOrDate) return ''
    if (isoOrDate.length <= 10) return isoOrDate
    return formatDateSafe(isoOrDate, 'yyyy-MM-dd') || isoOrDate.slice(0, 10)
  }

  const todayStr = format(new Date(), 'yyyy-MM-dd')
  const nowMs = Date.now()

  // Voci di diario registrate per la data selezionata
  const dayDiaryEntries = diaryEntries
    .filter((d) => d.date === selectedDate)
    .sort((a, b) => (b.time || '').localeCompare(a.time || '') || b.createdAt.localeCompare(a.createdAt))

  // Appuntamenti passati nella data selezionata
  const pastEventsOnDay = events
    .filter((e) => {
      const startDay = extractLocalDateStr(e.start)
      const endDay = extractLocalDateStr(e.end || e.start)
      const isOnDay = startDay === selectedDate || (selectedDate >= startDay && selectedDate <= endDay)
      if (!isOnDay) return false
      if (selectedDate < todayStr) return true
      if (selectedDate > todayStr) return false
      // Oggi: considera passati gli appuntamenti con orario già trascorso (o eventi multi-giorno terminati)
      if (e.allDay) return endDay < todayStr
      const refIso = e.end || e.start
      const refMs = new Date(refIso).getTime()
      return !Number.isNaN(refMs) && refMs <= nowMs
    })
    .sort((a, b) => a.start.localeCompare(b.start))

  // Task completati nella data selezionata (uno per attività, basato sull'orario reale di completamento)
  const completedTasksOnDay = (() => {
    const matched = tasks
      .filter((t) => {
        if (!t.completed) return false
        const completedIso = t.completedAt || t.updatedAt || t.createdAt
        return extractLocalDateStr(completedIso) === selectedDate
      })
      .sort((a, b) =>
        (b.completedAt || b.updatedAt || b.createdAt).localeCompare(
          a.completedAt || a.updatedAt || a.createdAt
        )
      )

    const seenIds = new Set<string>()
    const seenGoogleIds = new Set<string>()
    const seenTitleDay = new Set<string>()
    const deduped: AppTaskItem[] = []
    for (const t of matched) {
      if (seenIds.has(t.id)) continue
      if (t.googleTaskId && seenGoogleIds.has(t.googleTaskId)) continue
      const titleKey = (t.title || '').trim().toLowerCase()
      if (titleKey && seenTitleDay.has(titleKey)) continue
      seenIds.add(t.id)
      if (t.googleTaskId) seenGoogleIds.add(t.googleTaskId)
      if (titleKey) seenTitleDay.add(titleKey)
      deduped.push(t)
    }
    return deduped
  })()

  // Note inserite nella data selezionata
  const notesOnDay = notes
    .filter((n) => extractLocalDateStr(n.createdAt) === selectedDate)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  // Allegati registrati in questa data
  const attachmentsOnDay = attachments.filter((a) => {
    const attDay = extractLocalDateStr(a.date || a.createdTime)
    return attDay === selectedDate
  })

  // Giorni recenti che contengono attività svolte o registrazioni automatiche
  const recentActiveDays = Array.from(
    new Set([
      ...diaryEntries.map((d) => d.date),
      ...events
        .map((e) => extractLocalDateStr(e.start))
        .filter((d) => d && d <= todayStr),
      ...tasks
        .filter((t) => t.completed)
        .map((t) => extractLocalDateStr(t.completedAt || t.updatedAt || t.createdAt)),
      ...notes.map((n) => extractLocalDateStr(n.createdAt)),
      ...attachments.map((a) => extractLocalDateStr(a.date || a.createdTime)),
    ])
  )
    .filter(Boolean)
    .sort((a, b) => b.localeCompare(a))
    .slice(0, 10)

  const totalDoneCount =
    dayDiaryEntries.length +
    pastEventsOnDay.length +
    completedTasksOnDay.length +
    notesOnDay.length

  return (
    <div className="h-full min-h-0 flex flex-col gap-2.5 max-w-5xl w-full mx-auto">
      {/* Barra Compatta Diario Sempre Visibile */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 bg-white/95 dark:bg-slate-900/95 px-3 py-2 rounded-xl border border-rose-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            onClick={handleToday}
            className={`px-2 py-1 rounded-lg text-[11px] font-extrabold transition cursor-pointer ${
              isSelectedToday
                ? 'bg-[#fde3ec] text-rose-950 border border-rose-300 dark:bg-rose-800 dark:text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            Oggi
          </button>
          <button
            type="button"
            onClick={handlePrevDay}
            className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
            title="Giorno precedente"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white outline-none max-w-[130px]"
          />
          <button
            type="button"
            onClick={handleNextDay}
            className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
            title="Giorno successivo"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowHeaderPanel((v) => !v)}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-extrabold border transition cursor-pointer shrink-0 ${
            showHeaderPanel
              ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-700'
              : 'bg-rose-600 hover:bg-rose-700 text-white border-rose-600 shadow-2xs'
          }`}
        >
          {showHeaderPanel ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Chiudi</span>
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5" />
              <span>Annota ({totalDoneCount})</span>
            </>
          )}
        </button>
      </div>

      {/* Pannello Espandibile: Banner Diario + Inserimento Rapido */}
      {showHeaderPanel && (
      <div className="shrink-0 max-h-[55dvh] overflow-y-auto relative bg-rose-600 dark:bg-zinc-950 rounded-xl p-3.5 sm:p-4 sm:px-5 text-white shadow-xs border border-rose-700 dark:border-rose-500 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 md:gap-4">
          <div className="space-y-0.5">
            <div className="flex items-center space-x-2">
              <span className="px-2.5 py-0.5 rounded-md bg-white/15 dark:bg-rose-600 text-white text-[11px] font-bold uppercase tracking-wide flex items-center space-x-1 border border-white/25 dark:border-rose-500">
                <BookHeart className="w-3.5 h-3.5 text-white" />
                <span>Diario delle Attività Svolte</span>
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight capitalize text-white">
              {formatDateSafe(selectedDate, 'EEEE d MMMM yyyy')}
            </h1>
            <p className="text-xs sm:text-sm text-rose-100 dark:text-zinc-300 font-medium">
              {totalDoneCount}{' '}
              {totalDoneCount === 1 ? 'attività registrata' : 'attività registrate'} in questa giornata
            </p>
          </div>

          {/* Selettore Giorno */}
          <div className="flex flex-wrap items-center gap-1.5 bg-white/85 dark:bg-slate-900/70 p-1.5 rounded-xl border border-rose-200/80 dark:border-slate-700">
            <button
              type="button"
              onClick={handleToday}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold flex items-center space-x-1 transition cursor-pointer ${
                isSelectedToday
                  ? 'bg-[#fde3ec] text-rose-950 border border-rose-300 dark:bg-rose-800 dark:text-white'
                  : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <SunMedium className="w-3.5 h-3.5" />
              <span>Oggi</span>
            </button>

            <button
              type="button"
              onClick={handlePrevDay}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              title="Giorno precedente"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-900 dark:text-white outline-none"
            />

            <button
              type="button"
              onClick={handleNextDay}
              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              title="Giorno successivo"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Form rapido: Scrivi un'attività svolta nel giorno */}
        <form
          onSubmit={handleQuickSubmit}
          className="bg-white/85 dark:bg-slate-900/75 p-3 sm:p-3.5 rounded-xl border border-rose-200/80 dark:border-slate-700 space-y-2 shadow-xs"
        >
          <div className="flex items-center space-x-1.5 text-xs sm:text-sm font-extrabold text-slate-800 dark:text-white">
            <Sparkles className="w-3.5 h-3.5 text-rose-500" />
            <span>Registra un&apos;attività svolta in questo giorno</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <div className="sm:col-span-6">
              <input
                type="text"
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder="Cosa hai fatto oggi? (es. Chiamato cliente, Pagato F24...)"
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-rose-400"
              />
            </div>

            <div className="sm:col-span-2">
              <input
                type="time"
                value={quickTime}
                onChange={(e) => setQuickTime(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-400"
                title="Orario"
              />
            </div>

            <div className="sm:col-span-2">
              <select
                value={quickCategory}
                onChange={(e) => setQuickCategory(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-rose-400"
              >
                <option value="">Categoria...</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={!quickTitle.trim()}
                className="w-full h-full py-2 px-3 rounded-lg bg-[#fbd7e4] hover:bg-[#f8c4d7] dark:bg-rose-700 dark:hover:bg-rose-600 text-rose-950 dark:text-white border border-rose-300 dark:border-rose-600 font-extrabold text-xs sm:text-sm flex items-center justify-center space-x-1 disabled:opacity-45 transition cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Annota</span>
              </button>
            </div>
          </div>

          <input
            type="text"
            value={quickDescription}
            onChange={(e) => setQuickDescription(e.target.value)}
            placeholder="Note o dettagli aggiuntivi sull'attività svolta (facoltativo)..."
            className="w-full px-3 py-2 rounded-lg bg-slate-50/90 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-800 dark:text-slate-200 placeholder-slate-400 outline-none focus:ring-2 focus:ring-rose-400"
          />
        </form>
      </div>
      )}

      {/* Scorciatoie Giorni Recenti */}
      {recentActiveDays.length > 0 && (
        <div className="shrink-0 flex items-center gap-2 overflow-x-auto pb-1">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 shrink-0">
            Giorni recenti:
          </span>
          {recentActiveDays.map((dayStr) => (
            <button
              key={dayStr}
              type="button"
              onClick={() => setSelectedDate(dayStr)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition cursor-pointer ${
                selectedDate === dayStr
                  ? 'bg-[#fde3ec] text-rose-950 border-rose-300 dark:bg-rose-800 dark:text-white dark:border-rose-700 font-extrabold'
                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
              }`}
            >
              {formatDateSafe(dayStr, 'EEE d MMM')}
            </button>
          ))}
        </div>
      )}

      {/* Elenco Attività Svolte del Giorno in frame indipendente */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain rounded-2xl border border-rose-200/70 dark:border-slate-800 bg-white/50 dark:bg-slate-950/30 p-2 sm:p-3 pb-6 space-y-4">
        {totalDoneCount === 0 && attachmentsOnDay.length === 0 ? (
          <div className="text-center py-14 bg-white/90 dark:bg-slate-900/90 rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 p-8 shadow-xs">
            <BookHeart className="w-12 h-12 text-rose-300 dark:text-rose-800 mx-auto mb-3" />
            <h3 className="text-lg font-extrabold text-slate-700 dark:text-slate-300">
              Nessuna attività svolta registrata per il {formatDateSafe(selectedDate, 'd MMMM yyyy')}
            </h3>
            <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
              Usa il riquadro sopra per annotare ciò che hai svolto oggi, oppure completa un task / carica un allegato per vederlo registrato qui automaticamente.
            </p>
          </div>
        ) : (
          <>
            {/* 1. Voci scritte nel Diario */}
            {dayDiaryEntries.length > 0 && (
              <div className="space-y-2.5">
                <h2 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-rose-800 dark:text-rose-300 px-1">
                  Annotazioni Diario ({dayDiaryEntries.length})
                </h2>
                {dayDiaryEntries.map((entry) => {
                  const cats = normalizeCategories(entry)
                  const isEditing = editingEntryId === entry.id

                  if (isEditing) {
                    return (
                      <div
                        key={entry.id}
                        className="p-4 sm:p-5 rounded-3xl bg-[#fff5f8] dark:bg-slate-900 border-2 border-rose-300 dark:border-rose-700 shadow-sm space-y-3"
                      >
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                          <div className="sm:col-span-6">
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                              Titolo *
                            </label>
                            <input
                              type="text"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              autoFocus
                              onKeyDown={(e) => {
                                if (e.key === 'Escape') cancelEditEntry()
                              }}
                              className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-rose-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-400"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                              Data
                            </label>
                            <input
                              type="date"
                              value={editDate}
                              onChange={(e) => setEditDate(e.target.value)}
                              className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-400"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                              Orario
                            </label>
                            <input
                              type="time"
                              value={editTime}
                              onChange={(e) => setEditTime(e.target.value)}
                              className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-400"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                            Descrizione / Note
                          </label>
                          <textarea
                            rows={3}
                            value={editDescription}
                            onChange={(e) => setEditDescription(e.target.value)}
                            placeholder="Dettagli dell'attività svolta..."
                            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-rose-400 resize-y"
                          />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <select
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value)}
                            className="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-rose-400"
                          >
                            <option value="">Nessuna categoria</option>
                            {categories.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.label}
                              </option>
                            ))}
                          </select>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={cancelEditEntry}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>Annulla</span>
                            </button>
                            <button
                              type="button"
                              disabled={!editTitle.trim() || savingEdit}
                              onClick={() => handleSaveEdit(entry)}
                              className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl text-xs font-extrabold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 transition cursor-pointer shadow-xs"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>{savingEdit ? 'Salvataggio...' : 'Salva'}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  }

                  return (
                    <div
                      key={entry.id}
                      className="p-4 sm:p-5 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-rose-200/80 dark:border-slate-800 shadow-xs flex items-start justify-between gap-4"
                    >
                      <div className="flex items-start space-x-3.5 min-w-0 flex-1">
                        <div className="p-2.5 rounded-2xl bg-[#fdecf3] dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 shrink-0 mt-0.5">
                          <BookHeart className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {entry.time && (
                              <span className="inline-flex items-center space-x-1 text-xs font-extrabold px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                <Clock className="w-3.5 h-3.5" />
                                <span>{entry.time}</span>
                              </span>
                            )}
                            {cats.map((cId) => {
                              const st = categoryService.getCategoryStyle(cId)
                              return (
                                <span
                                  key={cId}
                                  className={`text-xs font-bold px-2.5 py-0.5 rounded-lg border ${st.badge}`}
                                >
                                  {st.label}
                                </span>
                              )
                            })}
                          </div>
                          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white break-words">
                            {entry.title}
                          </h3>
                          {entry.description && (
                            <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                              {entry.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditEntry(entry)}
                          className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-xl transition cursor-pointer"
                          title="Modifica titolo o descrizione"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm('Vuoi eliminare questa annotazione dal Diario?')) {
                              onDeleteDiaryEntry(entry.id)
                            }
                          }}
                          className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-xl transition cursor-pointer"
                          title="Elimina annotazione"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {/* 1b. Appuntamenti Passati del Giorno (automatici) */}
            {pastEventsOnDay.length > 0 && (
              <div className="space-y-2.5 pt-2">
                <h2 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-indigo-800 dark:text-indigo-300 px-1">
                  Appuntamenti Passati ({pastEventsOnDay.length})
                </h2>
                {pastEventsOnDay.map((evt) => {
                  const cats = normalizeCategories(evt)
                  return (
                    <div
                      key={evt.id}
                      onClick={() => onOpenEventModal(evt)}
                      className="p-4 sm:p-5 rounded-3xl bg-[#eef5fe] dark:bg-indigo-950/35 border border-indigo-200 dark:border-indigo-800/70 hover:border-indigo-400 transition cursor-pointer flex items-start justify-between gap-4"
                    >
                      <div className="flex items-start space-x-3.5 min-w-0 flex-1">
                        <div className="p-2.5 rounded-2xl bg-white dark:bg-indigo-900/60 text-indigo-600 dark:text-indigo-300 shrink-0 mt-0.5">
                          <CalendarDays className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center space-x-1 text-xs font-extrabold px-2.5 py-0.5 rounded-lg bg-indigo-200/70 dark:bg-indigo-900/70 text-indigo-950 dark:text-indigo-100">
                              <Clock className="w-3.5 h-3.5" />
                              <span>
                                {evt.allDay
                                  ? 'Tutto il giorno'
                                  : `${formatTimeSafe(evt.start)}${evt.end ? ` - ${formatTimeSafe(evt.end)}` : ''}`}
                              </span>
                            </span>
                            {cats.map((cId) => {
                              const st = categoryService.getCategoryStyle(cId)
                              return (
                                <span
                                  key={cId}
                                  className={`text-xs font-bold px-2.5 py-0.5 rounded-lg border ${st.badge}`}
                                >
                                  {st.label}
                                </span>
                              )
                            })}
                          </div>
                          <h3 className="text-base font-extrabold text-slate-900 dark:text-white break-words">
                            {evt.title}
                          </h3>
                          {evt.location && (
                            <p className="text-xs font-semibold text-indigo-800 dark:text-indigo-300 flex items-center space-x-1">
                              <MapPin className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{evt.location}</span>
                            </p>
                          )}
                          {evt.description && (
                            <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line">
                              {evt.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {/* 2. Task completati & Documenti caricati in questo giorno */}
            {completedTasksOnDay.length > 0 && (
              <div className="space-y-2.5 pt-2">
                <h2 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 px-1">
                  Task Eseguiti &amp; Documenti Caricati ({completedTasksOnDay.length})
                </h2>
                {completedTasksOnDay.map((task) => {
                  const cats = normalizeCategories(task)
                  return (
                    <div
                      key={task.id}
                      onClick={() => onOpenTaskModal(task)}
                      className="p-4 sm:p-5 rounded-3xl bg-[#eefaf3] dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/70 hover:border-emerald-400 transition cursor-pointer flex items-start justify-between gap-4"
                    >
                      <div className="flex items-start space-x-3.5 min-w-0 flex-1">
                        <div className="p-2.5 rounded-2xl bg-white dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-300 shrink-0 mt-0.5">
                          <CheckCircle2 className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center space-x-1 text-xs font-extrabold px-2.5 py-0.5 rounded-lg bg-white/80 dark:bg-emerald-900/50 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-700">
                              <Clock className="w-3.5 h-3.5" />
                              <span>
                                {formatTimeSafe(task.completedAt || task.updatedAt || task.createdAt)}
                              </span>
                            </span>
                            <span className="text-xs font-extrabold uppercase px-2.5 py-0.5 rounded-lg bg-emerald-200/70 dark:bg-emerald-900/70 text-emerald-950 dark:text-emerald-100">
                              Eseguito
                            </span>
                            {cats.map((cId) => {
                              const st = categoryService.getCategoryStyle(cId)
                              return (
                                <span
                                  key={cId}
                                  className={`text-xs font-bold px-2.5 py-0.5 rounded-lg border ${st.badge}`}
                                >
                                  {st.label}
                                </span>
                              )
                            })}
                          </div>
                          <h3 className="text-base font-extrabold text-slate-900 dark:text-white break-words">
                            {task.title}
                          </h3>
                          {task.description && (
                            <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line">
                              {task.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {/* 3. Note inserite in questo giorno (automatiche) */}
            {notesOnDay.length > 0 && (
              <div className="space-y-2.5 pt-2">
                <h2 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-300 px-1">
                  Note Inserite nel Giorno ({notesOnDay.length})
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {notesOnDay.map((note) => {
                    const cats = normalizeCategories(note)
                    return (
                      <div
                        key={note.id}
                        onClick={() => onOpenNoteModal(note)}
                        className="p-4 rounded-2xl bg-[#fff9e6] dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 hover:border-amber-400 transition cursor-pointer flex items-start space-x-3"
                      >
                        <div className="p-2 rounded-xl bg-white dark:bg-amber-900/50 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5">
                          <StickyNote className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center space-x-1 text-xs font-extrabold px-2 py-0.5 rounded-lg bg-amber-200/70 dark:bg-amber-900/70 text-amber-950 dark:text-amber-100">
                              <Clock className="w-3 h-3" />
                              <span>{formatTimeSafe(note.createdAt)}</span>
                            </span>
                            {cats.map((cId) => {
                              const st = categoryService.getCategoryStyle(cId)
                              return (
                                <span
                                  key={cId}
                                  className={`text-xs font-bold px-2 py-0.5 rounded-lg border ${st.badge}`}
                                >
                                  {st.label}
                                </span>
                              )
                            })}
                          </div>
                          {note.title && (
                            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                              {note.title}
                            </h3>
                          )}
                          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line line-clamp-3">
                            {note.content}
                          </p>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* 4. Documenti & Allegati con data di oggi (accesso rapido) */}
            {attachmentsOnDay.length > 0 && (
              <div className="space-y-2.5 pt-2">
                <h2 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-purple-800 dark:text-purple-300 px-1">
                  File del Giorno ({attachmentsOnDay.length})
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {attachmentsOnDay.map((att) => (
                    <button
                      key={att.id}
                      type="button"
                      onClick={() => onPreviewAttachment(att)}
                      className="text-left p-4 rounded-2xl bg-white/95 dark:bg-slate-900 border border-purple-200/80 dark:border-slate-800 hover:border-purple-400 transition flex items-start space-x-3 cursor-pointer"
                    >
                      <div className="p-2 rounded-xl bg-[#f1e9fe] dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 shrink-0">
                        <Paperclip className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {formatDocId(att.docNumber, att.date || att.createdTime) && (
                            <span className="inline-flex items-center text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-violet-100 text-violet-900 border border-violet-300 dark:bg-violet-950/70 dark:text-violet-200 dark:border-violet-700 font-mono shrink-0">
                              {formatDocId(att.docNumber, att.date || att.createdTime)}
                            </span>
                          )}
                          <p className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                            {att.title || att.name}
                          </p>
                        </div>
                        {att.note && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-1 mt-0.5">
                            {att.note}
                          </p>
                        )}
                        <p className="text-xs text-slate-400 mt-0.5 flex items-center space-x-1">
                          <Calendar className="w-3 h-3" />
                          <span>{formatDateSafe(att.date || att.createdTime)}</span>
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
