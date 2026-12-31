import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Wallet,
  Plus,
  Repeat,
  Zap,
  TrendingUp,
  TrendingDown,
  PiggyBank,
  CalendarRange,
  Search,
  MoreVertical,
  Download,
  Upload,
  FileSpreadsheet,
  Trash2,
  Pencil,
  Pause,
  Play,
  Copy,
  ArrowRightLeft,
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertCircle,
  X,
  Cloud,
  CloudOff,
  RefreshCw,
} from 'lucide-react'
import {
  FREQUENCY_OPTIONS,
  type AveragePeriod,
  type EntryType,
  type OccasionalEntry,
  type RecurringItem,
  type SpeseSettings,
  type SpeseSubTab,
} from './types.ts'
import {
  entryHasUtilityCategory,
  getCategoryGroupLabel,
  getCategoryMeta,
  getEntryCategories,
  getEntryCategoryGroupKey,
} from './categories.ts'
import {
  computeCategoryBreakdown,
  computeMonthlySeries,
  computeSummary,
  computeUtilitiesStats,
  formatCurrency,
  formatDateIT,
  getAnnualEquivalent,
  getAvailableYears,
  getMonthlyEquivalent,
  getOccasionalCoveredMonths,
  getOccasionalMonthlyEquivalent,
  isRecurringActiveOnDate,
  isRecurringExpired,
  isRecurringNotStarted,
  todayIsoDate,
} from './calculations.ts'
import {
  SPESE_DRIVE_FILENAME,
  SPESE_DRIVE_SUBFOLDER_NAME,
  exportSpeseJson,
  getDefaultSpeseSettings,
  parseSpeseImportJson,
  speseStorage,
} from './storage.ts'
import { exportSpeseExcel } from './exportExcel.ts'
import { createSampleSpeseData } from './sampleData.ts'
import {
  CategoryBreakdownCard,
  MonthlyBarChart,
  UtilitiesSummaryCard,
} from './SpeseSummaryCharts.tsx'
import { RecurringModal } from './RecurringModal.tsx'
import { OccasionalModal } from './OccasionalModal.tsx'
import { MonthDetailModal } from './MonthDetailModal.tsx'

export interface SpeseViewProps {
  isGoogleConnected?: boolean
  onOpenGoogleSettings?: () => void
}

const PERIOD_OPTIONS: Array<{ id: AveragePeriod; label: string }> = [
  { id: '3m', label: '3 mesi' },
  { id: '6m', label: '6 mesi' },
  { id: '12m', label: '12 mesi' },
  { id: 'year', label: 'Anno' },
  { id: 'all', label: 'Tutto' },
]

const MONTH_NAMES_IT = [
  'Gennaio',
  'Febbraio',
  'Marzo',
  'Aprile',
  'Maggio',
  'Giugno',
  'Luglio',
  'Agosto',
  'Settembre',
  'Ottobre',
  'Novembre',
  'Dicembre',
]

function formatMonthGroupHeading(ym: string): string {
  const [y, m] = ym.split('-')
  const monthIdx = Number(m) - 1
  if (!y || monthIdx < 0 || monthIdx > 11) return ym
  return `${MONTH_NAMES_IT[monthIdx]} ${y}`
}

function formatSyncTime(iso?: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
}

