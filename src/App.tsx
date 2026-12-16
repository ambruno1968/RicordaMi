import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { Navbar, type NavView } from './components/Navbar.tsx'
import { CalendarView } from './components/CalendarView.tsx'
import { TaskListView } from './components/TaskListView.tsx'
import { NotesView } from './components/NotesView.tsx'
import { DiaryView } from './components/DiaryView.tsx'
import { AttachmentsView } from './components/AttachmentsView.tsx'
import { CommandPalette } from './components/CommandPalette.tsx'
import { EventModal } from './components/EventModal.tsx'
import { TaskModal } from './components/TaskModal.tsx'
import { NoteModal } from './components/NoteModal.tsx'
import { AttachmentModal } from './components/AttachmentModal.tsx'
import { GoogleSettingsModal } from './components/GoogleSettingsModal.tsx'
import { GeminiAssistantModal } from './components/GeminiAssistantModal.tsx'
import type { GeminiAction } from './services/geminiService.ts'
import { PwaInstallBanner } from './components/PwaInstallBanner.tsx'
import {
  UpcomingDeadlinesModal,
  getTomorrowDeadlinesCount,
} from './components/UpcomingDeadlinesModal.tsx'
import type { AppCalendarEvent } from './types/event.ts'
import type { AppTaskItem } from './types/task.ts'
import type { AppNoteItem, NoteColor } from './types/note.ts'
import type { AppDiaryEntry } from './types/diary.ts'
import type { UploadedAttachment } from './types/attachment.ts'
import { exportEventsToIcs } from './utils/ics.ts'
import { api, clearAppCaches, type GoogleStatus } from './services/api.ts'
import { googleClientSide } from './services/googleClientSide.ts'
import { categoryService, normalizeCategories } from './services/categoryService.ts'
import { CategoryManagerModal } from './components/CategoryManagerModal.tsx'
import { notificationService } from './services/notifications.ts'
import { Loader2, CheckCircle } from 'lucide-react'
import { APP_VERSION } from './config/version.ts'
import { AboutWikiModal, type AboutTabType } from './components/AboutWikiModal.tsx'

function normalizeTaskCategories(task: AppTaskItem): string[] {
  if (Array.isArray(task.categories) && task.categories.length > 0) {
    return task.categories.filter((c) => c && c.trim().length > 0 && c.trim().toLowerCase() !== 'altro')
  }
  if (typeof task.category === 'string' && task.category.trim()) {
    return task.category
      .split(',')
      .map((s) => s.trim())
      .filter((c) => Boolean(c) && c.toLowerCase() !== 'altro')
  }
  return []
}

function sameCategoryLists(a?: string[], b?: string[]): boolean {
  const listA = [...(a || [])].sort()
  const listB = [...(b || [])].sort()
  return listA.length === listB.length && listA.every((v, i) => v === listB[i])
}

