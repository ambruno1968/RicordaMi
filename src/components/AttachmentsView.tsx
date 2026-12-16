import React, { useState, useEffect } from 'react'
import {
  Paperclip,
  Upload,
  Search,
  FileText,
  Image as ImageIcon,
  File,
  ExternalLink,
  Trash2,
  FolderOpen,
  Loader2,
  Music,
  X,
  Pencil,
  StickyNote,
  Check,
  SlidersHorizontal,
  ChevronUp,
} from 'lucide-react'
import type { UploadedAttachment } from '../types/attachment.ts'
import { isRealAttachment } from '../services/api.ts'
import { categoryService, type AppCategoryItem } from '../services/categoryService.ts'
import { CategoryPicker } from './CategoryPicker.tsx'
import { formatFileSize, getFileTypeCategory } from '../utils/file.ts'
import { formatDateSafe } from '../utils/date.ts'

interface AttachmentsViewProps {
  attachments: UploadedAttachment[]
  onUploadFile: (
    file: File,
    categories?: string[],
    meta?: { title?: string; note?: string; date?: string }
  ) => Promise<UploadedAttachment>
  onDeleteAttachment: (id: string) => void
  onUpdateAttachmentCategories: (id: string, categories: string[]) => Promise<void>
  onUpdateAttachmentDetails: (
    id: string,
    updates: { title?: string; note?: string; date?: string; categories?: string[] }
  ) => Promise<void>
  onPreviewAttachment: (att: any) => void
  isGoogleDriveConfigured: boolean
}

function normalizeAttCategories(att: UploadedAttachment): string[] {
  if (Array.isArray(att.categories) && att.categories.length > 0) {
    return att.categories.filter((c) => c && c.trim().length > 0)
  }
  if (typeof att.category === 'string' && att.category.trim()) {
    return att.category
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  }
  return []
}

