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
  Tag,
  X,
} from 'lucide-react'
import type { UploadedAttachment } from '../types/attachment.ts'
import { isRealAttachment } from '../services/api.ts'
import { categoryService, type AppCategoryItem } from '../services/categoryService.ts'
import { CategoryPicker } from './CategoryPicker.tsx'
import { formatFileSize, getFileTypeCategory } from '../utils/file.ts'
import { formatDateSafe } from '../utils/date.ts'

interface AttachmentsViewProps {
  attachments: UploadedAttachment[]
  onUploadFile: (file: File, categories?: string[]) => Promise<UploadedAttachment>
  onDeleteAttachment: (id: string) => void
  onUpdateAttachmentCategories: (id: string, categories: string[]) => Promise<void>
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
  onUpdateAttachmentCategories,
  onPreviewAttachment,
  isGoogleDriveConfigured,
}) => {
  const [filterType, setFilterType] = useState<string>('all')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [categories, setCategories] = useState<AppCategoryItem[]>(categoryService.getCategories())
  const [searchQuery, setSearchQuery] = useState('')
  const [isUploading, setIsUploading] = useState(false)
  const [dragActive, setDragActive] = useState(false)
  const [editingCatAttId, setEditingCatAttId] = useState<string | null>(null)

  useEffect(() => {
    return categoryService.subscribe(setCategories)
  }, [])

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    setIsUploading(true)
    const defaultCats =
      selectedCategory !== 'all' && selectedCategory !== 'none' ? [selectedCategory] : []
    try {
      for (const file of Array.from(files)) {
        await onUploadFile(file, defaultCats)
      }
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
      if (!att.name.toLowerCase().includes(searchQuery.toLowerCase())) return false
    }
    return true
  })

  const editingAttachment = editingCatAttId
    ? realAttachments.find((a) => a.id === editingCatAttId) || null
    : null

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Pastel Header Banner */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#f1e9fe] via-[#eaeefe] to-[#e4f3fe] dark:from-slate-800 dark:via-purple-950/45 dark:to-slate-800 rounded-3xl p-5 sm:p-8 text-slate-800 dark:text-white shadow-md border border-purple-200/80 dark:border-slate-700">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight flex items-center space-x-2 text-slate-900 dark:text-white">
              <span>Gestione Allegati &amp; Documenti</span>
              <Paperclip className="w-6 h-6 text-purple-600 dark:text-purple-300 shrink-0" />
            </h1>
            <p className="text-slate-700 dark:text-slate-300 text-sm sm:text-base mt-1 font-medium flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span>{realAttachments.length} documenti e allegati archiviati</span>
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

        {/* Drag & Drop Upload Strip */}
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
          className={`relative z-10 border-2 border-dashed rounded-2xl p-5 text-center transition ${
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
                Verranno salvati in locale e, se collegato, nella tua cartella Google Drive
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Filter and Search */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5 sm:gap-3 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md p-3 sm:p-3.5 rounded-2xl sm:rounded-3xl border border-white/80 dark:border-slate-800 shadow-md shadow-indigo-950/5">
        {/* File type filters */}
        <div className="flex items-center space-x-1 bg-slate-100/80 dark:bg-slate-800 p-1 rounded-xl sm:rounded-2xl overflow-x-auto">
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
              className={`px-3 sm:px-3.5 py-1.5 rounded-lg sm:rounded-xl text-xs font-bold whitespace-nowrap transition ${
                filterType === cat.id
                  ? 'bg-white dark:bg-slate-700 text-purple-600 dark:text-purple-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Category Select & Search */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="flex-1 sm:flex-none min-w-0 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 outline-none focus:ring-2 focus:ring-purple-500 cursor-pointer"
          >
            <option value="all">Tutte le categorie</option>
            <option value="none">Senza categoria</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>

          <div className="relative flex-1 sm:w-52 min-w-[140px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cerca nome file..."
              className="w-full pl-8 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 outline-none focus:ring-2 focus:ring-purple-500 font-medium"
            />
          </div>
        </div>
      </div>

      {/* Files Grid */}
      {filteredAttachments.length === 0 ? (
        <div className="text-center py-16 bg-white/90 dark:bg-slate-900/90 rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 p-8 shadow-sm">
          <FolderOpen className="w-12 h-12 text-slate-300 dark:text-slate-700 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-700 dark:text-slate-300">
            Nessun allegato presente
          </h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            Carica un file o allegane uno direttamente durante la creazione di eventi o task.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {filteredAttachments.map((att) => {
            const cat = getFileTypeCategory(att.mimeType, att.name)
            const attCategories = normalizeAttCategories(att)

            return (
              <div
                key={att.id}
                onClick={() => onPreviewAttachment(att)}
                className="group relative p-4 sm:p-5 rounded-3xl bg-white/95 dark:bg-slate-900/95 border border-white/80 dark:border-slate-800 hover:border-purple-400 shadow-md hover:shadow-xl transition cursor-pointer flex flex-col justify-between"
              >
                <div className="flex items-start space-x-3.5 mb-3">
                  <div
                    className={`p-3 rounded-2xl shadow-xs shrink-0 ${
                      cat === 'image'
                        ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : cat === 'pdf'
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                        : cat === 'audio'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300'
                    }`}
                  >
                    {cat === 'image' && <ImageIcon className="w-6 h-6" />}
                    {cat === 'pdf' && <FileText className="w-6 h-6" />}
                    {cat === 'audio' && <Music className="w-6 h-6" />}
                    {cat !== 'image' && cat !== 'pdf' && cat !== 'audio' && <File className="w-6 h-6" />}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h4
                      className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate group-hover:text-purple-700 transition"
                      title={att.name}
                    >
                      {att.name}
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5 font-medium">
                      {formatFileSize(att.size)} • {formatDateSafe(att.createdTime)}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-block text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-lg border ${
                          att.isLocal
                            ? 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300'
                        }`}
                      >
                        {att.isLocal ? 'Locale' : 'Google Drive'}
                      </span>

                      {attCategories.map((cId) => {
                        const style = categoryService.getCategoryStyle(cId)
                        return (
                          <span
                            key={cId}
                            className={`inline-flex items-center space-x-1 text-[10px] font-bold px-2 py-0.5 rounded-lg border ${style.badge}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
                            <span>{style.label}</span>
                          </span>
                        )
                      })}
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs">
                  <span className="text-[11px] font-bold text-purple-600 dark:text-purple-400 group-hover:underline">
                    Apri anteprima
                  </span>

                  <div className="flex items-center space-x-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => setEditingCatAttId(att.id)}
                      className="flex items-center space-x-1 px-2 py-1 text-[11px] font-bold text-slate-500 hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-950/50 rounded-lg transition cursor-pointer"
                      title="Assegna o modifica categorie del documento"
                    >
                      <Tag className="w-3.5 h-3.5" />
                      <span>Categorie</span>
                    </button>
                    {att.webViewLink && (
                      <a
                        href={att.webViewLink}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1.5 text-slate-400 hover:text-purple-600 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition"
                        title="Apri su Google Drive"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`Vuoi eliminare l'allegato "${att.name}"?`)) {
                          onDeleteAttachment(att.id)
                        }
                      }}
                      className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition"
                      title="Elimina allegato"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Modale Assegnazione Categorie Documento */}
      {editingAttachment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-150 safe-top safe-bottom"
          onClick={() => setEditingCatAttId(null)}
        >
          <div
            className="relative w-full max-w-md max-h-[88dvh] bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl shadow-2xl border border-white/60 dark:border-slate-800 overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3.5 sm:px-5 sm:py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 shrink-0">
              <div className="min-w-0 pr-2">
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                  Categorie Documento
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {editingAttachment.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCatAttId(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto flex-1">
              <CategoryPicker
                values={normalizeAttCategories(editingAttachment)}
                onChange={(nextCats) => {
                  onUpdateAttachmentCategories(editingAttachment.id, nextCats)
                }}
                label="Assegna Categorie"
              />
            </div>

            <div className="px-4 py-3 sm:px-5 sm:py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/60 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setEditingCatAttId(null)}
                className="px-5 py-2 text-xs font-black text-white bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 rounded-xl shadow-md transition cursor-pointer"
              >
                Fatto
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