export const SpeseView: React.FC<SpeseViewProps> = ({
  isGoogleConnected,
  onOpenGoogleSettings,
}) => {
  const connected = isGoogleConnected ?? speseStorage.isConnected()

  const [loading, setLoading] = useState(connected)
  const [syncing, setSyncing] = useState(false)
  const [savingToDrive, setSavingToDrive] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)

  const [recurring, setRecurring] = useState<RecurringItem[]>([])
  const [occasional, setOccasional] = useState<OccasionalEntry[]>([])
  const [settings, setSettings] = useState<SpeseSettings>(() => getDefaultSpeseSettings())
  const [activeTab, setActiveTab] = useState<SpeseSubTab>('overview')

  const settingsDirtyRef = useRef(false)
  const cloudLoadedRef = useRef(false)
  const latestDataRef = useRef({ recurring, occasional, settings })
  useEffect(() => {
    latestDataRef.current = { recurring, occasional, settings }
  }, [recurring, occasional, settings])

  // Modali
  const [recurringModalOpen, setRecurringModalOpen] = useState(false)
  const [editingRecurring, setEditingRecurring] = useState<RecurringItem | null>(null)
  const [renewingRecurring, setRenewingRecurring] = useState<RecurringItem | null>(null)
  const [defaultRecType, setDefaultRecType] = useState<EntryType>('expense')

  const [occasionalModalOpen, setOccasionalModalOpen] = useState(false)
  const [editingOccasional, setEditingOccasional] = useState<OccasionalEntry | null>(null)
  const [defaultOccType, setDefaultOccType] = useState<EntryType>('expense')
  const [defaultOccUtility, setDefaultOccUtility] = useState(true)
  const [defaultOccDate, setDefaultOccDate] = useState<string | undefined>(undefined)

  const [selectedMonthYm, setSelectedMonthYm] = useState<string | null>(null)

  // Filtri Fisse
  const [recFilterType, setRecFilterType] = useState<'all' | EntryType>('all')
  const [recFilterStatus, setRecFilterStatus] = useState<'all' | 'active' | 'expired'>('all')
  const [recSearch, setRecSearch] = useState('')

  // Filtri Occasionali / Utenze
  const [occFilterMode, setOccFilterMode] = useState<
    'all' | 'utilities' | 'other_expense' | 'income'
  >('all')
  const [occYearFilter, setOccYearFilter] = useState<string>('all')
  const [occSearch, setOccSearch] = useState('')

  // Menu backup/esportazione & notifiche
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)

  const showNotice = useCallback((text: string, kind: 'ok' | 'err' = 'ok') => {
    setNotice({ kind, text })
    window.setTimeout(() => {
      setNotice((prev) => (prev && prev.text === text ? null : prev))
    }, 4000)
  }, [])

  // Caricamento ESCLUSIVO da Google Drive (AppRicordami/Archivio_Spese/_spese_data.json)
  const loadFromDrive = useCallback(
    async (opts?: { showInitialLoader?: boolean; showToast?: boolean }) => {
      if (!speseStorage.isConnected()) {
        setRecurring([])
        setOccasional([])
        setLastSyncedAt(null)
        setLoadError(null)
        setLoading(false)
        return
      }
      if (opts?.showInitialLoader) setLoading(true)
      setSyncing(true)
      setLoadError(null)
      try {
        const state = await speseStorage.loadAll()
        cloudLoadedRef.current = true
        setRecurring(state.recurring)
        setOccasional(state.occasional)
        setSettings(state.settings)
        settingsDirtyRef.current = false
        const syncTs = state.updatedAt || new Date().toISOString()
        setLastSyncedAt(syncTs)
        // Sovrascrive la bootCache locale con i dati freschi appena arrivati da Drive
        speseStorage
          .saveBootSnapshot({
            recurring: state.recurring,
            occasional: state.occasional,
            settings: state.settings,
            updatedAt: syncTs,
          })
          .catch(() => {})
        if (opts?.showToast) {
          showNotice('Dati Spese aggiornati da Google Drive.')
        }
      } catch (err: any) {
        const msg = err?.message || 'Errore lettura archivio Spese su Google Drive.'
        setLoadError(msg)
        if (opts?.showToast) showNotice(msg, 'err')
      } finally {
        setLoading(false)
        setSyncing(false)
      }
    },
    [showNotice]
  )

  useEffect(() => {
    if (!connected) {
      cloudLoadedRef.current = false
      speseStorage.resetSessionCache()
      speseStorage.clearBootSnapshot().catch(() => {})
      setRecurring([])
      setOccasional([])
      setLastSyncedAt(null)
      setLoadError(null)
      setLoading(false)
      return
    }
    let cancelled = false
    // Lettura unica della bootCache all'apertura per evitare il vuoto durante l'attesa di Drive
    speseStorage
      .loadBootSnapshot()
      .then((snap) => {
        if (cancelled || cloudLoadedRef.current || !snap) return
        setRecurring(snap.recurring)
        setOccasional(snap.occasional)
        setSettings(snap.settings)
        if (snap.updatedAt) setLastSyncedAt(snap.updatedAt)
        setLoading(false)
      })
      .catch(() => {})
    loadFromDrive({ showInitialLoader: false })
    return () => {
      cancelled = true
    }
  }, [connected, loadFromDrive])

  // Aggiornamento automatico al ritorno in primo piano
  useEffect(() => {
    if (!connected) return
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && !savingToDrive) {
        loadFromDrive()
      }
    }
    window.addEventListener('focus', handleVisibility)
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      window.removeEventListener('focus', handleVisibility)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [connected, savingToDrive, loadFromDrive])

  // Salvataggio preferenze periodo/anno direttamente nel file Drive (debounced)
  useEffect(() => {
    if (!connected || !settingsDirtyRef.current || loading) return
    const timer = window.setTimeout(async () => {
      settingsDirtyRef.current = false
      setSavingToDrive(true)
      try {
        const { recurring: r, occasional: o, settings: s } = latestDataRef.current
        const ts = await speseStorage.saveAll(r, o, s)
        setLastSyncedAt(ts)
      } catch (err: any) {
        showNotice(err?.message || 'Errore salvataggio preferenze su Drive.', 'err')
      } finally {
        setSavingToDrive(false)
      }
    }, 700)
    return () => window.clearTimeout(timer)
  }, [connected, loading, settings, showNotice])

  // Chiusura menu esterno
  useEffect(() => {
    if (!isMenuOpen) return
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false)
      }
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMenuOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('keydown', handleKey)
    }
  }, [isMenuOpen])

  // Salvataggio atomico su Google Drive con rollback in caso di errore
  async function commitToDrive(
    nextRecurring: RecurringItem[],
    nextOccasional: OccasionalEntry[],
    nextSettings: SpeseSettings,
    successMessage?: string
  ): Promise<void> {
    const prevRecurring = recurring
    const prevOccasional = occasional
    const prevSettings = settings

    setRecurring(nextRecurring)
    setOccasional(nextOccasional)
    setSettings(nextSettings)
    setSavingToDrive(true)
    setLoadError(null)
    try {
      const savedAt = await speseStorage.saveAll(nextRecurring, nextOccasional, nextSettings)
      setLastSyncedAt(savedAt)
      speseStorage
        .saveBootSnapshot({
          recurring: nextRecurring,
          occasional: nextOccasional,
          settings: nextSettings,
          updatedAt: savedAt,
        })
        .catch(() => {})
      if (successMessage) showNotice(successMessage)
    } catch (err: any) {
      setRecurring(prevRecurring)
      setOccasional(prevOccasional)
      setSettings(prevSettings)
      const msg = err?.message || 'Errore salvataggio su Google Drive.'
      showNotice(msg, 'err')
      throw err
    } finally {
      setSavingToDrive(false)
    }
  }

  function updatePeriod(nextPeriod: AveragePeriod) {
    settingsDirtyRef.current = true
    setSettings((prev) => ({ ...prev, averagePeriod: nextPeriod }))
  }

  function updateSelectedYear(nextYear: number) {
    settingsDirtyRef.current = true
    setSettings((prev) => ({
      ...prev,
      selectedYear: nextYear,
      averagePeriod: prev.averagePeriod !== 'year' ? 'year' : prev.averagePeriod,
    }))
  }

  // Calcoli
  const availableYears = useMemo(() => getAvailableYears(occasional), [occasional])
  const summary = useMemo(
    () => computeSummary(recurring, occasional, settings.averagePeriod, settings.selectedYear),
    [recurring, occasional, settings.averagePeriod, settings.selectedYear]
  )
  const monthlySeries = useMemo(
    () => computeMonthlySeries(recurring, occasional, settings.selectedYear),
    [recurring, occasional, settings.selectedYear]
  )
  const expenseBreakdown = useMemo(
    () =>
      computeCategoryBreakdown(
        recurring,
        occasional,
        'expense',
        settings.averagePeriod,
        settings.selectedYear
      ),
    [recurring, occasional, settings.averagePeriod, settings.selectedYear]
  )
  const incomeBreakdown = useMemo(
    () =>
      computeCategoryBreakdown(
        recurring,
        occasional,
        'income',
        settings.averagePeriod,
        settings.selectedYear
      ),
    [recurring, occasional, settings.averagePeriod, settings.selectedYear]
  )
  const utilitiesStats = useMemo(
    () => computeUtilitiesStats(occasional, settings.averagePeriod, settings.selectedYear),
    [occasional, settings.averagePeriod, settings.selectedYear]
  )

  // Liste filtrate
  const filteredRecurring = useMemo(() => {
    const q = recSearch.trim().toLowerCase()
    const todayIso = todayIsoDate()
    const statusRank = (r: RecurringItem) => {
      if (!r.active) return 3
      if (isRecurringActiveOnDate(r, todayIso)) return 0
      if (isRecurringNotStarted(r, todayIso)) return 1
      return 2 // scaduta / chiusa
    }
    return recurring
      .filter((r) => (recFilterType === 'all' ? true : r.type === recFilterType))
      .filter((r) => {
        if (recFilterStatus === 'active') {
          return r.active && !isRecurringExpired(r, todayIso)
        }
        if (recFilterStatus === 'expired') {
          return isRecurringExpired(r, todayIso)
        }
        return true
      })
      .filter((r) => {
        if (!q) return true
        const catLabel = getCategoryMeta(r.category).label.toLowerCase()
        return (
          r.name.toLowerCase().includes(q) ||
          catLabel.includes(q) ||
          (r.note || '').toLowerCase().includes(q)
        )
      })
      .sort((a, b) => {
        const ra = statusRank(a)
        const rb = statusRank(b)
        if (ra !== rb) return ra - rb
        if (a.type !== b.type) return a.type === 'expense' ? -1 : 1
        return getMonthlyEquivalent(b) - getMonthlyEquivalent(a)
      })
  }, [recurring, recFilterType, recFilterStatus, recSearch])

  const filteredOccasionalGroups = useMemo(() => {
    const q = occSearch.trim().toLowerCase()
    const filtered = occasional
      .filter((e) => {
        if (occYearFilter !== 'all' && (e.date || '').slice(0, 4) !== occYearFilter) {
          return false
        }
        const util = entryHasUtilityCategory(e)
        if (occFilterMode === 'utilities') return e.type === 'expense' && util
        if (occFilterMode === 'other_expense') return e.type === 'expense' && !util
        if (occFilterMode === 'income') return e.type === 'income'
        return true
      })
      .filter((e) => {
        if (!q) return true
        const catLabels = getEntryCategories(e)
          .map((id) => getCategoryMeta(id).label.toLowerCase())
          .join(' ')
        const groupLabel = getCategoryGroupLabel(getEntryCategoryGroupKey(e)).toLowerCase()
        return (
          e.name.toLowerCase().includes(q) ||
          catLabels.includes(q) ||
          groupLabel.includes(q) ||
          (e.note || '').toLowerCase().includes(q)
        )
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))

    const groupsMap = new Map<
      string,
      { ym: string; entries: OccasionalEntry[]; expenseSum: number; incomeSum: number }
    >()
    for (const e of filtered) {
      const ym = (e.date || '').slice(0, 7) || 'altro'
      const cur = groupsMap.get(ym) || { ym, entries: [], expenseSum: 0, incomeSum: 0 }
      cur.entries.push(e)
      if (e.type === 'income') cur.incomeSum += e.amount
      else cur.expenseSum += e.amount
      groupsMap.set(ym, cur)
    }
    return Array.from(groupsMap.values()).sort((a, b) => b.ym.localeCompare(a.ym))
  }, [occasional, occYearFilter, occFilterMode, occSearch])

  const filteredOccasionalCount = useMemo(
    () => filteredOccasionalGroups.reduce((s, g) => s + g.entries.length, 0),
    [filteredOccasionalGroups]
  )

  // CRUD handlers (scrittura esclusiva su Google Drive)
  async function handleSaveRecurring(item: RecurringItem) {
    const exists = recurring.some((r) => r.id === item.id)
    const nextRecurring = exists
      ? recurring.map((r) => (r.id === item.id ? item : r))
      : [item, ...recurring]
    await commitToDrive(
      nextRecurring,
      occasional,
      settings,
      `Voce fissa "${item.name}" salvata su Drive.`
    )
  }

  async function handleRenewRecurring(
    oldItem: RecurringItem,
    closeDate: string,
    newItem: RecurringItem
  ) {
    const nowIso = new Date().toISOString()
    const closedOld: RecurringItem = {
      ...oldItem,
      endDate: closeDate,
      active: true, // resta attiva nello storico fino a closeDate
      updatedAt: nowIso,
    }
    const nextRecurring = [
      newItem,
      ...recurring.map((r) => (r.id === oldItem.id ? closedOld : r)),
    ]
    await commitToDrive(
      nextRecurring,
      occasional,
      settings,
      `"${oldItem.name}" chiusa al ${formatDateIT(closeDate)} e nuova voce creata su Drive.`
    )
  }

  async function handleToggleRecurringActive(item: RecurringItem) {
    const updated: RecurringItem = {
      ...item,
      active: !item.active,
      updatedAt: new Date().toISOString(),
    }
    const nextRecurring = recurring.map((r) => (r.id === item.id ? updated : r))
    await commitToDrive(nextRecurring, occasional, settings).catch(() => {})
  }

  async function handleDuplicateRecurring(item: RecurringItem) {
    const nowIso = new Date().toISOString()
    const copy: RecurringItem = {
      ...item,
      id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: `${item.name} (copia)`,
      createdAt: nowIso,
      updatedAt: nowIso,
    }
    await commitToDrive(
      [copy, ...recurring],
      occasional,
      settings,
      `Copia salvata su Drive: "${copy.name}".`
    ).catch(() => {})
  }

  async function handleDeleteRecurring(id: string) {
    const nextRecurring = recurring.filter((r) => r.id !== id)
    await commitToDrive(nextRecurring, occasional, settings, 'Voce fissa eliminata da Drive.')
  }

  async function handleSaveOccasional(entry: OccasionalEntry) {
    const exists = occasional.some((e) => e.id === entry.id)
    const nextOccasional = exists
      ? occasional.map((e) => (e.id === entry.id ? entry : e))
      : [entry, ...occasional]
    await commitToDrive(
      recurring,
      nextOccasional,
      settings,
      `Movimento "${entry.name}" salvato su Drive.`
    )
  }

  async function handleDeleteOccasional(id: string) {
    const nextOccasional = occasional.filter((e) => e.id !== id)
    await commitToDrive(recurring, nextOccasional, settings, 'Movimento eliminato da Drive.')
  }

  async function handleLoadSamples() {
    const samples = createSampleSpeseData()
    await commitToDrive(
      samples.recurring,
      samples.occasional,
      settings,
      'Dati di esempio salvati in Archivio_Spese su Google Drive.'
    ).catch(() => {})
  }

  async function handleImportJsonFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const raw = await file.text()
      const imported = parseSpeseImportJson(raw)
      const msg = `Importare su Google Drive ${imported.recurring.length} voci fisse e ${imported.occasional.length} movimenti occasionali? I dati attuali in ${SPESE_DRIVE_SUBFOLDER_NAME} verranno sostituiti.`
      if (!window.confirm(msg)) return
      await commitToDrive(
        imported.recurring,
        imported.occasional,
        settings,
        `Importati su Drive ${imported.recurring.length} fisse e ${imported.occasional.length} movimenti.`
      )
    } catch (err: any) {
      showNotice(err?.message || 'Errore importazione file JSON.', 'err')
    }
  }

  async function handleClearAll() {
    if (
      !window.confirm(
        `Vuoi eliminare TUTTI i dati nella sottocartella ${SPESE_DRIVE_SUBFOLDER_NAME} su Google Drive? Gli altri dati di RicordaMi (Agenda, Task, Note, Diario, File) non verranno toccati.`
      )
    ) {
      return
    }
    await commitToDrive([], [], settings, `Archivio ${SPESE_DRIVE_SUBFOLDER_NAME} svuotato su Drive.`).catch(
      () => {}
    )
  }

  const isEmpty = recurring.length === 0 && occasional.length === 0

  // Stato: account Google non collegato (nessun dato salvato in locale)
  if (!connected) {
    return (
      <div className="h-full min-h-0 overflow-y-auto overscroll-contain max-w-4xl w-full mx-auto space-y-4 pb-24 lg:pb-8 pr-0.5">
        <div className="bg-gradient-to-r from-cyan-600 via-teal-600 to-emerald-600 dark:from-zinc-900 dark:via-cyan-950/90 dark:to-zinc-900 text-white px-4 py-2.5 rounded-2xl border border-cyan-500/40 dark:border-cyan-800/60 shadow-sm flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
            <Wallet className="w-4 h-4 text-white" />
          </div>
          <h1 className="text-base sm:text-lg font-extrabold tracking-tight">
            Spese &amp; Bilancio
          </h1>
        </div>

        <div className="glass-panel rounded-3xl p-6 sm:p-10 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-sky-100 dark:bg-sky-950/60 text-sky-600 dark:text-sky-300 flex items-center justify-center">
            <CloudOff className="w-7 h-7" />
          </div>
          <div className="max-w-lg mx-auto space-y-1.5">
            <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
              Collega il tuo account Google
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Tutti i dati della sezione <strong>Spese</strong> vengono memorizzati{' '}
              <strong>esclusivamente su Google Drive</strong> nella sottocartella dedicata{' '}
              <code className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 font-bold">
                AppRicordami/{SPESE_DRIVE_SUBFOLDER_NAME}
              </code>{' '}
              (file <code className="font-bold">{SPESE_DRIVE_FILENAME}</code>). Nessun dato viene
              salvato in locale sul dispositivo.
            </p>
          </div>
          {onOpenGoogleSettings && (
            <button
              type="button"
              onClick={onOpenGoogleSettings}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-teal-500 text-white text-sm font-extrabold shadow-sm hover:opacity-95 transition cursor-pointer"
            >
              <Cloud className="w-4 h-4" />
              <span>Collega account Google</span>
            </button>
          )}
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-slate-500">
        <Loader2 className="w-10 h-10 animate-spin text-cyan-500 mb-3" />
        <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
          Lettura dati Spese da Google Drive ({SPESE_DRIVE_SUBFOLDER_NAME})...
        </p>
      </div>
    )
  }

  return (
    <div className="h-full min-h-0 overflow-y-auto overscroll-contain max-w-6xl w-full mx-auto space-y-4 pb-24 lg:pb-8 pr-0.5">
      {/* Header modulo Spese — compatto */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-cyan-600 via-teal-600 to-emerald-600 dark:from-zinc-900 dark:via-cyan-950/90 dark:to-zinc-900 text-white px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-2xl border border-cyan-500/40 dark:border-cyan-800/60 shadow-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
            <Wallet className="w-4 h-4 text-white" />
          </div>
          <h1 className="text-base sm:text-lg font-extrabold tracking-tight truncate">
            Spese &amp; Bilancio
          </h1>
          {savingToDrive && (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-white/90 shrink-0" />
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={syncing || savingToDrive}
            onClick={() => loadFromDrive({ showToast: true })}
            className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 transition cursor-pointer disabled:opacity-60"
            title="Ricarica dati da Google Drive"
            aria-label="Ricarica dati da Google Drive"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            disabled={savingToDrive}
            onClick={() => {
              setEditingRecurring(null)
              setDefaultRecType('expense')
              setRecurringModalOpen(true)
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs sm:text-sm font-bold transition cursor-pointer border border-white/25 disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            <span>Fissa</span>
          </button>

          <button
            type="button"
            disabled={savingToDrive}
            onClick={() => {
              setEditingOccasional(null)
              setDefaultOccType('expense')
              setDefaultOccUtility(true)
              setOccasionalModalOpen(true)
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white text-cyan-900 hover:bg-cyan-50 text-xs sm:text-sm font-extrabold transition cursor-pointer shadow-xs disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            <span>Utenza / Spesa</span>
          </button>

          {/* Menu opzioni dati */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setIsMenuOpen((v) => !v)}
              className="p-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 transition cursor-pointer"
              title="Backup, esportazione e gestione dati Spese"
              aria-label="Opzioni dati Spese"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {isMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-64 rounded-2xl bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden z-50"
              >
                <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                    Drive: {SPESE_DRIVE_SUBFOLDER_NAME}
                  </p>
                  {lastSyncedAt && (
                    <span className="text-[10px] font-bold text-slate-400 tabular-nums">
                      {formatSyncTime(lastSyncedAt)}
                    </span>
                  )}
                </div>
                <div className="p-1.5 space-y-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsMenuOpen(false)
                      loadFromDrive({ showToast: true })
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span>Aggiorna da Drive</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsMenuOpen(false)
                      exportSpeseJson(recurring, occasional, settings)
                      showNotice('Backup JSON scaricato.')
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                    <span>Esporta backup JSON</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={async () => {
                      setIsMenuOpen(false)
                      try {
                        await exportSpeseExcel(recurring, occasional, settings)
                        showNotice('File Excel (.xlsx) scaricato.')
                      } catch (err: any) {
                        showNotice(err?.message || 'Errore generazione file Excel.', 'err')
                      }
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Esporta Excel (.xlsx)</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsMenuOpen(false)
                      fileInputRef.current?.click()
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <span>Importa JSON su Drive</span>
                  </button>

                  {isEmpty && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsMenuOpen(false)
                        handleLoadSamples()
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-bold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 transition cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 shrink-0" />
                      <span>Carica dati di esempio</span>
                    </button>
                  )}

                  {!isEmpty && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsMenuOpen(false)
                        handleClearAll()
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4 shrink-0" />
                      <span>Svuota archivio su Drive</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={handleImportJsonFile}
          />
        </div>
      </div>

      {/* Errore lettura Drive */}
      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs sm:text-sm font-bold text-rose-800 dark:text-rose-200">
          <span className="inline-flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {loadError}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadFromDrive({ showToast: true })}
              className="px-3 py-1 rounded-lg bg-rose-600 text-white text-xs font-extrabold cursor-pointer hover:bg-rose-700"
            >
              Riprova
            </button>
            {onOpenGoogleSettings && (
              <button
                type="button"
                onClick={onOpenGoogleSettings}
                className="px-3 py-1 rounded-lg bg-white dark:bg-slate-800 border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-200 text-xs font-extrabold cursor-pointer"
              >
                Account Google
              </button>
            )}
          </div>
        </div>
      )}

      {/* Notifica inline */}
      {notice && (
        <div
          className={`flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-bold animate-in fade-in duration-150 ${
            notice.kind === 'err'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
              : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {notice.kind === 'err' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            {notice.text}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="p-0.5 rounded-lg hover:bg-black/5 cursor-pointer"
            aria-label="Chiudi avviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Barra schede interne */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex p-1 rounded-2xl bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-2xs overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold whitespace-nowrap transition cursor-pointer ${
              activeTab === 'overview'
                ? 'bg-gradient-to-r from-cyan-600 to-teal-500 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <PiggyBank className="w-4 h-4 shrink-0" />
            <span>Panoramica</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('recurring')}
            className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold whitespace-nowrap transition cursor-pointer ${
              activeTab === 'recurring'
                ? 'bg-gradient-to-r from-cyan-600 to-teal-500 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Repeat className="w-4 h-4 shrink-0" />
            <span>Fisse &amp; Ricorrenti</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                activeTab === 'recurring'
                  ? 'bg-white/25 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {recurring.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('occasional')}
            className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold whitespace-nowrap transition cursor-pointer ${
              activeTab === 'occasional'
                ? 'bg-gradient-to-r from-cyan-600 to-teal-500 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Zap className="w-4 h-4 shrink-0" />
            <span>Utenze &amp; Occasionali</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                activeTab === 'occasional'
                  ? 'bg-white/25 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {occasional.length}
            </span>
          </button>
        </div>

        {/* Selettore periodo di calcolo media (visibile in Panoramica) */}
        {activeTab === 'overview' && (
          <div className="flex flex-wrap items-center gap-1.5 bg-white/80 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-1">
            <CalendarRange className="w-4 h-4 text-slate-400 ml-1.5 hidden sm:block" />
            {PERIOD_OPTIONS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => updatePeriod(p.id)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                  settings.averagePeriod === p.id
                    ? 'bg-cyan-100 dark:bg-cyan-950/70 text-cyan-900 dark:text-cyan-200'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {p.label}
              </button>
            ))}
            <select
              value={settings.selectedYear}
              onChange={(e) => updateSelectedYear(Number(e.target.value))}
              aria-label="Anno di riferimento"
              className="px-2 py-1 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-extrabold text-slate-800 dark:text-slate-100"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Empty state iniziale */}
      {isEmpty && !loadError && (
        <div className="glass-panel rounded-3xl p-6 sm:p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-cyan-100 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-300 flex items-center justify-center">
            <Wallet className="w-7 h-7" />
          </div>
          <div className="max-w-lg mx-auto space-y-1.5">
            <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
              Inizia a tracciare le tue spese e entrate
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Inserisci le voci <strong>fisse o periodiche</strong> (stipendio, affitto, mutuo, assicurazione, TARI) e registra le <strong>bollette/utenze occasionali</strong> (luce, gas, acqua, riparazioni): l&apos;app calcola automaticamente la <strong>media mensile reale</strong> delle tue entrate e uscite.
            </p>
            <p className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
              Tutti i dati vengono salvati esclusivamente in <strong>AppRicordami/{SPESE_DRIVE_SUBFOLDER_NAME}/{SPESE_DRIVE_FILENAME}</strong> su Google Drive.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setEditingRecurring(null)
                setDefaultRecType('expense')
                setRecurringModalOpen(true)
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-teal-500 text-white text-sm font-extrabold shadow-sm hover:opacity-95 transition cursor-pointer"
            >
              <Repeat className="w-4 h-4" />
              <span>Aggiungi spesa/entrata fissa</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingOccasional(null)
                setDefaultOccType('expense')
                setDefaultOccUtility(true)
                setOccasionalModalOpen(true)
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-800 text-sm font-extrabold hover:bg-amber-200/70 transition cursor-pointer"
            >
              <Zap className="w-4 h-4" />
              <span>Registra bolletta / utenza</span>
            </button>
            <button
              type="button"
              onClick={handleLoadSamples}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              <span>Carica esempi dimostrativi</span>
            </button>
          </div>
        </div>
      )}

      {/* ==================== TAB 1: PANORAMICA ==================== */}
      {!isEmpty && activeTab === 'overview' && (
        <div className="space-y-4">
          {/* KPI principali */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="glass-panel rounded-2xl p-4 space-y-2 border-l-4 border-l-rose-500">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Media uscite / mese
                </span>
                <TrendingDown className="w-4 h-4 text-rose-500" />
              </div>
              <p className="text-2xl font-black text-rose-700 dark:text-rose-300 tabular-nums">
                {formatCurrency(summary.totalExpenseMonthlyAvg)}
              </p>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5 tabular-nums">
                <p>
                  Fisse (eq. mensile): <strong>{formatCurrency(summary.fixedExpenseMonthly)}</strong>
                </p>
                <p>
                  Utenze / bollette:{' '}
                  <strong>{formatCurrency(summary.occasionalExpenseMonthlyAvg)}</strong>
                </p>
              </div>
            </div>

            <div className="glass-panel rounded-2xl p-4 space-y-2 border-l-4 border-l-emerald-500">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Media entrate / mese
                </span>
                <TrendingUp className="w-4 h-4 text-emerald-500" />
              </div>
              <p className="text-2xl font-black text-emerald-700 dark:text-emerald-300 tabular-nums">
                {formatCurrency(summary.totalIncomeMonthlyAvg)}
              </p>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5 tabular-nums">
                <p>
                  Fisse (eq. mensile): <strong>{formatCurrency(summary.fixedIncomeMonthly)}</strong>
                </p>
                <p>Entrate occasionali solo sul mese</p>
              </div>
            </div>

            <div
              className={`glass-panel rounded-2xl p-4 space-y-2 border-l-4 ${
                summary.netMonthlyAvg >= 0 ? 'border-l-cyan-500' : 'border-l-amber-500'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Saldo medio / mese
                </span>
                <Wallet
                  className={`w-4 h-4 ${
                    summary.netMonthlyAvg >= 0 ? 'text-cyan-600' : 'text-amber-500'
                  }`}
                />
              </div>
              <p
                className={`text-2xl font-black tabular-nums ${
                  summary.netMonthlyAvg >= 0
                    ? 'text-cyan-700 dark:text-cyan-300'
                    : 'text-rose-700 dark:text-rose-300'
                }`}
              >
                {formatCurrency(summary.netMonthlyAvg, true)}
              </p>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5 tabular-nums">
                <p>
                  Proiezione annua:{' '}
                  <strong>{formatCurrency(summary.annualNetProjection, true)}</strong>
                </p>
                {summary.savingsRate !== null && (
                  <p>
                    Tasso risparmio: <strong>{summary.savingsRate.toFixed(1)}%</strong>
                  </p>
                )}
              </div>
            </div>

            <div className="glass-panel rounded-2xl p-4 space-y-2 border-l-4 border-l-indigo-500">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Accantonamento consigliato
                </span>
                <PiggyBank className="w-4 h-4 text-indigo-500" />
              </div>
              <p className="text-2xl font-black text-indigo-700 dark:text-indigo-300 tabular-nums">
                {formatCurrency(summary.nonMonthlyFixedReserve)}
                <span className="text-xs font-bold text-slate-400">/mese</span>
              </p>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5">
                <p>Quota per spese fisse non mensili (annuali, trimestrali, ecc.)</p>
                <p className="tabular-nums">
                  Occasionali calcolate su <strong>{summary.windowLabel}</strong>
                </p>
              </div>
            </div>
          </div>

          <div className="px-3.5 py-2.5 rounded-xl bg-white/70 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span>
              Base medie: <strong>{summary.activeRecurringCount}</strong> voci fisse attive +{' '}
              <strong>{summary.windowOccasionalCount}</strong> utenze/bollette spuntate in{' '}
              <strong>{summary.windowLabel}</strong> (divisore:{' '}
              <strong>{summary.divisorMonths}</strong>{' '}
              {summary.divisorMonths === 1 ? 'mese' : 'mesi'}). Le voci non spuntate e le entrate occasionali compaiono solo nel mese.
            </span>
            <span className="tabular-nums font-bold">
              Uscite annue stimate: {formatCurrency(summary.annualExpenseProjection)} · Entrate:{' '}
              {formatCurrency(summary.annualIncomeProjection)}
            </span>
          </div>

          <MonthlyBarChart
            series={monthlySeries}
            year={settings.selectedYear}
            avgIncome={summary.totalIncomeMonthlyAvg}
            avgExpense={summary.totalExpenseMonthlyAvg}
            onSelectMonth={(ym) => setSelectedMonthYm(ym)}
          />

          <UtilitiesSummaryCard
            items={utilitiesStats.items}
            totalInWindow={utilitiesStats.totalInWindow}
            monthlyAvg={utilitiesStats.monthlyAvg}
            divisorMonths={utilitiesStats.divisorMonths}
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <CategoryBreakdownCard
              title="Uscite medie per categoria"
              subtitle="Inclusa quota mensile fissa + media occasionali"
              items={expenseBreakdown}
              emptyText="Nessuna uscita attiva nel periodo selezionato."
            />
            <CategoryBreakdownCard
              title="Entrate medie per categoria"
              subtitle="Inclusa quota mensile fissa + media occasionali"
              items={incomeBreakdown}
              emptyText="Nessuna entrata attiva nel periodo selezionato."
            />
          </div>
        </div>
      )}

      {/* ==================== TAB 2: FISSE & RICORRENTI ==================== */}
      {!isEmpty && activeTab === 'recurring' && (
        <div className="space-y-3">
          <div className="glass-panel rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'Tutte' },
                  { id: 'expense', label: 'Uscite fisse' },
                  { id: 'income', label: 'Entrate fisse' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setRecFilterType(f.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                    recFilterType === f.id
                      ? 'bg-cyan-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {f.label}
                </button>
              ))}
              <select
                value={recFilterStatus}
                onChange={(e) => setRecFilterStatus(e.target.value as 'all' | 'active' | 'expired')}
                aria-label="Filtra per stato"
                className="px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100"
              >
                <option value="all">Ogni stato</option>
                <option value="active">Attive / future</option>
                <option value="expired">Scadute / chiuse</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial justify-end">
              <div className="relative flex-1 sm:w-56 min-w-[160px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={recSearch}
                  onChange={(e) => setRecSearch(e.target.value)}
                  placeholder="Cerca voce o categoria..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium text-slate-900 dark:text-white"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingRecurring(null)
                  setDefaultRecType(recFilterType === 'income' ? 'income' : 'expense')
                  setRecurringModalOpen(true)
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-cyan-600 to-teal-500 text-white text-xs sm:text-sm font-extrabold cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Nuova fissa</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs sm:text-sm">
            <div className="rounded-xl px-3.5 py-2.5 bg-rose-50/90 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-900/60 tabular-nums">
              <p className="text-[11px] font-bold text-rose-700/80 dark:text-rose-300/80">
                Uscite fisse (attive oggi)
              </p>
              <p className="font-black text-rose-800 dark:text-rose-200">
                {formatCurrency(summary.currentFixedExpenseMonthly)}/mese
              </p>
            </div>
            <div className="rounded-xl px-3.5 py-2.5 bg-emerald-50/90 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/60 tabular-nums">
              <p className="text-[11px] font-bold text-emerald-700/80 dark:text-emerald-300/80">
                Entrate fisse (attive oggi)
              </p>
              <p className="font-black text-emerald-800 dark:text-emerald-200">
                {formatCurrency(summary.currentFixedIncomeMonthly)}/mese
              </p>
            </div>
            <div className="col-span-2 sm:col-span-1 rounded-xl px-3.5 py-2.5 bg-cyan-50/90 dark:bg-cyan-950/30 border border-cyan-200/80 dark:border-cyan-900/60 tabular-nums">
              <p className="text-[11px] font-bold text-cyan-700/80 dark:text-cyan-300/80">
                Saldo fisso mensile
              </p>
              <p className="font-black text-cyan-900 dark:text-cyan-100">
                {formatCurrency(summary.currentFixedIncomeMonthly - summary.currentFixedExpenseMonthly, true)}
                /mese
              </p>
            </div>
          </div>

          {filteredRecurring.length === 0 ? (
            <div className="glass-panel rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Nessuna voce fissa trovata con i filtri attuali.
            </div>
          ) : (
            <div className="space-y-2">
              {filteredRecurring.map((item) => {
                const cat = getCategoryMeta(item.category)
                const freqMeta = FREQUENCY_OPTIONS.find((f) => f.id === item.frequency)
                const monthly = getMonthlyEquivalent(item)
                const annual = getAnnualEquivalent(item)
                const expired = isRecurringExpired(item)
                const notStarted = isRecurringNotStarted(item)
                return (
                  <div
                    key={item.id}
                    className={`glass-panel rounded-2xl px-4 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 transition ${
                      !item.active || expired ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <span
                        className="w-3 h-3 rounded-full mt-1.5 shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h4 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                            {item.name}
                          </h4>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${cat.badgeClass}`}
                          >
                            {cat.label}
                          </span>
                          {!item.active && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                              Sospesa
                            </span>
                          )}
                          {item.active && expired && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                              Scaduta
                            </span>
                          )}
                          {item.active && notStarted && item.startDate && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300">
                              Dal {formatDateIT(item.startDate)}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                          {formatCurrency(item.amount)} {freqMeta?.shortLabel || ''}
                          {item.dueDay ? ` · giorno ${item.dueDay}` : ''}
                          {item.startDate ? ` · dal ${formatDateIT(item.startDate)}` : ''}
                          {item.endDate ? ` · fino al ${formatDateIT(item.endDate)}` : ''}
                          {item.note ? ` · ${item.note}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                      <div className="text-left sm:text-right tabular-nums">
                        <p
                          className={`text-sm sm:text-base font-black ${
                            item.type === 'income'
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {item.type === 'income' ? '+' : '-'}
                          {formatCurrency(monthly)}
                          <span className="text-[11px] font-semibold text-slate-400">/mese</span>
                        </p>
                        <p className="text-[11px] text-slate-400 font-semibold">
                          {formatCurrency(annual)}/anno
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {item.active && !expired && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingRecurring(null)
                              setRenewingRecurring(item)
                              setRecurringModalOpen(true)
                            }}
                            title="Chiudi questa voce e creane una nuova (preserva lo storico)"
                            className="p-2 rounded-xl text-amber-600 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/50 transition cursor-pointer"
                          >
                            <ArrowRightLeft className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleToggleRecurringActive(item)}
                          title={item.active ? 'Sospendi voce' : 'Riattiva voce'}
                          className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-white transition cursor-pointer"
                        >
                          {item.active ? (
                            <Pause className="w-4 h-4" />
                          ) : (
                            <Play className="w-4 h-4 text-emerald-600" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicateRecurring(item)}
                          title="Duplica"
                          className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-white transition cursor-pointer"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRenewingRecurring(null)
                            setEditingRecurring(item)
                            setRecurringModalOpen(true)
                          }}
                          title="Modifica"
                          className="p-2 rounded-xl text-slate-500 hover:bg-cyan-50 dark:hover:bg-cyan-950/50 hover:text-cyan-700 dark:hover:text-cyan-300 transition cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (window.confirm(`Eliminare "${item.name}" da Google Drive?`)) {
                              await handleDeleteRecurring(item.id).catch(() => {})
                            }
                          }}
                          title="Elimina"
                          className="p-2 rounded-xl text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600 transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 3: UTENZE & OCCASIONALI ==================== */}
      {!isEmpty && activeTab === 'occasional' && (
        <div className="space-y-3">
          <div className="glass-panel rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'Tutti' },
                  { id: 'utilities', label: 'Solo utenze' },
                  { id: 'other_expense', label: 'Altre uscite' },
                  { id: 'income', label: 'Entrate' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setOccFilterMode(f.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                    occFilterMode === f.id
                      ? 'bg-cyan-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {f.label}
                </button>
              ))}

              <select
                value={occYearFilter}
                onChange={(e) => setOccYearFilter(e.target.value)}
                aria-label="Filtra per anno"
                className="px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-100"
              >
                <option value="all">Tutti gli anni</option>
                {availableYears.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial justify-end">
              <div className="relative flex-1 sm:w-56 min-w-[160px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={occSearch}
                  onChange={(e) => setOccSearch(e.target.value)}
                  placeholder="Cerca bolletta, nota..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium text-slate-900 dark:text-white"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingOccasional(null)
                  setDefaultOccType(occFilterMode === 'income' ? 'income' : 'expense')
                  setDefaultOccUtility(
                    occFilterMode !== 'other_expense' && occFilterMode !== 'income'
                  )
                  setOccasionalModalOpen(true)
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-cyan-600 to-teal-500 text-white text-xs sm:text-sm font-extrabold cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Nuovo movimento</span>
              </button>
            </div>
          </div>

          {filteredOccasionalCount === 0 ? (
            <div className="glass-panel rounded-2xl p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Nessun movimento occasionale o bolletta trovato con i filtri attuali.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOccasionalGroups.map((group) => (
                <div key={group.ym} className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                    <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {formatMonthGroupHeading(group.ym)}
                    </h3>
                    <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
                      {group.incomeSum > 0 && (
                        <span className="text-emerald-700 dark:text-emerald-300">
                          +{formatCurrency(group.incomeSum)}
                        </span>
                      )}
                      {group.expenseSum > 0 && (
                        <span className="text-rose-700 dark:text-rose-300">
                          -{formatCurrency(group.expenseSum)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    {group.entries.map((entry) => {
                      const entryCats = getEntryCategories(entry)
                      const cat = getCategoryMeta(entryCats[0])
                      const isUtil = entryHasUtilityCategory(entry)
                      return (
                        <div
                          key={entry.id}
                          className="glass-panel rounded-2xl px-4 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                        >
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <span
                              className="w-3 h-3 rounded-full mt-1.5 shrink-0"
                              style={{ backgroundColor: cat.color }}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <h4 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                                  {entry.name}
                                </h4>
                                {entryCats.map((catId) => {
                                  const meta = getCategoryMeta(catId)
                                  return (
                                    <span
                                      key={catId}
                                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${meta.badgeClass}`}
                                    >
                                      {meta.label}
                                    </span>
                                  )
                                })}
                                {isUtil && entry.type === 'expense' && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200">
                                    <Zap className="w-3 h-3" />
                                    Utenza
                                    {entry.billingPeriodMonths
                                      ? ` (${entry.billingPeriodMonths}m)`
                                      : ''}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                {formatDateIT(entry.date)}
                                {entry.note ? ` · ${entry.note}` : ''}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                            <div className="text-left sm:text-right tabular-nums">
                              <p
                                className={`text-sm sm:text-base font-black ${
                                  entry.type === 'income'
                                    ? 'text-emerald-700 dark:text-emerald-300'
                                    : 'text-rose-700 dark:text-rose-300'
                                }`}
                              >
                                {entry.type === 'income' ? '+' : '-'}
                                {formatCurrency(entry.amount)}
                              </p>
                              {getOccasionalCoveredMonths(entry) > 1 && (
                                <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                                  eq. {formatCurrency(getOccasionalMonthlyEquivalent(entry))}/mese
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingOccasional(entry)
                                  setOccasionalModalOpen(true)
                                }}
                                title="Modifica"
                                className="p-2 rounded-xl text-slate-500 hover:bg-cyan-50 dark:hover:bg-cyan-950/50 hover:text-cyan-700 dark:hover:text-cyan-300 transition cursor-pointer"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (window.confirm(`Eliminare "${entry.name}" da Google Drive?`)) {
                                    await handleDeleteOccasional(entry.id).catch(() => {})
                                  }
                                }}
                                title="Elimina"
                                className="p-2 rounded-xl text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600 transition cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modali CRUD */}
      {recurringModalOpen && (
        <RecurringModal
          item={editingRecurring}
          renewFrom={renewingRecurring}
          defaultType={defaultRecType}
          onClose={() => {
            setRecurringModalOpen(false)
            setEditingRecurring(null)
            setRenewingRecurring(null)
          }}
          onSave={handleSaveRecurring}
          onRenew={handleRenewRecurring}
          onDelete={handleDeleteRecurring}
        />
      )}

      {selectedMonthYm && (
        <MonthDetailModal
          ym={selectedMonthYm}
          recurring={recurring}
          occasional={occasional}
          onClose={() => setSelectedMonthYm(null)}
          onChangeMonth={(nextYm) => setSelectedMonthYm(nextYm)}
          onEditRecurring={(item) => {
            setEditingRecurring(item)
            setRecurringModalOpen(true)
          }}
          onEditOccasional={(entry) => {
            setEditingOccasional(entry)
            setDefaultOccDate(undefined)
            setOccasionalModalOpen(true)
          }}
          onAddOccasionalInMonth={(ym) => {
            setEditingOccasional(null)
            setDefaultOccType('expense')
            setDefaultOccUtility(true)
            setDefaultOccDate(`${ym}-01`)
            setOccasionalModalOpen(true)
          }}
        />
      )}

      {occasionalModalOpen && (
        <OccasionalModal
          entry={editingOccasional}
          defaultType={defaultOccType}
          defaultUtility={defaultOccUtility}
          defaultDate={defaultOccDate}
          onClose={() => {
            setOccasionalModalOpen(false)
            setEditingOccasional(null)
            setDefaultOccDate(undefined)
          }}
          onSave={handleSaveOccasional}
          onDelete={handleDeleteOccasional}
        />
      )}
    </div>
  )
}
