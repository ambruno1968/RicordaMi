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
  Sparkles,
  SunMedium,
} from 'lucide-react'
import type { AppDiaryEntry } from '../types/diary.ts'
import type { AppTaskItem } from '../types/task.ts'
import type { UploadedAttachment } from '../types/attachment.ts'
import { categoryService, type AppCategoryItem, normalizeCategories } from '../services/categoryService.ts'
import { format, addDays, subDays, formatDateSafe, isToday } from '../utils/date.ts'

interface DiaryViewProps {
  diaryEntries: AppDiaryEntry[]
  tasks: AppTaskItem[]
  attachments: UploadedAttachment[]
  onSaveDiaryEntry: (entry: AppDiaryEntry) => Promise<void>
  onDeleteDiaryEntry: (id: string) => Promise<void>
  onOpenTaskModal: (task?: AppTaskItem) => void
  onPreviewAttachment: (att: UploadedAttachment) => void
}

export const DiaryView: React.FC<DiaryViewProps> = ({
  diaryEntries,
  tasks,
  attachments,
  onSaveDiaryEntry,
  onDeleteDiaryEntry,
  onOpenTaskModal,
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
  }

  // Voci di diario registrate per la data selezionata
  const dayDiaryEntries = diaryEntries
    .filter((d) => d.date === selectedDate)
    .sort((a, b) => (b.time || '').localeCompare(a.time || '') || b.createdAt.localeCompare(a.createdAt))

  // Task completati nella data selezionata (inclusi i task "Documento caricato")
  const completedTasksOnDay = tasks.filter((t) => {
    if (!t.completed) return false
    const taskDay = t.dueDate || (t.updatedAt || t.createdAt).slice(0, 10)
    return taskDay === selectedDate
  })

  // Allegati registrati in questa data (se non già rappresentati da una voce)
  const attachmentsOnDay = attachments.filter((a) => {
    const attDay = a.date || a.createdTime?.slice(0, 10)
    return attDay === selectedDate
  })

  // Giorni recenti che contengono attività svolte
  const recentActiveDays = Array.from(
    new Set([
      ...diaryEntries.map((d) => d.date),
      ...tasks
        .filter((t) => t.completed)
        .map((t) => t.dueDate || (t.updatedAt || t.createdAt).slice(0, 10)),
    ])
  )
    .filter(Boolean)
    .sort((a, b) => b.localeCompare(a))
    .slice(0, 10)

  const totalDoneCount = dayDiaryEntries.length + completedTasksOnDay.length

  return (
    <div className="space-y-5 max-w-5xl mx-auto pb-12">
      {/* Banner Pastello Diario */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#fdecf3] via-[#f2ecfe] to-[#e4f2fe] dark:from-slate-800 dark:via-rose-950/35 dark:to-slate-800 rounded-3xl p-5 sm:p-8 text-slate-800 dark:text-white shadow-md border border-rose-200/80 dark:border-slate-700 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 mb-1.5">
              <span className="px-3 py-1 rounded-full bg-white/85 dark:bg-slate-900/70 text-rose-900 dark:text-rose-200 text-xs sm:text-sm font-extrabold uppercase tracking-wide flex items-center space-x-1.5 border border-rose-200 dark:border-rose-800">
                <BookHeart className="w-4 h-4 text-rose-500" />
                <span>Diario delle Attività Svolte</span>
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight capitalize text-slate-900 dark:text-white">
              {formatDateSafe(selectedDate, 'EEEE d MMMM yyyy')}
            </h1>
            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 font-medium mt-1">
              {totalDoneCount}{' '}
              {totalDoneCount === 1 ? 'attività svolta registrata' : 'attività svolte registrate'} in questa giornata
            </p>
          </div>

          {/* Selettore Giorno */}
          <div className="flex flex-wrap items-center gap-2 bg-white/85 dark:bg-slate-900/70 p-2 rounded-2xl border border-rose-200/80 dark:border-slate-700">
            <button
              type="button"
              onClick={handleToday}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold flex items-center space-x-1.5 transition cursor-pointer ${
                isSelectedToday
                  ? 'bg-[#fde3ec] text-rose-950 border border-rose-300 dark:bg-rose-800 dark:text-white'
                  : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <SunMedium className="w-4 h-4" />
              <span>Oggi</span>
            </button>

            <button
              type="button"
              onClick={handlePrevDay}
              className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              title="Giorno precedente"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white outline-none"
            />

            <button
              type="button"
              onClick={handleNextDay}
              className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              title="Giorno successivo"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Form rapido: Scrivi un'attività svolta nel giorno */}
        <form
          onSubmit={handleQuickSubmit}
          className="bg-white/85 dark:bg-slate-900/75 p-4 sm:p-5 rounded-2xl border border-rose-200/80 dark:border-slate-700 space-y-3 shadow-xs"
        >
          <div className="flex items-center space-x-2 text-sm font-extrabold text-slate-800 dark:text-white">
            <Sparkles className="w-4 h-4 text-rose-500" />
            <span>Registra un&apos;attività svolta in questo giorno</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
            <div className="sm:col-span-6">
              <input
                type="text"
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder="Cosa hai fatto oggi? (es. Chiamato cliente, Pagato F24...)"
                className="w-full px-4 py-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm sm:text-base font-bold text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-rose-400"
              />
            </div>

            <div className="sm:col-span-2">
              <input
                type="time"
                value={quickTime}
                onChange={(e) => setQuickTime(e.target.value)}
                className="w-full px-3 py-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-rose-400"
                title="Orario"
              />
            </div>

            <div className="sm:col-span-2">
              <select
                value={quickCategory}
                onChange={(e) => setQuickCategory(e.target.value)}
                className="w-full px-3 py-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-rose-400"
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
                className="w-full h-full py-3 px-4 rounded-xl bg-[#fbd7e4] hover:bg-[#f8c4d7] dark:bg-rose-700 dark:hover:bg-rose-600 text-rose-950 dark:text-white border border-rose-300 dark:border-rose-600 font-extrabold text-sm flex items-center justify-center space-x-1.5 disabled:opacity-45 transition cursor-pointer"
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
            className="w-full px-4 py-2.5 rounded-xl bg-slate-50/90 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-200 placeholder-slate-400 outline-none focus:ring-2 focus:ring-rose-400"
          />
        </form>
      </div>

      {/* Scorciatoie Giorni Recenti */}
      {recentActiveDays.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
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

      {/* Elenco Attività Svolte del Giorno */}
      <div className="space-y-4">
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

                      <button
                        type="button"
                        onClick={() => {
                          if (confirm('Vuoi eliminare questa annotazione dal Diario?')) {
                            onDeleteDiaryEntry(entry.id)
                          }
                        }}
                        className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-xl transition shrink-0 cursor-pointer"
                        title="Elimina annotazione"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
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
                          {task.attachments && task.attachments.length > 0 && (
                            <div className="flex flex-wrap gap-2 pt-1">
                              {task.attachments.map((att) => (
                                <button
                                  key={att.id}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    const full = attachments.find((a) => a.id === att.id)
                                    onPreviewAttachment(
                                      full || {
                                        ...att,
                                        createdTime: task.createdAt,
                                      }
                                    )
                                  }}
                                  className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-xl bg-white dark:bg-slate-800 border border-emerald-200 dark:border-slate-700 text-xs font-bold text-purple-800 dark:text-purple-200 hover:bg-purple-50 transition cursor-pointer"
                                >
                                  <Paperclip className="w-3.5 h-3.5" />
                                  <span>{att.title || att.name}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {/* 3. Allegati con data di oggi (accesso rapido) */}
            {attachmentsOnDay.length > 0 && (
              <div className="space-y-2.5 pt-2">
                <h2 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-purple-800 dark:text-purple-300 px-1">
                  Allegati del Giorno ({attachmentsOnDay.length})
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
                        <p className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                          {att.title || att.name}
                        </p>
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