export const AttachmentsView: React.FC<AttachmentsViewProps> = ({
  attachments,
  onUploadFile,
  onDeleteAttachment,
  onUpdateAttachmentDetails,
  onPreviewAttachment,
  isGoogleDriveConfigured,
}) => {
  const [filterType, setFilterType] = useState<string>('all')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [categories, setCategories] = useState<AppCategoryItem[]>(categoryService.getCategories())
  const [searchQuery, setSearchQuery] = useState('')
  const [isUploading, setIsUploading] = useState(false)
  const [dragActive, setDragActive] = useState(false)

  // Campi opzionali Titolo, Nota e Data per il nuovo file in caricamento
  const [uploadTitle, setUploadTitle] = useState('')
  const [uploadNote, setUploadNote] = useState('')
  const [uploadDate, setUploadDate] = useState(() => new Date().toISOString().slice(0, 10))

  // Stato modale modifica Titolo, Nota, Data & Categorie di un allegato esistente
  const [editingAttId, setEditingAttId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editNote, setEditNote] = useState('')
  const [editDate, setEditDate] = useState('')
  const [editCats, setEditCats] = useState<string[]>([])
  const [isSavingDetails, setIsSavingDetails] = useState(false)

  useEffect(() => {
    return categoryService.subscribe(setCategories)
  }, [])

  function openEditModal(att: UploadedAttachment) {
    setEditingAttId(att.id)
    setEditTitle(att.title || '')
    setEditNote(att.note || '')
    setEditDate(att.date || att.createdTime?.slice(0, 10) || new Date().toISOString().slice(0, 10))
    setEditCats(normalizeAttCategories(att))
  }

  async function handleSaveEditModal(e: React.FormEvent) {
    e.preventDefault()
    if (!editingAttId) return
    setIsSavingDetails(true)
    try {
      await onUpdateAttachmentDetails(editingAttId, {
        title: editTitle,
        note: editNote,
        date: editDate,
        categories: editCats,
      })
      setEditingAttId(null)
    } finally {
      setIsSavingDetails(false)
    }
  }

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    setIsUploading(true)
    const defaultCats =
      selectedCategory !== 'all' && selectedCategory !== 'none' ? [selectedCategory] : []
    const fileArray = Array.from(files)
    const cleanTitle = uploadTitle.trim()
    const cleanNote = uploadNote.trim()
    const cleanDate = uploadDate || new Date().toISOString().slice(0, 10)

    try {
      for (let i = 0; i < fileArray.length; i++) {
        const file = fileArray[i]
        const itemTitle =
          cleanTitle && fileArray.length > 1 ? `${cleanTitle} (${i + 1})` : cleanTitle || undefined
        await onUploadFile(file, defaultCats, {
          title: itemTitle,
          note: cleanNote || undefined,
          date: cleanDate,
        })
      }
      setUploadTitle('')
      setUploadNote('')
    } finally {
      setIsUploading(false)
    }
  }

  const realAttachments = attachments.filter(isRealAttachment)

  const filteredAttachments = realAttachments.filter((att) => {
    const cat = getFileTypeCategory(att.mimeType, att.name)
    if (filterType !== 'all' && cat !== filterType) return false

    if (selectedCategory !== 'all') {
      const attCats = normalizeAttCategories(att)
      if (selectedCategory === 'none') {
        if (attCats.length > 0) return false
      } else {
        if (!attCats.includes(selectedCategory)) return false
      }
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      const matchesName = att.name.toLowerCase().includes(q)
      const matchesTitle = (att.title || '').toLowerCase().includes(q)
      const matchesNote = (att.note || '').toLowerCase().includes(q)
      if (!matchesName && !matchesTitle && !matchesNote) return false
    }
    return true
  })

  const editingAttachment = editingAttId
    ? realAttachments.find((a) => a.id === editingAttId) || null
    : null
  const [showHeaderPanel, setShowHeaderPanel] = useState(false)

  return (
    <div className="h-full min-h-0 flex flex-col gap-2.5 max-w-5xl w-full mx-auto">
      {/* Barra Compatta Documenti Sempre Visibile */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 bg-white/95 dark:bg-slate-900/95 px-3 py-2 rounded-xl border border-purple-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-2 min-w-0">
          <Paperclip className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
          <span className="text-xs sm:text-sm font-extrabold text-slate-800 dark:text-white truncate">
            Documenti ({filteredAttachments.length})
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <label className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-extrabold transition cursor-pointer shadow-2xs">
            <Upload className="w-3.5 h-3.5" />
            <span>Carica</span>
            <input
              type="file"
              multiple
              onChange={(e) => handleFiles(e.target.files)}
              className="sr-only"
              disabled={isUploading}
            />
          </label>
          <button
            type="button"
            onClick={() => setShowHeaderPanel((v) => !v)}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
              showHeaderPanel
                ? 'bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 border-violet-300 dark:border-violet-700'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
            }`}
            title={showHeaderPanel ? 'Nascondi barra strumenti' : 'Mostra dettagli upload e filtri'}
          >
            {showHeaderPanel ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <SlidersHorizontal className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">{showHeaderPanel ? 'Chiudi' : 'Strumenti'}</span>
          </button>
        </div>
      </div>

      {/* Pannello Espandibile: Dettagli Upload & Filtri */}
      {showHeaderPanel && (
        <div className="shrink-0 max-h-[55dvh] overflow-y-auto space-y-2.5 pr-0.5">
      {/* Header Banner Vivace con inserimento opzionale Titolo & Nota */}
      <div className="relative overflow-hidden bg-violet-600 dark:bg-zinc-950 rounded-xl p-3.5 sm:p-4 sm:px-5 text-white shadow-xs border border-violet-700 dark:border-violet-500 space-y-3">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center space-x-1.5 text-white">
              <span>Gestione Documenti &amp; Allegati</span>
              <Paperclip className="w-5 h-5 text-violet-200 dark:text-violet-400 shrink-0" />
            </h1>
            <p className="text-violet-100 dark:text-zinc-300 text-xs sm:text-sm mt-0.5 font-medium flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{realAttachments.length} documenti archiviati</span>
              <span>•</span>
              <span>
                {isGoogleDriveConfigured
                  ? '🟢 Sincronizzati sul tuo Google Drive'
                  : '🟡 Salvati in locale sul dispositivo'}
              </span>
            </p>
          </div>

          <label className="flex items-center justify-center space-x-2 px-5 py-3 bg-[#e5d8fc] hover:bg-[#d8c5fa] dark:bg-purple-700 dark:hover:bg-purple-600 text-purple-950 dark:text-white border border-purple-300 dark:border-purple-600 rounded-2xl font-extrabold text-sm sm:text-base shadow-xs transition shrink-0 cursor-pointer">
            <Upload className="w-5 h-5 text-purple-800 dark:text-white" />
            <span>Carica Nuovo File</span>
            <input
              type="file"
              multiple
              onChange={(e) => handleFiles(e.target.files)}
              className="sr-only"
              disabled={isUploading}
            />
          </label>
        </div>

        {/* Campi Titolo, Data e Nota da associare al caricamento (facoltativi) */}
        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-12 gap-3 bg-white/75 dark:bg-slate-900/55 p-3.5 sm:p-4 rounded-2xl border border-purple-200/70 dark:border-slate-700">
          <div className="sm:col-span-5">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
              Titolo allegato (facoltativo)
            </label>
            <input
              type="text"
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
              placeholder="es. Fattura luce, Contratto locazione..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-purple-400"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
              Data documento
            </label>
            <input
              type="date"
              value={uploadDate}
              onChange={(e) => setUploadDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-purple-400"
            />
          </div>
          <div className="sm:col-span-4">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
              Nota descrittiva (facoltativa)
            </label>
            <input
              type="text"
              value={uploadNote}
              onChange={(e) => setUploadNote(e.target.value)}
              placeholder="es. Pagata il 02/12, appunti..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-purple-400"
            />
          </div>
        </div>

        {/* Drag & Drop Upload Strip (nascosta su dispositivi touch/cellulari senza drag-and-drop, visibile solo su PC/ChromeOS o durante upload) */}
        <div
          onDragOver={(e) => {
            e.preventDefault()
            e.stopPropagation()
            setDragActive(true)
          }}
          onDragEnter={(e) => {
            e.preventDefault()
            e.stopPropagation()
            setDragActive(true)
          }}
          onDragLeave={(e) => {
            e.preventDefault()
            e.stopPropagation()
            setDragActive(false)
          }}
          onDrop={(e) => {
            e.preventDefault()
            e.stopPropagation()
            setDragActive(false)
            if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
              handleFiles(e.dataTransfer.files)
            }
          }}
          className={`relative z-10 border-2 border-dashed rounded-2xl p-4 sm:p-5 text-center transition ${
            isUploading ? 'block' : 'hidden [@media(hover:hover)_and_(pointer:fine)]:block'
          } ${
            dragActive
              ? 'border-purple-500 bg-white dark:bg-slate-800'
              : 'border-purple-300/90 dark:border-slate-600 bg-white/80 dark:bg-slate-900/60 hover:bg-white dark:hover:bg-slate-900/80'
          }`}
        >
          {isUploading ? (
            <div className="flex items-center justify-center space-x-2.5 py-2">
              <Loader2 className="w-5 h-5 animate-spin text-purple-600" />
              <span className="text-sm font-bold text-slate-800 dark:text-white">
                Caricamento file in corso...
              </span>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-1">
              <p className="text-sm sm:text-base font-bold text-slate-800 dark:text-white">
                Trascina qui qualsiasi file (immagini, PDF, contratti, ricevute, note vocali)
              </p>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1 font-medium">
                Puoi inserire o modificare Titolo e Nota sia prima del caricamento sia in seguito su ogni scheda
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Filter and Search */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-white/95 dark:bg-slate-900/90 backdrop-blur-md p-3.5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        {/* File type filters */}
        <div className="flex items-center space-x-1 bg-slate-100/80 dark:bg-slate-800 p-1.5 rounded-2xl overflow-x-auto">
          {[
            { id: 'all', label: 'Tutti i file' },
            { id: 'image', label: 'Immagini' },
            { id: 'pdf', label: 'PDF' },
            { id: 'doc', label: 'Documenti' },
            { id: 'audio', label: 'Note Vocali' },
            { id: 'archive', label: 'Archivi' },
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => setFilterType(cat.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition cursor-pointer ${
                filterType === cat.id
                  ? 'bg-[#efe6fd] dark:bg-purple-900/70 text-purple-950 dark:text-purple-200 border border-purple-200 dark:border-purple-700 shadow-2xs font-extrabold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Category Select & Search */}
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="flex-1 sm:flex-none min-w-0 px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-purple-400 cursor-pointer"
          >
            <option value="all">Tutte le categorie</option>
            <option value="none">Senza categoria</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>

          <div className="relative flex-1 sm:w-64 min-w-[160px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cerca titolo, nota o file..."
              className="w-full pl-9 pr-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-800 dark:text-slate-200 placeholder-slate-400 outline-none focus:ring-2 focus:ring-purple-400 font-medium"
            />
          </div>
        </div>
      </div>
        </div>
      )}

      {/* Files Grid in frame indipendente */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain rounded-2xl border border-purple-200/70 dark:border-slate-800 bg-white/50 dark:bg-slate-950/30 p-2 sm:p-3 pb-6">
      {filteredAttachments.length === 0 ? (
        <div className="text-center py-16 bg-white/90 dark:bg-slate-900/90 rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 p-8 shadow-xs">
          <FolderOpen className="w-12 h-12 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
          <h3 className="text-lg font-extrabold text-slate-700 dark:text-slate-300">
            Nessun allegato presente
          </h3>
          <p className="text-sm text-slate-500 mt-1 max-w-sm mx-auto">
            Carica un file qui sopra (con eventuale titolo e nota) o allegane uno durante la creazione di eventi o task.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredAttachments.map((att) => {
            const cat = getFileTypeCategory(att.mimeType, att.name)
            const attCategories = normalizeAttCategories(att)
            const hasCustomTitle = Boolean(att.title && att.title.trim())
            const hasNote = Boolean(att.note && att.note.trim())

            return (
              <div
                key={att.id}
                onClick={() => onPreviewAttachment(att)}
                className="group relative p-5 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/85 dark:border-slate-800 hover:border-purple-300 shadow-xs hover:shadow-lg transition cursor-pointer flex flex-col justify-between space-y-3"
              >
                <div className="space-y-3">
                  <div className="flex items-start space-x-3.5">
                    <div
                      className={`p-3 rounded-2xl shrink-0 ${
                        cat === 'image'
                          ? 'bg-[#e6edfe] text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                          : cat === 'pdf'
                            ? 'bg-[#fde8ee] text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                            : cat === 'audio'
                              ? 'bg-[#e4f7ee] text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-[#f1e9fe] text-purple-800 dark:bg-purple-950/60 dark:text-purple-300'
                      }`}
                    >
                      {cat === 'image' && <ImageIcon className="w-6 h-6" />}
                      {cat === 'pdf' && <FileText className="w-6 h-6" />}
                      {cat === 'audio' && <Music className="w-6 h-6" />}
                      {cat !== 'image' && cat !== 'pdf' && cat !== 'audio' && (
                        <File className="w-6 h-6" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h4
                        className="text-base font-extrabold text-slate-900 dark:text-white break-words line-clamp-2 group-hover:text-purple-800 dark:group-hover:text-purple-300 transition"
                        title={att.title || att.name}
                      >
                        {hasCustomTitle ? att.title : att.name}
                      </h4>
                      {hasCustomTitle && (
                        <p
                          className="text-xs font-semibold text-slate-500 dark:text-slate-400 truncate mt-0.5"
                          title={att.name}
                        >
                          📄 {att.name}
                        </p>
                      )}
                      <p className="text-xs text-slate-500 mt-0.5 font-medium">
                        {formatFileSize(att.size)} • 📅 {formatDateSafe(att.date || att.createdTime)}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-block text-xs font-bold px-2 py-0.5 rounded-lg border ${
                            att.isLocal
                              ? 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                              : 'bg-[#e5f7ee] text-emerald-900 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800'
                          }`}
                        >
                          {att.isLocal ? 'Locale' : 'Google Drive'}
                        </span>

                        {attCategories.map((cId) => {
                          const style = categoryService.getCategoryStyle(cId)
                          return (
                            <span
                              key={cId}
                              className={`inline-flex items-center space-x-1 text-xs font-bold px-2 py-0.5 rounded-lg border ${style.badge}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                              <span>{style.label}</span>
                            </span>
                          )
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Box Nota Allegato (se presente) */}
                  {hasNote && (
                    <div className="p-3 rounded-2xl bg-[#fff9db]/90 dark:bg-amber-950/35 border border-[#f5dfa3] dark:border-amber-800/60 text-slate-800 dark:text-amber-100 text-sm leading-relaxed whitespace-pre-line line-clamp-3 flex items-start space-x-2">
                      <StickyNote className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
                      <span className="flex-1 break-words">{att.note}</span>
                    </div>
                  )}
                </div>

                {/* Card Actions */}
                <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs sm:text-sm gap-2">
                  <span className="font-bold text-purple-700 dark:text-purple-300 group-hover:underline truncate">
                    Apri anteprima
                  </span>

                  <div
                    className="flex items-center space-x-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => openEditModal(att)}
                      className="flex items-center space-x-1 px-2.5 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 bg-[#f3edfe] hover:bg-[#e7dcfa] dark:bg-slate-800 dark:hover:bg-slate-700 border border-purple-200 dark:border-slate-700 rounded-xl transition cursor-pointer"
                      title="Inserisci o modifica Titolo, Nota e Categorie dell'allegato"
                    >
                      <Pencil className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300" />
                      <span>Titolo &amp; Nota</span>
                    </button>

                    {att.webViewLink && (
                      <a
                        href={att.webViewLink}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 text-slate-500 hover:text-purple-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition"
                        title="Apri su Google Drive"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`Vuoi eliminare l'allegato "${att.title || att.name}"?`)) {
                          onDeleteAttachment(att.id)
                        }
                      }}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-xl transition cursor-pointer"
                      title="Elimina allegato"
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

      {/* Modale Modifica Titolo, Nota & Categorie dell'Allegato */}
      {editingAttachment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/45 backdrop-blur-sm animate-in fade-in duration-150 safe-top safe-bottom"
          onClick={() => setEditingAttId(null)}
        >
          <form
            onSubmit={handleSaveEditModal}
            className="relative w-full max-w-lg max-h-[90dvh] bg-[#fcfbf9] dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-r from-[#f3edfe] via-[#fcfbf9] to-[#e7f3fe] dark:from-slate-800 dark:to-slate-900 shrink-0">
              <div className="min-w-0 pr-2">
                <h3 className="text-lg font-extrabold text-slate-900 dark:text-white truncate">
                  Titolo, Nota &amp; Categorie Allegato
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 truncate">
                  File: {editingAttachment.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingAttId(null)}
                className="p-2 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 rounded-xl hover:bg-white/80 dark:hover:bg-slate-800 transition shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Titolo personalizzato
                  </label>
                  <input
                    type="text"
                    autoFocus
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    placeholder="es. Fattura Elettricità, Contratto..."
                    className="w-full px-4 py-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base font-bold text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-purple-400"
                  />
                </div>
                <div>
                  <label className="block text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Data
                  </label>
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full px-3.5 py-3 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-purple-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                  Nota / Appunti sull&apos;allegato
                </label>
                <textarea
                  rows={4}
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  placeholder="Inserisci una nota, una scadenza o dettagli utili su questo documento..."
                  className="w-full p-4 rounded-2xl bg-[#fffbeb] dark:bg-slate-800 border border-amber-200 dark:border-slate-700 text-sm sm:text-base font-medium text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-amber-400 resize-none leading-relaxed"
                />
              </div>

              <div className="pt-1">
                <CategoryPicker
                  values={editCats}
                  onChange={setEditCats}
                  label="Categorie Documento"
                />
              </div>
            </div>

            <div className="px-5 py-4 border-t border-slate-200/80 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-800/60 flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setEditingAttId(null)}
                className="px-4 py-2.5 text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 rounded-xl transition cursor-pointer"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={isSavingDetails}
                className="inline-flex items-center space-x-2 px-5 py-2.5 text-sm font-extrabold text-purple-950 dark:text-white bg-[#e3d4fc] hover:bg-[#d5c0fa] dark:bg-purple-700 dark:hover:bg-purple-600 border border-purple-300 dark:border-purple-600 rounded-xl shadow-xs transition cursor-pointer disabled:opacity-50"
              >
                {isSavingDetails ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>Salva Dettagli</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
