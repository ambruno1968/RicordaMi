import React, { useState, useEffect } from 'react'
import appLogo from '../assets/logo-icon.png'
import {
  X,
  ShieldCheck,
  CheckCircle2,
  FolderOpen,
  Calendar,
  Download,
  RefreshCw,
  LogIn,
  LogOut,
  Upload,
  Info,
  KeyRound,
  Save,
} from 'lucide-react'
import { api, clearAppCaches, type GoogleStatus } from '../services/api.ts'
import {
  googleClientSide,
  GOOGLE_APP_CONFIG,
  CALENDAR_PRESET_COLORS,
  type GoogleCalendarOption,
} from '../services/googleClientSide.ts'
import { localDB } from '../services/db.ts'
import { categoryService } from '../services/categoryService.ts'

interface GoogleSettingsModalProps {
  status: GoogleStatus
  onClose: () => void
  onRefreshStatus: () => void
}

export const GoogleSettingsModal: React.FC<GoogleSettingsModalProps> = ({
  status,
  onClose,
  onRefreshStatus,
}) => {
  const [activeTab, setActiveTab] = useState<'access' | 'backup'>('access')
  const [isLoggingIn, setIsLoggingIn] = useState(false)
  const [isSyncing, setIsSyncing] = useState(false)
  const [syncFeedback, setSyncFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  )

  // Configurazione Client ID OAuth (in attesa delle credenziali ufficiali Google Cloud dell'app o personalizzabile)
  const [customClientId, setCustomClientId] = useState(() => googleClientSide.getCustomClientId())
  const driveFolderName = googleClientSide.getDriveFolderName()
  const [showCloudConfig, setShowCloudConfig] = useState(
    () => !googleClientSide.hasClientIdConfigured()
  )

  // Calendari personali e condivisi dell'utente collegato
  const [userCalendars, setUserCalendars] = useState<GoogleCalendarOption[]>(() =>
    googleClientSide.getCachedUserCalendars()
  )
  const [isLoadingCalendars, setIsLoadingCalendars] = useState(false)
  const [calendarLoadError, setCalendarLoadError] = useState<string | null>(null)
  const [selectedCalId, setSelectedCalId] = useState<string>('primary')
  const [visibleCalIds, setVisibleCalIds] = useState<string[]>(() =>
    googleClientSide.getVisibleCalendarIds()
  )
  const [calColors, setCalColors] = useState<Record<string, string>>(() =>
    googleClientSide.getCalendarColorOverrides()
  )
  const [openColorPickerCalId, setOpenColorPickerCalId] = useState<string | null>(null)

  const isConnected = status.isGoogleConfigured || googleClientSide.isConnected()
  const userInfo = status.userInfo || googleClientSide.getUserInfo()
  const hasClientId = googleClientSide.hasClientIdConfigured()
  const accountEmail = userInfo?.email || (isConnected ? 'Account Google collegato' : 'Nessun account collegato')

  async function loadCalendarsList() {
    setIsLoadingCalendars(true)
    setCalendarLoadError(null)
    try {
      const cals = await googleClientSide.listUserCalendars()
      if (cals.length > 0) {
        setUserCalendars(cals)
      }
      if (googleClientSide.lastCalendarListError) {
        setCalendarLoadError(googleClientSide.lastCalendarListError)
      }
    } catch {
      setCalendarLoadError('Impossibile caricare la lista dei calendari.')
    } finally {
      setIsLoadingCalendars(false)
    }
  }

  useEffect(() => {
    if (isConnected) {
      googleClientSide
        .syncSettingsWithDrive()
        .then(() => googleClientSide.resolveCalendarId())
        .then((id) => {
          setSelectedCalId(id)
          setVisibleCalIds(googleClientSide.getVisibleCalendarIds())
          setCalColors(googleClientSide.getCalendarColorOverrides())
        })
        .catch(() => {})
      loadCalendarsList()
    }
  }, [isConnected])

  function handleSaveCloudConfig(e: React.FormEvent) {
    e.preventDefault()
    googleClientSide.setCustomClientConfig(customClientId)
    setSyncFeedback({
      type: 'ok',
      text: customClientId.trim()
        ? 'Impostazioni Google Cloud salvate! Ora puoi collegare il tuo account Google.'
        : 'Preferenze salvate.',
    })
    onRefreshStatus()
    setTimeout(() => setSyncFeedback(null), 4000)
  }

  async function handleCalendarChange(calId: string) {
    setSelectedCalId(calId)
    const found = userCalendars.find((c) => c.id === calId)
    const label = found
      ? found.primary
        ? `${found.summary} (Principale)`
        : found.summary
      : GOOGLE_APP_CONFIG.defaultCalendarName
    await googleClientSide.setSelectedCalendar(calId, label)
    setVisibleCalIds(googleClientSide.getVisibleCalendarIds())
    await onRefreshStatus()
    setSyncFeedback({ type: 'ok', text: `Calendario predefinito impostato su "${label}".` })
    setTimeout(() => setSyncFeedback(null), 3000)
  }

  async function handleToggleVisibleCalendar(calId: string) {
    const exists = visibleCalIds.includes(calId)
    let nextIds: string[]
    if (exists) {
      nextIds = visibleCalIds.filter((id) => id !== calId)
      if (nextIds.length === 0) {
        nextIds = [selectedCalId || 'primary']
      }
    } else {
      nextIds = [...visibleCalIds, calId]
    }
    setVisibleCalIds(nextIds)
    await googleClientSide.setVisibleCalendarIds(nextIds)
    await onRefreshStatus()
  }

  async function handleCalendarColorChange(calId: string, hexColor: string) {
    setOpenColorPickerCalId(null)
    await googleClientSide.setCalendarColorOverride(calId, hexColor)
    setCalColors(googleClientSide.getCalendarColorOverrides())
    await onRefreshStatus()
    setSyncFeedback({ type: 'ok', text: 'Colore calendario salvato e sincronizzato su Cloud.' })
    setTimeout(() => setSyncFeedback(null), 2500)
  }

  async function handleResetStandardColors() {
    if (userCalendars.length === 0) return
    setOpenColorPickerCalId(null)
    const nextMap = await googleClientSide.resetStandardCalendarColors(userCalendars)
    setCalColors(nextMap)
    await onRefreshStatus()
    setSyncFeedback({ type: 'ok', text: 'Colori standard ripristinati e sincronizzati su Cloud.' })
    setTimeout(() => setSyncFeedback(null), 3000)
  }

  async function handleSelectAllVisibleCalendars() {
    if (userCalendars.length === 0) return
    const allIds = userCalendars.map((c) => c.id)
    setVisibleCalIds(allIds)
    await googleClientSide.setVisibleCalendarIds(allIds)
    await onRefreshStatus()
    setSyncFeedback({
      type: 'ok',
      text: `Attivati tutti i ${allIds.length} calendari (inclusi quelli condivisi).`,
    })
    setTimeout(() => setSyncFeedback(null), 3000)
  }

  async function handleGoogleLogin() {
    if (!googleClientSide.hasClientIdConfigured()) {
      setShowCloudConfig(true)
      setSyncFeedback({
        type: 'err',
        text: 'Per accedere con Google è necessario configurare il Client ID OAuth 2.0 Google Cloud dell\'applicazione.',
      })
      return
    }

    setIsLoggingIn(true)
    setSyncFeedback(null)
    try {
      await googleClientSide.signIn()
      await clearAppCaches()
      await categoryService.syncWithDrive()
      const cals = await googleClientSide.listUserCalendars()
      setUserCalendars(cals)
      const resolvedId = await googleClientSide.resolveCalendarId()
      setSelectedCalId(resolvedId)
      setVisibleCalIds(googleClientSide.getVisibleCalendarIds())

      setSyncFeedback({
        type: 'ok',
        text: 'Il tuo account Google è stato collegato con successo! Dati e categorie sincronizzati.',
      })
      onRefreshStatus()
      setTimeout(() => {
        setSyncFeedback(null)
      }, 4000)
    } catch (err: any) {
      console.error('Login Google err:', err)
      setSyncFeedback({
        type: 'err',
        text: err?.message || 'Accesso non completato. Seleziona il tuo account Google e riprova.',
      })
    } finally {
      setIsLoggingIn(false)
    }
  }

  async function handleGoogleDisconnect() {
    if (confirm('Vuoi scollegare il tuo account Google da questo dispositivo?')) {
      await api.disconnectGoogle()
      await clearAppCaches()
      setUserCalendars([])
      setSyncFeedback({ type: 'ok', text: 'Account Google scollegato correttamente.' })
      onRefreshStatus()
      setTimeout(() => setSyncFeedback(null), 3000)
    }
  }

  async function handleSyncNow() {
    setIsSyncing(true)
    setSyncFeedback(null)
    try {
      await clearAppCaches()
      await categoryService.syncWithDrive()
      await onRefreshStatus()
      setSyncFeedback({ type: 'ok', text: 'Sincronizzazione completata con il tuo Google Cloud!' })
      setTimeout(() => setSyncFeedback(null), 3500)
    } catch (err: any) {
      setSyncFeedback({
        type: 'err',
        text: 'Errore sincronizzazione: ' + (err?.message || 'Riprova'),
      })
    } finally {
      setIsSyncing(false)
    }
  }

  async function handleExportBackup() {
    try {
      const data = await localDB.exportAllData()
      const json = JSON.stringify(data, null, 2)
      const blob = new Blob([json], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `ricordami_backup_${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (err: any) {
      alert('Errore esportazione backup: ' + err.message)
    }
  }

  async function handleImportBackup(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      const text = await file.text()
      const data = JSON.parse(text)
      if (
        confirm(
          `Ripristinare il backup dal file "${file.name}"? Gli elementi presenti verranno aggiornati.`
        )
      ) {
        await localDB.importAllData(data)
        alert('Dati ripristinati con successo!')
        onRefreshStatus()
      }
    } catch (err: any) {
      alert('Errore lettura file di backup: ' + err.message)
    } finally {
      e.target.value = ''
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/45 backdrop-blur-sm animate-fadeIn safe-top safe-bottom">
      <div className="bg-[#fcfbf9] dark:bg-slate-900 rounded-3xl shadow-2xl max-w-2xl w-full border border-slate-200/90 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90dvh]">
        {/* Header */}
        <div className="px-5 py-4 sm:px-6 sm:py-5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-sky-50 via-indigo-50/70 to-emerald-50/70 dark:from-slate-800 dark:to-slate-900 shrink-0">
          <div className="flex items-center space-x-3.5">
            <div className="w-11 h-11 rounded-2xl overflow-hidden ring-2 ring-sky-200 dark:ring-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center shadow-sm shrink-0">
              <img src={appLogo} alt="RicordaMi" className="w-full h-full object-cover" />
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-extrabold text-slate-800 dark:text-white">
                Il tuo Account Google &amp; Sincronizzazione
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                RicordaMi • Collega il tuo Google Calendar e Google Drive personale
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2.5 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 rounded-2xl hover:bg-white/80 dark:hover:bg-slate-800 transition cursor-pointer"
            title="Chiudi"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-slate-200/80 dark:border-slate-800 px-6 pt-2.5 bg-white/70 dark:bg-slate-900 gap-2">
          <button
            onClick={() => setActiveTab('access')}
            className={`pb-3 px-4 text-sm font-bold border-b-3 transition flex items-center space-x-2 cursor-pointer ${
              activeTab === 'access'
                ? 'border-sky-500 text-sky-900 dark:border-sky-400 dark:text-sky-300'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Account Google</span>
          </button>
          <button
            onClick={() => setActiveTab('backup')}
            className={`pb-3 px-4 text-sm font-bold border-b-3 transition flex items-center space-x-2 cursor-pointer ${
              activeTab === 'backup'
                ? 'border-sky-500 text-sky-900 dark:border-sky-400 dark:text-sky-300'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Download className="w-4 h-4" />
            <span>Backup Locale</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {syncFeedback && (
            <div
              className={`p-4 rounded-2xl text-sm font-semibold flex items-start space-x-2.5 ${
                syncFeedback.type === 'ok'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800'
                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 border border-rose-200 dark:border-rose-800'
              }`}
            >
              {syncFeedback.type === 'ok' ? (
                <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
              ) : (
                <Info className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
              )}
              <span>{syncFeedback.text}</span>
            </div>
          )}

          {activeTab === 'access' && (
            <div className="space-y-5">
              {/* Stato Connessione Account */}
              <div
                className={`p-5 rounded-3xl border transition-all ${
                  isConnected
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/60'
                    : 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800/60'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center space-x-4 min-w-0">
                    {userInfo?.picture ? (
                      <img
                        src={userInfo.picture}
                        alt="Profilo Google"
                        className="w-14 h-14 rounded-full ring-2 ring-emerald-300 object-cover shadow-sm shrink-0"
                      />
                    ) : (
                      <div
                        className={`w-14 h-14 rounded-2xl flex items-center justify-center font-extrabold text-xl shrink-0 ${
                          isConnected
                            ? 'bg-emerald-200 text-emerald-900 dark:bg-emerald-800 dark:text-emerald-100'
                            : 'bg-amber-200 text-amber-900 dark:bg-amber-800 dark:text-amber-100'
                        }`}
                      >
                        {isConnected ? '✓' : 'G'}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-base sm:text-lg font-extrabold text-slate-800 dark:text-white truncate">
                          {userInfo?.name ||
                            (isConnected ? 'Account Google Attivo' : 'Modalità Locale (Offline-First)')}
                        </h4>
                        <span
                          className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                            isConnected
                              ? 'bg-emerald-200/80 text-emerald-900 dark:bg-emerald-900/70 dark:text-emerald-200'
                              : 'bg-amber-200/80 text-amber-900 dark:bg-amber-900/70 dark:text-amber-200'
                          }`}
                        >
                          {isConnected ? 'Collegato' : 'Non collegato'}
                        </span>
                      </div>
                      <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                        {accountEmail}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Riepilogo Calendario e Cartella Drive */}
                <div className="mt-4 pt-4 border-t border-slate-200/70 dark:border-slate-800/70 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="flex items-center space-x-3 bg-white/85 dark:bg-slate-800/80 p-3 rounded-2xl border border-slate-200/70 dark:border-slate-700">
                    <Calendar className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
                        Calendario Predefinito (Scrittura)
                      </div>
                      {isConnected && userCalendars.length > 0 ? (
                        <select
                          value={selectedCalId}
                          onChange={(e) => handleCalendarChange(e.target.value)}
                          className="mt-1 w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-1.5 text-sm font-semibold text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-sky-400"
                        >
                          {userCalendars.map((c) => {
                            const ro = googleClientSide.isCalendarReadOnly(c.accessRole)
                            return (
                              <option key={c.id} value={c.id} disabled={ro}>
                                {c.primary ? `${c.summary} (Principale)` : c.summary}
                                {ro ? ' — Solo lettura' : ''}
                              </option>
                            )
                          })}
                        </select>
                      ) : (
                        <div className="font-bold text-slate-800 dark:text-white truncate">
                          {isConnected
                            ? googleClientSide.getSelectedCalendarName()
                            : 'Il tuo Calendario Principale'}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center space-x-3 bg-white/85 dark:bg-slate-800/80 p-3 rounded-2xl border border-slate-200/70 dark:border-slate-700">
                    <FolderOpen className="w-5 h-5 text-indigo-500 dark:text-indigo-400 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold uppercase text-slate-500 dark:text-slate-400">
                        Cartella sul tuo Drive
                      </div>
                      <div className="font-bold text-slate-800 dark:text-white truncate">
                        {driveFolderName || GOOGLE_APP_CONFIG.defaultDriveFolderName}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Selezione Multipla Calendari Visualizzati (sempre visibile se collegato, anche su PC) */}
                {isConnected && (
                  <div className="mt-3 bg-white/90 dark:bg-slate-800/80 p-3.5 rounded-2xl border border-slate-200/80 dark:border-slate-700 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold uppercase text-slate-600 dark:text-slate-300">
                          Calendari Visualizzati Contemporaneamente ({visibleCalIds.length}/{userCalendars.length})
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Spunta tutti i calendari che vuoi vedere in Agenda, compresi quelli condivisi in sola lettura.
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={loadCalendarsList}
                          disabled={isLoadingCalendars}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-100 text-xs font-bold transition cursor-pointer flex items-center gap-1 disabled:opacity-50"
                          title="Aggiorna la lista dei calendari dal tuo account Google"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${isLoadingCalendars ? 'animate-spin' : ''}`} />
                          <span>Aggiorna</span>
                        </button>
                        {userCalendars.length > 1 && (
                          <>
                            <button
                              type="button"
                              onClick={handleResetStandardColors}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-100 text-xs font-bold transition cursor-pointer"
                              title="Assegna i colori standard condivisi e azzera quelli precedenti"
                            >
                              Colori standard
                            </button>
                            <button
                              type="button"
                              onClick={handleSelectAllVisibleCalendars}
                              className="px-2.5 py-1 rounded-lg bg-sky-100 hover:bg-sky-200 dark:bg-sky-900/60 text-sky-900 dark:text-sky-100 text-xs font-bold transition cursor-pointer"
                            >
                              Attiva tutti
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {calendarLoadError && (
                      <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
                        <span>{calendarLoadError}</span>
                        <button
                          type="button"
                          onClick={handleGoogleLogin}
                          disabled={isLoggingIn}
                          className="px-2.5 py-1 rounded-lg bg-amber-200/80 hover:bg-amber-300/80 dark:bg-amber-800 text-amber-950 dark:text-white font-bold cursor-pointer"
                        >
                          Rinnova accesso Google
                        </button>
                      </div>
                    )}

                    {isLoadingCalendars && userCalendars.length === 0 ? (
                      <div className="py-4 text-center text-xs text-slate-500 dark:text-slate-400 flex items-center justify-center gap-2">
                        <RefreshCw className="w-4 h-4 animate-spin text-sky-600" />
                        <span>Caricamento calendari Google in corso...</span>
                      </div>
                    ) : userCalendars.length === 0 ? (
                      <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center justify-between gap-2">
                        <span>Nessun calendario caricato. Clicca su &quot;Rinnova accesso Google&quot; per autorizzare la lettura dei calendari su questo PC.</span>
                        <button
                          type="button"
                          onClick={handleGoogleLogin}
                          disabled={isLoggingIn}
                          className="px-3 py-1.5 rounded-lg bg-sky-200 hover:bg-sky-300 dark:bg-sky-800 text-sky-950 dark:text-white font-bold cursor-pointer"
                        >
                          Rinnova accesso Google
                        </button>
                      </div>
                    ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
                      {userCalendars.map((c) => {
                        const checked = visibleCalIds.includes(c.id)
                        const isReadOnly = googleClientSide.isCalendarReadOnly(c.accessRole)
                        const activeColor =
                          calColors[c.id] ||
                          (c.primary ? calColors['primary'] : undefined) ||
                          googleClientSide.getDefaultColorForCalendar(c.id, userCalendars)
                        const isPickerOpen = openColorPickerCalId === c.id
                        return (
                          <div
                            key={c.id}
                            className={`p-2 rounded-xl border text-xs transition space-y-2 ${
                              checked
                                ? 'bg-sky-50/90 dark:bg-sky-950/40 border-sky-300 dark:border-sky-700'
                                : 'bg-slate-50/70 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700 hover:bg-slate-100/70'
                            }`}
                          >
                            <div className="flex items-center space-x-2">
                              <label className="flex items-center space-x-2 min-w-0 flex-1 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => handleToggleVisibleCalendar(c.id)}
                                  className="w-4 h-4 rounded text-sky-600 focus:ring-sky-500 shrink-0 cursor-pointer"
                                />
                                <span className="font-bold text-slate-800 dark:text-slate-100 truncate flex-1">
                                  {c.summary}
                                </span>
                              </label>

                              {c.primary && (
                                <span className="px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-200 text-[10px] font-bold shrink-0">
                                  Principale
                                </span>
                              )}
                              {isReadOnly && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 text-[10px] font-bold shrink-0">
                                  Solo lettura
                                </span>
                              )}

                              <button
                                type="button"
                                onClick={() =>
                                  setOpenColorPickerCalId((prev) => (prev === c.id ? null : c.id))
                                }
                                style={{ backgroundColor: activeColor }}
                                title={`Scegli colore per "${c.summary}"`}
                                aria-label={`Scegli colore per ${c.summary}`}
                                className="w-6 h-6 rounded-md border-2 border-white dark:border-slate-800 shadow-xs ring-1 ring-slate-300 dark:ring-slate-600 cursor-pointer shrink-0"
                              />
                            </div>

                            {isPickerOpen && (
                              <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-slate-200/80 dark:border-slate-700">
                                {CALENDAR_PRESET_COLORS.map((preset) => (
                                  <button
                                    key={preset.id}
                                    type="button"
                                    onClick={() => handleCalendarColorChange(c.id, preset.hex)}
                                    style={{ backgroundColor: preset.hex }}
                                    title={preset.label}
                                    aria-label={preset.label}
                                    className={`w-6 h-6 rounded-md border transition cursor-pointer ${
                                      activeColor.toLowerCase() === preset.hex.toLowerCase()
                                        ? 'ring-2 ring-slate-900 dark:ring-white scale-110 border-white'
                                        : 'border-black/15 hover:scale-105'
                                    }`}
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                    )}
                  </div>
                )}
              </div>

              {/* Azioni Principali di Collegamento / Disconnessione */}
              <div className="space-y-3">
                {!isConnected ? (
                  <button
                    onClick={handleGoogleLogin}
                    disabled={isLoggingIn}
                    className="w-full py-4 px-5 rounded-2xl bg-sky-200/90 hover:bg-sky-300/90 dark:bg-sky-800 dark:hover:bg-sky-700 text-sky-950 dark:text-white border border-sky-300 dark:border-sky-600 font-extrabold text-base shadow-sm flex items-center justify-center space-x-2.5 transition disabled:opacity-50 cursor-pointer"
                  >
                    {isLoggingIn ? (
                      <>
                        <RefreshCw className="w-5 h-5 animate-spin" />
                        <span>Apertura selezione account Google...</span>
                      </>
                    ) : (
                      <>
                        <LogIn className="w-5 h-5" />
                        <span>Collega il tuo Account Google</span>
                      </>
                    )}
                  </button>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-3">
                    <button
                      onClick={handleSyncNow}
                      disabled={isSyncing}
                      className="flex-1 py-3.5 px-5 rounded-2xl bg-emerald-200/90 hover:bg-emerald-300/90 dark:bg-emerald-800 dark:hover:bg-emerald-700 text-emerald-950 dark:text-white border border-emerald-300 dark:border-emerald-700 font-extrabold text-sm sm:text-base shadow-xs flex items-center justify-center space-x-2 transition disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw className={`w-5 h-5 ${isSyncing ? 'animate-spin' : ''}`} />
                      <span>
                        {isSyncing ? 'Sincronizzazione in corso...' : 'Sincronizza Adesso'}
                      </span>
                    </button>
                    <button
                      onClick={handleGoogleDisconnect}
                      className="py-3.5 px-5 rounded-2xl bg-rose-100/80 hover:bg-rose-200/80 dark:bg-rose-950/40 dark:hover:bg-rose-900/50 text-rose-900 dark:text-rose-200 font-bold text-sm sm:text-base transition border border-rose-200 dark:border-rose-800 flex items-center justify-center space-x-2 cursor-pointer"
                    >
                      <LogOut className="w-5 h-5" />
                      <span>Scollega Account</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Configurazione Credenziali App Google Cloud (Client ID OAuth) */}
              <div className="rounded-3xl bg-white dark:bg-slate-800/60 border border-slate-200/90 dark:border-slate-700 p-4 sm:p-5 space-y-3">
                <button
                  type="button"
                  onClick={() => setShowCloudConfig((v) => !v)}
                  className="w-full flex items-center justify-between text-left cursor-pointer"
                >
                  <div className="flex items-center space-x-2.5">
                    <KeyRound className="w-5 h-5 text-indigo-500 shrink-0" />
                    <div>
                      <span className="text-sm sm:text-base font-extrabold text-slate-800 dark:text-slate-100 block">
                        Credenziali Identificative App (Google Cloud OAuth 2.0)
                      </span>
                      <span className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                        {hasClientId
                          ? 'Client ID OAuth configurato • Pronto per l\'accesso'
                          : 'In attesa di Client ID Google Cloud (funziona già al 100% in locale)'}
                      </span>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-indigo-600 dark:text-indigo-300 px-2.5 py-1 rounded-xl bg-indigo-50 dark:bg-indigo-950/60">
                    {showCloudConfig ? 'Nascondi' : 'Configura'}
                  </span>
                </button>

                {showCloudConfig && (
                  <form onSubmit={handleSaveCloudConfig} className="pt-3 border-t border-slate-100 dark:border-slate-700 space-y-3.5">
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      Nessun account Google è pre-memorizzato nell&apos;app. Quando saranno disponibili le credenziali ufficiali Google Cloud dell&apos;app verranno integrate automaticamente; nel frattempo puoi inserire qui un tuo <strong>Client ID OAuth 2.0 Web</strong> per collegare il tuo account Google.
                    </p>

                    <div>
                      <label className="block text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Client ID OAuth 2.0 (Google Cloud)
                      </label>
                      <input
                        type="text"
                        value={customClientId}
                        onChange={(e) => setCustomClientId(e.target.value)}
                        placeholder="es. 1234567890-abcdefg.apps.googleusercontent.com"
                        className="w-full px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400"
                      />
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-indigo-100 hover:bg-indigo-200 dark:bg-indigo-900/70 dark:hover:bg-indigo-800 text-indigo-950 dark:text-indigo-100 border border-indigo-200 dark:border-indigo-700 text-sm font-bold transition cursor-pointer"
                      >
                        <Save className="w-4 h-4" />
                        <span>Salva Configurazione</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-sky-50/70 dark:bg-slate-800/50 border border-sky-200/70 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-sm space-y-1.5 leading-relaxed">
                <div className="font-bold text-slate-800 dark:text-slate-100 flex items-center space-x-2">
                  <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span>Privacy &amp; Account Personale</span>
                </div>
                <p>
                  Ogni utente collega esclusivamente il <strong>proprio account Google</strong>. Eventi, attività, note Post-it e allegati restano nel tuo dispositivo e, quando collegato, vengono sincronizzati direttamente con il tuo Google Calendar e con la cartella <strong>{driveFolderName || GOOGLE_APP_CONFIG.defaultDriveFolderName}</strong> sul tuo Google Drive.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'backup' && (
            <div className="space-y-4">
              <div className="p-5 rounded-3xl bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
                <h4 className="text-base font-extrabold text-slate-800 dark:text-slate-100">
                  Esporta Archivio Locale
                </h4>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Scarica una copia completa di sicurezza in formato JSON contenente tutti gli eventi dell&apos;agenda, le cose da fare, le note Post-it e i metadati degli allegati salvati su questo dispositivo.
                </p>
                <button
                  onClick={handleExportBackup}
                  className="py-3 px-5 rounded-2xl bg-sky-200/90 hover:bg-sky-300/90 dark:bg-sky-800 dark:hover:bg-sky-700 text-sky-950 dark:text-white border border-sky-300 dark:border-sky-700 text-sm font-extrabold transition inline-flex items-center space-x-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Scarica File Backup (JSON)</span>
                </button>
              </div>

              <div className="p-5 rounded-3xl bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
                <h4 className="text-base font-extrabold text-slate-800 dark:text-slate-100">
                  Ripristina Archivio da File
                </h4>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Seleziona un file JSON di backup precedentemente esportato per ripristinare calendario, note e attività.
                </p>
                <label className="inline-flex items-center space-x-2 py-3 px-5 rounded-2xl bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-900/60 dark:hover:bg-emerald-800 text-emerald-950 dark:text-emerald-100 border border-emerald-200 dark:border-emerald-700 text-sm font-extrabold transition cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>Seleziona File di Ripristino</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleImportBackup}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-100/70 dark:bg-slate-800/60 border-t border-slate-200/80 dark:border-slate-800 flex justify-end shrink-0">
          <button
            onClick={onClose}
            className="py-2.5 px-6 rounded-2xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 font-bold text-sm transition cursor-pointer"
          >
            Chiudi
          </button>
        </div>
      </div>
    </div>
  )
}
