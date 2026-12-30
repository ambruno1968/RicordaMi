import React from 'react'
import {
  CalendarDays,
  CheckSquare,
  StickyNote,
  Paperclip,
  Plus,
  Clock,
  AlertTriangle,
  ArrowRight,
  Check,
} from 'lucide-react'
import type { AppCalendarEvent } from '../types/event.ts'
import type { AppTaskItem } from '../types/task.ts'
import type { AppNoteItem } from '../types/note.ts'
import type { UploadedAttachment } from '../types/attachment.ts'
import { formatDocId, getExpiryStatus } from '../types/attachment.ts'
import { formatDateSafe } from '../utils/date.ts'
import type { NavView } from './Navbar.tsx'

interface TodayViewProps {
  events: AppCalendarEvent[]
  tasks: AppTaskItem[]
  notes: AppNoteItem[]
  attachments: UploadedAttachment[]
  onSelectView: (view: NavView) => void
  onOpenEvent: (evt: AppCalendarEvent) => void
  onOpenNewEvent: () => void
  onOpenTask: (task: AppTaskItem) => void
  onToggleTask: (task: AppTaskItem) => void
  onOpenNewTask: () => void
  onPreviewAttachment: (att: UploadedAttachment) => void
}

export const TodayView: React.FC<TodayViewProps> = ({
  events,
  tasks,
  notes,
  attachments,
  onSelectView,
  onOpenEvent,
  onOpenNewEvent,
  onOpenTask,
  onToggleTask,
  onOpenNewTask,
  onPreviewAttachment,
}) => {
  const now = new Date()
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const greeting =
    now.getHours() < 12 ? 'Buongiorno' : now.getHours() < 18 ? 'Buon pomeriggio' : 'Buonasera'
  const dateLabel = now.toLocaleDateString('it-IT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  // Appuntamenti di oggi ordinati per orario
  const todayEvents = events
    .filter((e) => (e.start || '').slice(0, 10) === todayStr)
    .sort((a, b) => (a.start || '').localeCompare(b.start || ''))

  // Task da fare scaduti o in scadenza oggi (primi 8)
  const pendingTodayTasks = tasks
    .filter((t) => !t.completed && (!t.dueDate || t.dueDate.slice(0, 10) <= todayStr))
    .sort((a, b) => (a.dueDate || '9999-99-99').localeCompare(b.dueDate || '9999-99-99'))
    .slice(0, 8)

  // Note recenti (prime 4)
  const recentNotes = [...notes]
    .sort((a, b) => (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || ''))
    .slice(0, 4)

  // Documenti in scadenza o scaduti + ultimi 4 protocollati
  const expiringDocs = attachments
    .map((att) => ({ att, status: getExpiryStatus(att.expiryDate, att.expiryPaid) }))
    .filter((x) => x.status && (x.status.state === 'expired' || x.status.state === 'soon'))
    .sort((a, b) => (a.att.expiryDate || '').localeCompare(b.att.expiryDate || ''))
    .slice(0, 4)

  const recentDocs = [...attachments]
    .sort((a, b) => (b.docNumber || 0) - (a.docNumber || 0))
    .slice(0, 4)

  return (
    <div className="h-full min-h-0 overflow-y-auto overscroll-contain max-w-5xl w-full mx-auto space-y-4 pb-8 pr-0.5">
      {/* Header compatto di benvenuto */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 dark:from-zinc-900 dark:via-indigo-950/90 dark:to-zinc-900 text-white px-5 py-4 rounded-2xl border border-indigo-500/40 dark:border-indigo-800/60 shadow-sm">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            {greeting} 👋
          </h1>
          <p className="text-xs sm:text-sm text-indigo-100/90 capitalize mt-0.5 font-medium">
            {dateLabel}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenNewEvent}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs sm:text-sm font-bold transition cursor-pointer border border-white/20"
          >
            <Plus className="w-4 h-4" />
            <span>Evento</span>
          </button>
          <button
            type="button"
            onClick={onOpenNewTask}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white text-indigo-900 hover:bg-indigo-50 text-xs sm:text-sm font-extrabold transition cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Task</span>
          </button>
        </div>
      </div>

      {/* Avviso documenti in scadenza (visibile solo se presenti) */}
      {expiringDocs.length > 0 && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span>File in scadenza ({expiringDocs.length})</span>
            </h2>
            <button
              type="button"
              onClick={() => onSelectView('attachments')}
              className="text-xs font-bold text-amber-800 dark:text-amber-300 hover:underline cursor-pointer"
            >
              Vedi tutti
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {expiringDocs.map(({ att, status }) => (
              <button
                key={att.id}
                type="button"
                onClick={() => onPreviewAttachment(att)}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-amber-200/80 dark:border-amber-800/60 hover:border-amber-400 text-left transition cursor-pointer"
              >
                <div className="min-w-0 flex items-center gap-2">
                  {formatDocId(att.docNumber, att.date || att.createdTime) && (
                    <span className="text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded bg-violet-100 text-violet-900 dark:bg-violet-950/70 dark:text-violet-200 shrink-0">
                      {formatDocId(att.docNumber, att.date || att.createdTime)}
                    </span>
                  )}
                  <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                    {att.title || att.name}
                  </span>
                </div>
                <span
                  className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md shrink-0 ${
                    status?.state === 'expired'
                      ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
                      : 'bg-amber-100 text-amber-900 dark:bg-amber-900/60 dark:text-amber-200'
                  }`}
                >
                  {status?.state === 'expired'
                    ? 'Scaduto'
                    : `Tra ${status?.daysLeft}g`}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Griglia principale 2 colonne */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 1. Appuntamenti di Oggi */}
        <section className="rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/85 dark:border-slate-800 p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Appuntamenti di oggi ({todayEvents.length})</span>
            </h2>
            <button
              type="button"
              onClick={() => onSelectView('calendar')}
              className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              <span>Agenda</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {todayEvents.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              Nessun appuntamento in agenda per oggi.
            </p>
          ) : (
            <div className="space-y-2">
              {todayEvents.map((evt) => {
                const time = evt.allDay
                  ? 'Tutto il giorno'
                  : (evt.start || '').includes('T')
                    ? evt.start.split('T')[1].slice(0, 5)
                    : ''
                return (
                  <button
                    key={evt.id}
                    type="button"
                    onClick={() => onOpenEvent(evt)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl bg-indigo-50/70 dark:bg-slate-800/80 border border-indigo-100 dark:border-slate-700 hover:border-indigo-300 text-left transition cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 dark:text-indigo-300 shrink-0 tabular-nums">
                      <Clock className="w-3.5 h-3.5" />
                      {time || '—'}
                    </span>
                    <span className="text-sm font-bold text-slate-900 dark:text-white truncate flex-1">
                      {evt.title}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </section>

        {/* 2. Task di Oggi & Scaduti */}
        <section className="rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/85 dark:border-slate-800 p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Task di oggi ({pendingTodayTasks.length})</span>
            </h2>
            <button
              type="button"
              onClick={() => onSelectView('tasks')}
              className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              <span>Tutti</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {pendingTodayTasks.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              Tutto fatto per oggi! 🎉
            </p>
          ) : (
            <div className="space-y-1.5">
              {pendingTodayTasks.map((task) => {
                const isOverdue = Boolean(task.dueDate && task.dueDate.slice(0, 10) < todayStr)
                return (
                  <div
                    key={task.id}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700 hover:border-emerald-300 transition"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTask(task)}
                      className="w-5 h-5 rounded-full border-2 border-emerald-500 hover:bg-emerald-500/20 flex items-center justify-center shrink-0 cursor-pointer transition"
                      title="Segna come completato"
                    >
                      {task.completed && <Check className="w-3 h-3 text-emerald-600" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenTask(task)}
                      className="min-w-0 flex-1 text-left flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {task.title}
                      </span>
                      {task.dueDate && (
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 tabular-nums ${
                            isOverdue
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                          }`}
                        >
                          {formatDateSafe(task.dueDate)}
                        </span>
                      )}
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* 3. Ultime Note */}
        <section className="rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/85 dark:border-slate-800 p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <StickyNote className="w-4 h-4 text-amber-500" />
              <span>Note recenti</span>
            </h2>
            <button
              type="button"
              onClick={() => onSelectView('notes')}
              className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
            >
              <span>Note</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {recentNotes.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              Nessuna nota presente.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {recentNotes.map((note) => (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => onSelectView('notes')}
                  className="text-left p-2.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 hover:border-amber-400 transition cursor-pointer"
                >
                  <p className="text-xs font-extrabold text-slate-900 dark:text-amber-100 truncate">
                    {note.title || 'Nota'}
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-amber-200/70 line-clamp-2 mt-0.5">
                    {note.content}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* 4. Ultimi Documenti Protocollati */}
        <section className="rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/85 dark:border-slate-800 p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Paperclip className="w-4 h-4 text-violet-600 dark:text-violet-400" />
              <span>Ultimi file</span>
            </h2>
            <button
              type="button"
              onClick={() => onSelectView('attachments')}
              className="inline-flex items-center gap-1 text-xs font-bold text-violet-600 dark:text-violet-400 hover:underline cursor-pointer"
            >
              <span>Archivio</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {recentDocs.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              Nessun file archiviato.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200/70 dark:border-slate-800 overflow-hidden">
              {recentDocs.map((att) => (
                <button
                  key={att.id}
                  type="button"
                  onClick={() => onPreviewAttachment(att)}
                  className="w-full flex items-center gap-2 px-3 py-2 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-violet-50/60 dark:hover:bg-slate-800 text-left transition cursor-pointer"
                >
                  {formatDocId(att.docNumber, att.date || att.createdTime) && (
                    <span className="text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded bg-violet-100 text-violet-900 dark:bg-violet-950/70 dark:text-violet-200 shrink-0">
                      {formatDocId(att.docNumber, att.date || att.createdTime)}
                    </span>
                  )}
                  <span className="text-xs font-bold text-slate-900 dark:text-white truncate flex-1">
                    {att.title || att.name}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                    {formatDateSafe(att.date || att.createdTime)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
