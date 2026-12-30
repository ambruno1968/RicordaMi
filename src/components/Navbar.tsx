import React, { useState, useRef, useEffect } from 'react'
import appLogo from '../assets/logo-icon.png'
import { AboutWikiModal, type AboutTabType } from './AboutWikiModal.tsx'
import {
  CalendarDays,
  CheckSquare,
  Paperclip,
  Download,
  Cloud,
  CloudOff,
  Sun,
  Moon,
  RefreshCw,
  BellRing,
  StickyNote,
  BookHeart,
  Search,
  Sparkles,
  MoreVertical,
  Info,
  Home,
  DatabaseBackup,
  Wallet,
} from 'lucide-react'
import type { GoogleStatus } from '../services/api.ts'

export type NavView = 'today' | 'calendar' | 'tasks' | 'notes' | 'diary' | 'attachments' | 'spese'

interface NavbarProps {
  currentView: NavView
  onSelectView: (view: NavView) => void
  onOpenGoogleSettings: () => void
  onOpenEventModal: () => void
  onOpenTaskModal: () => void
  googleStatus: GoogleStatus
  attachmentsCount: number
  tasksPendingCount: number
  filesDueTodayCount?: number
  notesCount?: number
  diaryCount?: number
  canInstallPwa: boolean
  onInstallPwa: () => void
  isDark: boolean
  onToggleDark: () => void
  onSync?: () => void
  isSyncing?: boolean
  onOpenDeadlines?: () => void
  tomorrowDeadlinesCount?: number
  onOpenAbout?: (initialTab?: AboutTabType) => void
  onOpenSearch?: (initialQuery?: string) => void
  onOpenGemini?: () => void
  onExportBackup?: () => void
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onSelectView,
  onOpenGoogleSettings,
  googleStatus,
  tasksPendingCount,
  filesDueTodayCount = 0,
  canInstallPwa,
  onInstallPwa,
  isDark,
  onToggleDark,
  onSync,
  isSyncing = false,
  onOpenDeadlines,
  tomorrowDeadlinesCount = 0,
  onOpenAbout,
  onOpenSearch,
  onOpenGemini,
  onExportBackup,
}) => {
  const [isAboutOpen, setIsAboutOpen] = useState(false)
  const [aboutInitialTab, setAboutInitialTab] = useState<AboutTabType>('wiki')
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isMenuOpen) return
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMenuOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isMenuOpen])

  const handleOpenAboutTab = (tab: AboutTabType) => {
    if (onOpenAbout) {
      onOpenAbout(tab)
    } else {
      setAboutInitialTab(tab)
      setIsAboutOpen(true)
    }
  }

  const connectedAccountLabel =
    googleStatus.userInfo?.name ||
    googleStatus.userInfo?.email ||
    googleStatus.resolvedCalendar ||
    'Google Collegato'

  return (
    <>
      {/* Desktop & Tablet Top Navbar — Fissa in alto */}
      <header className="shrink-0 z-40 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-xl border-b border-slate-200/80 dark:border-zinc-800/80 shadow-xs transition-colors duration-200 safe-top safe-x">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 lg:px-6 h-16 sm:h-18 flex items-center justify-between gap-2 sm:gap-3">
          {/* Brand Logo con apertura wiki al click */}
          <div
            className="flex items-center space-x-2.5 sm:space-x-3 cursor-pointer group select-none shrink-0"
            onClick={() => handleOpenAboutTab('wiki')}
            title="Clicca per visualizzare guida rapida e informazioni"
          >
            <div className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-2xl overflow-hidden shadow-sm group-hover:scale-105 group-active:scale-95 transition ring-2 ring-sky-200 dark:ring-slate-700 flex items-center justify-center bg-white dark:bg-slate-800 shrink-0">
              <img src={appLogo} alt="RicordaMi" className="w-full h-full object-cover" />
            </div>
            <div className="shrink-0">
              <span className="hidden sm:inline text-lg xl:text-xl font-extrabold tracking-tight text-slate-800 dark:text-white group-hover:text-sky-800 dark:group-hover:text-sky-300 whitespace-nowrap">
                Ricorda<span className="text-[#557cb3] dark:text-sky-300">Mi</span>
              </span>
              <span className="sm:hidden text-lg font-extrabold tracking-tight text-slate-800 dark:text-white group-hover:text-sky-800 dark:group-hover:text-sky-300 whitespace-nowrap">
                R<span className="text-[#557cb3] dark:text-sky-300">MI</span>
              </span>
            </div>
          </div>

          {/* Center Navigation Pills (Desktop/Tablet) */}
          <nav className="hidden lg:flex items-center space-x-1 bg-slate-100/80 dark:bg-zinc-900/80 backdrop-blur-md p-1 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 shadow-inner shrink-0">
            <button
              onClick={() => onSelectView('today')}
              title="Dashboard Oggi"
              aria-label="Dashboard Oggi"
              className={`flex items-center justify-center p-2 xl:px-2.5 rounded-xl text-xs xl:text-sm font-bold whitespace-nowrap transition-all duration-150 cursor-pointer ${
                currentView === 'today'
                  ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white shadow-sm font-extrabold'
                  : 'text-slate-700 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white hover:bg-white/90 dark:hover:bg-zinc-800'
              }`}
            >
              <Home className={`w-4 h-4 shrink-0 ${currentView === 'today' ? 'text-white' : 'text-sky-600 dark:text-sky-400'}`} />
            </button>

            <button
              onClick={() => onSelectView('calendar')}
              className={`flex items-center space-x-1.5 px-2.5 xl:px-3 py-2 rounded-xl text-xs xl:text-sm font-bold whitespace-nowrap transition-all duration-150 cursor-pointer ${
                currentView === 'calendar'
                  ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-sm shadow-indigo-500/30 font-extrabold'
                  : 'text-slate-700 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white hover:bg-white/90 dark:hover:bg-zinc-800'
              }`}
            >
              <CalendarDays className={`w-4 h-4 shrink-0 ${currentView === 'calendar' ? 'text-white' : 'text-indigo-600 dark:text-indigo-400'}`} />
              <span>Agenda</span>
            </button>

            <button
              onClick={() => onSelectView('diary')}
              className={`flex items-center space-x-1.5 px-2.5 xl:px-3 py-2 rounded-xl text-xs xl:text-sm font-bold whitespace-nowrap transition-all duration-150 cursor-pointer ${
                currentView === 'diary'
                  ? 'bg-gradient-to-r from-rose-600 to-pink-500 text-white shadow-sm shadow-rose-500/30 font-extrabold'
                  : 'text-slate-700 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white hover:bg-white/90 dark:hover:bg-zinc-800'
              }`}
            >
              <BookHeart className={`w-4 h-4 shrink-0 ${currentView === 'diary' ? 'text-white' : 'text-rose-600 dark:text-rose-400'}`} />
              <span>Diario</span>
            </button>

            <button
              onClick={() => onSelectView('tasks')}
              className={`flex items-center space-x-1.5 px-2.5 xl:px-3 py-2 rounded-xl text-xs xl:text-sm font-bold whitespace-nowrap transition-all duration-150 relative cursor-pointer ${
                currentView === 'tasks'
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow-sm shadow-emerald-500/30 font-extrabold'
                  : 'text-slate-700 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white hover:bg-white/90 dark:hover:bg-zinc-800'
              }`}
            >
              <CheckSquare className={`w-4 h-4 shrink-0 ${currentView === 'tasks' ? 'text-white' : 'text-emerald-600 dark:text-emerald-400'}`} />
              <span>Task</span>
              {tasksPendingCount > 0 && (
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${currentView === 'tasks' ? 'bg-white' : 'bg-emerald-500'}`}
                  title={`${tasksPendingCount} scadenze task oggi`}
                />
              )}
            </button>

            <button
              onClick={() => onSelectView('notes')}
              className={`flex items-center space-x-1.5 px-2.5 xl:px-3 py-2 rounded-xl text-xs xl:text-sm font-bold whitespace-nowrap transition-all duration-150 cursor-pointer ${
                currentView === 'notes'
                  ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 shadow-sm shadow-amber-500/30 font-extrabold'
                  : 'text-slate-700 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white hover:bg-white/90 dark:hover:bg-zinc-800'
              }`}
            >
              <StickyNote className={`w-4 h-4 shrink-0 ${currentView === 'notes' ? 'text-slate-950' : 'text-amber-500'}`} />
              <span>Note</span>
            </button>

            <button
              onClick={() => onSelectView('attachments')}
              className={`flex items-center space-x-1.5 px-2.5 xl:px-3 py-2 rounded-xl text-xs xl:text-sm font-bold whitespace-nowrap transition-all duration-150 cursor-pointer ${
                currentView === 'attachments'
                  ? 'bg-gradient-to-r from-violet-600 to-purple-500 text-white shadow-sm shadow-violet-500/30 font-extrabold'
                  : 'text-slate-700 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white hover:bg-white/90 dark:hover:bg-zinc-800'
              }`}
            >
              <Paperclip className={`w-4 h-4 shrink-0 ${currentView === 'attachments' ? 'text-white' : 'text-violet-600 dark:text-violet-400'}`} />
              <span>File</span>
              {filesDueTodayCount > 0 && (
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${currentView === 'attachments' ? 'bg-white' : 'bg-violet-500'}`}
                  title={`${filesDueTodayCount} file in scadenza oggi`}
                />
              )}
            </button>

            <button
              onClick={() => onSelectView('spese')}
              className={`flex items-center space-x-1.5 px-2.5 xl:px-3 py-2 rounded-xl text-xs xl:text-sm font-bold whitespace-nowrap transition-all duration-150 cursor-pointer ${
                currentView === 'spese'
                  ? 'bg-gradient-to-r from-cyan-600 to-teal-500 text-white shadow-sm shadow-cyan-500/30 font-extrabold'
                  : 'text-slate-700 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white hover:bg-white/90 dark:hover:bg-zinc-800'
              }`}
            >
              <Wallet className={`w-4 h-4 shrink-0 ${currentView === 'spese' ? 'text-white' : 'text-cyan-600 dark:text-cyan-400'}`} />
              <span>Spese</span>
            </button>
          </nav>

          {/* Right Action buttons — essenziali + menu a tre puntini */}
          <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0">
            {/* Gemini AI Assistant Button */}
            {onOpenGemini && (
              <button
                type="button"
                onClick={onOpenGemini}
                className="flex items-center space-x-1.5 p-2.5 xl:px-3 xl:py-2 rounded-2xl border border-indigo-200 dark:border-indigo-700 bg-gradient-to-r from-indigo-50 to-violet-50 dark:from-indigo-950/60 dark:to-violet-950/60 hover:from-indigo-100 hover:to-violet-100 text-indigo-900 dark:text-indigo-100 text-xs sm:text-sm font-extrabold transition cursor-pointer shadow-2xs"
                title="Assistente Gemini AI (Stile Any.do)"
                aria-label="Assistente Gemini AI"
              >
                <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-300 shrink-0" />
                <span className="hidden xl:inline whitespace-nowrap">Gemini AI</span>
              </button>
            )}

            {/* Barra di ricerca veloce */}
            {onOpenSearch && (
              <button
                type="button"
                onClick={() => onOpenSearch('')}
                className="flex items-center space-x-2 p-2.5 xl:px-3 xl:py-2 rounded-2xl border border-sky-200 dark:border-slate-700 bg-[#eff6ff] dark:bg-slate-800 hover:bg-sky-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition cursor-pointer"
                title="Ricerca generale veloce (Ctrl+K)"
                aria-label="Ricerca generale veloce"
              >
                <Search className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <span className="hidden xl:inline text-sm font-semibold text-slate-500 dark:text-slate-300 whitespace-nowrap">
                  Cerca...
                </span>
                <span className="hidden xl:inline text-[11px] font-bold px-1.5 py-0.5 rounded-md bg-white/90 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-400">
                  Ctrl+K
                </span>
              </button>
            )}

            {/* Scadenze Imminenti Button */}
            {onOpenDeadlines && (
              <button
                type="button"
                onClick={onOpenDeadlines}
                className="relative p-2.5 rounded-2xl border border-amber-200 dark:border-amber-800/70 bg-[#fff5db] dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-900 dark:text-amber-200 transition cursor-pointer"
                title="Scadenze imminenti (questa settimana, prossima settimana e task senza scadenza)"
                aria-label="Scadenze imminenti"
              >
                <BellRing className="w-4 h-4 sm:w-5 sm:h-5" />
                {tomorrowDeadlinesCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-amber-500 text-white text-xs font-extrabold flex items-center justify-center shadow-xs">
                    {tomorrowDeadlinesCount}
                  </span>
                )}
              </button>
            )}

            {/* Menù a tre puntini (Tema, Sync, Account Google, Installa PWA, Info/Wiki) */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setIsMenuOpen((v) => !v)}
                className={`relative p-2.5 rounded-2xl border transition cursor-pointer ${
                  isMenuOpen
                    ? 'border-violet-400 dark:border-violet-600 bg-violet-50 dark:bg-violet-950/50 text-violet-700 dark:text-violet-200'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
                }`}
                title="Altre opzioni (Account Google, Sincronizza, Tema, Info)"
                aria-label="Altre opzioni"
                aria-expanded={isMenuOpen}
                aria-haspopup="menu"
              >
                <MoreVertical className="w-4 h-4 sm:w-5 sm:h-5" />
                {/* Indicatore stato connessione Google */}
                <span
                  className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ring-2 ring-white dark:ring-slate-800 ${
                    googleStatus.isGoogleConfigured ? 'bg-emerald-500' : 'bg-sky-400'
                  }`}
                />
              </button>

              {isMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-150"
                >
                  {/* Account Google */}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsMenuOpen(false)
                      onOpenGoogleSettings()
                    }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/80 transition cursor-pointer border-b border-slate-100 dark:border-slate-800"
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        googleStatus.isGoogleConfigured
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                      }`}
                    >
                      {googleStatus.isGoogleConfigured ? (
                        <Cloud className="w-4 h-4" />
                      ) : (
                        <CloudOff className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        {googleStatus.isGoogleConfigured ? 'Account Google' : 'Cloud'}
                      </p>
                      <p className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                        {googleStatus.isGoogleConfigured ? connectedAccountLabel : 'Collega Google'}
                      </p>
                    </div>
                  </button>

                  <div className="p-1.5 space-y-0.5">
                    {/* Sincronizza */}
                    {onSync && (
                      <button
                        type="button"
                        role="menuitem"
                        disabled={isSyncing}
                        onClick={() => {
                          setIsMenuOpen(false)
                          onSync()
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer disabled:opacity-60"
                      >
                        <RefreshCw
                          className={`w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 ${
                            isSyncing ? 'animate-spin' : ''
                          }`}
                        />
                        <span>{isSyncing ? 'Sincronizzazione...' : 'Sincronizza adesso'}</span>
                      </button>
                    )}

                    {/* Tema Chiaro / Scuro */}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsMenuOpen(false)
                        onToggleDark()
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                    >
                      {isDark ? (
                        <Sun className="w-4 h-4 text-amber-400 shrink-0" />
                      ) : (
                        <Moon className="w-4 h-4 text-indigo-500 shrink-0" />
                      )}
                      <span>{isDark ? 'Tema chiaro' : 'Tema scuro'}</span>
                    </button>

                    {/* Installa PWA */}
                    {canInstallPwa && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsMenuOpen(false)
                          onInstallPwa()
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition cursor-pointer"
                      >
                        <Download className="w-4 h-4 shrink-0" />
                        <span>Installa RicordaMi</span>
                      </button>
                    )}

                    {/* Esporta Backup 1-click */}
                    {onExportBackup && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setIsMenuOpen(false)
                          onExportBackup()
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                      >
                        <DatabaseBackup className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>Esporta Backup</span>
                      </button>
                    )}

                    {/* Guida rapida / Info */}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setIsMenuOpen(false)
                        handleOpenAboutTab('wiki')
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                    >
                      <Info className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
                      <span>Guida rapida &amp; Info</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Bottom Navigation Bar */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white dark:bg-black border-t border-slate-200 dark:border-zinc-800 safe-bottom safe-x shadow-lg">
        <div className="grid grid-cols-7 py-1.5 px-0.5 gap-0.5">
          <button
            onClick={() => onSelectView('today')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-[10px] font-bold transition ${
              currentView === 'today'
                ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white font-extrabold'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
            }`}
          >
            <Home className="w-4 h-4 mb-0.5" />
            <span>Oggi</span>
          </button>

          <button
            onClick={() => onSelectView('calendar')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-[10px] font-bold transition ${
              currentView === 'calendar'
                ? 'bg-indigo-600 text-white font-extrabold'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
            }`}
          >
            <CalendarDays className="w-4 h-4 mb-0.5" />
            <span>Agenda</span>
          </button>

          <button
            onClick={() => onSelectView('diary')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-[10px] font-bold transition ${
              currentView === 'diary'
                ? 'bg-rose-600 text-white font-extrabold'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
            }`}
          >
            <BookHeart className="w-4 h-4 mb-0.5" />
            <span>Diario</span>
          </button>

          <button
            onClick={() => onSelectView('tasks')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-[10px] font-bold transition relative ${
              currentView === 'tasks'
                ? 'bg-emerald-600 text-white font-extrabold'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
            }`}
          >
            <div className="relative">
              <CheckSquare className="w-4 h-4 mb-0.5" />
              {tasksPendingCount > 0 && (
                <span
                  className={`absolute -top-0.5 -right-1 w-2 h-2 rounded-full ring-1 ${
                    currentView === 'tasks'
                      ? 'bg-white ring-emerald-600'
                      : 'bg-emerald-500 ring-white dark:ring-black'
                  }`}
                />
              )}
            </div>
            <span>Task</span>
          </button>

          <button
            onClick={() => onSelectView('notes')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-[10px] font-bold transition ${
              currentView === 'notes'
                ? 'bg-amber-500 text-slate-950 font-extrabold'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
            }`}
          >
            <StickyNote className="w-4 h-4 mb-0.5" />
            <span>Note</span>
          </button>

          <button
            onClick={() => onSelectView('attachments')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-[10px] font-bold transition ${
              currentView === 'attachments'
                ? 'bg-violet-600 text-white font-extrabold'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
            }`}
          >
            <div className="relative">
              <Paperclip className="w-4 h-4 mb-0.5" />
              {filesDueTodayCount > 0 && (
                <span
                  className={`absolute -top-0.5 -right-1 w-2 h-2 rounded-full ring-1 ${
                    currentView === 'attachments'
                      ? 'bg-white ring-violet-600'
                      : 'bg-violet-500 ring-white dark:ring-black'
                  }`}
                />
              )}
            </div>
            <span>File</span>
          </button>

          <button
            onClick={() => onSelectView('spese')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-[10px] font-bold transition ${
              currentView === 'spese'
                ? 'bg-cyan-600 text-white font-extrabold'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
            }`}
          >
            <Wallet className="w-4 h-4 mb-0.5" />
            <span>Spese</span>
          </button>
        </div>
      </div>

      {!onOpenAbout && (
        <AboutWikiModal
          isOpen={isAboutOpen}
          onClose={() => setIsAboutOpen(false)}
          initialTab={aboutInitialTab}
        />
      )}
    </>
  )
}
