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
      <header className="shrink-0 z-40 bg-[#fcfbf9]/98 dark:bg-slate-900/98 backdrop-blur-xl border-b border-slate-200/90 dark:border-slate-800 shadow-xs transition-colors duration-200 safe-top safe-x">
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
            <div className="min-w-0">
              <span className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-800 dark:text-white group-hover:text-sky-800 dark:group-hover:text-sky-300 truncate block">
                Ricorda<span className="text-[#557cb3] dark:text-sky-300">Mi</span>
              </span>
            </div>
          </div>

          {/* Center Navigation Pills (Desktop/Tablet) */}
          <nav className="hidden lg:flex items-center space-x-1 bg-slate-100/80 dark:bg-slate-800/90 p-1 rounded-2xl border border-slate-200/80 dark:border-slate-700/70">
            <button
              onClick={() => onSelectView('calendar')}
              className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                currentView === 'calendar'
                  ? 'bg-[#e3effd] dark:bg-indigo-950/80 text-indigo-950 dark:text-indigo-200 border border-indigo-200/80 dark:border-indigo-700 shadow-2xs font-extrabold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-700/50'
              }`}
            >
              <CalendarDays className="w-4 h-4 text-indigo-500" />
              <span>Agenda</span>
            </button>

            <button
              onClick={() => onSelectView('diary')}
              className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                currentView === 'diary'
                  ? 'bg-[#fdecf3] dark:bg-rose-950/80 text-rose-950 dark:text-rose-200 border border-rose-200/80 dark:border-rose-700 shadow-2xs font-extrabold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-700/50'
              }`}
            >
              <BookHeart className="w-4 h-4 text-rose-500" />
              <span>Diario</span>
              {diaryCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-rose-200/80 dark:bg-rose-900/60 text-rose-950 dark:text-rose-200 text-xs font-extrabold">
                  {diaryCount}
                </span>
              )}
            </button>

            <button
              onClick={() => onSelectView('tasks')}
              className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-sm font-bold transition relative cursor-pointer ${
                currentView === 'tasks'
                  ? 'bg-[#e2f5eb] dark:bg-emerald-950/80 text-emerald-950 dark:text-emerald-200 border border-emerald-200/80 dark:border-emerald-700 shadow-2xs font-extrabold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-700/50'
              }`}
            >
              <CheckSquare className="w-4 h-4 text-emerald-600" />
              <span>Task</span>
              {tasksPendingCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-emerald-200/90 dark:bg-emerald-800 text-emerald-950 dark:text-emerald-100 text-xs font-extrabold">
                  {tasksPendingCount}
                </span>
              )}
            </button>

            <button
              onClick={() => onSelectView('notes')}
              className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                currentView === 'notes'
                  ? 'bg-[#fff3d6] dark:bg-amber-950/80 text-amber-950 dark:text-amber-200 border border-amber-200/80 dark:border-amber-700 shadow-2xs font-extrabold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-700/50'
              }`}
            >
              <StickyNote className="w-4 h-4 text-amber-500" />
              <span>Note</span>
              {notesCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-200/80 dark:bg-amber-900/60 text-amber-950 dark:text-amber-200 text-xs font-extrabold">
                  {notesCount}
                </span>
              )}
            </button>

            <button
              onClick={() => onSelectView('attachments')}
              className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                currentView === 'attachments'
                  ? 'bg-[#f0e8fd] dark:bg-purple-950/80 text-purple-950 dark:text-purple-200 border border-purple-200/80 dark:border-purple-700 shadow-2xs font-extrabold'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-slate-700/50'
              }`}
            >
              <Paperclip className="w-4 h-4 text-purple-500" />
              <span>Documenti</span>
              {attachmentsCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-purple-200/80 dark:bg-purple-900/60 text-purple-950 dark:text-purple-200 text-xs font-extrabold">
                  {attachmentsCount}
                </span>
              )}
            </button>
          </nav>

          {/* Right Action buttons */}
          <div className="flex items-center space-x-1.5 sm:space-x-2 shrink-0">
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
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#fcfbf9]/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-slate-200 dark:border-slate-800 safe-bottom safe-x shadow-lg">
        <div className="grid grid-cols-5 py-2 px-1 gap-1">
          <button
            onClick={() => onSelectView('calendar')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-bold transition ${
              currentView === 'calendar'
                ? 'bg-[#e3effd] dark:bg-indigo-950/70 text-indigo-950 dark:text-indigo-200 font-extrabold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
            }`}
          >
            <CalendarDays className="w-5 h-5 mb-0.5" />
            <span>Agenda</span>
          </button>

          <button
            onClick={() => onSelectView('diary')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-bold transition ${
              currentView === 'diary'
                ? 'bg-[#fdecf3] dark:bg-rose-950/70 text-rose-950 dark:text-rose-200 font-extrabold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
            }`}
          >
            <BookHeart className="w-5 h-5 mb-0.5" />
            <span>Diario</span>
          </button>

          <button
            onClick={() => onSelectView('tasks')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-bold transition relative ${
              currentView === 'tasks'
                ? 'bg-[#e2f5eb] dark:bg-emerald-950/70 text-emerald-950 dark:text-emerald-200 font-extrabold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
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
            className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-bold transition ${
              currentView === 'notes'
                ? 'bg-[#fff3d6] dark:bg-amber-950/70 text-amber-950 dark:text-amber-200 font-extrabold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
            }`}
          >
            <StickyNote className="w-5 h-5 mb-0.5" />
            <span>Note</span>
          </button>

          <button
            onClick={() => onSelectView('attachments')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[11px] font-bold transition ${
              currentView === 'attachments'
                ? 'bg-[#f0e8fd] dark:bg-purple-950/70 text-purple-950 dark:text-purple-200 font-extrabold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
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
