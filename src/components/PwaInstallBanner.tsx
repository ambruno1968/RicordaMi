import React, { useState, useEffect } from 'react'
import { Download, X } from 'lucide-react'

interface PwaInstallBannerProps {
  canInstall: boolean
  onInstall: () => void
}

export const PwaInstallBanner: React.FC<PwaInstallBannerProps> = ({ canInstall, onInstall }) => {
  const [isIos, setIsIos] = useState(false)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    const isIosDevice =
      /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone

    if (isIosDevice && !isStandalone) {
      setIsIos(true)
    }
  }, [])

  if (dismissed || (!canInstall && !isIos)) return null

  return (
    <div className="bg-gradient-to-r from-[#e3f0fd] via-[#ebe9fe] to-[#dff5ec] dark:from-slate-800 dark:to-slate-900 text-slate-800 dark:text-slate-100 border-b border-sky-200/80 dark:border-slate-700 px-4 py-3.5 relative z-30 shadow-xs">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-sm">
        <div className="flex items-center space-x-3.5 text-center sm:text-left">
          <div className="w-10 h-10 rounded-2xl bg-white/85 dark:bg-slate-700 border border-sky-200 dark:border-slate-600 flex items-center justify-center shrink-0">
            <Download className="w-5 h-5 text-sky-700 dark:text-sky-300" />
          </div>
          <div>
            <p className="font-extrabold text-base text-slate-900 dark:text-white">
              Installa RicordaMi come App (PWA)
            </p>
            <p className="text-slate-700 dark:text-slate-300 text-sm">
              {isIos
                ? 'Tocca l\'icona Condividi in basso e seleziona "Aggiungi a schermata Home" per usarla come app.'
                : 'Installa l\'applicazione sul tuo telefono o computer per usarla anche offline e a schermo intero.'}
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 shrink-0">
          {canInstall && (
            <button
              onClick={onInstall}
              className="px-4 py-2.5 bg-sky-200 hover:bg-sky-300 dark:bg-sky-700 dark:hover:bg-sky-600 text-sky-950 dark:text-white border border-sky-300 dark:border-sky-600 font-extrabold rounded-2xl text-sm transition cursor-pointer"
            >
              Installa Ora
            </button>
          )}

          <button
            onClick={() => setDismissed(true)}
            className="p-2 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white rounded-xl transition cursor-pointer"
            title="Chiudi"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  )
}
