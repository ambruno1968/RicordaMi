import React, { useState, useEffect } from 'react'
import {
  X,
  BookOpen,
  Info,
  History,
  Calendar,
  CheckSquare,
  Tag,
  Paperclip,
  Smartphone,
  ShieldCheck,
  Sparkles,
  QrCode,
  Download,
  ExternalLink,
  Copy,
  Check,
  ZoomIn,
  SlidersHorizontal,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import appLogo from '../assets/logo-icon.png'
import { APP_VERSION, APP_CREDITS, APP_STORYLOG } from '../config/version.ts'
import { categoryService, COLOR_PALETTE, type AppCategoryItem } from '../services/categoryService.ts'

export type AboutTabType = 'wiki' | 'storylog' | 'gestione' | 'credits'

interface AboutWikiModalProps {
  isOpen: boolean
  onClose: () => void
  initialTab?: AboutTabType
  categoryUsageCounts?: Record<string, number>
  onAlignCategories?: () => { added: AppCategoryItem[]; removed: AppCategoryItem[] }
  onOpenCategoryManager?: () => void
}

export const AboutWikiModal: React.FC<AboutWikiModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'wiki',
  categoryUsageCounts = {},
  onAlignCategories,
  onOpenCategoryManager,
}) => {
  const [activeTab, setActiveTab] = useState<AboutTabType>(initialTab)
  const [copiedUrl, setCopiedUrl] = useState(false)
  const [zoomQr, setZoomQr] = useState(false)
  const [managedCats, setManagedCats] = useState<AppCategoryItem[]>(categoryService.getCategories())
  const [alignFeedback, setAlignFeedback] = useState<string | null>(null)

  useEffect(() => {
    return categoryService.subscribe(setManagedCats)
  }, [])

  const pwaPublicUrl = 'https://ambruno1968.github.io/RicordaMi/'

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab)
    }
  }, [isOpen, initialTab])

  if (!isOpen) return null

  const baseUrl = import.meta.env.BASE_URL || './'
  const qrBrandImg = `${baseUrl}qrcode-brand.png`
  const qrFlyerImg = `${baseUrl}qrcode-flyer.png`

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-3 sm:p-5 bg-slate-900/45 backdrop-blur-sm animate-in fade-in duration-200 safe-top safe-bottom">
      <div className="relative w-full max-w-2xl bg-[#fcfbf9] dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200/90 dark:border-slate-800 flex flex-col max-h-[90dvh] overflow-hidden">
        {/* Header Pastello */}
        <div className="relative pt-6 pb-4 px-6 border-b border-slate-200/80 dark:border-slate-800 text-center bg-gradient-to-b from-[#e6f2fe]/80 to-transparent dark:from-slate-800/60">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2.5 rounded-2xl text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-white/80 dark:hover:bg-slate-800 transition cursor-pointer"
            title="Chiudi"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Logo ingrandito */}
          <div className="relative inline-block my-2">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl overflow-hidden shadow-lg ring-4 ring-sky-200/80 dark:ring-slate-700 bg-white dark:bg-slate-800 mx-auto transition-transform hover:scale-105 duration-300">
              <img
                src={appLogo}
                alt="RicordaMi Logo"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="absolute -bottom-2 -right-2 bg-[#fff0c2] border border-amber-300 text-amber-800 p-1.5 rounded-xl shadow-xs">
              <Sparkles className="w-4 h-4 text-amber-600" />
            </div>
          </div>

          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-2">
            RicordaMi
          </h2>

          <div className="inline-flex items-center space-x-1.5 mt-2 px-3.5 py-1 rounded-full bg-[#e3effd] dark:bg-sky-900/50 text-sky-950 dark:text-sky-200 text-xs sm:text-sm font-extrabold border border-sky-200 dark:border-sky-800">
            <span>Versione {APP_VERSION}</span>
          </div>

          {/* Tab switch */}
          <div className="flex flex-wrap items-center justify-center gap-2 mt-5">
            <button
              onClick={() => setActiveTab('wiki')}
              className={`flex items-center space-x-2 px-4 py-2 rounded-2xl text-sm font-bold transition cursor-pointer ${
                activeTab === 'wiki'
                  ? 'bg-[#d6e7fd] dark:bg-sky-800 text-sky-950 dark:text-white border border-sky-300 dark:border-sky-600 font-extrabold shadow-2xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Guida Rapida</span>
            </button>

            <button
              onClick={() => setActiveTab('storylog')}
              className={`flex items-center space-x-2 px-4 py-2 rounded-2xl text-sm font-bold transition cursor-pointer ${
                activeTab === 'storylog'
                  ? 'bg-[#d6e7fd] dark:bg-sky-800 text-sky-950 dark:text-white border border-sky-300 dark:border-sky-600 font-extrabold shadow-2xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70'
              }`}
            >
              <History className="w-4 h-4" />
              <span>Novità &amp; Versioni</span>
            </button>

            <button
              onClick={() => setActiveTab('gestione')}
              className={`flex items-center space-x-2 px-4 py-2 rounded-2xl text-sm font-bold transition cursor-pointer ${
                activeTab === 'gestione'
                  ? 'bg-[#d6e7fd] dark:bg-sky-800 text-sky-950 dark:text-white border border-sky-300 dark:border-sky-600 font-extrabold shadow-2xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Gestione</span>
            </button>

            <button
              onClick={() => setActiveTab('credits')}
              className={`flex items-center space-x-2 px-4 py-2 rounded-2xl text-sm font-bold transition cursor-pointer ${
                activeTab === 'credits'
                  ? 'bg-[#d6e7fd] dark:bg-sky-800 text-sky-950 dark:text-white border border-sky-300 dark:border-sky-600 font-extrabold shadow-2xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70'
              }`}
            >
              <Info className="w-4 h-4" />
              <span>Crediti &amp; QR</span>
            </button>
          </div>
        </div>

        {/* Tab 1: Guida Rapida */}
        {activeTab === 'wiki' && (
          <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1 text-slate-800 dark:text-slate-200 text-sm sm:text-base">
            <div className="p-4 sm:p-5 rounded-2xl bg-[#eef3fe] dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-900/50 space-y-2">
              <div className="flex items-center space-x-2 font-extrabold text-indigo-950 dark:text-indigo-200 text-base sm:text-lg">
                <Calendar className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span>1. Agenda &amp; Calendario</span>
              </div>
              <ul className="list-disc list-inside space-y-1.5 text-slate-700 dark:text-slate-300 text-sm leading-relaxed">
                <li>
                  <strong>Viste chiare e leggibili:</strong> naviga tra <em>Giorno</em>, <em>Mese</em>, <em>Settimana</em> e <em>Agenda Cronologica</em>.
                </li>
                <li>
                  <strong>Condivisione rapida:</strong> condividi un singolo evento, la giornata o una selezione multipla su WhatsApp o come card illustrata PNG.
                </li>
                <li>
                  <strong>Il tuo Google Calendar:</strong> collegando il tuo account Google personale sincronizzi automaticamente i tuoi impegni.
                </li>
              </ul>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-[#e8f8ef] dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900/50 space-y-2">
              <div className="flex items-center space-x-2 font-extrabold text-emerald-950 dark:text-emerald-200 text-base sm:text-lg">
                <CheckSquare className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>2. Cose da Fare (To-Do &amp; Checklist)</span>
              </div>
              <ul className="list-disc list-inside space-y-1.5 text-slate-700 dark:text-slate-300 text-sm leading-relaxed">
                <li>
                  <strong>Priorità &amp; Scadenze:</strong> organizza le attività con colori pastello chiari e sotto-attività spuntabili.
                </li>
                <li>
                  <strong>Conversione 1-Click:</strong> trasforma qualsiasi attività con scadenza in un appuntamento del calendario.
                </li>
              </ul>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-[#fff8df] dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/50 space-y-2">
              <div className="flex items-center space-x-2 font-extrabold text-amber-950 dark:text-amber-200 text-base sm:text-lg">
                <Tag className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>3. Note Post-it Pastello</span>
              </div>
              <ul className="list-disc list-inside space-y-1.5 text-slate-700 dark:text-slate-300 text-sm leading-relaxed">
                <li>
                  <strong>Bacheca Post-it:</strong> crea appunti veloci in 6 tonalità pastello ad alta leggibilità e fissali in alto con la puntina.
                </li>
              </ul>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-[#f3ecfe] dark:bg-purple-950/30 border border-purple-200/80 dark:border-purple-900/50 space-y-2">
              <div className="flex items-center space-x-2 font-extrabold text-purple-950 dark:text-purple-200 text-base sm:text-lg">
                <Paperclip className="w-5 h-5 text-purple-600 dark:text-purple-400 shrink-0" />
                <span>4. Allegati &amp; Note Vocali</span>
              </div>
              <ul className="list-disc list-inside space-y-1.5 text-slate-700 dark:text-slate-300 text-sm leading-relaxed">
                <li>
                  <strong>Archivio personale:</strong> allega PDF, foto, documenti e note vocali con anteprima integrata e sincronizzazione sul tuo Google Drive.
                </li>
              </ul>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-[#e7f4fe] dark:bg-sky-950/30 border border-sky-200/80 dark:border-sky-900/50 space-y-2">
              <div className="flex items-center space-x-2 font-extrabold text-sky-950 dark:text-sky-200 text-base sm:text-lg">
                <Smartphone className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
                <span>5. App Installabile (PWA Offline-First)</span>
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                RicordaMi funziona subito anche senza connessione internet e può essere installata su Android, iPhone, iPad e PC.
              </p>
            </div>
          </div>
        )}

        {/* Tab 2: Storylog */}
        {activeTab === 'storylog' && (
          <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1">
            {APP_STORYLOG.map((entry, idx) => (
              <div
                key={entry.version}
                className={`p-4 sm:p-5 rounded-2xl border space-y-2 transition ${
                  idx === 0
                    ? 'bg-[#eaf3fe] dark:bg-sky-950/35 border-sky-200 dark:border-sky-800/80'
                    : 'bg-white dark:bg-slate-800/50 border-slate-200/80 dark:border-slate-700/70'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center space-x-2.5">
                    <span
                      className={`px-3 py-0.5 rounded-lg text-xs sm:text-sm font-extrabold ${
                        idx === 0
                          ? 'bg-sky-200 text-sky-950 dark:bg-sky-700 dark:text-white'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      v{entry.version}
                    </span>
                    <span className="font-extrabold text-slate-900 dark:text-white text-sm sm:text-base">
                      {entry.title}
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    {idx === 0 && (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 text-xs font-extrabold uppercase">
                        Attuale
                      </span>
                    )}
                    <span className="text-xs font-bold text-slate-500">{entry.date}</span>
                  </div>
                </div>
                <ul className="list-disc list-inside space-y-1.5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed pt-1">
                  {entry.changes.map((change, cIdx) => (
                    <li key={cIdx}>{change}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {/* Tab 3: Gestione Categorie & Strumenti */}
        {activeTab === 'gestione' && (
          <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1 text-slate-800 dark:text-slate-200">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-3 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center space-x-2">
                    <Tag className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                    <span>Gestione Categorie ({managedCats.length})</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Importa automaticamente le categorie presenti nei calendari ed elimina quelle inutilizzate.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {onAlignCategories && (
                    <button
                      type="button"
                      onClick={() => {
                        const res = onAlignCategories()
                        setAlignFeedback(
                          `Verifica completata: ${res.added.length} importate, ${res.removed.length} inutilizzate azzerate.`
                        )
                        setTimeout(() => setAlignFeedback(null), 5000)
                      }}
                      className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Verifica &amp; Azzera Inutilizzate</span>
                    </button>
                  )}

                  {onOpenCategoryManager && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose()
                        onOpenCategoryManager()
                      }}
                      className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-white text-xs font-bold transition cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>Modifica / Aggiungi</span>
                    </button>
                  )}
                </div>
              </div>

              {alignFeedback && (
                <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-200">
                  {alignFeedback}
                </div>
              )}

              {managedCats.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  Nessuna categoria attiva. Usa &ldquo;Verifica &amp; Azzera Inutilizzate&rdquo; o &ldquo;Modifica / Aggiungi&rdquo;.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                  {managedCats.map((cat) => {
                    const conf = COLOR_PALETTE[cat.color] || COLOR_PALETTE.teal
                    const usage =
                      (categoryUsageCounts[cat.id.toLowerCase()] || 0) +
                      (cat.label.toLowerCase() !== cat.id.toLowerCase()
                        ? categoryUsageCounts[cat.label.toLowerCase()] || 0
                        : 0)
                    return (
                      <div
                        key={cat.id}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700"
                      >
                        <div className="flex items-center space-x-2 min-w-0">
                          <span className={`w-3 h-3 rounded-full shrink-0 ${conf.dot}`} />
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                            {cat.label}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 shrink-0">
                            ({usage} {usage === 1 ? 'uso' : 'usi'})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => categoryService.deleteCategory(cat.id)}
                          className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition cursor-pointer"
                          title="Elimina categoria"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                    Manutenzione App (PWA)
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Se su telefono non vedi subito l&apos;ultima versione, forza il ricaricamento del Service Worker e della cache.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      if ('serviceWorker' in navigator) {
                        const regs = await navigator.serviceWorker.getRegistrations()
                        for (const r of regs) {
                          await r.unregister()
                        }
                      }
                      if ('caches' in window) {
                        const keys = await caches.keys()
                        await Promise.all(keys.map((k) => caches.delete(k)))
                      }
                    } catch {}
                    window.location.reload()
                  }}
                  className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs font-bold transition cursor-pointer shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Forza Aggiornamento App</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: Crediti & QR */}
        {activeTab === 'credits' && (
          <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1 text-slate-700 dark:text-slate-300 text-sm">
            {/* Box QR Code nei crediti */}
            <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-[#e7f3fe] to-[#e6f7ef] dark:from-slate-800 dark:to-slate-800/80 border border-sky-200 dark:border-slate-700 flex flex-col sm:flex-row items-center gap-5">
              <button
                type="button"
                onClick={() => setZoomQr(true)}
                className="group relative w-40 h-40 sm:w-44 sm:h-44 p-2.5 bg-white rounded-2xl shadow-sm ring-2 ring-sky-200 shrink-0 cursor-pointer hover:ring-sky-400 transition"
                title="Clicca per ingrandire il QR Code a tutto schermo"
              >
                <img
                  src={qrBrandImg}
                  alt="QR Code RicordaMi PWA"
                  className="w-full h-full object-contain rounded-lg"
                />
                <span className="absolute bottom-2 right-2 p-1.5 rounded-lg bg-slate-900/75 text-white opacity-0 group-hover:opacity-100 transition">
                  <ZoomIn className="w-4 h-4" />
                </span>
              </button>
              <div className="flex-1 text-center sm:text-left space-y-2.5 min-w-0">
                <div className="flex items-center justify-center sm:justify-start space-x-2 font-extrabold text-slate-900 dark:text-white text-base sm:text-lg">
                  <QrCode className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span>Scansiona per installare RicordaMi</span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  Inquadra il QR code (o cliccalo per ingrandirlo) per aprire e installare la PWA su smartphone o tablet:
                </p>
                <div className="flex items-center justify-center sm:justify-start gap-2 bg-white/90 dark:bg-slate-900 px-3 py-2 rounded-xl border border-sky-200 dark:border-slate-700">
                  <a
                    href={pwaPublicUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs sm:text-sm font-bold text-sky-800 dark:text-sky-300 hover:underline truncate"
                  >
                    {pwaPublicUrl}
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(pwaPublicUrl)
                      setCopiedUrl(true)
                      setTimeout(() => setCopiedUrl(false), 2000)
                    }}
                    className="p-1.5 rounded-lg bg-sky-100 hover:bg-sky-200 dark:bg-slate-800 text-sky-900 dark:text-sky-200 transition shrink-0 cursor-pointer"
                    title="Copia indirizzo PWA"
                  >
                    {copiedUrl ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                  <a
                    href={qrBrandImg}
                    download="qrcode-ricordami.png"
                    className="px-3.5 py-1.5 rounded-xl bg-sky-200 hover:bg-sky-300 dark:bg-sky-700 text-sky-950 dark:text-white border border-sky-300 dark:border-sky-600 text-xs sm:text-sm font-extrabold transition flex items-center space-x-1.5"
                  >
                    <Download className="w-4 h-4" />
                    <span>Scarica QR (PNG)</span>
                  </a>
                  <a
                    href={qrFlyerImg}
                    download="locandina-ricordami.png"
                    className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-100 text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-bold transition border border-slate-300 dark:border-slate-700 flex items-center space-x-1.5"
                  >
                    <Download className="w-4 h-4 text-amber-500" />
                    <span>Locandina Stampa</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Dettagli Software & Sviluppatore */}
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3.5">
              <h3 className="font-extrabold text-slate-900 dark:text-white text-base sm:text-lg flex items-center space-x-2">
                <ShieldCheck className="w-5 h-5 text-sky-600" />
                <span>Informazioni Software &amp; Crediti</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="sm:col-span-2 p-3 rounded-xl bg-[#eef6ff] dark:bg-slate-800 border border-sky-200/80 dark:border-slate-700">
                  <span className="text-sky-800 dark:text-sky-300 block font-bold uppercase text-xs">
                    Sviluppato da
                  </span>
                  <span className="font-extrabold text-slate-900 dark:text-white text-base">
                    {APP_CREDITS.developedBy}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block font-bold uppercase text-xs">Applicazione</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{APP_CREDITS.appName}</span>
                </div>
                <div>
                  <span className="text-slate-500 block font-bold uppercase text-xs">Versione SemVer</span>
                  <span className="font-bold text-sky-700 dark:text-sky-300">v{APP_CREDITS.version}</span>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {APP_CREDITS.description}
                </p>
              </div>

              {APP_CREDITS.repositoryUrl && (
                <div className="flex items-center space-x-2 text-sm text-slate-700 dark:text-slate-300 pt-1">
                  <ExternalLink className="w-4 h-4 text-sky-600 shrink-0" />
                  <span>Repository GitHub: </span>
                  <a
                    href={APP_CREDITS.repositoryUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sky-700 dark:text-sky-300 hover:underline font-bold break-all"
                  >
                    {APP_CREDITS.repositoryUrl}
                  </a>
                </div>
              )}
            </div>

            <p className="text-center text-xs text-slate-500 pt-1 font-medium">
              {APP_CREDITS.copyright}
            </p>
          </div>
        )}

        {/* Footer con pulsante Chiudi */}
        <div className="p-4 border-t border-slate-200/80 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-900/60 flex items-center justify-between shrink-0">
          <span className="text-xs sm:text-sm text-slate-500 font-semibold">RicordaMi {APP_VERSION}</span>
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-[#d6e7fd] hover:bg-[#c3dbfb] dark:bg-sky-700 dark:hover:bg-sky-600 text-sky-950 dark:text-white border border-sky-300 dark:border-sky-600 text-sm font-extrabold transition cursor-pointer"
          >
            Chiudi
          </button>
        </div>
      </div>

      {/* Overlay Zoom QR Code a schermo intero per scansione immediata */}
      {zoomQr && (
        <div
          className="fixed inset-0 z-[140] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-150"
          onClick={() => setZoomQr(false)}
        >
          <div
            className="bg-white rounded-3xl p-6 max-w-sm w-full text-center space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h4 className="text-lg font-extrabold text-slate-900">Scansiona QR Code RicordaMi</h4>
            <img
              src={qrBrandImg}
              alt="QR Code RicordaMi Ingrandito"
              className="w-72 h-72 mx-auto object-contain"
            />
            <p className="text-xs font-mono text-slate-600 break-all">{pwaPublicUrl}</p>
            <button
              type="button"
              onClick={() => setZoomQr(false)}
              className="w-full py-2.5 rounded-xl bg-sky-200 hover:bg-sky-300 text-sky-950 font-extrabold text-sm cursor-pointer"
            >
              Chiudi Anteprima QR
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
