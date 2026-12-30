import React, { useEffect, useState } from 'react'
import {
  X,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  File,
  Loader2,
  Music,
  Film,
  FileSpreadsheet,
  Pencil,
  StickyNote,
  Check,
  Archive,
  Monitor,
  Calendar,
  Hash,
} from 'lucide-react'
import { localDB } from '../services/db.ts'
import { api } from '../services/api.ts'
import { googleClientSide } from '../services/googleClientSide.ts'
import { categoryService } from '../services/categoryService.ts'
import { CategoryPicker } from './CategoryPicker.tsx'
import { DocumentTypePicker } from './DocumentTypePicker.tsx'
import { formatDocId, getExpiryStatus, type DocumentStorageFormat } from '../types/attachment.ts'
import { formatDateSafe } from '../utils/date.ts'
import {
  formatFileSize,
  getFileTypeCategory,
  isTextFormat,
  dataUrlToBlob,
  blobToDataUrl,
  PREVIEW_MIN_SIZE_BYTES,
} from '../utils/file.ts'

interface AttachmentModalProps {
  attachment: {
    id: string
    name: string
    title?: string
    note?: string
    date?: string
    expiryDate?: string
    expiryPaid?: boolean
    createdTime?: string
    docNumber?: number
    docType?: string
    storageFormat?: DocumentStorageFormat
    previewId?: string
    mimeType: string
    size: number
    url?: string
    webViewLink?: string
    webContentLink?: string
    isLocal?: boolean
    categories?: string[]
  } | null
  onClose: () => void
  onUpdateDetails?: (
    id: string,
    updates: {
      title?: string
      note?: string
      date?: string
      expiryDate?: string
      expiryPaid?: boolean
      docNumber?: number
      docType?: string
      storageFormat?: DocumentStorageFormat
      categories?: string[]
    }
  ) => Promise<void>
}

