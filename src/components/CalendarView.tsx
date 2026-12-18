import React, { useState, useEffect, useRef } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Calendar as CalendarIcon,
  Paperclip,
  MapPin,
  CheckCircle2,
  CalendarDays,
  List,
  Columns3,
  Download,
  Sparkles,
  Share2,
  Clock,
  SunMedium,
  CheckSquare,
  Square,
  MessageCircle,
  X,
  MoreVertical,
  Pencil,
  Copy,
  SlidersHorizontal,
  ChevronUp,
  HelpCircle,
} from 'lucide-react'
import type { AppCalendarEvent } from '../types/event.ts'
import { categoryService, type AppCategoryItem, normalizeCategories } from '../services/categoryService.ts'
import { googleClientSide } from '../services/googleClientSide.ts'
import type { AppTaskItem } from '../types/task.ts'
import { exportEventsToIcs } from '../utils/ics.ts'
import { ShareEventModal } from './ShareEventModal.tsx'
import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isToday,
  addMonths,
  subMonths,
  addDays,
  subDays,
  formatDateSafe,
  formatTimeSafe,
  format,
  it,
} from '../utils/date.ts'

interface CalendarViewProps {
  events: AppCalendarEvent[]
  tasks: AppTaskItem[]
  onOpenEventModal: (event?: AppCalendarEvent, initialDate?: string) => void
  onOpenTaskModal: (task?: AppTaskItem) => void
  onToggleEventTentative?: (event: AppCalendarEvent) => void
}

const TENTATIVE_STRIPE_BG =
  'repeating-linear-gradient(135deg, rgba(255,255,255,0.28) 0px, rgba(255,255,255,0.28) 5px, rgba(15,23,42,0.09) 5px, rgba(15,23,42,0.09) 10px)'

type CalendarMode = 'day' | 'month' | 'week' | 'agenda'

const CALENDAR_MODE_STORAGE_KEY = 'ricordami_calendar_mode'
const VALID_CALENDAR_MODES: CalendarMode[] = ['day', 'month', 'week', 'agenda']