export function App() {
  const [currentView, setCurrentView] = useState<NavView>('calendar')
  const [events, setEvents] = useState<AppCalendarEvent[]>([])
  const [tasks, setTasks] = useState<AppTaskItem[]>([])
  const [notes, setNotes] = useState<AppNoteItem[]>([])
  const [diaryEntries, setDiaryEntries] = useState<AppDiaryEntry[]>([])
  const [attachments, setAttachments] = useState<UploadedAttachment[]>([])
  const [googleStatus, setGoogleStatus] = useState<GoogleStatus>({
    isOnline: false,
    isGoogleConfigured: false,
    calendarId: null,
    driveFolderId: null,
    serviceAccountConfigured: false,
  })
  const [loading, setLoading] = useState(true)

  // Dark mode state (default luminoso pastello per massima leggibilità)
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    const saved = localStorage.getItem('ricordami_theme')
    return saved === 'dark'
  })

  function handleToggleDark() {
    setIsDark((prev) => {
      const next = !prev
      if (next) {
        document.documentElement.classList.add('dark')
      } else {
        document.documentElement.classList.remove('dark')
      }
      googleClientSide.saveThemeSetting(next ? 'dark' : 'light')
      return next
    })
  }

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark')
      localStorage.setItem('ricordami_theme', 'dark')
    } else {
      document.documentElement.classList.remove('dark')
      localStorage.setItem('ricordami_theme', 'light')
    }
  }, [isDark])

  // Modals state
  const [isEventModalOpen, setIsEventModalOpen] = useState(false)
  const [selectedEvent, setSelectedEvent] = useState<AppCalendarEvent | null>(null)
  const [eventInitialDate, setEventInitialDate] = useState<string | undefined>()

  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false)
  const [selectedTask, setSelectedTask] = useState<AppTaskItem | null>(null)

  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false)
  const [selectedNote, setSelectedNote] = useState<AppNoteItem | null>(null)

  const [isGoogleSettingsOpen, setIsGoogleSettingsOpen] = useState(false)
  const [previewAttachment, setPreviewAttachment] = useState<any | null>(null)
  const [isDeadlinesOpen, setIsDeadlinesOpen] = useState(false)
  const [isAboutOpen, setIsAboutOpen] = useState(false)
  const [aboutInitialTab, setAboutInitialTab] = useState<AboutTabType>('wiki')
  const [isCategoryManagerOpen, setIsCategoryManagerOpen] = useState(false)
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [searchInitialQuery, setSearchInitialQuery] = useState('')
  const [isGeminiOpen, setIsGeminiOpen] = useState(false)

  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchInitialQuery('')
        setIsSearchOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', handleGlobalKey)
    return () => window.removeEventListener('keydown', handleGlobalKey)
  }, [])

  const handleOpenAbout = (tab: AboutTabType = 'wiki') => {
    setAboutInitialTab(tab)
    setIsAboutOpen(true)
  }

  // PWA Install Prompt State
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null)
  const [canInstallPwa, setCanInstallPwa] = useState(false)

  // Listen for PWA beforeinstallprompt
  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e)
      setCanInstallPwa(true)
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    }
  }, [])

  function handleInstallPwa() {
    if (!deferredPrompt) return
    deferredPrompt.prompt()
    deferredPrompt.userChoice.then((choiceResult: { outcome: string }) => {
      if (choiceResult.outcome === 'accepted') {
        setCanInstallPwa(false)
      }
      setDeferredPrompt(null)
    })
  }

  // Bidirectional Sync state
  const [isSyncing, setIsSyncing] = useState(false)
  const [syncNotice, setSyncNotice] = useState<string | null>(null)

  // Load Data with Bidirectional Sync and Category / Cache Refresh
  const loadInFlightRef = useRef(false)
  const loadInFlightPromiseRef = useRef<Promise<void> | null>(null)
  const taskMutationSeqRef = useRef(0)
  const eventMutationSeqRef = useRef(0)

  function enrichAttachmentsWithTaskCategories(
    fetchedTasks: AppTaskItem[],
    fetchedAttachments: UploadedAttachment[]
  ): UploadedAttachment[] {
    const taskCatByAttId = new Map<string, string[]>()
    for (const t of fetchedTasks) {
      const tCats = normalizeTaskCategories(t)
      if (tCats.length > 0 && Array.isArray(t.attachments)) {
        for (const att of t.attachments) {
          if (att?.id && !taskCatByAttId.has(att.id)) {
            taskCatByAttId.set(att.id, tCats)
          }
        }
      }
    }
    return fetchedAttachments.map((att) => {
      const existingCats = Array.isArray(att.categories) ? att.categories : []
      if (existingCats.length === 0 && taskCatByAttId.has(att.id)) {
        const inherited = taskCatByAttId.get(att.id)!
        return {
          ...att,
          categories: inherited,
          category: inherited.join(','),
        }
      }
      return att
    })
  }

  async function hydrateFromLocalCache() {
    try {
      const snap = await api.getCachedSnapshot()
      setGoogleStatus(snap.status)
      setEvents(snap.events)
      setTasks(snap.tasks)
      setNotes(snap.notes)
      setDiaryEntries(snap.diaryEntries)
      setAttachments(enrichAttachmentsWithTaskCategories(snap.tasks, snap.attachments))
    } catch (err) {
      console.warn('Errore idratazione cache locale:', err)
    } finally {
      setLoading(false)
    }
  }

  async function loadAllData(showSyncIndicator = false, purgeCache = false, showSpinner = showSyncIndicator) {
    // Evita sincronizzazioni sovrapposte: se una sync è già in corso e viene richiesta una sync manuale, attendi la fine
    if (loadInFlightRef.current) {
      if (!showSyncIndicator) return
      if (loadInFlightPromiseRef.current) {
        await loadInFlightPromiseRef.current.catch(() => {})
      }
    }

    loadInFlightRef.current = true
    if (showSpinner) setIsSyncing(true)

    const runPromise = (async () => {
      const startTaskSeq = taskMutationSeqRef.current
      const startEventSeq = eventMutationSeqRef.current
      try {
        if (purgeCache) {
          await clearAppCaches()
        }

        const settingsSyncPromise = googleClientSide.isConnected()
          ? googleClientSide
              .syncSettingsWithDrive()
              .then(() => {
                setIsDark(localStorage.getItem('ricordami_theme') === 'dark')
              })
              .catch(() => {})
          : Promise.resolve()

        const categoriesSyncPromise =
          purgeCache || showSyncIndicator || googleClientSide.isConnected()
            ? categoryService.syncWithDrive().catch(() => {})
            : Promise.resolve()

        const [status, fetchedEvents, fetchedTasks, fetchedNotes, fetchedDiary, fetchedAttachments] = await Promise.all([
          api.getStatus(),
          api.getEvents(),
          api.getTasks(),
          api.getNotes(),
          api.getDiaryEntries(),
          api.getAttachments(),
          settingsSyncPromise,
          categoriesSyncPromise,
        ])

        setGoogleStatus(status)
        if (eventMutationSeqRef.current === startEventSeq) {
          setEvents(fetchedEvents)
        }
        if (taskMutationSeqRef.current === startTaskSeq) {
          setTasks(fetchedTasks)
        }
        setNotes(fetchedNotes)
        setDiaryEntries(fetchedDiary)
        setAttachments(enrichAttachmentsWithTaskCategories(fetchedTasks, fetchedAttachments))

        // Check upcoming event & task reminders
        notificationService.checkReminders(fetchedEvents, fetchedTasks)

        // Apri automaticamente l'elenco scadenze se ci sono impegni/task previsti per domani (una volta per sessione)
        const tomorrowCount = getTomorrowDeadlinesCount(fetchedEvents, fetchedTasks)
        if (tomorrowCount > 0) {
          const todayKey = `ricordami_deadlines_auto_${new Date().toISOString().slice(0, 10)}`
          if (!sessionStorage.getItem(todayKey)) {
            sessionStorage.setItem(todayKey, 'true')
            setIsDeadlinesOpen(true)
          }
        }

        if (showSyncIndicator) {
          const calName = status.resolvedCalendar || status.calendarId || 'Google Calendar'
          if (googleClientSide.lastAuthError) {
            setSyncNotice('Sessione Google scaduta: tocca "Google" in alto per rinnovare la sincronizzazione')
          } else {
            setSyncNotice(
              status.isGoogleConfigured
                ? `Sincronizzato con Google Calendar & Drive (${calName})`
                : 'Sincronizzato con archivio locale'
            )
          }
          setTimeout(() => setSyncNotice(null), 4500)
        }
      } catch (err) {
        console.error('Errore caricamento dati:', err)
      } finally {
        loadInFlightRef.current = false
        loadInFlightPromiseRef.current = null
        setLoading(false)
        if (showSpinner) setIsSyncing(false)
      }
    })()

    loadInFlightPromiseRef.current = runPromise
    return runPromise
  }

  // Initial load and URL check
  useEffect(() => {
    // Check if returned from Google OAuth
    const params = new URLSearchParams(window.location.search)
    const justConnected = params.get('google_connected') === 'true'
    if (justConnected) {
      window.history.replaceState({}, '', window.location.pathname)
    }

    // Avvio istantaneo cache-first (IndexedDB) + sincronizzazione cloud in background
    hydrateFromLocalCache().then(() => {
      loadAllData(justConnected, justConnected, true)
    })

    // Sincronizzazione automatica rapida "quasi-push" per Calendari e Task (ogni 12s a scheda visibile + focus immediato)
    let lastAutoRefresh = Date.now()
    let isFastSyncRunning = false
    const POLL_MS = 12 * 1000

    const runFastCalendarTaskSync = async () => {
      if (isFastSyncRunning || loadInFlightRef.current) return
      if (document.visibilityState !== 'visible') return
      if (!googleClientSide.isConnected()) return
      if (typeof navigator !== 'undefined' && !navigator.onLine) return
      isFastSyncRunning = true
      lastAutoRefresh = Date.now()
      const startTaskSeq = taskMutationSeqRef.current
      const startEventSeq = eventMutationSeqRef.current
      try {
        const [evts, tks] = await Promise.all([api.getEvents(), api.getTasks()])
        if (eventMutationSeqRef.current === startEventSeq) {
          setEvents(evts)
        }
        if (taskMutationSeqRef.current === startTaskSeq) {
          setTasks(tks)
        }
      } catch {
        // fallback silenzioso
      } finally {
        isFastSyncRunning = false
      }
    }

    const syncIntervalId = window.setInterval(runFastCalendarTaskSync, POLL_MS)
    const fullSyncIntervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible' && googleClientSide.isConnected()) {
        loadAllData(false, false)
      }
    }, 60 * 1000)

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible' && googleClientSide.isConnected()) {
        if (Date.now() - lastAutoRefresh > 1500) {
          runFastCalendarTaskSync()
        }
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityOrFocus)
    window.addEventListener('focus', handleVisibilityOrFocus)
    window.addEventListener('online', handleVisibilityOrFocus)
    return () => {
      window.clearInterval(syncIntervalId)
      window.clearInterval(fullSyncIntervalId)
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus)
      window.removeEventListener('focus', handleVisibilityOrFocus)
      window.removeEventListener('online', handleVisibilityOrFocus)
    }
  }, [])

  async function handleManualSync() {
    await loadAllData(true, true)
  }

  // Event handlers
  function handleOpenEventModal(event?: AppCalendarEvent, initialDate?: string) {
    setSelectedEvent(event || null)
    setEventInitialDate(initialDate)
    setIsEventModalOpen(true)
  }

  function handleSaveEvent(savedEvent: AppCalendarEvent) {
    eventMutationSeqRef.current += 1
    setEvents((prev) => {
      const exists = prev.some((e) => e.id === savedEvent.id)
      if (exists) {
        return prev.map((e) => (e.id === savedEvent.id ? savedEvent : e))
      }
      return [savedEvent, ...prev]
    })

    if (savedEvent.attachments && savedEvent.attachments.length > 0) {
      setAttachments((prev) => {
        const existingIds = new Set(prev.map((a) => a.id))
        const newOnes = savedEvent.attachments!
          .filter((a) => !existingIds.has(a.id))
          .map((a) => ({
            id: a.id,
            name: a.name,
            title: a.title,
            note: a.note,
            mimeType: a.mimeType,
            size: a.size,
            webViewLink: a.webViewLink,
            webContentLink: a.webContentLink,
            createdTime: new Date().toISOString(),
            isLocal: a.isLocal,
          }))
        return [...newOnes, ...prev]
      })
    }
  }

  async function handleDeleteEvent(eventId: string) {
    eventMutationSeqRef.current += 1
    setEvents((prev) => prev.filter((e) => e.id !== eventId))
    await api.deleteEvent(eventId)
  }

  // Task handlers
  function handleOpenTaskModal(task?: AppTaskItem) {
    setSelectedTask(task || null)
    setIsTaskModalOpen(true)
  }

  async function handleSaveTask(task: AppTaskItem) {
    taskMutationSeqRef.current += 1
    const prevTask = tasks.find((t) => t.id === task.id)
    const nowIso = new Date().toISOString()
    const normalizedTask: AppTaskItem = {
      ...task,
      completedAt: task.completed
        ? task.completedAt ||
          (prevTask?.completed ? prevTask.completedAt || prevTask.updatedAt || nowIso : nowIso)
        : undefined,
    }
    const prevCats = prevTask ? normalizeTaskCategories(prevTask) : []
    const nextCats = normalizeTaskCategories(normalizedTask)
    const catsChanged = !sameCategoryLists(prevCats, nextCats)

    const saved = await api.saveTask(normalizedTask)
    setTasks((prev) => {
      const exists = prev.some((t) => t.id === task.id)
      if (exists) {
        return prev.map((t) => (t.id === task.id ? saved : t))
      }
      return [saved, ...prev]
    })

    if (saved.attachments && saved.attachments.length > 0) {
      const attachedIds = new Set(saved.attachments.map((a) => a.id))

      setAttachments((prev) => {
        const existingMap = new Map(prev.map((a) => [a.id, a]))
        const updatedPrev = prev.map((att) => {
          if (!attachedIds.has(att.id)) return att
          // Se la categoria del task è cambiata, o se il task ha categorie e l'allegato è vuoto, aggiorna l'allegato
          const currentAttCats = Array.isArray(att.categories) ? att.categories : []
          const shouldSync =
            catsChanged || (nextCats.length > 0 && currentAttCats.length === 0)
          if (!shouldSync) {
            const matchedInTask = saved.attachments!.find((sa) => sa.id === att.id)
            if (
              matchedInTask &&
              (matchedInTask.title !== att.title || matchedInTask.note !== att.note)
            ) {
              return { ...att, title: matchedInTask.title, note: matchedInTask.note }
            }
            return att
          }
          const matchedInTask = saved.attachments!.find((sa) => sa.id === att.id)
          return {
            ...att,
            title: matchedInTask?.title ?? att.title,
            note: matchedInTask?.note ?? att.note,
            categories: nextCats,
            category: nextCats.length > 0 ? nextCats.join(',') : undefined,
          }
        })

        const newOnes = saved.attachments!
          .filter((a) => !existingMap.has(a.id))
          .map((a) => ({
            id: a.id,
            name: a.name,
            title: a.title,
            note: a.note,
            mimeType: a.mimeType,
            size: a.size,
            webViewLink: a.webViewLink,
            webContentLink: a.webContentLink,
            createdTime: new Date().toISOString(),
            isLocal: a.isLocal,
            categories: nextCats,
            category: nextCats.length > 0 ? nextCats.join(',') : undefined,
          }))

        return [...newOnes, ...updatedPrev]
      })

      // Persisti su IndexedDB / Google Drive le categorie aggiornate degli allegati associati
      for (const att of saved.attachments) {
        const existingAtt = attachments.find((a) => a.id === att.id)
        const currentAttCats = Array.isArray(existingAtt?.categories) ? existingAtt!.categories : []
        if (catsChanged || !existingAtt || (nextCats.length > 0 && currentAttCats.length === 0)) {
          api.updateAttachmentCategories(att.id, nextCats).catch(() => {})
        }
      }
    }
  }

  async function handleToggleTask(taskId: string) {
    const target = tasks.find((t) => t.id === taskId)
    if (!target) return
    taskMutationSeqRef.current += 1
    const nowIso = new Date().toISOString()
    const nextCompleted = !target.completed
    const toggled: AppTaskItem = {
      ...target,
      completed: nextCompleted,
      completedAt: nextCompleted ? nowIso : undefined,
      updatedAt: nowIso,
    }
    setTasks((prev) => prev.map((t) => (t.id === taskId ? toggled : t)))
    const saved = await api.saveTask(toggled)
    setTasks((prev) => prev.map((t) => (t.id === taskId ? saved : t)))
  }

  async function handleDeleteTask(taskId: string) {
    taskMutationSeqRef.current += 1
    setTasks((prev) => prev.filter((t) => t.id !== taskId))
    await api.deleteTask(taskId)
  }

  async function handleQuickAddTask(title: string) {
    taskMutationSeqRef.current += 1
    const newTask: AppTaskItem = {
      id: `task_${Date.now()}`,
      title,
      completed: false,
      priority: 'media',
      category: 'lavoro',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    const saved = await api.createTask(newTask)
    setTasks((prev) => [saved, ...prev.filter((t) => t.id !== saved.id)])
  }

  // Note (Post-it) handlers
  function handleOpenNoteModal(note?: AppNoteItem) {
    setSelectedNote(note || null)
    setIsNoteModalOpen(true)
  }

  async function handleSaveNote(note: AppNoteItem) {
    setNotes((prev) => {
      const exists = prev.some((n) => n.id === note.id)
      if (exists) {
        return prev.map((n) => (n.id === note.id ? note : n))
      }
      return [note, ...prev]
    })
    await api.saveNote(note)
  }

  async function handleQuickAddNote(content: string, color: NoteColor, categoryId?: string) {
    const now = new Date().toISOString()
    const cats = categoryId ? [categoryId] : []
    const newNote: AppNoteItem = {
      id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      content,
      color,
      pinned: false,
      categories: cats,
      category: categoryId || undefined,
      createdAt: now,
      updatedAt: now,
    }
    setNotes((prev) => [newNote, ...prev])
    await api.saveNote(newNote)
  }

  async function handleCreateVoiceNote(
    file: File,
    color: NoteColor,
    categoryId?: string,
    transcript?: string,
    durationSec?: number
  ) {
    const nowDate = new Date()
    const nowIso = nowDate.toISOString()
    const todayStr = nowIso.slice(0, 10)
    const hh = String(nowDate.getHours()).padStart(2, '0')
    const mm = String(nowDate.getMinutes()).padStart(2, '0')
    const noteTitle = `Nota vocale ${hh}:${mm}`
    const cats = categoryId ? [categoryId] : []

    const uploaded = await api.uploadFile(file, cats, {
      title: noteTitle,
      note: transcript?.trim() || undefined,
      date: todayStr,
    })
    setAttachments((prev) => [uploaded, ...prev])

    const durationLabel =
      typeof durationSec === 'number' && durationSec > 0
        ? ` (${Math.floor(durationSec / 60)}:${String(durationSec % 60).padStart(2, '0')})`
        : ''

    const newNote: AppNoteItem = {
      id: `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: noteTitle,
      content: transcript?.trim() || `🎙️ Registrazione vocale${durationLabel}`,
      color,
      pinned: false,
      categories: cats,
      category: categoryId || undefined,
      audioAttachmentId: uploaded.id,
      audioAttachmentName: uploaded.name,
      audioDurationSec: durationSec,
      createdAt: nowIso,
      updatedAt: nowIso,
    }
    setNotes((prev) => [newNote, ...prev])
    await api.saveNote(newNote)
  }

  async function handleTogglePinNote(id: string) {
    const target = notes.find((n) => n.id === id)
    if (!target) return
    const updated: AppNoteItem = {
      ...target,
      pinned: !target.pinned,
      updatedAt: new Date().toISOString(),
    }
    setNotes((prev) => prev.map((n) => (n.id === id ? updated : n)))
    await api.saveNote(updated)
  }

  async function handleDeleteNote(id: string) {
    setNotes((prev) => prev.filter((n) => n.id !== id))
    await api.deleteNote(id)
  }

  // Diary handlers (Attività svolte)
  async function handleSaveDiaryEntry(entry: AppDiaryEntry) {
    setDiaryEntries((prev) => {
      const exists = prev.some((d) => d.id === entry.id)
      if (exists) {
        return prev.map((d) => (d.id === entry.id ? entry : d))
      }
      return [entry, ...prev]
    })
    await api.saveDiaryEntry(entry)
  }

  async function handleDeleteDiaryEntry(id: string) {
    setDiaryEntries((prev) => prev.filter((d) => d.id !== id))
    await api.deleteDiaryEntry(id)
  }

  // Create Calendar Event from Task
  async function handleCreateCalendarEventFromTask(task: AppTaskItem) {
    if (!task.dueDate) return
    const newEvt = await api.createEvent({
      title: `Task: ${task.title}`,
      description: task.description || '',
      start: task.dueDate,
      end: task.dueDate,
      allDay: true,
      category: 'lavoro',
      attachments: task.attachments,
    })
    setEvents((prev) => [newEvt, ...prev])
    alert(`Evento creato nel calendario per il ${task.dueDate}!`)
  }

  // Attachment handlers
  async function handleUploadFile(
    file: File,
    categories: string[] = [],
    meta?: { title?: string; note?: string; date?: string }
  ) {
    const uploaded = await api.uploadFile(file, categories, meta)
    setAttachments((prev) => [uploaded, ...prev])

    // Collega automaticamente l'inserimento come TASK eseguito "Documento caricato" all'agenda del giorno (Diario)
    const docDate = uploaded.date || new Date().toISOString().slice(0, 10)
    const docLabel = uploaded.title || uploaded.name
    const nowIso = new Date().toISOString()
    const docTask: AppTaskItem = {
      id: `task_doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: `Documento caricato: ${docLabel}`,
      description: uploaded.note || `File: ${uploaded.name}`,
      completed: true,
      dueDate: docDate,
      priority: 'bassa',
      categories: uploaded.categories || categories,
      category:
        uploaded.categories && uploaded.categories.length > 0
          ? uploaded.categories.join(',')
          : undefined,
      attachments: [
        {
          id: uploaded.id,
          name: uploaded.name,
          title: uploaded.title,
          note: uploaded.note,
          mimeType: uploaded.mimeType,
          size: uploaded.size,
          webViewLink: uploaded.webViewLink,
          webContentLink: uploaded.webContentLink,
          isLocal: uploaded.isLocal,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    }
    const savedDocTask = await api.createTask(docTask)
    setTasks((prev) => [savedDocTask, ...prev.filter((t) => t.id !== savedDocTask.id)])

    return uploaded
  }

  async function handleUpdateAttachmentDetails(
    id: string,
    updates: { title?: string; note?: string; date?: string; categories?: string[] }
  ) {
    const cleanTitle = updates.title !== undefined ? updates.title.trim() || undefined : undefined
    const cleanNote = updates.note !== undefined ? updates.note.trim() || undefined : undefined
    const cleanDate = updates.date !== undefined ? updates.date.trim() || undefined : undefined
    const cleanCats =
      updates.categories !== undefined
        ? updates.categories.filter((c) => c && c.trim().length > 0)
        : undefined

    setAttachments((prev) =>
      prev.map((a) => {
        if (a.id !== id) return a
        const finalCats = cleanCats !== undefined ? cleanCats : a.categories || []
        return {
          ...a,
          title: updates.title !== undefined ? cleanTitle : a.title,
          note: updates.note !== undefined ? cleanNote : a.note,
          date: updates.date !== undefined ? cleanDate : a.date,
          categories: finalCats,
          category: finalCats.length > 0 ? finalCats.join(',') : undefined,
        }
      })
    )

    setPreviewAttachment((prev: any) =>
      prev && prev.id === id
        ? {
            ...prev,
            title: updates.title !== undefined ? cleanTitle : prev.title,
            note: updates.note !== undefined ? cleanNote : prev.note,
            date: updates.date !== undefined ? cleanDate : prev.date,
            ...(cleanCats !== undefined ? { categories: cleanCats } : {}),
          }
        : prev
    )

    await api.updateAttachmentDetails(id, updates)

    // Propaga Titolo / Nota anche sugli allegati incorporati in Task ed Eventi
    const affectedTasks = tasks.filter((t) => t.attachments?.some((a) => a.id === id))
    if (affectedTasks.length > 0) {
      const nextTasks = affectedTasks.map((t) => ({
        ...t,
        ...(cleanCats !== undefined
          ? {
              categories: cleanCats,
              category: cleanCats.length > 0 ? cleanCats.join(',') : undefined,
            }
          : {}),
        attachments: t.attachments!.map((a) =>
          a.id === id
            ? {
                ...a,
                title: updates.title !== undefined ? cleanTitle : a.title,
                note: updates.note !== undefined ? cleanNote : a.note,
              }
            : a
        ),
        updatedAt: new Date().toISOString(),
      }))
      const map = new Map(nextTasks.map((t) => [t.id, t]))
      setTasks((prev) => prev.map((t) => map.get(t.id) || t))
      for (const ut of nextTasks) {
        api.saveTask(ut).catch(() => {})
      }
    }

    const affectedEvents = events.filter((ev) => ev.attachments?.some((a) => a.id === id))
    if (affectedEvents.length > 0) {
      setEvents((prev) =>
        prev.map((ev) =>
          ev.attachments?.some((a) => a.id === id)
            ? {
                ...ev,
                attachments: ev.attachments.map((a) =>
                  a.id === id
                    ? {
                        ...a,
                        title: updates.title !== undefined ? cleanTitle : a.title,
                        note: updates.note !== undefined ? cleanNote : a.note,
                      }
                    : a
                ),
              }
            : ev
        )
      )
      for (const ev of affectedEvents) {
        const updatedEvAtts = ev.attachments!.map((a) =>
          a.id === id
            ? {
                ...a,
                title: updates.title !== undefined ? cleanTitle : a.title,
                note: updates.note !== undefined ? cleanNote : a.note,
              }
            : a
        )
        api.updateEvent(ev.id, { attachments: updatedEvAtts }).catch(() => {})
      }
    }
  }

  async function handleUpdateAttachmentCategories(id: string, categories: string[]) {
    const cleanCats = categories.filter((c) => c && c.trim().length > 0)

    // 1. Aggiorna l'allegato
    setAttachments((prev) =>
      prev.map((a) =>
        a.id === id
          ? { ...a, categories: cleanCats, category: cleanCats.length > 0 ? cleanCats.join(',') : undefined }
          : a
      )
    )
    await api.updateAttachmentCategories(id, cleanCats)

    // 2. Se l'allegato è associato a uno o più task, aggiorna in automatico la categoria anche sul task (e sugli altri suoi allegati)
    const linkedTasks = tasks.filter((t) => t.attachments?.some((a) => a.id === id))
    if (linkedTasks.length > 0) {
      const siblingAttIds = new Set<string>()
      const updatedTasksList: AppTaskItem[] = []

      for (const lt of linkedTasks) {
        const updatedTask: AppTaskItem = {
          ...lt,
          categories: cleanCats,
          category: cleanCats.length > 0 ? cleanCats.join(',') : undefined,
          updatedAt: new Date().toISOString(),
        }
        updatedTasksList.push(updatedTask)
        lt.attachments?.forEach((a) => {
          if (a.id !== id) siblingAttIds.add(a.id)
        })
      }

      const updatedTaskMap = new Map(updatedTasksList.map((t) => [t.id, t]))
      setTasks((prev) => prev.map((t) => updatedTaskMap.get(t.id) || t))

      if (siblingAttIds.size > 0) {
        setAttachments((prev) =>
          prev.map((a) =>
            siblingAttIds.has(a.id)
              ? {
                  ...a,
                  categories: cleanCats,
                  category: cleanCats.length > 0 ? cleanCats.join(',') : undefined,
                }
              : a
          )
        )
      }

      for (const ut of updatedTasksList) {
        api.saveTask(ut).catch(() => {})
      }
      for (const sibId of siblingAttIds) {
        api.updateAttachmentCategories(sibId, cleanCats).catch(() => {})
      }
    }
  }

  async function handleDeleteAttachment(id: string) {
    await api.deleteAttachment(id)
    setAttachments((prev) => prev.filter((a) => a.id !== id))

    // Rimuovi il riferimento all'allegato eliminato da eventuali task o eventi collegati
    const affectedTasks = tasks.filter((t) => t.attachments?.some((a) => a.id === id))
    if (affectedTasks.length > 0) {
      setTasks((prev) =>
        prev.map((t) =>
          t.attachments?.some((a) => a.id === id)
            ? { ...t, attachments: t.attachments.filter((a) => a.id !== id) }
            : t
        )
      )
      for (const t of affectedTasks) {
        api.saveTask({ ...t, attachments: t.attachments!.filter((a) => a.id !== id) }).catch(() => {})
      }
    }

    const affectedEvents = events.filter((ev) => ev.attachments?.some((a) => a.id === id))
    if (affectedEvents.length > 0) {
      setEvents((prev) =>
        prev.map((ev) =>
          ev.attachments?.some((a) => a.id === id)
            ? { ...ev, attachments: ev.attachments.filter((a) => a.id !== id) }
            : ev
        )
      )
      for (const ev of affectedEvents) {
        api.updateEvent(ev.id, { attachments: ev.attachments!.filter((a) => a.id !== id) }).catch(() => {})
      }
    }
  }

  const categoryUsageCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    const allItems: Array<{ category?: string; categories?: string[] }> = [
      ...events,
      ...tasks,
      ...notes,
      ...diaryEntries,
      ...attachments,
    ]
    for (const item of allItems) {
      for (const raw of normalizeCategories(item)) {
        const key = raw.toLowerCase()
        counts[key] = (counts[key] || 0) + 1
      }
    }
    return counts
  }, [events, tasks, notes, diaryEntries, attachments])

  const collectUsedCategories = useCallback(() => {
    const used: string[] = []
    const allItems: Array<{ category?: string; categories?: string[] }> = [
      ...events,
      ...tasks,
      ...notes,
      ...diaryEntries,
      ...attachments,
    ]
    for (const item of allItems) {
      for (const raw of normalizeCategories(item)) {
        used.push(raw)
      }
    }
    return used
  }, [events, tasks, notes, diaryEntries, attachments])

  useEffect(() => {
    if (loading) return
    const used = collectUsedCategories()
    if (used.length === 0) return
    const alreadyPruned = localStorage.getItem('ricordami_cats_aligned_v1_2') === 'true'
    categoryService.syncFromUsedCategories(used, { pruneUnused: !alreadyPruned })
    if (!alreadyPruned) {
      localStorage.setItem('ricordami_cats_aligned_v1_2', 'true')
    }
  }, [loading, collectUsedCategories])

  const pendingTasksCount = tasks.filter((t) => !t.completed).length

  return (
    <div className="h-screen h-[100dvh] overflow-hidden text-slate-800 dark:text-slate-100 flex flex-col font-sans transition-colors duration-300">
      {/* Barra Superiore Fissa (Testata con Navigazione, Scadenze, Chiaro/Scuro, Sync e Google) */}
      <Navbar
        currentView={currentView}
        onSelectView={setCurrentView}
        onOpenGoogleSettings={() => setIsGoogleSettingsOpen(true)}
        onOpenEventModal={() => handleOpenEventModal()}
        onOpenTaskModal={() => handleOpenTaskModal()}
        googleStatus={googleStatus}
        attachmentsCount={attachments.length}
        tasksPendingCount={pendingTasksCount}
        notesCount={notes.length}
        diaryCount={diaryEntries.length}
        canInstallPwa={canInstallPwa}
        onInstallPwa={handleInstallPwa}
        isDark={isDark}
        onToggleDark={handleToggleDark}
        onSync={handleManualSync}
        isSyncing={isSyncing}
        onOpenDeadlines={() => setIsDeadlinesOpen(true)}
        tomorrowDeadlinesCount={getTomorrowDeadlinesCount(events, tasks)}
        onOpenAbout={handleOpenAbout}
        onOpenSearch={(q = '') => {
          setSearchInitialQuery(q)
          setIsSearchOpen(true)
        }}
        onOpenGemini={() => setIsGeminiOpen(true)}
      />

      {/* Area Centrale Scorrevole — Scorre esclusivamente il corpo */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden flex flex-col">
        {/* PWA Install Banner */}
        <PwaInstallBanner canInstall={canInstallPwa} onInstall={handleInstallPwa} />

        {/* Main Container */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-28 text-slate-500">
              <Loader2 className="w-12 h-12 animate-spin text-sky-500 mb-3" />
              <p className="text-base font-extrabold text-slate-700 dark:text-slate-200">
                Caricamento RicordaMi...
              </p>
            </div>
          ) : (
            <>
              {currentView === 'calendar' && (
                <CalendarView
                  events={events}
                  tasks={tasks}
                  onOpenEventModal={handleOpenEventModal}
                  onOpenTaskModal={handleOpenTaskModal}
                />
              )}

              {currentView === 'tasks' && (
                <TaskListView
                  tasks={tasks}
                  onToggleTask={handleToggleTask}
                  onOpenTaskModal={handleOpenTaskModal}
                  onDeleteTask={handleDeleteTask}
                  onPreviewAttachment={(att) => setPreviewAttachment(att)}
                  onCreateCalendarEvent={handleCreateCalendarEventFromTask}
                  onQuickAddTask={handleQuickAddTask}
                  onOpenGemini={() => setIsGeminiOpen(true)}
                />
              )}

              {currentView === 'notes' && (
                <NotesView
                  notes={notes}
                  attachments={attachments}
                  onOpenNoteModal={handleOpenNoteModal}
                  onQuickAddNote={handleQuickAddNote}
                  onCreateVoiceNote={handleCreateVoiceNote}
                  onTogglePinNote={handleTogglePinNote}
                  onDeleteNote={handleDeleteNote}
                  onPreviewAttachment={(att) => setPreviewAttachment(att)}
                />
              )}

              {currentView === 'diary' && (
                <DiaryView
                  diaryEntries={diaryEntries}
                  events={events}
                  tasks={tasks}
                  notes={notes}
                  attachments={attachments}
                  onSaveDiaryEntry={handleSaveDiaryEntry}
                  onDeleteDiaryEntry={handleDeleteDiaryEntry}
                  onOpenEventModal={handleOpenEventModal}
                  onOpenTaskModal={handleOpenTaskModal}
                  onOpenNoteModal={handleOpenNoteModal}
                  onPreviewAttachment={(att) => setPreviewAttachment(att)}
                />
              )}

              {currentView === 'attachments' && (
                <AttachmentsView
                  attachments={attachments}
                  onUploadFile={handleUploadFile}
                  onDeleteAttachment={handleDeleteAttachment}
                  onUpdateAttachmentCategories={handleUpdateAttachmentCategories}
                  onUpdateAttachmentDetails={handleUpdateAttachmentDetails}
                  onPreviewAttachment={(att) => setPreviewAttachment(att)}
                  isGoogleDriveConfigured={googleStatus.isGoogleConfigured}
                />
              )}
            </>
          )}
        </main>

        {/* Footer */}
        <footer className="mt-auto border-t border-slate-200/80 dark:border-slate-800 pt-5 pb-24 md:py-6 text-center text-sm text-slate-600 dark:text-slate-400">
          <div className="max-w-7xl mx-auto px-4 flex items-center justify-center gap-2.5 font-medium">
            <button
              onClick={() => handleOpenAbout('wiki')}
              className="font-extrabold text-slate-800 dark:text-slate-200 hover:text-sky-700 dark:hover:text-sky-300 transition cursor-pointer"
              title="Apri Guida Rapida e Informazioni"
            >
              RicordaMi
            </button>
            <button
              onClick={() => handleOpenAbout('credits')}
              className="px-2.5 py-0.5 rounded-lg text-xs font-bold bg-sky-100 dark:bg-sky-900/60 text-sky-900 dark:text-sky-200 border border-sky-200 dark:border-sky-800 hover:opacity-85 transition cursor-pointer"
              title="Visualizza Crediti & Note"
            >
              {APP_VERSION}
            </button>
          </div>
        </footer>
      </div>

      {/* Modals */}
      {isEventModalOpen && (
        <EventModal
          event={selectedEvent}
          initialDate={eventInitialDate}
          onClose={() => {
            setIsEventModalOpen(false)
            setSelectedEvent(null)
          }}
          onSave={handleSaveEvent}
          onDelete={handleDeleteEvent}
          onPreviewAttachment={(att) => setPreviewAttachment(att)}
        />
      )}

      {isTaskModalOpen && (
        <TaskModal
          task={selectedTask}
          onClose={() => {
            setIsTaskModalOpen(false)
            setSelectedTask(null)
          }}
          onSave={handleSaveTask}
          onDelete={handleDeleteTask}
          onPreviewAttachment={(att) => setPreviewAttachment(att)}
          onCreateCalendarEventFromTask={handleCreateCalendarEventFromTask}
        />
      )}

      {isNoteModalOpen && (
        <NoteModal
          note={selectedNote}
          onClose={() => {
            setIsNoteModalOpen(false)
            setSelectedNote(null)
          }}
          onSave={handleSaveNote}
          onDelete={handleDeleteNote}
        />
      )}

      {isGoogleSettingsOpen && (
        <GoogleSettingsModal
          status={googleStatus}
          onClose={() => setIsGoogleSettingsOpen(false)}
          onRefreshStatus={async () => {
            await loadAllData(false, false)
          }}
        />
      )}

      {previewAttachment && (
        <AttachmentModal
          attachment={previewAttachment}
          onClose={() => setPreviewAttachment(null)}
          onUpdateDetails={handleUpdateAttachmentDetails}
        />
      )}

      <UpcomingDeadlinesModal
        isOpen={isDeadlinesOpen}
        onClose={() => setIsDeadlinesOpen(false)}
        events={events}
        tasks={tasks}
        onSelectEvent={(evt) => handleOpenEventModal(evt)}
        onSelectTask={(t) => handleOpenTaskModal(t)}
      />

      <AboutWikiModal
        isOpen={isAboutOpen}
        onClose={() => setIsAboutOpen(false)}
        initialTab={aboutInitialTab}
        categoryUsageCounts={categoryUsageCounts}
        onAlignCategories={() =>
          categoryService.syncFromUsedCategories(collectUsedCategories(), { pruneUnused: true })
        }
        onOpenCategoryManager={() => setIsCategoryManagerOpen(true)}
      />

      <CategoryManagerModal
        isOpen={isCategoryManagerOpen}
        onClose={() => setIsCategoryManagerOpen(false)}
      />

      <GeminiAssistantModal
        isOpen={isGeminiOpen}
        onClose={() => setIsGeminiOpen(false)}
        events={events}
        tasks={tasks}
        categories={categoryService.getCategories().map((c) => c.label)}
        userName={googleStatus.userInfo?.name || googleStatus.userInfo?.email}
        calendarName={googleStatus.resolvedCalendar || undefined}
        isGoogleConnected={googleStatus.isGoogleConfigured || googleClientSide.isConnected()}
        onCreateEvent={async (act: GeminiAction) => {
          const date = act.date || new Date().toISOString().split('T')[0]
          const startTime = act.startTime || '09:00'
          let endTime = act.endTime
          if (!endTime) {
            const [hh, mm] = startTime.split(':').map(Number)
            const nextH = ((isNaN(hh) ? 9 : hh) + 1) % 24
            endTime = `${String(nextH).padStart(2, '0')}:${String(isNaN(mm) ? 0 : mm).padStart(2, '0')}`
          }
          const created = await api.createEvent({
            title: act.title,
            description: act.description || '',
            start: `${date}T${startTime}:00`,
            end: `${date}T${endTime}:00`,
            allDay: !act.startTime,
            category: act.category || 'personale',
          })
          setEvents((prev) => [...prev, created])
          setSyncNotice(`Evento "${created.title}" aggiunto in Agenda!`)
          setTimeout(() => setSyncNotice(null), 3000)
        }}
        onCreateTask={async (act: GeminiAction) => {
          const created = await api.createTask({
            id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            title: act.title,
            description: act.description,
            completed: false,
            dueDate: act.date,
            priority: act.priority || 'media',
            category: act.category,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          })
          setTasks((prev) => [created, ...prev])
          setSyncNotice(`Attività "${created.title}" aggiunta!`)
          setTimeout(() => setSyncNotice(null), 3000)
        }}
        onCompleteTask={async (act: GeminiAction) => {
          const target =
            tasks.find((t) => t.id === act.taskId) ||
            tasks.find((t) => t.title.toLowerCase() === act.title.toLowerCase())
          if (target && !target.completed) {
            await handleToggleTask(target.id)
            setSyncNotice(`Attività "${target.title}" completata!`)
            setTimeout(() => setSyncNotice(null), 3000)
          }
        }}
        onAuthorizeGoogleTasks={async () => {
          await googleClientSide.signIn()
          await loadAllData(false, false)
        }}
      />

      <CommandPalette
        isOpen={isSearchOpen}
        initialQuery={searchInitialQuery}
        onClose={() => setIsSearchOpen(false)}
        events={events}
        tasks={tasks}
        notes={notes}
        diaryEntries={diaryEntries}
        attachments={attachments}
        onSelectEvent={(evt) => handleOpenEventModal(evt)}
        onSelectTask={(t) => handleOpenTaskModal(t)}
        onSelectNote={(n) => handleOpenNoteModal(n)}
        onSelectDiaryDay={() => setCurrentView('diary')}
        onSelectAttachment={(att) => setPreviewAttachment(att)}
        onNewEvent={() => handleOpenEventModal()}
        onNewTask={() => handleOpenTaskModal()}
        onToggleTheme={handleToggleDark}
        onExportIcs={() => exportEventsToIcs(events)}
        onNavigateView={(view) => setCurrentView(view)}
      />

      {/* Sync Toast Feedback */}
      {syncNotice && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#e6f6ef] dark:bg-slate-800 text-emerald-950 dark:text-emerald-100 text-sm sm:text-base font-bold px-5 py-3 rounded-2xl shadow-xl border border-emerald-300 dark:border-emerald-700 backdrop-blur-md flex items-center space-x-2.5 animate-in fade-in slide-in-from-bottom-3 duration-200">
          <CheckCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{syncNotice}</span>
        </div>
      )}
    </div>
  )
}

export default App
