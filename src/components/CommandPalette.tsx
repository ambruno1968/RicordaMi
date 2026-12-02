import React, { useState, useEffect, useRef } from 'react'
import {
  Search,
  Calendar,
  CheckSquare,
  Paperclip,
  StickyNote,
  BookHeart,
  X,
  Plus,
  Sun,
  Download,
  ArrowRight,
} from 'lucide-react'
import type { AppCalendarEvent } from '../types/event.ts'
import type { AppTaskItem } from '../types/task.ts'
import type { AppNoteItem } from '../types/note.ts'
import type { AppDiaryEntry } from '../types/diary.ts'
import type { UploadedAttachment } from '../types/attachment.ts'
import { formatDateSafe } from '../utils/date.ts'

interface CommandPaletteProps {
  isOpen: boolean
  initialQuery?: string
  onClose: () => void
  events: AppCalendarEvent[]
  tasks: AppTaskItem[]
  notes: AppNoteItem[]
  diaryEntries: AppDiaryEntry[]
  attachments: UploadedAttachment[]
  onSelectEvent: (event: AppCalendarEvent) => void
  onSelectTask: (task: AppTaskItem) => void
  onSelectNote: (note: AppNoteItem) => void
  onSelectDiaryDay: () => void
  onSelectAttachment: (att: UploadedAttachment) => void
  onNewEvent: () => void
  onNewTask: () => void
  onToggleTheme: () => void
  onExportIcs: () => void
  onNavigateView: (view: 'calendar' | 'tasks' | 'notes' | 'diary' | 'attachments') => void
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  initialQuery = '',
  onClose,
  events,
  tasks,
  notes,
  diaryEntries,
  attachments,
  onSelectEvent,
  onSelectTask,
  onSelectNote,
  onSelectDiaryDay,
  onSelectAttachment,
  onNewEvent,
  onNewTask,
  onToggleTheme,
  onExportIcs,
  onNavigateView,
}) => {
  const [query, setQuery] = useState(initialQuery)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (isOpen) {
      setQuery(initialQuery)
      setTimeout(() => inputRef.current?.focus(), 40)
    } else {
      setQuery('')
    }
  }, [isOpen, initialQuery])

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && isOpen) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const q = query.toLowerCase().trim()

  const matchingEvents = q
    ? events.filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          (e.description && e.description.toLowerCase().includes(q)) ||
          (e.location && e.location.toLowerCase().includes(q))
      )
    : events.slice(0, 3)

  const matchingTasks = q
    ? tasks.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          (t.description && t.description.toLowerCase().includes(q))
      )
    : tasks.filter((t) => !t.completed).slice(0, 3)

  const matchingNotes = q
    ? notes.filter(
        (n) =>
          (n.title && n.title.toLowerCase().includes(q)) ||
          n.content.toLowerCase().includes(q)
      )
    : notes.slice(0, 3)

  const matchingDiary = q
    ? diaryEntries.filter(
        (d) =>
          d.title.toLowerCase().includes(q) ||
          (d.description && d.description.toLowerCase().includes(q)) ||
          d.date.includes(q)
      )
    : diaryEntries.slice(0, 3)

  const matchingAttachments = q
    ? attachments.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          (a.title && a.title.toLowerCase().includes(q)) ||
          (a.note && a.note.toLowerCase().includes(q)) ||
          (a.date && a.date.includes(q))
      )
    : attachments.slice(0, 3)

  const totalMatches =
    matchingEvents.length +
    matchingTasks.length +
    matchingNotes.length +
    matchingDiary.length +
    matchingAttachments.length

  return (
    <div
      className="fixed inset-0 z-[130] flex items-start justify-center p-3 sm:pt-16 bg-slate-900/55 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl bg-[#fcfbf9] dark:bg-slate-900 rounded-3xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800 flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="relative flex items-center px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-r from-[#e7f3fe] via-[#fcfbf9] to-[#f2ecfe] dark:from-slate-800 dark:to-slate-900">
          <Search className="w-5 h-5 text-sky-600 dark:text-sky-400 mr-3 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cerca in Agenda, Task, Note, Diario e Allegati..."
            className="w-full bg-transparent text-base sm:text-lg font-bold text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none"
          />
          {query ? (
            <button
              onClick={() => setQuery('')}
              className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-white rounded-lg cursor-pointer"
              title="Pulisci"
            >
              <X className="w-5 h-5" />
            </button>
          ) : (
            <button
              onClick={onClose}
              className="text-xs font-extrabold uppercase text-slate-500 border border-slate-300 dark:border-slate-700 px-2.5 py-1 rounded-lg cursor-pointer hover:bg-white"
            >
              ESC
            </button>
          )}
        </div>

        {/* Search Results list */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {!q && (
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2 px-1">
                Azioni Rapide
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  onClick={() => {
                    onClose()
                    onNewEvent()
                  }}
                  className="flex items-center space-x-2.5 p-3 rounded-2xl bg-[#e6effe] dark:bg-indigo-950/40 hover:bg-[#d8e6fd] dark:hover:bg-indigo-900/50 text-indigo-950 dark:text-indigo-200 text-sm font-bold transition text-left cursor-pointer border border-indigo-200/70 dark:border-indigo-800"
                >
                  <Plus className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span>Nuovo Evento</span>
                </button>

                <button
                  onClick={() => {
                    onClose()
                    onNewTask()
                  }}
                  className="flex items-center space-x-2.5 p-3 rounded-2xl bg-[#e4f7ee] dark:bg-emerald-950/40 hover:bg-[#d3f2e3] dark:hover:bg-emerald-900/50 text-emerald-950 dark:text-emerald-200 text-sm font-bold transition text-left cursor-pointer border border-emerald-200/70 dark:border-emerald-800"
                >
                  <Plus className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Nuova Attività</span>
                </button>

                <button
                  onClick={() => {
                    onClose()
                    onToggleTheme()
                  }}
                  className="flex items-center space-x-2.5 p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-sm font-bold transition text-left cursor-pointer"
                >
                  <Sun className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>Cambia Tema Chiaro/Scuro</span>
                </button>

                <button
                  onClick={() => {
                    onClose()
                    onExportIcs()
                  }}
                  className="flex items-center space-x-2.5 p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-sm font-bold transition text-left cursor-pointer"
                >
                  <Download className="w-4 h-4 text-purple-500 shrink-0" />
                  <span>Esporta Calendario (.ics)</span>
                </button>
              </div>
            </div>
          )}

          {/* Events Results */}
          {matchingEvents.length > 0 && (
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2 px-1 flex items-center justify-between">
                <span>Eventi in Agenda ({matchingEvents.length})</span>
                <span
                  onClick={() => {
                    onClose()
                    onNavigateView('calendar')
                  }}
                  className="text-indigo-600 dark:text-indigo-400 cursor-pointer hover:underline normal-case"
                >
                  Apri Agenda
                </span>
              </p>
              <div className="space-y-1.5">
                {matchingEvents.map((evt) => (
                  <div
                    key={evt.id}
                    onClick={() => {
                      onClose()
                      onSelectEvent(evt)
                    }}
                    className="flex items-center justify-between p-3 rounded-2xl bg-white dark:bg-slate-800/70 hover:bg-[#edf3fe] dark:hover:bg-slate-800 transition cursor-pointer border border-slate-200/80 dark:border-slate-700/70"
                  >
                    <div className="flex items-center space-x-3 overflow-hidden">
                      <div className="p-2 rounded-xl bg-[#e6effe] dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 shrink-0">
                        <Calendar className="w-4 h-4" />
                      </div>
                      <div className="truncate">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {evt.title}
                        </p>
                        <p className="text-xs text-slate-500 font-medium">
                          {formatDateSafe(evt.start)} {evt.location ? `• ${evt.location}` : ''}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 ml-2" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tasks Results */}
          {matchingTasks.length > 0 && (
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2 px-1 flex items-center justify-between">
                <span>Cose da Fare ({matchingTasks.length})</span>
                <span
                  onClick={() => {
                    onClose()
                    onNavigateView('tasks')
                  }}
                  className="text-emerald-600 dark:text-emerald-400 cursor-pointer hover:underline normal-case"
                >
                  Apri Task
                </span>
              </p>
              <div className="space-y-1.5">
                {matchingTasks.map((t) => (
                  <div
                    key={t.id}
                    onClick={() => {
                      onClose()
                      onSelectTask(t)
                    }}
                    className="flex items-center justify-between p-3 rounded-2xl bg-white dark:bg-slate-800/70 hover:bg-[#eaf8f1] dark:hover:bg-slate-800 transition cursor-pointer border border-slate-200/80 dark:border-slate-700/70"
                  >
                    <div className="flex items-center space-x-3 overflow-hidden">
                      <div className="p-2 rounded-xl bg-[#e4f7ee] dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 shrink-0">
                        <CheckSquare className="w-4 h-4" />
                      </div>
                      <div className="truncate">
                        <p
                          className={`text-sm font-bold truncate ${
                            t.completed
                              ? 'line-through text-slate-400'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {t.title}
                        </p>
                        <p className="text-xs text-slate-500 font-medium">
                          {t.completed ? 'Eseguito' : `Priorità ${t.priority}`}{' '}
                          {t.dueDate ? `• ${formatDateSafe(t.dueDate)}` : ''}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 ml-2" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Diary Results */}
          {matchingDiary.length > 0 && (
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2 px-1 flex items-center justify-between">
                <span>Diario Attività Svolte ({matchingDiary.length})</span>
                <span
                  onClick={() => {
                    onClose()
                    onNavigateView('diary')
                  }}
                  className="text-rose-600 dark:text-rose-400 cursor-pointer hover:underline normal-case"
                >
                  Apri Diario
                </span>
              </p>
              <div className="space-y-1.5">
                {matchingDiary.map((d) => (
                  <div
                    key={d.id}
                    onClick={() => {
                      onClose()
                      onSelectDiaryDay()
                    }}
                    className="flex items-center justify-between p-3 rounded-2xl bg-white dark:bg-slate-800/70 hover:bg-[#fdecf3] dark:hover:bg-slate-800 transition cursor-pointer border border-slate-200/80 dark:border-slate-700/70"
                  >
                    <div className="flex items-center space-x-3 overflow-hidden">
                      <div className="p-2 rounded-xl bg-[#fdecf3] dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 shrink-0">
                        <BookHeart className="w-4 h-4" />
                      </div>
                      <div className="truncate">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {d.title}
                        </p>
                        <p className="text-xs text-slate-500 font-medium truncate">
                          {formatDateSafe(d.date)} {d.time ? `• ${d.time}` : ''}
                          {d.description ? ` • ${d.description}` : ''}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 ml-2" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Notes Results */}
          {matchingNotes.length > 0 && (
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2 px-1 flex items-center justify-between">
                <span>Note Post-it ({matchingNotes.length})</span>
                <span
                  onClick={() => {
                    onClose()
                    onNavigateView('notes')
                  }}
                  className="text-amber-600 dark:text-amber-400 cursor-pointer hover:underline normal-case"
                >
                  Apri Note
                </span>
              </p>
              <div className="space-y-1.5">
                {matchingNotes.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => {
                      onClose()
                      onSelectNote(n)
                    }}
                    className="flex items-center justify-between p-3 rounded-2xl bg-white dark:bg-slate-800/70 hover:bg-[#fff6dc] dark:hover:bg-slate-800 transition cursor-pointer border border-slate-200/80 dark:border-slate-700/70"
                  >
                    <div className="flex items-center space-x-3 overflow-hidden">
                      <div className="p-2 rounded-xl bg-[#fff4d6] dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 shrink-0">
                        <StickyNote className="w-4 h-4" />
                      </div>
                      <div className="truncate">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {n.title || n.content}
                        </p>
                        {n.title && (
                          <p className="text-xs text-slate-500 font-medium truncate">{n.content}</p>
                        )}
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 ml-2" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Attachments Results */}
          {matchingAttachments.length > 0 && (
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2 px-1 flex items-center justify-between">
                <span>Allegati &amp; Documenti ({matchingAttachments.length})</span>
                <span
                  onClick={() => {
                    onClose()
                    onNavigateView('attachments')
                  }}
                  className="text-purple-600 dark:text-purple-400 cursor-pointer hover:underline normal-case"
                >
                  Apri Allegati
                </span>
              </p>
              <div className="space-y-1.5">
                {matchingAttachments.map((att) => (
                  <div
                    key={att.id}
                    onClick={() => {
                      onClose()
                      onSelectAttachment(att)
                    }}
                    className="flex items-center justify-between p-3 rounded-2xl bg-white dark:bg-slate-800/70 hover:bg-[#f3edfe] dark:hover:bg-slate-800 transition cursor-pointer border border-slate-200/80 dark:border-slate-700/70"
                  >
                    <div className="flex items-center space-x-3 overflow-hidden">
                      <div className="p-2 rounded-xl bg-[#f1e9fe] dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 shrink-0">
                        <Paperclip className="w-4 h-4" />
                      </div>
                      <div className="truncate">
                        <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {att.title || att.name}
                        </p>
                        <p className="text-xs text-slate-500 font-medium truncate">
                          {att.title ? `${att.name} • ` : ''}
                          {formatDateSafe(att.date || att.createdTime)}
                          {att.note ? ` • 📝 ${att.note}` : ''}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 shrink-0 ml-2" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {q && totalMatches === 0 && (
            <div className="text-center py-12 text-slate-400">
              <Search className="w-9 h-9 mx-auto mb-2 opacity-50" />
              <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
                Nessun risultato trovato per &ldquo;{query}&rdquo;
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