export const CalendarView: React.FC<CalendarViewProps> = ({
  events,
  tasks,
  onOpenEventModal,
  onOpenTaskModal,
  onToggleEventTentative,
}) => {
  const [currentDate, setCurrentDate] = useState<Date>(new Date())
  const [mode, setMode] = useState<CalendarMode>(() => {
    try {
      const saved = localStorage.getItem(CALENDAR_MODE_STORAGE_KEY) as CalendarMode | null
      if (saved && VALID_CALENDAR_MODES.includes(saved)) {
        return saved
      }
    } catch {}
    return 'month'
  })

  useEffect(() => {
    try {
      localStorage.setItem(CALENDAR_MODE_STORAGE_KEY, mode)
    } catch {}
  }, [mode])
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [categories, setCategories] = useState<AppCategoryItem[]>(categoryService.getCategories())

  // Stato per il modale di condivisione elegante (singolo evento, intera giornata o calendario selezionato)
  const [shareTarget, setShareTarget] = useState<{
    event?: AppCalendarEvent | null
    dayEvents?: AppCalendarEvent[]
    dayDate?: Date
    selectedEvents?: AppCalendarEvent[]
  } | null>(null)

  // Selezione multipla nella scheda Agenda per condivisione calendario su WhatsApp
  const [isAgendaSelectionMode, setIsAgendaSelectionMode] = useState(false)
  const [selectedAgendaIds, setSelectedAgendaIds] = useState<string[]>([])
  const [showHeaderPanel, setShowHeaderPanel] = useState(false)

  // Long press per commutare stato Provvisorio / Occupato
  const longPressTimerRef = useRef<number | null>(null)
  const longPressStartRef = useRef<{ x: number; y: number } | null>(null)
  const longPressTriggeredIdRef = useRef<string | null>(null)

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }
    longPressStartRef.current = null
  }

  useEffect(() => {
    return () => clearLongPressTimer()
  }, [])

  const getLongPressHandlers = (evt: AppCalendarEvent) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      clearLongPressTimer()
      longPressStartRef.current = { x: e.clientX, y: e.clientY }
      longPressTimerRef.current = window.setTimeout(() => {
        longPressTimerRef.current = null
        longPressStartRef.current = null
        longPressTriggeredIdRef.current = evt.id
        try {
          navigator.vibrate?.(20)
        } catch {}
        onToggleEventTentative?.(evt)
      }, 500)
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!longPressStartRef.current) return
      const dx = e.clientX - longPressStartRef.current.x
      const dy = e.clientY - longPressStartRef.current.y
      if (Math.hypot(dx, dy) > 10) {
        clearLongPressTimer()
      }
    },
    onPointerUp: () => clearLongPressTimer(),
    onPointerLeave: () => clearLongPressTimer(),
    onPointerCancel: () => clearLongPressTimer(),
  })

  const handleEventCardClick = (
    e: React.MouseEvent,
    evt: AppCalendarEvent,
    action: () => void
  ) => {
    if (longPressTriggeredIdRef.current === evt.id) {
      longPressTriggeredIdRef.current = null
      e.stopPropagation()
      return
    }
    action()
  }

  // Menu a tre puntini aperto ('toolbar' | 'day-header' | eventId)
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)

  useEffect(() => {
    return categoryService.subscribe(setCategories)
  }, [])

  useEffect(() => {
    if (!openMenuId) return
    const handleClose = () => setOpenMenuId(null)
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuId(null)
    }
    document.addEventListener('click', handleClose)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('click', handleClose)
      document.removeEventListener('keydown', handleKey)
    }
  }, [openMenuId])

  // Navigation in base alla vista attiva (Giorno, Settimana, Mese, Agenda)
  function handlePrev() {
    if (mode === 'day') setCurrentDate((d) => subDays(d, 1))
    else if (mode === 'week') setCurrentDate((d) => subDays(d, 7))
    else setCurrentDate((d) => subMonths(d, 1))
  }

  function handleNext() {
    if (mode === 'day') setCurrentDate((d) => addDays(d, 1))
    else if (mode === 'week') setCurrentDate((d) => addDays(d, 7))
    else setCurrentDate((d) => addMonths(d, 1))
  }

  // Cliccando su "Oggi" si posiziona sulla data odierna e apre la vista del solo giorno (Oggi)
  function handleToday() {
    setCurrentDate(new Date())
    setMode('day')
  }

  // Filter events by category
  const filteredEvents = events.filter((e) => {
    if (selectedCategory !== 'all') {
      const evtCats = normalizeCategories(e)
      if (selectedCategory === 'none') {
        if (evtCats.length > 0) return false
      } else {
        if (!evtCats.includes(selectedCategory)) return false
      }
    }
    return true
  })

  // Estrae la data locale YYYY-MM-DD anche se la stringa ISO è in formato UTC (Z)
  function extractLocalDateStr(isoOrDate?: string): string {
    if (!isoOrDate) return ''
    if (isoOrDate.length <= 10) return isoOrDate
    return formatDateSafe(isoOrDate, 'yyyy-MM-dd') || isoOrDate.split('T')[0]
  }

  function getContrastTextColor(hexColor?: string): string {
    if (!hexColor || !hexColor.startsWith('#')) return '#ffffff'
    const clean = hexColor.slice(1)
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean
    if (full.length !== 6) return '#ffffff'
    const r = parseInt(full.slice(0, 2), 16)
    const g = parseInt(full.slice(2, 4), 16)
    const b = parseInt(full.slice(4, 6), 16)
    const lum = 0.299 * r + 0.587 * g + 0.114 * b
    return lum > 165 ? '#0f172a' : '#ffffff'
  }

  function getEventCalendarColor(evt: AppCalendarEvent): string | undefined {
    if (!evt.calendarId && !evt.calendarColor) return undefined
    return googleClientSide.getEffectiveCalendarColor(evt.calendarId, evt.calendarColor)
  }

  // Eventi per l'Agenda: solo da OGGI in poi (nasconde gli eventi passati)
  const todayStr = format(new Date(), 'yyyy-MM-dd')
  const upcomingAgendaEvents = filteredEvents
    .filter((e) => {
      const startDay = extractLocalDateStr(e.start)
      const endDay = extractLocalDateStr(e.end || e.start)
      return startDay >= todayStr || endDay >= todayStr
    })
    .sort((a, b) => a.start.localeCompare(b.start))

  const selectedAgendaEvents = upcomingAgendaEvents.filter((e) =>
    selectedAgendaIds.includes(e.id)
  )
  const allAgendaSelected =
    upcomingAgendaEvents.length > 0 &&
    upcomingAgendaEvents.every((e) => selectedAgendaIds.includes(e.id))

  function toggleAgendaEventSelection(id: string) {
    setSelectedAgendaIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  function handleToggleSelectAllAgenda() {
    if (allAgendaSelected) {
      setSelectedAgendaIds([])
    } else {
      setSelectedAgendaIds(upcomingAgendaEvents.map((e) => e.id))
    }
  }

  function handleExitAgendaSelection() {
    setIsAgendaSelectionMode(false)
    setSelectedAgendaIds([])
  }

  // Days for Month grid
  const monthStart = startOfMonth(currentDate)
  const monthEnd = endOfMonth(monthStart)
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 })
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 })
  const monthDays = eachDayOfInterval({ start: gridStart, end: gridEnd })

  // Days for Week view
  const weekStart = startOfWeek(currentDate, { weekStartsOn: 1 })
  const weekEnd = endOfWeek(currentDate, { weekStartsOn: 1 })
  const weekDays = eachDayOfInterval({ start: weekStart, end: weekEnd })

  function getEventsOnDay(date: Date) {
    const dateStr = format(date, 'yyyy-MM-dd')
    return filteredEvents
      .filter((e) => {
        const eventStartStr = extractLocalDateStr(e.start)
        const eventEndStr = extractLocalDateStr(e.end || e.start)
        return eventStartStr === dateStr || (dateStr >= eventStartStr && dateStr <= eventEndStr)
      })
      .sort((a, b) => a.start.localeCompare(b.start))
  }

  function getTasksOnDay(date: Date) {
    const dateStr = format(date, 'yyyy-MM-dd')
    return tasks.filter((t) => !t.completed && t.dueDate === dateStr)
  }

  // Eventi e Task per la vista del singolo giorno selezionato
  const selectedDayEvents = getEventsOnDay(currentDate)
  const selectedDayTasks = getTasksOnDay(currentDate)
  const isCurrentDateToday = isToday(currentDate)

  return (
    <div className="h-full min-h-0 flex flex-col gap-2.5 max-w-6xl w-full mx-auto">
      {/* Barra Compatta Sempre Visibile (priorità alla visualizzazione del frame sottostante) */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 bg-white/95 dark:bg-zinc-900/95 px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 shadow-xs">
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="flex items-center bg-slate-100 dark:bg-zinc-800 p-0.5 rounded-lg border border-slate-200 dark:border-zinc-700">
            {(
              [
                { id: 'day', label: 'Giorno' },
                { id: 'month', label: 'Mese' },
                { id: 'week', label: 'Sett.' },
                { id: 'agenda', label: 'Agenda' },
              ] as const
            ).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setMode(v.id)}
                className={`px-2 py-1 rounded-md text-[11px] sm:text-xs font-bold transition cursor-pointer ${
                  mode === v.id
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-zinc-300 hover:text-slate-900'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
          {selectedCategory !== 'all' && (
            <span className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold truncate max-w-[90px]">
              Filtro
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenEventModal()}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition cursor-pointer shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Evento</span>
          </button>
          <button
            type="button"
            onClick={() => setShowHeaderPanel((v) => !v)}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
              showHeaderPanel
                ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-300 dark:border-indigo-700'
                : 'bg-slate-50 dark:bg-zinc-800 text-slate-700 dark:text-zinc-200 border-slate-200 dark:border-zinc-700 hover:bg-slate-100'
            }`}
            title={showHeaderPanel ? 'Nascondi barra strumenti' : 'Mostra data, categorie e strumenti'}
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

      {/* Pannello Espandibile: Hero Banner + Controlli Data & Categorie */}
      {showHeaderPanel && (
        <div className="shrink-0 max-h-[55dvh] overflow-y-auto space-y-2.5 pr-0.5">
      {/* TOP HERO BANNER VIVACE SU BASE BIANCA / NERA */}
      <div className="relative rounded-xl bg-indigo-600 dark:bg-zinc-950 px-4 py-3 sm:px-5 sm:py-3.5 text-white shadow-xs border border-indigo-700 dark:border-indigo-500">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="space-y-0.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded-md bg-white/15 dark:bg-indigo-600 text-white text-[11px] font-bold tracking-wide uppercase flex items-center space-x-1 border border-white/25 dark:border-indigo-500">
                <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
                <span className="truncate">Agenda &amp; Calendario</span>
              </span>
              <span className="text-xs font-semibold text-indigo-100 dark:text-zinc-300 capitalize">
                {format(new Date(), 'EEEE d MMMM', { locale: it })}
              </span>
            </div>

            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight capitalize text-white truncate">
                {mode === 'day'
                  ? format(currentDate, 'EEEE d MMMM yyyy', { locale: it })
                  : format(currentDate, 'MMMM yyyy', { locale: it })}
              </h1>
              <p className="text-xs text-indigo-100 dark:text-zinc-400 font-medium">
                {upcomingAgendaEvents.length} prossimi eventi • {tasks.filter((t) => !t.completed).length} da completare
              </p>
            </div>
          </div>

          {/* Primary Action + 3-dot Menu */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={() => onOpenEventModal(undefined, format(currentDate, 'yyyy-MM-dd'))}
              className="flex items-center space-x-1.5 px-3.5 py-2 bg-white hover:bg-indigo-50 text-indigo-700 dark:bg-indigo-600 dark:hover:bg-indigo-500 dark:text-white rounded-lg font-extrabold text-xs sm:text-sm shadow-2xs transition cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Nuovo Evento</span>
            </button>

            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setOpenMenuId((prev) => (prev === 'hero' ? null : 'hero'))}
                className="p-2 rounded-lg bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition cursor-pointer"
                title="Altre opzioni calendario"
                aria-label="Altre opzioni calendario"
              >
                <MoreVertical className="w-4 h-4" />
              </button>

              {openMenuId === 'hero' && (
                <div className="absolute right-0 mt-1.5 w-52 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-lg py-1 z-40">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenMenuId(null)
                      handleToday()
                    }}
                    className="w-full text-left px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 flex items-center space-x-2 cursor-pointer"
                  >
                    <SunMedium className="w-3.5 h-3.5 text-amber-500" />
                    <span>Vai a Oggi</span>
                  </button>
                  {events.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuId(null)
                        exportEventsToIcs(events)
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 flex items-center space-x-2 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-indigo-500" />
                      <span>Esporta calendario (.ics)</span>
                    </button>
                  )}
                  {mode === 'agenda' && upcomingAgendaEvents.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuId(null)
                        setIsAgendaSelectionMode((prev) => !prev)
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 flex items-center space-x-2 cursor-pointer"
                    >
                      <CheckSquare className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{isAgendaSelectionMode ? 'Esci da selezione WS' : 'Seleziona per Calendario WS'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Calendar Controls Bar (Lineare & Compatta) */}
      <div className="bg-white dark:bg-zinc-950 p-2.5 sm:px-4 sm:py-3 rounded-xl border border-slate-200 dark:border-zinc-800 shadow-xs space-y-2.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          {/* Navigation Oggi / Prev / Next */}
          <div className="flex items-center space-x-1.5 min-w-0">
            <button
              onClick={handleToday}
              className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition cursor-pointer flex items-center space-x-1 shrink-0 ${
                mode === 'day' && isCurrentDateToday
                  ? 'bg-indigo-50 text-indigo-900 border-indigo-300 dark:bg-indigo-900/60 dark:text-white dark:border-indigo-700'
                  : 'bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
              title="Visualizza il programma di Oggi"
            >
              <SunMedium className="w-3.5 h-3.5 shrink-0" />
              <span>Oggi</span>
            </button>

            <div className="flex items-center bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 shrink-0 divide-x divide-slate-200 dark:divide-slate-700">
              <button
                onClick={handlePrev}
                className="p-1.5 hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-l-lg transition cursor-pointer"
                title={mode === 'day' ? 'Giorno precedente' : mode === 'week' ? 'Settimana precedente' : 'Mese precedente'}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={handleNext}
                className="p-1.5 hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-r-lg transition cursor-pointer"
                title={mode === 'day' ? 'Giorno successivo' : mode === 'week' ? 'Settimana successiva' : 'Mese successivo'}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <span className="text-sm sm:text-base font-extrabold text-slate-800 dark:text-white capitalize pl-1.5 truncate min-w-0">
              {mode === 'day'
                ? format(currentDate, 'EEEE d MMMM yyyy', { locale: it })
                : format(currentDate, 'MMMM yyyy', { locale: it })}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            {/* View Mode Switcher (Giorno, Mese, Settimana, Agenda) */}
            <div className="grid grid-cols-4 sm:flex items-center gap-0.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700 w-full sm:w-auto">
              <button
                onClick={() => setMode('day')}
                className={`flex items-center justify-center space-x-1 px-2.5 py-1.5 rounded-md text-xs font-bold transition cursor-pointer min-w-0 ${
                  mode === 'day'
                    ? 'bg-indigo-600 text-white shadow-2xs border border-indigo-600'
                    : 'text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <SunMedium className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Giorno</span>
              </button>
              <button
                onClick={() => setMode('month')}
                className={`flex items-center justify-center space-x-1 px-2.5 py-1.5 rounded-md text-xs font-bold transition cursor-pointer min-w-0 ${
                  mode === 'month'
                    ? 'bg-indigo-600 text-white shadow-2xs border border-indigo-600'
                    : 'text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Mese</span>
              </button>
              <button
                onClick={() => setMode('week')}
                className={`flex items-center justify-center space-x-1 px-2.5 py-1.5 rounded-md text-xs font-bold transition cursor-pointer min-w-0 ${
                  mode === 'week'
                    ? 'bg-indigo-600 text-white shadow-2xs border border-indigo-600'
                    : 'text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Settimana</span>
              </button>
              <button
                onClick={() => setMode('agenda')}
                className={`flex items-center justify-center space-x-1 px-2.5 py-1.5 rounded-md text-xs font-bold transition cursor-pointer min-w-0 ${
                  mode === 'agenda'
                    ? 'bg-indigo-600 text-white shadow-2xs border border-indigo-600'
                    : 'text-slate-600 dark:text-zinc-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <List className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Agenda</span>
              </button>
            </div>

            {/* Category Filter Select */}
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-700 dark:text-slate-200 outline-none focus:ring-2 focus:ring-indigo-400 cursor-pointer"
              title="Filtra per categoria"
            >
              <option value="all">Tutte le categorie ({events.length})</option>
              <option value="none">
                Senza categoria ({events.filter((e) => normalizeCategories(e).length === 0).length})
              </option>
              {categories.map((catItem) => {
                const count = events.filter((e) => normalizeCategories(e).includes(catItem.id)).length
                return (
                  <option key={catItem.id} value={catItem.id}>
                    {catItem.label} {count > 0 ? `(${count})` : ''}
                  </option>
                )
              })}
            </select>
          </div>
        </div>
      </div>
        </div>
      )}

      {/* Frame indipendente scorrevole per Giorno, Mese, Settimana e Prossimi Eventi in Agenda */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain rounded-2xl border border-slate-200/80 dark:border-zinc-800 bg-white/50 dark:bg-zinc-950/40 p-2 sm:p-3 pb-6 space-y-3.5">
      {/* 0. SINGLE DAY / OGGI VIEW */}
      {mode === 'day' && (
        <div className="bg-white dark:bg-zinc-950 rounded-xl border border-slate-200 dark:border-zinc-800 shadow-xs overflow-visible">
          {/* Header Giornata */}
          <div className="px-4 py-3.5 sm:px-5 sm:py-4 bg-slate-50 dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-t-xl">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center shrink-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
                  {format(currentDate, 'MMM', { locale: it })}
                </span>
                <span className="text-xl font-extrabold leading-none text-slate-900 dark:text-white">
                  {format(currentDate, 'd')}
                </span>
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h2 className="text-base sm:text-lg font-extrabold capitalize text-slate-900 dark:text-white">
                    {format(currentDate, 'EEEE d MMMM yyyy', { locale: it })}
                  </h2>
                  {isCurrentDateToday && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold uppercase tracking-wider">
                      Oggi
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 font-medium mt-0.5">
                  {selectedDayEvents.length}{' '}
                  {selectedDayEvents.length === 1 ? 'evento in programma' : 'eventi in programma'}
                  {selectedDayTasks.length > 0 &&
                    ` • ${selectedDayTasks.length} attività in scadenza`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onOpenEventModal(undefined, format(currentDate, 'yyyy-MM-dd'))}
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-indigo-50 dark:bg-slate-700 text-indigo-900 dark:text-white border border-slate-200 dark:border-slate-600 text-xs font-bold transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-300" />
                <span>Aggiungi Evento</span>
              </button>

              {selectedDayEvents.length > 0 && (
                <div className="relative" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    onClick={() => setOpenMenuId((prev) => (prev === 'day-header' ? null : 'day-header'))}
                    className="p-1.5 rounded-lg bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition cursor-pointer"
                    title="Opzioni giornata"
                    aria-label="Opzioni giornata"
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>
                  {openMenuId === 'day-header' && (
                    <div className="absolute right-0 mt-1.5 w-48 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-lg py-1 z-40">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuId(null)
                          setShareTarget({
                            dayEvents: selectedDayEvents,
                            dayDate: currentDate,
                          })
                        }}
                        className="w-full text-left px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 flex items-center space-x-2 cursor-pointer"
                      >
                        <Share2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Condividi Giornata</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Lista Eventi e Attività del Giorno */}
          <div className="p-3.5 sm:p-4 space-y-2.5">
            {selectedDayEvents.length === 0 && selectedDayTasks.length === 0 ? (
              <div className="text-center py-12 px-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 space-y-2.5">
                <CalendarIcon className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto" />
                <div>
                  <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300">
                    Nessun impegno per {isCurrentDateToday ? 'oggi' : 'questo giorno'}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Clicca su &ldquo;Aggiungi Evento&rdquo; per programmare un appuntamento in questa data.
                  </p>
                </div>
              </div>
            ) : (
              <>
                {selectedDayEvents.map((evt) => {
                  const evtCats = normalizeCategories(evt)
                  const conf = categoryService.getCategoryStyle(evtCats[0])
                  const calColor = getEventCalendarColor(evt)
                  const hasAttachments = Boolean(evt.attachments && evt.attachments.length > 0)
                  const menuKey = `day-${evt.id}`

                  return (
                    <div
                      key={evt.id}
                      {...getLongPressHandlers(evt)}
                      onClick={(e) => handleEventCardClick(e, evt, () => onOpenEventModal(evt))}
                      style={{
                        ...(calColor ? { borderLeftColor: calColor } : {}),
                        ...(evt.tentative ? { backgroundImage: TENTATIVE_STRIPE_BG } : {}),
                      }}
                      className={`p-3.5 sm:px-4 rounded-lg bg-white dark:bg-zinc-950 border border-slate-200 dark:border-zinc-800 border-l-4 ${
                        evt.tentative ? 'border-dashed' : ''
                      } ${conf.border} hover:border-indigo-400 transition cursor-pointer select-none flex items-start justify-between gap-3`}
                    >
                      <div className="flex items-start space-x-3 min-w-0 flex-1">
                        {/* Orario compatto laterale */}
                        <div className="w-16 sm:w-20 pt-0.5 shrink-0">
                          <span className="inline-block px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-700/70 text-indigo-700 dark:text-indigo-300 font-bold text-[11px] w-full text-center">
                            {evt.allDay ? 'Giornata' : formatTimeSafe(evt.start)}
                          </span>
                        </div>

                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="flex items-center space-x-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                              <Clock className="w-3 h-3 shrink-0" />
                              <span>
                                {(() => {
                                  const sDay = extractLocalDateStr(evt.start)
                                  const eDay = extractLocalDateStr(evt.end || evt.start)
                                  if (eDay > sDay) {
                                    return evt.allDay
                                      ? `Dal ${formatDateSafe(evt.start, 'd MMM')} al ${formatDateSafe(evt.end, 'd MMM')}`
                                      : `Dal ${formatDateSafe(evt.start, 'd MMM')} ${formatTimeSafe(evt.start)} al ${formatDateSafe(evt.end, 'd MMM')} ${formatTimeSafe(evt.end)}`
                                  }
                                  return evt.allDay
                                    ? 'Tutto il giorno'
                                    : `${formatTimeSafe(evt.start)}${
                                        evt.end ? ` - ${formatTimeSafe(evt.end)}` : ''
                                      }`
                                })()}
                              </span>
                            </span>

                            {evtCats.map((catId) => {
                              const catConf = categoryService.getCategoryStyle(catId)
                              return (
                                <span
                                  key={catId}
                                  className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md border ${catConf.badge}`}
                                >
                                  {catConf.label}
                                </span>
                              )
                            })}

                            {hasAttachments && (
                              <span className="flex items-center space-x-1 text-[10px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-md">
                                <Paperclip className="w-3 h-3" />
                                <span>{evt.attachments!.length} allegati</span>
                              </span>
                            )}
                          </div>

                          <h4 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                            {evt.tentative && (
                              <span title="Impegno provvisorio (tieni premuto per impostare occupato)">
                                <HelpCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                              </span>
                            )}
                            <span>{evt.title}</span>
                          </h4>

                          {evt.description && (
                            <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                              {evt.description}
                            </p>
                          )}

                          {evt.location && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center space-x-1 font-medium">
                              <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
                              <span>{evt.location}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Menù laterale tre puntini */}
                      <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => setOpenMenuId((prev) => (prev === menuKey ? null : menuKey))}
                          className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
                          title="Azioni evento"
                          aria-label="Azioni evento"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                        {openMenuId === menuKey && (
                          <div className="absolute right-0 mt-1 w-44 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-lg py-1 z-40">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null)
                                onOpenEventModal(evt)
                              }}
                              className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 flex items-center space-x-2 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5 text-indigo-500" />
                              <span>Apri / Modifica</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null)
                                onOpenEventModal({
                                  ...evt,
                                  id: '',
                                  googleEventId: undefined,
                                  readOnly: false,
                                  calendarId: evt.readOnly ? undefined : evt.calendarId,
                                })
                              }}
                              className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 flex items-center space-x-2 cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5 text-sky-600" />
                              <span>Duplica con modifica</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null)
                                setShareTarget({ event: evt })
                              }}
                              className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 flex items-center space-x-2 cursor-pointer"
                            >
                              <Share2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Condividi</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}

                {/* Attività (Cose da Fare) in scadenza nel giorno selezionato */}
                {selectedDayTasks.length > 0 && (
                  <div className="pt-2 space-y-1.5">
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 px-1">
                      Cose da Fare in scadenza ({selectedDayTasks.length})
                    </h4>
                    {selectedDayTasks.map((task) => (
                      <div
                        key={task.id}
                        onClick={() => onOpenTaskModal(task)}
                        className="p-2.5 px-3.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between cursor-pointer hover:bg-emerald-100/70 transition"
                      >
                        <div className="flex items-center space-x-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span className="text-xs sm:text-sm font-bold text-emerald-950 dark:text-emerald-200">
                            {task.title}
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                          Attività
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* 1. MONTH VIEW */}
      {mode === 'month' && (
        <div className="bg-white dark:bg-zinc-950 rounded-xl border border-slate-200 dark:border-zinc-800 shadow-xs overflow-hidden">
          {/* Day of Week Headers */}
          <div className="grid grid-cols-7 bg-slate-900 dark:bg-zinc-900 border-b border-slate-800 dark:border-zinc-700 text-white text-center py-2.5">
            {['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'].map(
              (day, idx) => (
                <span
                  key={day}
                  className="text-[11px] sm:text-xs font-bold uppercase tracking-wider"
                >
                  <span className="hidden md:inline">{day}</span>
                  <span className="md:hidden">{['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'][idx]}</span>
                </span>
              )
            )}
          </div>

          {/* Month Day Cells */}
          <div className="grid grid-cols-7 auto-rows-fr divide-x divide-y divide-slate-200/70 dark:divide-slate-800">
            {monthDays.map((day) => {
              const dayEvents = getEventsOnDay(day)
              const dayTasks = getTasksOnDay(day)
              const isCurrMonth = isSameMonth(day, currentDate)
              const isDayToday = isToday(day)
              const dateStr = format(day, 'yyyy-MM-dd')
              const isWeekend = day.getDay() === 0 || day.getDay() === 6

              return (
                <div
                  key={day.toISOString()}
                  onClick={() => onOpenEventModal(undefined, dateStr)}
                  className={`min-h-[80px] sm:min-h-[126px] p-1.5 sm:p-2 transition group flex flex-col justify-between hover:bg-indigo-50/50 dark:hover:bg-zinc-900 cursor-pointer min-w-0 ${
                    !isCurrMonth
                      ? 'bg-slate-100/80 dark:bg-black/60 opacity-45'
                      : isWeekend
                      ? 'bg-slate-50 dark:bg-zinc-950'
                      : 'bg-white dark:bg-black'
                  }`}
                >
                  {/* Top cell row */}
                  <div className="flex items-center justify-between mb-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setCurrentDate(day)
                        setMode('day')
                      }}
                      title="Apri vista giornaliera per questa data"
                      className={`text-xs font-extrabold w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center rounded-md transition cursor-pointer ${
                        isDayToday
                          ? 'bg-indigo-600 text-white shadow-2xs'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-indigo-100 dark:hover:bg-slate-700 group-hover:text-indigo-700'
                      }`}
                    >
                      {format(day, 'd')}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        onOpenEventModal(undefined, dateStr)
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition"
                      title="Aggiungi evento qui"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Badges container */}
                  <div className="flex-1 space-y-1 overflow-hidden">
                    {dayEvents.slice(0, 3).map((evt) => {
                      const eventCats = normalizeCategories(evt)
                      const conf = categoryService.getCategoryStyle(eventCats[0])
                      const calColor = getEventCalendarColor(evt)
                      const calText = calColor ? getContrastTextColor(calColor) : undefined
                      const hasAttachments = Boolean(evt.attachments && evt.attachments.length > 0)

                      return (
                        <div
                          key={evt.id}
                          {...getLongPressHandlers(evt)}
                          onClick={(e) => {
                            e.stopPropagation()
                            handleEventCardClick(e, evt, () => onOpenEventModal(evt))
                          }}
                          style={{
                            ...(calColor
                              ? {
                                  backgroundColor: calColor,
                                  borderColor: calColor,
                                  color: calText,
                                }
                              : {}),
                            ...(evt.tentative ? { backgroundImage: TENTATIVE_STRIPE_BG } : {}),
                          }}
                          className={`flex items-center space-x-1 px-1.5 py-0.5 rounded-md text-[11px] font-bold border truncate transition hover:opacity-90 select-none ${
                            evt.tentative ? 'border-dashed' : ''
                          } ${calColor ? '' : `${conf.bg} ${conf.text} ${conf.border}`}`}
                          title={
                            evt.tentative
                              ? `${evt.title} (Provvisorio${evt.calendarName ? ` • ${evt.calendarName}` : ''})`
                              : evt.calendarName
                                ? `${evt.title} (${evt.calendarName})`
                                : evt.title
                          }
                        >
                          <div className="flex items-center space-x-0.5 shrink-0">
                            {eventCats.map((c) => {
                              const s = categoryService.getCategoryStyle(c)
                              return (
                                <span key={c} className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
                              )
                            })}
                          </div>
                          {evt.tentative && (
                            <HelpCircle className="w-3 h-3 shrink-0 opacity-95" />
                          )}
                          <span className="truncate flex-1">
                            {!evt.allDay && formatTimeSafe(evt.start)} {evt.title}
                          </span>
                          {hasAttachments && (
                            <Paperclip className="w-2.5 h-2.5 shrink-0 opacity-80" />
                          )}
                        </div>
                      )
                    })}

                    {/* Task due badge */}
                    {dayTasks.slice(0, 1).map((task) => (
                      <div
                        key={task.id}
                        onClick={(e) => {
                          e.stopPropagation()
                          onOpenTaskModal(task)
                        }}
                        className="flex items-center space-x-1 px-1.5 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-100 border border-emerald-200 dark:border-emerald-700 truncate"
                        title={`Attività: ${task.title}`}
                      >
                        <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                        <span className="truncate flex-1">{task.title}</span>
                      </div>
                    ))}

                    {dayEvents.length > 3 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setCurrentDate(day)
                          setMode('day')
                        }}
                        className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 pl-1 hover:underline"
                      >
                        +{dayEvents.length - 3} altri
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* 2. WEEK VIEW */}
      {mode === 'week' && (
        <div className="bg-white dark:bg-zinc-950 rounded-xl border border-slate-200 dark:border-zinc-800 shadow-xs overflow-x-auto">
          <div className="grid grid-cols-7 divide-x divide-slate-200/80 dark:divide-slate-800 min-w-[540px] sm:min-w-0">
            {weekDays.map((day) => {
              const dayEvents = getEventsOnDay(day)
              const dayTasks = getTasksOnDay(day)
              const isDayToday = isToday(day)
              const dateStr = format(day, 'yyyy-MM-dd')

              return (
                <div key={day.toISOString()} className="min-h-[460px] flex flex-col">
                  {/* Header */}
                  <div
                    onClick={() => {
                      setCurrentDate(day)
                      setMode('day')
                    }}
                    className={`p-2.5 text-center border-b border-slate-200 dark:border-zinc-800 cursor-pointer hover:bg-indigo-50 dark:hover:bg-zinc-900 transition ${
                      isDayToday
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-50 dark:bg-zinc-900'
                    }`}
                    title="Clicca per aprire la vista di questo giorno"
                  >
                    <p className={`text-[10px] font-bold uppercase ${isDayToday ? 'text-indigo-100' : 'text-slate-500 dark:text-zinc-400'}`}>
                      {format(day, 'EEE', { locale: it })}
                    </p>
                    <span
                      className={`inline-block mt-0.5 text-xs font-extrabold w-7 h-7 leading-7 rounded-md ${
                        isDayToday
                          ? 'bg-white text-indigo-700'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {format(day, 'd')}
                    </span>
                  </div>

                  {/* Events in day column */}
                  <div
                    onClick={() => onOpenEventModal(undefined, dateStr)}
                    className="flex-1 p-1.5 space-y-1.5 hover:bg-slate-50/50 dark:hover:bg-slate-800/20 cursor-pointer"
                  >
                    {dayEvents.map((evt) => {
                      const evtCats = normalizeCategories(evt)
                      const conf = categoryService.getCategoryStyle(evtCats[0])
                      const calColor = getEventCalendarColor(evt)
                      const calText = calColor ? getContrastTextColor(calColor) : undefined
                      return (
                        <div
                          key={evt.id}
                          {...getLongPressHandlers(evt)}
                          onClick={(e) => {
                            e.stopPropagation()
                            handleEventCardClick(e, evt, () => onOpenEventModal(evt))
                          }}
                          style={{
                            ...(calColor
                              ? {
                                  backgroundColor: calColor,
                                  borderColor: calColor,
                                  color: calText,
                                }
                              : {}),
                            ...(evt.tentative ? { backgroundImage: TENTATIVE_STRIPE_BG } : {}),
                          }}
                          className={`p-2 rounded-md text-[11px] font-bold border transition hover:opacity-90 select-none ${
                            evt.tentative ? 'border-dashed' : ''
                          } ${calColor ? '' : `${conf.bg} ${conf.text} ${conf.border}`}`}
                          title={evt.tentative ? 'Impegno provvisorio (tieni premuto per impostare occupato)' : undefined}
                        >
                          <div className="flex items-center justify-between mb-0.5">
                            <span className="text-[10px] font-bold flex items-center gap-1">
                              {evt.tentative && (
                                <HelpCircle className="w-3 h-3 shrink-0 opacity-95" />
                              )}
                              <span>
                                {evt.allDay ? 'Tutto il giorno' : formatTimeSafe(evt.start)}
                              </span>
                            </span>
                            {evt.attachments && evt.attachments.length > 0 && (
                              <Paperclip className="w-3 h-3 text-slate-500" />
                            )}
                          </div>
                          <p className="font-bold line-clamp-2">{evt.title}</p>
                          {evt.location && (
                            <p className="text-[10px] opacity-80 truncate flex items-center space-x-1 mt-0.5">
                              <MapPin className="w-2.5 h-2.5" />
                              <span>{evt.location}</span>
                            </p>
                          )}
                        </div>
                      )
                    })}

                    {dayTasks.map((t) => (
                      <div
                        key={t.id}
                        onClick={(e) => {
                          e.stopPropagation()
                          onOpenTaskModal(t)
                        }}
                        className="p-1.5 rounded-md text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-700"
                      >
                        <span className="flex items-center space-x-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                          <span className="truncate">{t.title}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* 3. AGENDA / STREAM VIEW (DA OGGI IN POI) */}
      {mode === 'agenda' && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Prossimi eventi in Agenda (da oggi in poi: {upcomingAgendaEvents.length})
            </span>

            {upcomingAgendaEvents.length > 0 && !isAgendaSelectionMode && selectedAgendaIds.length === 0 && (
              <button
                type="button"
                onClick={() => setIsAgendaSelectionMode(true)}
                className="flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-bold transition cursor-pointer"
              >
                <CheckSquare className="w-3.5 h-3.5" />
                <span>Seleziona per Calendario WS</span>
              </button>
            )}
          </div>

          {/* Barra azioni selezione multipla per condivisione calendario su WhatsApp */}
          {upcomingAgendaEvents.length > 0 && (isAgendaSelectionMode || selectedAgendaIds.length > 0) && (
            <div className="sticky top-2 z-20 flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-emerald-400 shadow-md">
              <div className="flex items-center space-x-2">
                <span className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-200 text-xs font-bold">
                  {selectedAgendaEvents.length}{' '}
                  {selectedAgendaEvents.length === 1 ? 'voce selezionata' : 'voci selezionate'}
                </span>
                <button
                  type="button"
                  onClick={handleToggleSelectAllAgenda}
                  className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition cursor-pointer"
                >
                  {allAgendaSelected ? 'Deseleziona tutte' : 'Seleziona tutte'}
                </button>
              </div>

              <div className="flex items-center space-x-1.5">
                <button
                  type="button"
                  disabled={selectedAgendaEvents.length === 0}
                  onClick={() => setShareTarget({ selectedEvents: selectedAgendaEvents })}
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold transition cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Condividi Calendario WS</span>
                </button>
                <button
                  type="button"
                  onClick={handleExitAgendaSelection}
                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition cursor-pointer"
                  title="Annulla selezione"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {upcomingAgendaEvents.length === 0 ? (
            <div className="text-center py-12 bg-white dark:bg-slate-900 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-6">
              <CalendarIcon className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto mb-2.5" />
              <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300">
                Nessun evento futuro in agenda
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Gli eventi passati sono nascosti automaticamente. Aggiungi un nuovo evento per vederlo qui.
              </p>
            </div>
          ) : (
            upcomingAgendaEvents.map((evt) => {
              const evtCats = normalizeCategories(evt)
              const conf = categoryService.getCategoryStyle(evtCats[0])
              const calColor = getEventCalendarColor(evt)
              const hasAttachments = Boolean(evt.attachments && evt.attachments.length > 0)
              const isSelected = selectedAgendaIds.includes(evt.id)
              const menuKey = `agenda-${evt.id}`

              return (
                <div
                  key={evt.id}
                  {...getLongPressHandlers(evt)}
                  onClick={(e) =>
                    handleEventCardClick(e, evt, () => {
                      if (isAgendaSelectionMode) {
                        toggleAgendaEventSelection(evt.id)
                      } else {
                        onOpenEventModal(evt)
                      }
                    })
                  }
                  style={{
                    ...(!isSelected && calColor ? { borderLeftColor: calColor } : {}),
                    ...(evt.tentative ? { backgroundImage: TENTATIVE_STRIPE_BG } : {}),
                  }}
                  className={`p-3.5 sm:px-4 rounded-lg transition cursor-pointer select-none flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-l-4 ${
                    evt.tentative ? 'border-dashed' : ''
                  } ${
                    isSelected
                      ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-500 ring-1 ring-emerald-500/40'
                      : `bg-white dark:bg-zinc-950 border-slate-200 dark:border-zinc-800 ${conf.border} hover:border-indigo-400`
                  }`}
                >
                  <div className="flex items-start space-x-2.5 sm:space-x-3 min-w-0 flex-1">
                    {isAgendaSelectionMode && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          toggleAgendaEventSelection(evt.id)
                        }}
                        className={`mt-0.5 p-1 rounded-md transition cursor-pointer shrink-0 ${
                          isSelected
                            ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-900/60'
                            : 'text-slate-400 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                        title={isSelected ? 'Deseleziona evento' : 'Seleziona evento'}
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {evtCats.map((catId) => {
                          const catConf = categoryService.getCategoryStyle(catId)
                          return (
                            <span
                              key={catId}
                              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md border ${catConf.badge}`}
                            >
                              {catConf.label}
                            </span>
                          )
                        })}
                        {hasAttachments && (
                          <span className="flex items-center space-x-1 text-[10px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-md">
                            <Paperclip className="w-3 h-3" />
                            <span>{evt.attachments!.length} allegati</span>
                          </span>
                        )}
                      </div>

                      <h4 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white mt-1 flex items-center gap-1.5">
                        {evt.tentative && (
                          <span title="Impegno provvisorio (tieni premuto per impostare occupato)">
                            <HelpCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                          </span>
                        )}
                        <span>{evt.title}</span>
                      </h4>

                      {evt.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5 font-medium">
                          {evt.description}
                        </p>
                      )}

                      {evt.location && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center space-x-1 mt-1 font-medium">
                          <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
                          <span>{evt.location}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end space-x-3 text-xs font-semibold text-slate-600 dark:text-slate-300 sm:text-right shrink-0 border-t sm:border-t-0 pt-2.5 sm:pt-0 border-slate-100 dark:border-slate-800">
                    <div>
                      {(() => {
                        const sDay = extractLocalDateStr(evt.start)
                        const eDay = extractLocalDateStr(evt.end || evt.start)
                        if (eDay > sDay) {
                          return (
                            <>
                              <p className="text-slate-800 dark:text-white font-bold text-xs capitalize">
                                Dal {formatDateSafe(evt.start, 'EEE d MMM yyyy')}{' '}
                                {!evt.allDay && (
                                  <span className="text-indigo-600 dark:text-indigo-400">
                                    • {formatTimeSafe(evt.start)}
                                  </span>
                                )}
                              </p>
                              <p className="text-slate-700 dark:text-slate-200 font-bold text-xs capitalize">
                                Al {formatDateSafe(evt.end, 'EEE d MMM yyyy')}{' '}
                                <span className="text-indigo-600 dark:text-indigo-400">
                                  {evt.allDay ? '• Tutto il giorno' : `• ${formatTimeSafe(evt.end)}`}
                                </span>
                              </p>
                            </>
                          )
                        }
                        return (
                          <>
                            <p className="text-slate-800 dark:text-white font-bold text-xs sm:text-sm capitalize">
                              {formatDateSafe(evt.start, 'EEEE d MMMM yyyy')}
                            </p>
                            <p className="text-xs text-indigo-600 dark:text-indigo-400 font-bold">
                              {evt.allDay
                                ? 'Tutto il giorno'
                                : `${formatTimeSafe(evt.start)} - ${formatTimeSafe(evt.end)}`}
                            </p>
                          </>
                        )
                      })()}
                    </div>

                    {/* Menù laterale tre puntini */}
                    <div className="relative shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setOpenMenuId((prev) => (prev === menuKey ? null : menuKey))}
                        className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                        title="Azioni evento"
                        aria-label="Azioni evento"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                      {openMenuId === menuKey && (
                        <div className="absolute right-0 mt-1 w-48 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-lg py-1 z-40">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null)
                              onOpenEventModal(evt)
                            }}
                            className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 flex items-center space-x-2 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5 text-indigo-500" />
                            <span>Apri / Modifica</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null)
                              onOpenEventModal({
                                ...evt,
                                id: '',
                                googleEventId: undefined,
                                readOnly: false,
                                calendarId: evt.readOnly ? undefined : evt.calendarId,
                              })
                            }}
                            className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 flex items-center space-x-2 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5 text-sky-600" />
                            <span>Duplica con modifica</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null)
                              setShareTarget({ event: evt })
                            }}
                            className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 flex items-center space-x-2 cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Condividi</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuId(null)
                              if (!isAgendaSelectionMode) setIsAgendaSelectionMode(true)
                              toggleAgendaEventSelection(evt.id)
                            }}
                            className="w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700/70 flex items-center space-x-2 cursor-pointer"
                          >
                            <CheckSquare className="w-3.5 h-3.5 text-sky-600" />
                            <span>{isSelected ? 'Deseleziona' : 'Seleziona per WS'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}
      </div>

      {/* Modale Condivisione Elegante con Logo */}
      {shareTarget && (
        <ShareEventModal
          event={shareTarget.event}
          dayEvents={shareTarget.dayEvents}
          dayDate={shareTarget.dayDate}
          selectedEvents={shareTarget.selectedEvents}
          onClose={() => setShareTarget(null)}
        />
      )}
    </div>
  )
}
