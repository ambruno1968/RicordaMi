import React, { useState } from 'react'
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
} from 'lucide-react'
import type { GoogleStatus } from '../services/api.ts'

export type NavView = 'calendar' | 'tasks' | 'notes' | 'diary' | 'attachments'

interface NavbarProps {
  currentView: NavView
  onSelectView: (view: NavView) => void
  onOpenGoogleSettings: () => void
  onOpenEventModal: () => void
  onOpenTaskModal: () => void
  googleStatus: GoogleStatus
  attachmentsCount: number
  tasksPendingCount: number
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
}

export const Navbar: React.FC<NavbarProps> = ({
  currentView,
  onSelectView,
  onOpenGoogleSettings,
  googleStatus,
  attachmentsCount,
  tasksPendingCount,
  notesCount = 0,
  diaryCount = 0,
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
}) => {
  const [isAboutOpen, setIsAboutOpen] = useState(false)
  const [aboutInitialTab, setAboutInitialTab] = useState<AboutTabType>('wiki')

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
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-18 flex items-center justify-between gap-2">
          {/* Brand Logo con apertura wiki al click */}
          <div
            className="flex items-center space-x-2.5 sm:space-x-3.5 cursor-pointer group select-none min-w-0 shrink"
            onClick={() => handleOpenAboutTab('wiki')}
            title="Clicca per visualizzare guida rapida e informazioni"
          >
            <div className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-2xl overflow-hidden shadow-sm group-hover:scale-105 group-active:scale-95 transition ring-2 ring-sky-200 dark:ring-slate-700 flex items-center justify-center bg-white dark:bg-slate-800 shrink-0">
              <img src={appLogo} alt="RicordaMi" className="w-full h-full object-cover" />
            </div>
            <div className="shrink-0">
              <span className="hidden sm:inline text-xl font-extrabold tracking-tight text-slate-800 dark:text-white group-hover:text-sky-800 dark:group-hover:text-sky-300 whitespace-nowrap">
                Ricorda<span className="text-[#557cb3] dark:text-sky-300">Mi</span>
              </span>
              <span className="sm:hidden text-lg font-extrabold tracking-tight text-slate-800 dark:text-white group-hover:text-sky-800 dark:group-hover:text-sky-300 whitespace-nowrap">
                R<span className="text-[#557cb3] dark:text-sky-300">MI</span>
              </span>
            </div>
          </div>

          {/* Center Navigation Pills (Desktop/Tablet) */}
          <nav className="hidden lg:flex items-center space-x-1 bg-slate-100/80 dark:bg-zinc-900/80 backdrop-blur-md p-1 rounded-2xl border border-slate-200/80 dark:border-zinc-800/80 shadow-inner">
            <button
              onClick={() => onSelectView('calendar')}
              className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-sm font-bold transition-all duration-150 cursor-pointer ${
                currentView === 'calendar'
                  ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-sm shadow-indigo-500/30 font-extrabold'
                  : 'text-slate-700 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white hover:bg-white/90 dark:hover:bg-zinc-800'
              }`}
            >
              <CalendarDays className={`w-4 h-4 ${currentView === 'calendar' ? 'text-white' : 'text-indigo-600 dark:text-indigo-400'}`} />
              <span>Agenda</span>
            </button>

            <button
              onClick={() => onSelectView('diary')}
              className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-sm font-bold transition-all duration-150 cursor-pointer ${
                currentView === 'diary'
                  ? 'bg-gradient-to-r from-rose-600 to-pink-500 text-white shadow-sm shadow-rose-500/30 font-extrabold'
                  : 'text-slate-700 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white hover:bg-white/90 dark:hover:bg-zinc-800'
              }`}
            >
              <BookHeart className={`w-4 h-4 ${currentView === 'diary' ? 'text-white' : 'text-rose-600 dark:text-rose-400'}`} />
              <span>Diario</span>
              {diaryCount > 0 && (
                <span className={`px-1.5 py-0.5 rounded-full text-xs font-extrabold ${currentView === 'diary' ? 'bg-white/25 text-white' : 'bg-rose-600 text-white'}`}>
                  {diaryCount}
                </span>
              )}
            </button>

            <button
              onClick={() => onSelectView('tasks')}
              className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-sm font-bold transition-all duration-150 relative cursor-pointer ${
                currentView === 'tasks'
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow-sm shadow-emerald-500/30 font-extrabold'
                  : 'text-slate-700 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white hover:bg-white/90 dark:hover:bg-zinc-800'
              }`}
            >
              <CheckSquare className={`w-4 h-4 ${currentView === 'tasks' ? 'text-white' : 'text-emerald-600 dark:text-emerald-400'}`} />
              <span>Task</span>
              {tasksPendingCount > 0 && (
                <span className={`px-1.5 py-0.5 rounded-full text-xs font-extrabold ${currentView === 'tasks' ? 'bg-white/25 text-white' : 'bg-emerald-600 text-white'}`}>
                  {tasksPendingCount}
                </span>
              )}
            </button>

            <button
              onClick={() => onSelectView('notes')}
              className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-sm font-bold transition-all duration-150 cursor-pointer ${
                currentView === 'notes'
                  ? 'bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 shadow-sm shadow-amber-500/30 font-extrabold'
                  : 'text-slate-700 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white hover:bg-white/90 dark:hover:bg-zinc-800'
              }`}
            >
              <StickyNote className={`w-4 h-4 ${currentView === 'notes' ? 'text-slate-950' : 'text-amber-500'}`} />
              <span>Note</span>
              {notesCount > 0 && (
                <span className={`px-1.5 py-0.5 rounded-full text-xs font-extrabold ${currentView === 'notes' ? 'bg-black/15 text-slate-950' : 'bg-amber-500 text-slate-950'}`}>
                  {notesCount}
                </span>
              )}
            </button>

            <button
              onClick={() => onSelectView('attachments')}
              className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-sm font-bold transition-all duration-150 cursor-pointer ${
                currentView === 'attachments'
                  ? 'bg-gradient-to-r from-violet-600 to-purple-500 text-white shadow-sm shadow-violet-500/30 font-extrabold'
                  : 'text-slate-700 dark:text-zinc-300 hover:text-slate-950 dark:hover:text-white hover:bg-white/90 dark:hover:bg-zinc-800'
              }`}
            >
              <Paperclip className={`w-4 h-4 ${currentView === 'attachments' ? 'text-white' : 'text-violet-600 dark:text-violet-400'}`} />
              <span>Documenti</span>
              {attachmentsCount > 0 && (
                <span className={`px-1.5 py-0.5 rounded-full text-xs font-extrabold ${currentView === 'attachments' ? 'bg-white/25 text-white' : 'bg-violet-600 text-white'}`}>
                  {attachmentsCount}
                </span>
              )}
            </button>
          </nav>

          {/* Right Action buttons */}
          <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0">
            {/* Gemini AI Assistant Button (Any.do Style) */}
            {onOpenGemini && (
              <button
                type="button"
                onClick={onOpenGemini}
                className="flex items-center space-x-1.5 px-2.5 sm:px-3 py-2 rounded-2xl border border-indigo-200 dark:border-indigo-700 bg-gradient-to-r from-indigo-50 to-violet-50 dark:from-indigo-950/60 dark:to-violet-950/60 hover:from-indigo-100 hover:to-violet-100 text-indigo-900 dark:text-indigo-100 text-xs sm:text-sm font-extrabold transition cursor-pointer shadow-2xs"
                title="Assistente Gemini AI (Stile Any.do)"
                aria-label="Assistente Gemini AI"
              >
                <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-300 shrink-0" />
                <span className="hidden md:inline">Gemini AI</span>
              </button>
            )}

            {/* Barra di ricerca veloce sempre visibile */}
            {onOpenSearch && (
              <button
                type="button"
                onClick={() => onOpenSearch('')}
                className="flex items-center space-x-2 px-3 py-2 rounded-2xl border border-sky-200 dark:border-slate-700 bg-[#eff6ff] dark:bg-slate-800 hover:bg-sky-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition cursor-pointer"
                title="Ricerca generale veloce (Ctrl+K)"
                aria-label="Ricerca generale veloce"
              >
                <Search className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <span className="hidden xl:inline text-sm font-semibold text-slate-500 dark:text-slate-300">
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
                <BellRing className="w-5 h-5" />
                {tomorrowDeadlinesCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-amber-500 text-white text-xs font-extrabold flex items-center justify-center shadow-xs">
                    {tomorrowDeadlinesCount}
                  </span>
                )}
              </button>
            )}

            {/* Dark Mode Switcher */}
            <button
              type="button"
              onClick={onToggleDark}
              className="p-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition cursor-pointer"
              title={isDark ? 'Passa al tema Chiaro Pastello' : 'Passa al tema Scuro'}
              aria-label="Cambia tema scuro/chiaro"
            >
              {isDark ? (
                <Sun className="w-5 h-5 text-amber-300" />
              ) : (
                <Moon className="w-5 h-5 text-indigo-500" />
              )}
            </button>

            {/* Install PWA Button if available */}
            {canInstallPwa && (
              <button
                onClick={onInstallPwa}
                className="hidden sm:flex items-center space-x-1.5 px-3.5 py-2 rounded-2xl bg-[#e3f5ec] dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 text-sm font-bold hover:bg-emerald-100 transition cursor-pointer"
                title="Installa RicordaMi sul dispositivo"
              >
                <Download className="w-4 h-4" />
                <span>Installa</span>
              </button>
            )}

            {/* Manual Sync Button */}
            {onSync && (
              <button
                type="button"
                onClick={onSync}
                disabled={isSyncing}
                className={`p-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-sky-700 dark:text-sky-300 transition cursor-pointer ${
                  isSyncing ? 'opacity-60 cursor-not-allowed' : ''
                }`}
                title="Sincronizza adesso con il tuo Google Calendar e Drive"
                aria-label="Sincronizza"
              >
                <RefreshCw className={`w-5 h-5 ${isSyncing ? 'animate-spin' : ''}`} />
              </button>
            )}

            {/* Google Sync Status Pill */}
            <button
              onClick={onOpenGoogleSettings}
              className={`flex items-center space-x-2 px-3 sm:px-4 py-2 rounded-2xl border text-xs sm:text-sm font-bold transition cursor-pointer ${
                googleStatus.isGoogleConfigured
                  ? 'bg-[#e3f5ec] text-emerald-950 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800'
                  : 'bg-[#e6f1fe] text-sky-950 border-sky-200 hover:bg-sky-100 dark:bg-sky-950/50 dark:text-sky-200 dark:border-sky-800'
              }`}
              title="Gestisci il collegamento al tuo account Google"
            >
              {googleStatus.isGoogleConfigured ? (
                <>
                  <Cloud className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="hidden sm:inline max-w-[150px] truncate">
                    {connectedAccountLabel}
                  </span>
                  <span className="sm:hidden">Google</span>
                </>
              ) : (
                <>
                  <CloudOff className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span className="hidden sm:inline">Collega Google</span>
                  <span className="sm:hidden">Google</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Bottom Navigation Bar */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white dark:bg-black border-t border-slate-200 dark:border-zinc-800 safe-bottom safe-x shadow-lg">
        <div className="grid grid-cols-5 py-1.5 px-1 gap-1">
          <button
            onClick={() => onSelectView('calendar')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-[11px] font-bold transition ${
              currentView === 'calendar'
                ? 'bg-indigo-600 text-white font-extrabold'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
            }`}
          >
            <CalendarDays className="w-5 h-5 mb-0.5" />
            <span>Agenda</span>
          </button>

          <button
            onClick={() => onSelectView('diary')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-[11px] font-bold transition ${
              currentView === 'diary'
                ? 'bg-rose-600 text-white font-extrabold'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
            }`}
          >
            <BookHeart className="w-5 h-5 mb-0.5" />
            <span>Diario</span>
          </button>

          <button
            onClick={() => onSelectView('tasks')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-[11px] font-bold transition relative ${
              currentView === 'tasks'
                ? 'bg-emerald-600 text-white font-extrabold'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
            }`}
          >
            <div className="relative">
              <CheckSquare className="w-5 h-5 mb-0.5" />
              {tasksPendingCount > 0 && (
                <span className="absolute -top-1 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-emerald-500 text-white text-[10px] flex items-center justify-center font-bold">
                  {tasksPendingCount}
                </span>
              )}
            </div>
            <span>Task</span>
          </button>

          <button
            onClick={() => onSelectView('notes')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-[11px] font-bold transition ${
              currentView === 'notes'
                ? 'bg-amber-500 text-slate-950 font-extrabold'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
            }`}
          >
            <StickyNote className="w-5 h-5 mb-0.5" />
            <span>Note</span>
          </button>

          <button
            onClick={() => onSelectView('attachments')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-lg text-[11px] font-bold transition ${
              currentView === 'attachments'
                ? 'bg-violet-600 text-white font-extrabold'
                : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900'
            }`}
          >
            <Paperclip className="w-5 h-5 mb-0.5" />
            <span>Documenti</span>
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
