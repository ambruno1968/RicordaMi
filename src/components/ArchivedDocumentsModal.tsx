import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Archive,
  ArchiveRestore,
  ExternalLink,
  File,
  FileText,
  Image as ImageIcon,
  Loader2,
  Music,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import type { UploadedAttachment } from '../types/attachment.ts'
import { formatDocId } from '../types/attachment.ts'
import { api } from '../services/api.ts'
import { formatDateSafe } from '../utils/date.ts'
import { formatFileSize, getFileTypeCategory } from '../utils/file.ts'

interface ArchivedDocumentsModalProps {
  isOpen: boolean
  isGoogleDriveConfigured: boolean
  onClose: () => void
  onPreviewAttachment: (att: UploadedAttachment) => void
  onRestoreAttachment: (att: UploadedAttachment) => Promise<void>
  onDeleteAttachment: (id: string) => void
}

export const ArchivedDocumentsModal: React.FC<ArchivedDocumentsModalProps> = ({
  isOpen,
  isGoogleDriveConfigured,
  onClose,
  onPreviewAttachment,
  onRestoreAttachment,
  onDeleteAttachment,
}) => {
  const [items, setItems] = useState<UploadedAttachment[]>([])
  const [loading, setLoading] = useState(false)
  const [hasLoaded, setHasLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [restoringId, setRestoringId] = useState<string | null>(null)

  const loadArchived = useCallback(async () => {
    if (!isGoogleDriveConfigured) return
    setLoading(true)
    setError(null)
    try {
      const archived = await api.listArchivedAttachments()
      setItems(archived)
    } catch {
      setError('Impossibile leggere Archivio_Storico da Google Drive. Verifica la connessione.')
    } finally {
      setHasLoaded(true)
      setLoading(false)
    }
  }, [isGoogleDriveConfigured])

  useEffect(() => {
    if (!isOpen || !isGoogleDriveConfigured) return
    let active = true
    api
      .listArchivedAttachments()
      .then((archived) => {
        if (!active) return
        setItems(archived)
        setError(null)
        setHasLoaded(true)
      })
      .catch(() => {
        if (!active) return
        setError('Impossibile leggere Archivio_Storico da Google Drive. Verifica la connessione.')
        setHasLoaded(true)
      })
    return () => {
      active = false
    }
  }, [isOpen, isGoogleDriveConfigured])

  const isFetching = loading || (isOpen && isGoogleDriveConfigured && !hasLoaded && !error)

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return items
    return items.filter((att) => {
      const formattedId = formatDocId(att.docNumber, att.date || att.createdTime).toLowerCase()
      return (
        att.name.toLowerCase().includes(q) ||
        (att.title || '').toLowerCase().includes(q) ||
        (att.note || '').toLowerCase().includes(q) ||
        (att.docType || '').toLowerCase().includes(q) ||
        formattedId.includes(q)
      )
    })
  }, [items, searchQuery])

  if (!isOpen) return null

  async function handleRestore(att: UploadedAttachment) {
    setRestoringId(att.id)
    try {
      await onRestoreAttachment(att)
      setItems((prev) => prev.filter((item) => item.id !== att.id))
    } finally {
      setRestoringId(null)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/70 backdrop-blur-xs safe-top safe-bottom"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[88dvh] bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 sm:px-6 sm:py-4 bg-amber-50/90 dark:bg-slate-800/80 border-b border-amber-200/80 dark:border-slate-700 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 shrink-0">
              <Archive className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
                Archivio Storico ({filtered.length})
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                Salvati in <span className="font-mono font-semibold">Archivio_Storico</span> • Caricati solo su richiesta
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isGoogleDriveConfigured && (
              <button
                type="button"
                onClick={loadArchived}
                disabled={isFetching}
                className="p-2 rounded-xl bg-white dark:bg-slate-700 hover:bg-amber-100/70 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-200 border border-slate-200 dark:border-slate-600 transition cursor-pointer disabled:opacity-50"
                title="Ricarica archivio"
              >
                <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
              title="Chiudi"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Ricerca */}
        {isGoogleDriveConfigured && (
          <div className="px-4 py-2.5 sm:px-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 shrink-0">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cerca nell'archivio storico (ID, titolo, tipologia...)"
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-200 placeholder-slate-400 outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>
          </div>
        )}

        {/* Contenuto */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5">
          {!isGoogleDriveConfigured ? (
            <div className="text-center py-12 px-4">
              <Archive className="w-10 h-10 text-amber-400 mx-auto mb-2.5" />
              <h3 className="text-sm sm:text-base font-extrabold text-slate-800 dark:text-white">
                Google Drive non collegato
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                L&apos;Archivio Storico usa la cartella dedicata su Google Drive per non appesantire il caricamento all&apos;avvio.
              </p>
            </div>
          ) : isFetching ? (
            <div className="flex flex-col items-center justify-center py-14 gap-2 text-slate-500 dark:text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin text-amber-600" />
              <span className="text-xs sm:text-sm font-semibold">Caricamento archivio storico...</span>
            </div>
          ) : error ? (
            <div className="text-center py-10 px-4">
              <p className="text-sm font-bold text-rose-600 dark:text-rose-400">{error}</p>
              <button
                type="button"
                onClick={loadArchived}
                className="mt-3 px-4 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-extrabold cursor-pointer"
              >
                Riprova
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-14 px-4">
              <Archive className="w-10 h-10 text-slate-300 dark:text-slate-700 mx-auto mb-2.5" />
              <h3 className="text-sm sm:text-base font-extrabold text-slate-700 dark:text-slate-300">
                {searchQuery.trim()
                  ? 'Nessun documento trovato'
                  : 'Archivio storico vuoto'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-sm mx-auto">
                Premi l&apos;icona di archiviazione su un documento nella lista File per spostarlo qui e velocizzare l&apos;avvio dell&apos;app.
              </p>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-slate-200/70 dark:divide-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900">
              {filtered.map((att) => {
                const cat = getFileTypeCategory(att.mimeType, att.name)
                const formattedId = formatDocId(att.docNumber, att.date || att.createdTime)
                const isRestoring = restoringId === att.id
                return (
                  <div
                    key={att.id}
                    onClick={() => onPreviewAttachment(att)}
                    className="flex items-center gap-2.5 px-3 py-2.5 hover:bg-amber-50/60 dark:hover:bg-slate-800/70 transition cursor-pointer"
                  >
                    <div
                      className={`p-1.5 rounded-lg shrink-0 ${
                        cat === 'image'
                          ? 'bg-[#e6edfe] text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                          : cat === 'pdf'
                            ? 'bg-[#fde8ee] text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                            : cat === 'audio'
                              ? 'bg-[#e4f7ee] text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-[#f1e9fe] text-purple-800 dark:bg-purple-950/60 dark:text-purple-300'
                      }`}
                    >
                      {cat === 'image' && <ImageIcon className="w-4 h-4" />}
                      {cat === 'pdf' && <FileText className="w-4 h-4" />}
                      {cat === 'audio' && <Music className="w-4 h-4" />}
                      {cat !== 'image' && cat !== 'pdf' && cat !== 'audio' && (
                        <File className="w-4 h-4" />
                      )}
                    </div>

                    {formattedId && (
                      <span className="inline-flex items-center text-[11px] font-extrabold px-1.5 py-0.5 rounded bg-violet-100 text-violet-900 border border-violet-300 dark:bg-violet-950/70 dark:text-violet-200 dark:border-violet-700 font-mono shrink-0">
                        {formattedId}
                      </span>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                        {att.title || att.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {formatDateSafe(att.date || att.createdTime)} • {formatFileSize(att.size)}
                        {att.docType ? ` • ${att.docType}` : ''}
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={isRestoring}
                        onClick={() => handleRestore(att)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 text-[11px] font-extrabold transition cursor-pointer disabled:opacity-50"
                        title="Ripristina nei File attivi"
                      >
                        {isRestoring ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <ArchiveRestore className="w-3.5 h-3.5" />
                        )}
                        <span className="hidden sm:inline">Ripristina</span>
                      </button>

                      {att.webViewLink && (
                        <a
                          href={att.webViewLink}
                          target="_blank"
                          rel="noreferrer"
                          className="hidden sm:inline-flex p-1.5 text-slate-400 hover:text-purple-700 hover:bg-slate-100 dark:hover:bg-slate-700/80 rounded-lg transition"
                          title="Apri su Google Drive"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Vuoi eliminare definitivamente dall'archivio "${att.title || att.name}"?`)) {
                            onDeleteAttachment(att.id)
                            setItems((prev) => prev.filter((item) => item.id !== att.id))
                          }
                        }}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition cursor-pointer"
                        title="Elimina documento"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