export const AttachmentModal: React.FC<AttachmentModalProps> = ({
  attachment,
  onClose,
  onUpdateDetails,
}) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null)
  const [textContent, setTextContent] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [isPreviewOnly, setIsPreviewOnly] = useState(false)
  const [downloadingOriginal, setDownloadingOriginal] = useState(false)
  const [isEditingMeta, setIsEditingMeta] = useState(false)
  const [editTitle, setEditTitle] = useState(attachment?.title || '')
  const [editNote, setEditNote] = useState(attachment?.note || '')
  const [editDate, setEditDate] = useState('')
  const [editExpiryDate, setEditExpiryDate] = useState('')
  const [editExpiryPaid, setEditExpiryPaid] = useState(false)
  const [editDocNumber, setEditDocNumber] = useState('')
  const [editDocType, setEditDocType] = useState('')
  const [editStorageFormat, setEditStorageFormat] = useState<DocumentStorageFormat>('digitale')
  const [editCategories, setEditCategories] = useState<string[]>([])
  const [savingMeta, setSavingMeta] = useState(false)

  useEffect(() => {
    if (!attachment) return

    let isMounted = true
    let createdObjectUrl: string | null = null
    setLoading(true)
    setPreviewUrl(null)
    setDownloadUrl(null)
    setTextContent(null)
    setIsPreviewOnly(false)
    setEditTitle(attachment.title || '')
    setEditNote(attachment.note || '')
    setEditDate(attachment.date || attachment.createdTime?.slice(0, 10) || new Date().toISOString().slice(0, 10))
    setEditExpiryDate(attachment.expiryDate || '')
    setEditExpiryPaid(Boolean(attachment.expiryPaid))
    setEditDocNumber(attachment.docNumber ? String(attachment.docNumber) : '')
    setEditDocType(attachment.docType || '')
    setEditStorageFormat(attachment.storageFormat || 'digitale')
    setEditCategories(Array.isArray(attachment.categories) ? attachment.categories : [])
    setIsEditingMeta(false)

    const category = getFileTypeCategory(attachment.mimeType, attachment.name)
    const isText = isTextFormat(attachment.mimeType, attachment.name)
    const isDriveFile =
      !attachment.isLocal &&
      Boolean(attachment.id) &&
      !attachment.id.startsWith('local_')

    async function loadData() {
      let blob: Blob | null = null

      // 1. Per le immagini, prova prima l'anteprima leggera (cache locale o Archivio_Anteprime su Drive)
      if (category === 'image' && attachment?.id) {
        const cachedPreview = await localDB.getCachedFileData(`preview_${attachment.id}`)
        if (cachedPreview?.dataUrl) {
          const previewBlob = dataUrlToBlob(cachedPreview.dataUrl)
          if (previewBlob && isMounted) {
            createdObjectUrl = URL.createObjectURL(previewBlob)
            setPreviewUrl(createdObjectUrl)
            setIsPreviewOnly(isDriveFile)
            if (!isDriveFile) setDownloadUrl(createdObjectUrl)
            setLoading(false)
            return
          }
        }

        if (isDriveFile && attachment.previewId && googleClientSide.isConnected()) {
          const previewBlob = await googleClientSide.fetchDriveFileBlob(
            attachment.previewId,
            'image/jpeg'
          )
          if (previewBlob && isMounted) {
            createdObjectUrl = URL.createObjectURL(previewBlob)
            setPreviewUrl(createdObjectUrl)
            setIsPreviewOnly(true)
            setLoading(false)
            blobToDataUrl(previewBlob)
              .then((dataUrl) =>
                localDB.cacheFileData(
                  `preview_${attachment.id}`,
                  `preview_${attachment.id}.jpg`,
                  'image/jpeg',
                  dataUrl
                )
              )
              .catch(() => {})
            return
          }
        }
      }

      // 1b. Opzione A: per PDF e documenti Office su Google Drive apri subito /preview senza scaricare
      //     l'intero file sul dispositivo; il download completo parte solo premendo "Scarica".
      if (isDriveFile && (category === 'pdf' || (category === 'doc' && !isText))) {
        if (isMounted) {
          setPreviewUrl(`https://drive.google.com/file/d/${attachment!.id}/preview`)
          setIsPreviewOnly(true)
          setLoading(false)
        }
        return
      }

      // 2. Prova dalla cache locale IndexedDB (originale)
      if (attachment?.id) {
        const cached = await localDB.getCachedFileData(attachment.id)
        if (cached?.dataUrl) {
          blob = dataUrlToBlob(cached.dataUrl)
          if (!blob && isMounted) {
            setPreviewUrl(cached.dataUrl)
            setDownloadUrl(cached.dataUrl)
          }
        }
      }

      // 3. Se non in cache ed è su Google Drive, scarica il Blob autenticato in memoria (evita export=download!)
      if (!blob && isDriveFile && googleClientSide.isConnected() && attachment?.id) {
        const effectiveMime =
          category === 'pdf'
            ? 'application/pdf'
            : attachment.mimeType || 'application/octet-stream'
        blob = await googleClientSide.fetchDriveFileBlob(attachment.id, effectiveMime)
        // Per immagini >= 250 KB già presenti senza anteprima, genera e salva la miniatura leggera in background
        if (
          blob &&
          category === 'image' &&
          !attachment.previewId &&
          blob.size >= PREVIEW_MIN_SIZE_BYTES
        ) {
          api.ensureImagePreview(attachment, blob).catch(() => {})
        }
      }

      if (!isMounted) return

      if (blob) {
        createdObjectUrl = URL.createObjectURL(blob)
        setDownloadUrl(createdObjectUrl)

        if (isText) {
          try {
            const txt = await blob.text()
            if (isMounted) setTextContent(txt)
          } catch {}
        }

        // Per i PDF e documenti Office su Drive, /preview garantisce la resa inline anche su mobile
        if (
          isDriveFile &&
          (category === 'pdf' || (category === 'doc' && !isText))
        ) {
          setPreviewUrl(`https://drive.google.com/file/d/${attachment!.id}/preview`)
        } else {
          setPreviewUrl(createdObjectUrl)
        }
        setLoading(false)
        return
      }

      // 4. Fallback URL locale o Drive /preview (senza mai usare webContentLink come src di iframe!)
      if (isDriveFile && (category === 'pdf' || category === 'doc')) {
        setPreviewUrl(`https://drive.google.com/file/d/${attachment!.id}/preview`)
        setDownloadUrl(attachment?.webContentLink || attachment?.webViewLink || null)
      } else if (attachment?.url) {
        setPreviewUrl(attachment.url)
        setDownloadUrl(attachment.url)
      } else {
        setDownloadUrl(attachment?.webContentLink || null)
      }

      if (isMounted) setLoading(false)
    }

    loadData()
    return () => {
      isMounted = false
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl)
      }
    }
  }, [attachment])

  if (!attachment) return null

  const category = getFileTypeCategory(attachment.mimeType, attachment.name)
  const isText = isTextFormat(attachment.mimeType, attachment.name)
  const isCsv = attachment.name.toLowerCase().endsWith('.csv') || attachment.mimeType.includes('csv')
  const isDriveFile =
    !attachment.isLocal &&
    Boolean(attachment.id) &&
    !attachment.id.startsWith('local_')

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/80 backdrop-blur-md animate-in fade-in duration-200 safe-top safe-bottom">
      <div className="relative w-full max-w-4xl max-h-[88dvh] sm:max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-white/60 dark:border-slate-800">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 sm:px-6 sm:py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60 shrink-0">
          <div className="flex items-center space-x-3 overflow-hidden">
            <div className="p-2.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              {category === 'image' && <ImageIcon className="w-5 h-5" />}
              {category === 'pdf' && <FileText className="w-5 h-5" />}
              {category === 'audio' && <Music className="w-5 h-5" />}
              {category === 'video' && <Film className="w-5 h-5" />}
              {category === 'doc' && <FileSpreadsheet className="w-5 h-5" />}
              {category !== 'image' &&
                category !== 'pdf' &&
                category !== 'audio' &&
                category !== 'video' &&
                category !== 'doc' && <File className="w-5 h-5" />}
            </div>
            <div className="min-w-0 truncate">
              <div className="flex items-center gap-2 flex-wrap">
                {formatDocId(attachment.docNumber, attachment.date || attachment.createdTime) && (
                  <span className="inline-flex items-center text-xs font-extrabold px-2 py-0.5 rounded-md bg-violet-100 text-violet-900 border border-violet-300 dark:bg-violet-950/70 dark:text-violet-200 dark:border-violet-700 font-mono shrink-0">
                    {formatDocId(attachment.docNumber, attachment.date || attachment.createdTime)}
                  </span>
                )}
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
                  {attachment.title || attachment.name}
                </h3>
              </div>
              <p className="text-xs text-slate-500 font-medium truncate">
                {attachment.title ? `${attachment.name} • ` : ''}
                {formatFileSize(attachment.size)} • {attachment.mimeType}
                {attachment.docType ? ` • ${attachment.docType}` : ''}
                {attachment.storageFormat === 'cartaceo' ? ' • Cartaceo' : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            {onUpdateDetails && (
              <button
                type="button"
                onClick={() => setIsEditingMeta((v) => !v)}
                className="flex items-center space-x-1.5 px-3 py-1.5 text-xs sm:text-sm font-bold text-purple-950 dark:text-purple-200 bg-[#efe6fd] dark:bg-purple-950/60 hover:bg-[#e3d4fc] border border-purple-200 dark:border-purple-800 rounded-xl transition cursor-pointer"
                title="Modifica tutti i dettagli del documento"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Dettagli</span>
              </button>
            )}
            {attachment.webViewLink && (
              <a
                href={attachment.webViewLink}
                target="_blank"
                rel="noreferrer"
                className="flex items-center space-x-1.5 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl transition shadow-2xs"
                title="Apri su Google Drive"
              >
                <ExternalLink className="w-3.5 h-3.5 text-indigo-500" />
                <span className="hidden sm:inline">Google Drive</span>
              </a>
            )}

            {isPreviewOnly && isDriveFile ? (
              <button
                type="button"
                disabled={downloadingOriginal}
                onClick={async () => {
                  setDownloadingOriginal(true)
                  try {
                    const cachedOrig = await localDB.getCachedFileData(attachment.id)
                    let origBlob = cachedOrig?.dataUrl ? dataUrlToBlob(cachedOrig.dataUrl) : null
                    if (!origBlob && googleClientSide.isConnected()) {
                      origBlob = await googleClientSide.fetchDriveFileBlob(
                        attachment.id,
                        attachment.mimeType || 'application/octet-stream'
                      )
                    }
                    if (origBlob) {
                      const url = URL.createObjectURL(origBlob)
                      const a = document.createElement('a')
                      a.href = url
                      a.download = attachment.name
                      document.body.appendChild(a)
                      a.click()
                      a.remove()
                      setTimeout(() => URL.revokeObjectURL(url), 1000)
                    } else if (attachment.webContentLink || attachment.webViewLink) {
                      window.open(attachment.webContentLink || attachment.webViewLink, '_blank')
                    }
                  } finally {
                    setDownloadingOriginal(false)
                  }
                }}
                className="flex items-center space-x-1.5 px-3 py-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 rounded-xl transition border border-indigo-200 cursor-pointer disabled:opacity-60"
                title="Scarica il file originale"
              >
                {downloadingOriginal ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span className="hidden sm:inline">
                  {downloadingOriginal ? 'Scarico...' : 'Scarica'}
                </span>
              </button>
            ) : downloadUrl ? (
              <a
                href={downloadUrl}
                download={attachment.name}
                className="flex items-center space-x-1.5 px-3 py-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 rounded-xl transition border border-indigo-200"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Scarica</span>
              </a>
            ) : null}

            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Barra metadati completi (ID, Formato, Tipologia, Data, Origine, Categorie) */}
        <div className="px-4 py-2 sm:px-6 bg-slate-50/90 dark:bg-slate-900/90 border-b border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center gap-1.5 text-xs shrink-0">
          {formatDocId(attachment.docNumber, attachment.date || attachment.createdTime) && (
            <span className="inline-flex items-center font-extrabold px-2 py-0.5 rounded-md bg-violet-100 text-violet-900 border border-violet-300 dark:bg-violet-950/70 dark:text-violet-200 dark:border-violet-700 font-mono">
              ID {formatDocId(attachment.docNumber, attachment.date || attachment.createdTime)}
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-md border ${
              attachment.storageFormat === 'cartaceo'
                ? 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700'
                : 'bg-sky-50 text-sky-900 border-sky-200 dark:bg-sky-950/60 dark:text-sky-200 dark:border-sky-800'
            }`}
          >
            {attachment.storageFormat === 'cartaceo' ? (
              <>
                <Archive className="w-3 h-3" />
                <span>Cartaceo</span>
              </>
            ) : (
              <>
                <Monitor className="w-3 h-3" />
                <span>Digitale</span>
              </>
            )}
          </span>
          {attachment.docType && (
            <span className="inline-block font-bold px-2 py-0.5 rounded-md border bg-purple-50 text-purple-900 border-purple-200 dark:bg-purple-950/50 dark:text-purple-200 dark:border-purple-800">
              {attachment.docType}
            </span>
          )}
          {(attachment.date || attachment.createdTime) && (
            <span className="inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-md border bg-white text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700">
              <Calendar className="w-3 h-3 text-slate-400" />
              <span>{formatDateSafe(attachment.date || attachment.createdTime)}</span>
            </span>
          )}
          {attachment.expiryDate && (() => {
            if (attachment.expiryPaid) {
              return (
                <span className="inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-md border bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800">
                  <Check className="w-3 h-3" />
                  <span>Pagato ({formatDateSafe(attachment.expiryDate)})</span>
                </span>
              )
            }
            const exp = getExpiryStatus(attachment.expiryDate, attachment.expiryPaid)
            return (
              <span
                className={`inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-md border ${
                  exp?.state === 'expired'
                    ? 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800'
                    : exp?.state === 'soon'
                      ? 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700'
                      : 'bg-white text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                }`}
              >
                <span>Scad. {formatDateSafe(attachment.expiryDate)}</span>
              </span>
            )
          })()}
          <span
            className={`inline-block font-bold px-2 py-0.5 rounded-md border ${
              attachment.isLocal
                ? 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                : 'bg-[#e5f7ee] text-emerald-900 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800'
            }`}
          >
            {attachment.isLocal ? 'Locale' : 'Google Drive'}
          </span>
          {Array.isArray(attachment.categories) &&
            attachment.categories.map((cId) => {
              const style = categoryService.getCategoryStyle(cId)
              return (
                <span
                  key={cId}
                  className={`inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded-md border ${style.badge}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                  <span>{style.label}</span>
                </span>
              )
            })}
        </div>

        {/* Pannello modifica completa metadati del documento */}
        {isEditingMeta && onUpdateDetails ? (
          <div className="px-4 py-3.5 sm:px-6 bg-[#faf7ff] dark:bg-slate-800/90 border-b border-purple-200/70 dark:border-slate-700 space-y-3 shrink-0 max-h-[55dvh] overflow-y-auto">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-3">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300 mb-1">
                  ID Sequenziale
                </label>
                <div className="relative flex items-center">
                  <Hash className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400 absolute left-2.5 pointer-events-none" />
                  <input
                    type="number"
                    min={1}
                    value={editDocNumber}
                    onChange={(e) => setEditDocNumber(e.target.value)}
                    placeholder="Auto"
                    className="w-full pl-7 pr-2.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-violet-200 dark:border-violet-800 text-xs font-extrabold text-violet-900 dark:text-violet-200 outline-none focus:ring-2 focus:ring-violet-400"
                  />
                </div>
              </div>

              <div className="sm:col-span-5">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300 mb-1">
                  Formato
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setEditStorageFormat('digitale')}
                    className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                      editStorageFormat === 'digitale'
                        ? 'bg-violet-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>Digitale</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditStorageFormat('cartaceo')}
                    className={`flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                      editStorageFormat === 'cartaceo'
                        ? 'bg-amber-500 text-slate-950 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>Cartaceo</span>
                  </button>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300 mb-1">
                  Data
                </label>
                <input
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full px-2 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-purple-400"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300 mb-1">
                  Scadenza
                </label>
                <input
                  type="date"
                  value={editExpiryDate}
                  onChange={(e) => {
                    setEditExpiryDate(e.target.value)
                    if (!e.target.value) setEditExpiryPaid(false)
                  }}
                  className="w-full px-2 py-2 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/70 text-xs font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-400"
                />
                {editExpiryDate && (
                  <label className="mt-1 flex items-center gap-1.5 text-[11px] font-bold text-emerald-800 dark:text-emerald-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={editExpiryPaid}
                      onChange={(e) => setEditExpiryPaid(e.target.checked)}
                      className="w-3.5 h-3.5 accent-emerald-600 rounded cursor-pointer"
                    />
                    <span>Pagato (ignora scadenza)</span>
                  </label>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300 mb-1">
                  Titolo
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder="Titolo documento..."
                  className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-purple-400"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300 mb-1">
                  Nota / Dove si trova
                </label>
                <input
                  type="text"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  placeholder="Nota descrittiva o ubicazione..."
                  className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>
            </div>

            <DocumentTypePicker value={editDocType} onChange={setEditDocType} />

            <CategoryPicker
              values={editCategories}
              onChange={setEditCategories}
              label="Categorie Documento"
            />

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsEditingMeta(false)}
                className="px-3 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-700 rounded-lg cursor-pointer"
              >
                Annulla
              </button>
              <button
                type="button"
                disabled={savingMeta}
                onClick={async () => {
                  setSavingMeta(true)
                  try {
                    const parsedNum = editDocNumber.trim() ? Number(editDocNumber) : undefined
                    const payload: {
                      title?: string
                      note?: string
                      date?: string
                      expiryDate?: string
                      expiryPaid?: boolean
                      docNumber?: number
                      docType?: string
                      storageFormat?: DocumentStorageFormat
                      categories?: string[]
                    } = {
                      title: editTitle,
                      note: editNote,
                      date: editDate,
                      expiryDate: editExpiryDate,
                      expiryPaid: editExpiryDate.trim() ? editExpiryPaid : false,
                      docType: editDocType,
                      storageFormat: editStorageFormat,
                      categories: editCategories,
                    }
                    if (parsedNum && Number.isFinite(parsedNum) && parsedNum > 0) {
                      payload.docNumber = Math.floor(parsedNum)
                    }
                    await onUpdateDetails(attachment.id, payload)
                    setIsEditingMeta(false)
                  } finally {
                    setSavingMeta(false)
                  }
                }}
                className="inline-flex items-center space-x-1 px-4 py-1.5 text-xs font-extrabold bg-violet-600 hover:bg-violet-700 text-white rounded-lg shadow-xs cursor-pointer disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Salva Dettagli</span>
              </button>
            </div>
          </div>
        ) : attachment.note ? (
          <div className="px-4 py-2.5 sm:px-6 bg-[#fff9db]/90 dark:bg-amber-950/35 border-b border-amber-200/80 dark:border-amber-800/60 flex items-start space-x-2 text-sm text-slate-800 dark:text-amber-100 shrink-0">
            <StickyNote className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
            <span className="whitespace-pre-line">{attachment.note}</span>
          </div>
        ) : null}

        {/* Content Viewer */}
        <div className="flex-1 overflow-auto p-3 sm:p-4 flex items-center justify-center bg-slate-100/60 dark:bg-slate-950/60 min-h-[280px] sm:min-h-[360px]">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin text-indigo-500 mb-2" />
              <p className="text-xs font-bold">Caricamento anteprima...</p>
            </div>
          ) : category === 'image' && previewUrl ? (
            <div className="flex flex-col items-center gap-2 max-w-full">
              <img
                src={previewUrl}
                alt={attachment.name}
                className="max-w-full max-h-[65dvh] object-contain rounded-2xl shadow-md"
              />
              {isPreviewOnly && (
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-white/80 dark:bg-slate-800/80 px-2.5 py-1 rounded-full border border-slate-200/80 dark:border-slate-700">
                  Anteprima leggera • Premi <strong>Scarica</strong> per l&apos;originale ({formatFileSize(attachment.size)})
                </span>
              )}
            </div>
          ) : category === 'pdf' && previewUrl ? (
            <div className="w-full h-[68dvh] flex flex-col">
              <iframe
                src={previewUrl}
                title={attachment.name}
                allow="autoplay"
                className="w-full flex-1 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm bg-white"
              />
            </div>
          ) : category === 'video' && previewUrl ? (
            <video
              controls
              playsInline
              src={previewUrl}
              className="max-w-full max-h-[68dvh] rounded-2xl shadow-lg bg-black"
            />
          ) : category === 'audio' && previewUrl ? (
            <div className="text-center p-6 sm:p-8 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-lg max-w-md w-full space-y-4">
              <div className="w-16 h-16 rounded-3xl bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center shadow-md shadow-emerald-500/20">
                <Music className="w-8 h-8" />
              </div>
              <div>
                <h4 className="text-base font-black text-slate-900 dark:text-white truncate">
                  {attachment.name}
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">File audio</p>
              </div>
              <audio controls src={previewUrl} className="w-full rounded-xl" />
            </div>
          ) : isText && textContent !== null ? (
            isCsv ? (
              <div className="w-full max-h-[68dvh] overflow-auto bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
                <table className="w-full text-left border-collapse text-xs">
                  <tbody>
                    {textContent
                      .split(/\r?\n/)
                      .filter((r) => r.trim().length > 0)
                      .slice(0, 200)
                      .map((row, rIdx) => {
                        const sep = row.includes(';') ? ';' : ','
                        const cells = row.split(sep)
                        return (
                          <tr
                            key={rIdx}
                            className={
                              rIdx === 0
                                ? 'bg-indigo-50 dark:bg-indigo-950/60 font-black text-indigo-900 dark:text-indigo-200 sticky top-0'
                                : 'border-t border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                            }
                          >
                            {cells.map((cell, cIdx) => (
                              <td key={cIdx} className="px-3 py-2 whitespace-nowrap">
                                {cell.replace(/^"|"$/g, '')}
                              </td>
                            ))}
                          </tr>
                        )
                      })}
                  </tbody>
                </table>
              </div>
            ) : (
              <pre className="w-full max-h-[68dvh] overflow-auto p-4 sm:p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-800 dark:text-slate-200 font-mono whitespace-pre-wrap break-words shadow-sm">
                {textContent}
              </pre>
            )
          ) : category === 'doc' && isDriveFile && previewUrl ? (
            <iframe
              src={previewUrl}
              title={attachment.name}
              allow="autoplay"
              className="w-full h-[68dvh] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm bg-white"
            />
          ) : (
            <div className="text-center py-12 px-6">
              <File className="w-16 h-16 text-slate-300 dark:text-slate-700 mx-auto mb-4" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300 mb-1">
                Anteprima non disponibile per questo formato
              </p>
              <p className="text-xs text-slate-500 mb-4 font-medium">
                Puoi scaricare il file o visualizzarlo direttamente sul Google Drive collegato.
              </p>
              {downloadUrl ? (
                <a
                  href={downloadUrl}
                  download={attachment.name}
                  className="inline-flex items-center space-x-2 px-5 py-2.5 text-xs font-black text-white bg-indigo-600 hover:bg-indigo-700 rounded-2xl shadow-md transition"
                >
                  <Download className="w-4 h-4" />
                  <span>Scarica File</span>
                </a>
              ) : attachment.webViewLink ? (
                <a
                  href={attachment.webViewLink}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center space-x-2 px-5 py-2.5 text-xs font-black text-white bg-indigo-600 hover:bg-indigo-700 rounded-2xl shadow-md transition"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Apri su Google Drive</span>
                </a>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
