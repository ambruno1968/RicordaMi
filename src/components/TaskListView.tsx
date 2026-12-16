import React, { useState, useEffect } from 'react'
import confetti from 'canvas-confetti'
import {
  Calendar,
  Paperclip,
  Plus,
  Search,
  CheckCircle2,
  Circle,
  CalendarPlus,
  Sparkles,
  SlidersHorizontal,
  ChevronUp,
} from 'lucide-react'
import type { AppTaskItem } from '../types/task.ts'
import { PRIORITY_CONFIG } from '../types/task.ts'
import type { EventAttachment } from '../types/event.ts'
import { formatRelativeDate, isToday } from '../utils/date.ts'
import { categoryService, type AppCategoryItem, normalizeCategories } from '../services/categoryService.ts'

interface TaskListViewProps {
  tasks: AppTaskItem[]
  onToggleTask: (taskId: string) => void
  onOpenTaskModal: (task?: AppTaskItem) => void
  onDeleteTask: (taskId: string) => void
  onPreviewAttachment: (att: EventAttachment) => void
  onCreateCalendarEvent: (task: AppTaskItem) => void
  onQuickAddTask: (title: string) => void
  onOpenGemini?: () => void
}

export const TaskListView: React.FC<TaskListViewProps> = ({
  tasks,
  onToggleTask,
  onOpenTaskModal,
  onPreviewAttachment,
  onCreateCalendarEvent,
  onQuickAddTask,
  onOpenGemini,
}) => {
  const [filterStatus, setFilterStatus] = useState<'all' | 'todo' | 'completed'>('todo')
  const [filterTime, setFilterTime] = useState<'all' | 'today' | 'tomorrow' | 'week' | 'nodate'>('all')
  const [filterPriority, setFilterPriority] = useState<string>('all')
  const [filterCategory, setFilterCategory] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [quickTitle, setQuickTitle] = useState('')
  const [categories, setCategories] = useState<AppCategoryItem[]>(categoryService.getCategories())

  useEffect(() => {
    return categoryService.subscribe(setCategories)
  }, [])

  function handleCheckTask(task: AppTaskItem, e: React.MouseEvent) {
    e.stopPropagation()
    if (!task.completed) {
      confetti({
        particleCount: 55,
        spread: 65,
        origin: { y: 0.8 },
      })
    }
    onToggleTask(task.id)
  }

  function handleQuickSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!quickTitle.trim()) return
    onQuickAddTask(quickTitle.trim())
    setQuickTitle('')
  }

  const todayStr = new Date().toISOString().split('T')[0]
  const tomorrowDt = new Date()
  tomorrowDt.setDate(tomorrowDt.getDate() + 1)
  const tomorrowStr = tomorrowDt.toISOString().split('T')[0]
  const weekDt = new Date()
  weekDt.setDate(weekDt.getDate() + 7)
  const weekStr = weekDt.toISOString().split('T')[0]

  // Filter tasks
  const filteredTasks = tasks.filter((t) => {
    if (filterStatus === 'todo' && t.completed) return false
    if (filterStatus === 'completed' && !t.completed) return false
    if (filterPriority !== 'all' && t.priority !== filterPriority) return false
    if (filterTime !== 'all') {
      const d = t.dueDate ? t.dueDate.split('T')[0] : ''
      if (filterTime === 'today' && (!d || d > todayStr)) return false
      if (filterTime === 'tomorrow' && d !== tomorrowStr) return false
      if (filterTime === 'week' && (!d || d > weekStr)) return false
      if (filterTime === 'nodate' && Boolean(d)) return false
    }
    if (filterCategory !== 'all') {
      const taskCats = normalizeCategories(t)
      if (filterCategory === 'none') {
        if (taskCats.length > 0) return false
      } else {
        if (!taskCats.includes(filterCategory)) return false
      }
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      const matchesTitle = t.title.toLowerCase().includes(q)
      const matchesDesc = (t.description || '').toLowerCase().includes(q)
      return matchesTitle || matchesDesc
    }

    return true
  })

  const completedCount = tasks.filter((t) => t.completed).length
  const pendingCount = tasks.filter((t) => !t.completed).length
  const [showHeaderPanel, setShowHeaderPanel] = useState(false)

  return (
    <div className="h-full min-h-0 flex flex-col gap-2.5 max-w-4xl w-full mx-auto">
      {/* Barra Compatta Task Sempre Visibile */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 bg-white/95 dark:bg-slate-900/95 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
          <button
            type="button"
            onClick={() => setFilterStatus('todo')}
            className={`px-2 py-1 rounded-md text-[11px] sm:text-xs font-bold transition cursor-pointer ${
              filterStatus === 'todo'
                ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Da fare ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus('completed')}
            className={`px-2 py-1 rounded-md text-[11px] sm:text-xs font-bold transition cursor-pointer ${
              filterStatus === 'completed'
                ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Fatte ({completedCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus('all')}
            className={`px-2 py-1 rounded-md text-[11px] sm:text-xs font-bold transition cursor-pointer ${
              filterStatus === 'all'
                ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Tutte
          </button>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenTaskModal()}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0083ff] hover:bg-[#006fe0] text-white text-xs font-extrabold transition cursor-pointer shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Attività</span>
          </button>
          <button
            type="button"
            onClick={() => setShowHeaderPanel((v) => !v)}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
              showHeaderPanel
                ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-300 dark:border-blue-700'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
            }`}
            title={showHeaderPanel ? 'Nascondi barra strumenti' : 'Mostra inserimento rapido e filtri'}
          >
            {showHeaderPanel ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <SlidersHorizontal className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">{showHeaderPanel ? 'Chiudi' : 'Strumenti'}</span>
          </button>
        </div>
      </div>

      {/* Pannello Espandibile: Banner, Quick Add e Filtri */}
      {showHeaderPanel && (
        <div className="shrink-0 max-h-[55dvh] overflow-y-auto space-y-2.5 pr-0.5">
      {/* Top Banner Stile Any.do & Quick Add */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#0083ff] via-[#1c6ef2] to-[#4f46e5] dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950 rounded-3xl p-4 sm:p-6 text-white shadow-md shadow-blue-500/15 border border-blue-400/30 dark:border-slate-800">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center space-x-2 text-white">
              <span>Le Tue Attività</span>
              <span className="px-2 py-0.5 rounded-full bg-white/20 text-[11px] font-bold tracking-wide uppercase">
                My Day
              </span>
            </h1>
            <p className="text-blue-100 dark:text-slate-300 text-xs sm:text-sm mt-0.5 font-medium flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{pendingCount} da fare</span>
              <span>•</span>
              <span>{completedCount} completate</span>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenGemini && (
              <button
                type="button"
                onClick={onOpenGemini}
                className="flex items-center justify-center space-x-1.5 px-4 py-2.5 bg-white/15 hover:bg-white/25 backdrop-blur-xs text-white rounded-full font-extrabold text-sm shadow-xs transition cursor-pointer border border-white/25"
              >
                <Sparkles className="w-4 h-4 text-amber-200" />
                <span>Gemini AI</span>
              </button>
            )}
            <button
              onClick={() => onOpenTaskModal()}
              className="flex items-center justify-center space-x-1.5 px-5 py-2.5 bg-white hover:bg-blue-50 text-[#0066cc] rounded-full font-extrabold text-sm shadow-sm transition shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nuova</span>
            </button>
          </div>
        </div>

        {/* Quick Add Bar Stile Any.do */}
        <form onSubmit={handleQuickSubmit} className="relative z-10">
          <input
            type="text"
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="Voglio fare... (scrivi e premi Invio)"
            className="w-full pl-5 pr-28 py-3.5 rounded-full bg-white/95 dark:bg-slate-900 border border-white/60 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 text-sm sm:text-base font-medium focus:outline-none focus:ring-2 focus:ring-white/80 transition shadow-sm"
          />
          <button
            type="submit"
            disabled={!quickTitle.trim()}
            className="absolute right-1.5 top-1.5 bottom-1.5 px-5 bg-[#0083ff] hover:bg-[#006fe0] text-white disabled:opacity-40 rounded-full font-extrabold text-sm transition flex items-center space-x-1 cursor-pointer shadow-xs"
          >
            <span>Aggiungi</span>
          </button>
        </form>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md p-2.5 sm:p-3.5 rounded-2xl sm:rounded-3xl border border-white/80 dark:border-slate-800 shadow-md shadow-indigo-950/5">
        {/* Status Tabs */}
        <div className="grid grid-cols-3 sm:flex items-center gap-1 bg-slate-100/80 dark:bg-slate-800 p-1 rounded-xl sm:rounded-2xl">
          <button
            onClick={() => setFilterStatus('todo')}
            className={`px-2 sm:px-3.5 py-1.5 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold transition truncate ${
              filterStatus === 'todo'
                ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            Da fare ({pendingCount})
          </button>
          <button
            onClick={() => setFilterStatus('completed')}
            className={`px-2 sm:px-3.5 py-1.5 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold transition truncate ${
              filterStatus === 'completed'
                ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            Completate ({completedCount})
          </button>
          <button
            onClick={() => setFilterStatus('all')}
            className={`px-2 sm:px-3.5 py-1.5 rounded-lg sm:rounded-xl text-[11px] sm:text-xs font-bold transition truncate ${
              filterStatus === 'all'
                ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            Tutte ({tasks.length})
          </button>
        </div>

        {/* Priority, Category & Search */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Priority filter */}
          <select
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
            className="flex-1 sm:flex-none min-w-0 px-2.5 sm:px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300 outline-none"
          >
            <option value="all">Tutte le priorità</option>
            <option value="urgente">🔥 Urgente</option>
            <option value="alta">⚡ Alta</option>
            <option value="media">🔹 Media</option>
            <option value="bassa">▫️ Bassa</option>
          </select>

          {/* Category filter */}
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="flex-1 sm:flex-none min-w-0 px-2.5 sm:px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-300 outline-none"
          >
            <option value="all">Tutte le categorie</option>
            <option value="none">Senza categoria</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>

          {/* Search box */}
          <div className="relative w-full sm:w-48">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cerca task..."
              className="w-full pl-8 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
            />
          </div>
        </div>
      </div>

      {/* Any.do Style Smart Time Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {(
          [
            { id: 'all', label: 'Tutte le date' },
            { id: 'today', label: 'Oggi' },
            { id: 'tomorrow', label: 'Domani' },
            { id: 'week', label: 'Prossimi 7 giorni' },
            { id: 'nodate', label: 'Senza scadenza' },
          ] as const
        ).map((pill) => (
          <button
            key={pill.id}
            type="button"
            onClick={() => setFilterTime(pill.id)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap transition cursor-pointer border ${
              filterTime === pill.id
                ? 'bg-[#0083ff] text-white border-[#0083ff] shadow-xs'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700 hover:border-[#0083ff]/50'
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>
        </div>
      )}

      {/* Task Cards List in frame indipendente */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/50 dark:bg-slate-950/30 p-2 sm:p-3 pb-6">
      {filteredTasks.length === 0 ? (
        <div className="text-center py-16 bg-white/90 dark:bg-slate-900/90 rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 p-8 shadow-sm">
          <CheckCircle2 className="w-12 h-12 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-700 dark:text-slate-300">
            Nessuna attività trovata
          </h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            {filterStatus === 'todo'
              ? 'Tutto fatto! Non ci sono attività in sospeso.'
              : 'Nessun risultato con i filtri attuali.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTasks.map((task) => {
            const pConf = PRIORITY_CONFIG[task.priority]
            const subtasksCount = task.subtasks?.length || 0
            const completedSubtasks = task.subtasks?.filter((s) => s.completed).length || 0
            const attachmentsCount = task.attachments?.length || 0

            const isExpired =
              task.dueDate &&
              !task.completed &&
              new Date(task.dueDate) < new Date(new Date().setHours(0, 0, 0, 0))

            return (
              <div
                key={task.id}
                onClick={() => onOpenTaskModal(task)}
                className={`group flex items-center justify-between p-4 sm:p-4.5 rounded-2xl bg-white dark:bg-slate-900 border transition shadow-2xs hover:shadow-md cursor-pointer ${
                  task.completed
                    ? 'border-slate-200/60 dark:border-slate-800/60 bg-slate-50/60 dark:bg-slate-900/50 opacity-60'
                    : isExpired
                    ? 'border-rose-300 dark:border-rose-900 hover:border-rose-500'
                    : 'border-slate-200/80 dark:border-slate-800 hover:border-[#0083ff]/60 dark:hover:border-sky-600'
                }`}
              >
                {/* Left circular checkmark (Any.do style) + text */}
                <div className="flex items-center space-x-3.5 flex-1 min-w-0 pr-3">
                  <button
                    type="button"
                    onClick={(e) => handleCheckTask(task, e)}
                    className="p-1 rounded-full text-slate-300 hover:text-[#0083ff] transition shrink-0 cursor-pointer"
                  >
                    {task.completed ? (
                      <CheckCircle2 className="w-6 h-6 text-[#0083ff] fill-[#0083ff]/15" />
                    ) : (
                      <Circle className="w-6 h-6 stroke-[1.75] hover:text-[#0083ff]" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-base sm:text-lg font-bold truncate ${
                        task.completed
                          ? 'line-through text-slate-400 dark:text-slate-500 font-normal'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {task.title}
                    </p>

                    {/* Metadata line */}
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      {/* Priority */}
                      <span
                        className={`text-xs font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-lg border ${pConf.badge} ${pConf.glow}`}
                      >
                        {pConf.label}
                      </span>

                      {/* Category Badges (supporto multi-categoria) */}
                      {normalizeCategories(task).map((catId) => {
                        const catConf = categoryService.getCategoryStyle(catId)
                        return (
                          <span
                            key={catId}
                            className={`flex items-center space-x-1.5 text-xs font-bold px-2.5 py-0.5 rounded-lg border ${catConf.bg} ${catConf.text} ${catConf.border}`}
                          >
                            <span className={`w-2 h-2 rounded-full ${catConf.dot}`} />
                            <span className="truncate max-w-[140px]">{catConf.label}</span>
                          </span>
                        )
                      })}

                      {/* Due Date */}
                      {task.dueDate && (
                        <span
                          className={`flex items-center space-x-1 text-[11px] font-bold px-2.5 py-0.5 rounded-lg ${
                            isExpired
                              ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-300'
                              : isToday(new Date(task.dueDate))
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300'
                              : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          <Calendar className="w-3 h-3" />
                          <span>{formatRelativeDate(task.dueDate)}</span>
                        </span>
                      )}

                      {/* Subtasks pill */}
                      {subtasksCount > 0 && (
                        <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded-lg flex items-center space-x-1">
                          <span>
                            {completedSubtasks}/{subtasksCount} checklist
                          </span>
                        </span>
                      )}

                      {/* Attachments pill */}
                      {attachmentsCount > 0 && (
                        <div
                          onClick={(e) => {
                            e.stopPropagation()
                            if (task.attachments?.[0]) onPreviewAttachment(task.attachments[0])
                          }}
                          className="flex items-center space-x-1 text-[11px] font-bold text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-950/60 hover:bg-purple-200 px-2.5 py-0.5 rounded-lg transition"
                        >
                          <Paperclip className="w-3 h-3" />
                          <span>{attachmentsCount} allegati</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Action buttons */}
                <div className="flex items-center space-x-1.5 shrink-0">
                  {task.dueDate && !task.completed && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onCreateCalendarEvent(task)
                      }}
                      className="p-2.5 text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 rounded-xl transition shadow-2xs"
                      title="Sincronizza come evento nel Calendario Google"
                    >
                      <CalendarPlus className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
      </div>
    </div>
  )
}
