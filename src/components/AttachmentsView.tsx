import React, { useState, useEffect } from 'react'
import {
  Paperclip,
  Plus,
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
  Check,
  SlidersHorizontal,
  ChevronUp,
  Archive,
  Monitor,
  Hash,
  TableProperties,
} from 'lucide-react'
import type { DocumentStorageFormat, UploadedAttachment } from '../types/attachment.ts'
import { formatDocId, getExpiryStatus } from '../types/attachment.ts'
import { isRealAttachment } from '../services/api.ts'
import { categoryService, type AppCategoryItem } from '../services/categoryService.ts'
import { documentTypeService } from '../services/documentTypeService.ts'
import { CategoryPicker } from './CategoryPicker.tsx'
import { DocumentTypePicker } from './DocumentTypePicker.tsx'
import { NewDocumentModal, type NewDocumentSubmitPayload } from './NewDocumentModal.tsx'
import { ProtocolRegisterModal } from './ProtocolRegisterModal.tsx'
import { ArchivedDocumentsModal } from './ArchivedDocumentsModal.tsx'
import { getFileTypeCategory } from '../utils/file.ts'
import { formatDateSafe } from '../utils/date.ts'

interface AttachmentsViewProps {
  attachments: UploadedAttachment[]
  onUploadFile: (
    file: File,
    categories?: string[],
    meta?: {
      title?: string
      note?: string
      date?: string
      expiryDate?: string
      expiryPaid?: boolean
      docNumber?: number
      docType?: string
      storageFormat?: DocumentStorageFormat
    }
  ) => Promise<UploadedAttachment>
  onCreateDocumentRecord: (
    meta: {
      title: string
      note?: string
      date?: string
      expiryDate?: string
      expiryPaid?: boolean
      docNumber?: number
      docType?: string
      storageFormat?: DocumentStorageFormat
    },
    categories?: string[]
  ) => Promise<UploadedAttachment>
  onDeleteAttachment: (id: string) => void
  onArchiveAttachment?: (att: UploadedAttachment) => Promise<void>
  onRestoreAttachment?: (att: UploadedAttachment) => Promise<void>
  onUpdateAttachmentCategories: (id: string, categories: string[]) => Promise<void>
  onUpdateAttachmentDetails: (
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
  onCreateDocumentRecord,
  onDeleteAttachment,
  onArchiveAttachment,
  onRestoreAttachment,
  onUpdateAttachmentDetails,
  onPreviewAttachment,
  isGoogleDriveConfigured,
}) => {
  const [filterType, setFilterType] = useState<string>('all')
  const [filterFormat, setFilterFormat] = useState<'all' | DocumentStorageFormat>('all')
  const [filterDocType, setFilterDocType] = useState<string>('all')
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [categories, setCategories] = useState<AppCategoryItem[]>(categoryService.getCategories())
  const [docTypes, setDocTypes] = useState<string[]>(() => documentTypeService.getTypes())
  const [searchQuery, setSearchQuery] = useState('')
  const [isNewModalOpen, setIsNewModalOpen] = useState(false)
  const [isRegisterOpen, setIsRegisterOpen] = useState(false)
  const [isArchiveOpen, setIsArchiveOpen] = useState(false)
  const [archivingId, setArchivingId] = useState<string | null>(null)

  // Stato modale modifica dettagli di un documento esistente
  const [editingAttId, setEditingAttId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editNote, setEditNote] = useState('')
  const [editDate, setEditDate] = useState('')
  const [editExpiryDate, setEditExpiryDate] = useState('')
  const [editExpiryPaid, setEditExpiryPaid] = useState(false)
  const [editDocNumber, setEditDocNumber] = useState<string>('')
  const [editDocType, setEditDocType] = useState('')
  const [editStorageFormat, setEditStorageFormat] = useState<DocumentStorageFormat>('digitale')
  const [editCats, setEditCats] = useState<string[]>([])
  const [isSavingDetails, setIsSavingDetails] = useState(false)

  useEffect(() => {
    return categoryService.subscribe(setCategories)
  }, [])

  useEffect(() => {
    return documentTypeService.subscribe(setDocTypes)
  }, [])

  function openEditModal(att: UploadedAttachment) {
    setEditingAttId(att.id)
    setEditTitle(att.title || '')
    setEditNote(att.note || '')
    setEditDate(att.date || att.createdTime?.slice(0, 10) || new Date().toISOString().slice(0, 10))
    setEditExpiryDate(att.expiryDate || '')
    setEditExpiryPaid(Boolean(att.expiryPaid))
    setEditDocNumber(att.docNumber ? String(att.docNumber) : '')
    setEditDocType(att.docType || '')
    setEditStorageFormat(att.storageFormat || 'digitale')
    setEditCats(normalizeAttCategories(att))
  }

  async function handleSaveEditModal(e: React.FormEvent) {
    e.preventDefault()
    if (!editingAttId) return
    setIsSavingDetails(true)
    try {
      const parsedNum = editDocNumber.trim() ? Number(editDocNumber) : undefined
      const updatesPayload: {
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
        categories: editCats,
      }
      if (parsedNum && Number.isFinite(parsedNum) && parsedNum > 0) {
        updatesPayload.docNumber = Math.floor(parsedNum)
      }
      await onUpdateAttachmentDetails(editingAttId, updatesPayload)
      setEditingAttId(null)
    } finally {
      setIsSavingDetails(false)
    }
  }

  async function handleNewDocumentSubmit(payload: NewDocumentSubmitPayload) {
    const cleanCats = payload.categories.filter((c) => c && c.trim().length > 0)

    if (payload.files.length === 0) {
      await onCreateDocumentRecord(
        {
          title: payload.title,
          note: payload.note || undefined,
          date: payload.date,
          expiryDate: payload.expiryDate || undefined,
          docNumber: payload.docNumber,
          docType: payload.docType || undefined,
          storageFormat: payload.storageFormat,
        },
        cleanCats
      )
      return
    }

    for (let i = 0; i < payload.files.length; i++) {
      const file = payload.files[i]
      const itemTitle =
        payload.title && payload.files.length > 1
          ? `${payload.title} (${i + 1})`
          : payload.title || undefined
      await onUploadFile(file, cleanCats, {
        title: itemTitle,
        note: payload.note || undefined,
        date: payload.date,
        expiryDate: payload.expiryDate || undefined,
        docNumber: payload.docNumber + i,
        docType: payload.docType || undefined,
        storageFormat: payload.storageFormat,
      })
    }
  }

  const realAttachments = attachments.filter(isRealAttachment)

  const filteredAttachments = realAttachments.filter((att) => {
    const cat = getFileTypeCategory(att.mimeType, att.name)
    if (filterType !== 'all' && cat !== filterType) return false

    const effectiveFormat: DocumentStorageFormat = att.storageFormat || 'digitale'
    if (filterFormat !== 'all' && effectiveFormat !== filterFormat) return false

    if (filterDocType !== 'all') {
      if (filterDocType === 'none') {
        if (att.docType && att.docType.trim()) return false
      } else if ((att.docType || '').toLowerCase() !== filterDocType.toLowerCase()) {
        return false
      }
    }

    if (selectedCategory !== 'all') {
      const attCats = normalizeAttCategories(att)
      if (selectedCategory === 'none') {
        if (attCats.length > 0) return false
      } else {
        if (!attCats.includes(selectedCategory)) return false
      }
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim()
      const matchesName = att.name.toLowerCase().includes(q)
      const matchesTitle = (att.title || '').toLowerCase().includes(q)
      const matchesNote = (att.note || '').toLowerCase().includes(q)
      const matchesDocType = (att.docType || '').toLowerCase().includes(q)
      const matchesFormat = effectiveFormat.includes(q)
      const formattedId = formatDocId(att.docNumber, att.date || att.createdTime).toLowerCase()
      const matchesId =
        Boolean(formattedId) &&
        (formattedId.includes(q) || String(att.docNumber || '').includes(q))
      if (
        !matchesName &&
        !matchesTitle &&
        !matchesNote &&
        !matchesDocType &&
        !matchesFormat &&
        !matchesId
      ) {
        return false
      }
    }
    return true
  })

  const editingAttachment = editingAttId
    ? realAttachments.find((a) => a.id === editingAttId) || null
    : null
  const [showHeaderPanel, setShowHeaderPanel] = useState(false)

  return (
    <div className="h-full min-h-0 flex flex-col gap-2.5 max-w-5xl w-full mx-auto">
      {/* Barra Compatta File Sempre Visibile */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 bg-white/95 dark:bg-slate-900/95 px-3 py-2 rounded-xl border border-purple-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-2 min-w-0">
          <Paperclip className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
          <span className="text-xs sm:text-sm font-extrabold text-slate-800 dark:text-white truncate">
            File ({filteredAttachments.length})
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsNewModalOpen(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-extrabold transition cursor-pointer shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nuovo</span>
          </button>
          <button
            type="button"
            onClick={() => setIsRegisterOpen(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-bold transition cursor-pointer"
            title="Apri Registro Protocollo stampabile ed esportabile CSV"
          >
            <TableProperties className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
            <span>Registro</span>
          </button>
          <button
            type="button"
            onClick={() => setIsArchiveOpen(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800 text-xs font-bold transition cursor-pointer"
            title="Apri Archivio Storico (documenti non caricati all'avvio)"
          >
            <Archive className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span className="hidden sm:inline">Archivio</span>
          </button>
          <button
            type="button"
            onClick={() => setShowHeaderPanel((v) => !v)}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
              showHeaderPanel
                ? 'bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 border-violet-300 dark:border-violet-700'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
            }`}
            title={showHeaderPanel ? 'Nascondi barra strumenti' : 'Mostra filtri e ricerca'}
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

      {/* Pannello Espandibile: Riepilogo & Filtri */}
      {showHeaderPanel && (
        <div className="shrink-0 max-h-[55dvh] overflow-y-auto space-y-2.5 pr-0.5">
      {/* Header Banner */}
      <div className="relative overflow-hidden bg-violet-600 dark:bg-zinc-950 rounded-xl p-3.5 sm:p-4 sm:px-5 text-white shadow-xs border border-violet-700 dark:border-violet-500 space-y-2">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center space-x-1.5 text-white">
              <span>Gestione File</span>
              <Paperclip className="w-5 h-5 text-violet-200 dark:text-violet-400 shrink-0" />
            </h1>
            <p className="text-violet-100 dark:text-zinc-300 text-xs sm:text-sm mt-0.5 font-medium flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{realAttachments.length} file archiviati</span>
              <span>•</span>
              <span>
                {isGoogleDriveConfigured
                  ? '🟢 Sincronizzati sul tuo Google Drive'
                  : '🟡 Salvati in locale sul dispositivo'}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsNewModalOpen(true)}
            className="flex items-center justify-center space-x-2 px-5 py-2.5 bg-[#e5d8fc] hover:bg-[#d8c5fa] dark:bg-purple-700 dark:hover:bg-purple-600 text-purple-950 dark:text-white border border-purple-300 dark:border-purple-600 rounded-2xl font-extrabold text-sm shadow-xs transition shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-purple-800 dark:text-white" />
            <span>Nuovo Documento</span>
          </button>
        </div>
      </div>

      {/* Filter and Search */}
      <div className="flex flex-col gap-3 bg-white/95 dark:bg-slate-900/90 backdrop-blur-md p-3.5 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5">
          {/* File type filters */}
          <div className="flex items-center space-x-1 bg-slate-100/80 dark:bg-slate-800 p-1.5 rounded-2xl overflow-x-auto">
            {[
              { id: 'all', label: 'Tutti' },
              { id: 'image', label: 'Immagini' },
              { id: 'pdf', label: 'PDF' },
              { id: 'doc', label: 'Documenti' },
              { id: 'audio', label: 'Note Vocali' },
              { id: 'archive', label: 'Archivi' },
            ].map((cat) => (
              <button
                key={cat.id}
                onClick={() => setFilterType(cat.id)}
                className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition cursor-pointer ${
                  filterType === cat.id
                    ? 'bg-[#efe6fd] dark:bg-purple-900/70 text-purple-950 dark:text-purple-200 border border-purple-200 dark:border-purple-700 shadow-2xs font-extrabold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Formato Cartaceo / Digitale */}
          <div className="flex items-center space-x-1 bg-slate-100/80 dark:bg-slate-800 p-1.5 rounded-2xl shrink-0">
            {(
              [
                { id: 'all', label: 'Tutti i formati' },
                { id: 'digitale', label: 'Digitale' },
                { id: 'cartaceo', label: 'Cartaceo' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilterFormat(opt.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                  filterFormat === opt.id
                    ? opt.id === 'cartaceo'
                      ? 'bg-amber-500 text-slate-950 shadow-2xs font-extrabold'
                      : 'bg-violet-600 text-white shadow-2xs font-extrabold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tipologia, Category Select & Search */}
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={filterDocType}
            onChange={(e) => setFilterDocType(e.target.value)}
            className="flex-1 sm:flex-none min-w-[150px] px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-purple-400 cursor-pointer"
          >
            <option value="all">Tutte le tipologie</option>
            <option value="none">Senza tipologia</option>
            {docTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="flex-1 sm:flex-none min-w-[150px] px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-bold text-slate-800 dark:text-slate-200 outline-none focus:ring-2 focus:ring-purple-400 cursor-pointer"
          >
            <option value="all">Tutte le categorie</option>
            <option value="none">Senza categoria</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>

          <div className="relative flex-1 sm:min-w-[200px] min-w-[160px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cerca ID (26/00001), titolo, tipologia..."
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
        <div className="flex flex-col divide-y divide-slate-200/70 dark:divide-slate-800/80 rounded-2xl bg-white/95 dark:bg-slate-900/95 border border-slate-200/85 dark:border-slate-800 overflow-hidden shadow-xs">
          {filteredAttachments.map((att) => {
            const cat = getFileTypeCategory(att.mimeType, att.name)
            const attCategories = normalizeAttCategories(att)
            const hasCustomTitle = Boolean(att.title && att.title.trim())
            const isPaper = att.storageFormat === 'cartaceo'
            const hasActualFile = att.hasFile !== false
            const formattedId = formatDocId(att.docNumber, att.date || att.createdTime)

            return (
              <div
                key={att.id}
                onClick={() => (hasActualFile ? onPreviewAttachment(att) : openEditModal(att))}
                className="group flex items-center gap-2.5 px-3 py-2 hover:bg-purple-50/70 dark:hover:bg-slate-800/70 transition cursor-pointer"
              >
                {/* Icona compatta */}
                <div
                  className={`p-1.5 rounded-lg shrink-0 ${
                    !hasActualFile
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      : cat === 'image'
                        ? 'bg-[#e6edfe] text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : cat === 'pdf'
                          ? 'bg-[#fde8ee] text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                          : cat === 'audio'
                            ? 'bg-[#e4f7ee] text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-[#f1e9fe] text-purple-800 dark:bg-purple-950/60 dark:text-purple-300'
                  }`}
                >
                  {!hasActualFile ? (
                    <Archive className="w-4 h-4" />
                  ) : (
                    <>
                      {cat === 'image' && <ImageIcon className="w-4 h-4" />}
                      {cat === 'pdf' && <FileText className="w-4 h-4" />}
                      {cat === 'audio' && <Music className="w-4 h-4" />}
                      {cat !== 'image' && cat !== 'pdf' && cat !== 'audio' && (
                        <File className="w-4 h-4" />
                      )}
                    </>
                  )}
                </div>

                {/* ID sequenziale */}
                {formattedId && (
                  <span className="inline-flex items-center text-[11px] font-extrabold px-1.5 py-0.5 rounded bg-violet-100 text-violet-900 border border-violet-300 dark:bg-violet-950/70 dark:text-violet-200 dark:border-violet-700 font-mono shrink-0">
                    {formattedId}
                  </span>
                )}

                {/* Titolo (singola riga) */}
                <span
                  className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate min-w-0 flex-1 group-hover:text-purple-800 dark:group-hover:text-purple-300 transition"
                  title={att.title || att.name}
                >
                  {hasCustomTitle ? att.title : att.name}
                </span>

                {/* Categorie compatte */}
                {attCategories.length > 0 && (
                  <div className="hidden lg:flex items-center gap-1 shrink-0 max-w-[200px] overflow-hidden">
                    {attCategories.slice(0, 2).map((cId) => {
                      const style = categoryService.getCategoryStyle(cId)
                      return (
                        <span
                          key={cId}
                          className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded border truncate ${style.badge}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${style.dot}`} />
                          <span className="truncate">{style.label}</span>
                        </span>
                      )
                    })}
                    {attCategories.length > 2 && (
                      <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        +{attCategories.length - 2}
                      </span>
                    )}
                  </div>
                )}

                {/* Tipologia */}
                {att.docType && (
                  <span className="hidden md:inline-block text-[11px] font-bold px-2 py-0.5 rounded-md border bg-purple-50 text-purple-900 border-purple-200 dark:bg-purple-950/50 dark:text-purple-200 dark:border-purple-800 shrink-0 max-w-[140px] truncate">
                    {att.docType}
                  </span>
                )}

                {/* Formato compatto Digitale / Cartaceo */}
                <span
                  className={`hidden sm:inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${
                    isPaper
                      ? 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700'
                      : 'bg-sky-50 text-sky-900 border-sky-200 dark:bg-sky-950/60 dark:text-sky-200 dark:border-sky-800'
                  }`}
                  title={isPaper ? 'Cartaceo' : 'Digitale'}
                >
                  {isPaper ? (
                    <Archive className="w-3 h-3" />
                  ) : (
                    <Monitor className="w-3 h-3" />
                  )}
                  <span className="hidden lg:inline">{isPaper ? 'Cartaceo' : 'Digitale'}</span>
                </span>

                {/* Data */}
                <span className="hidden sm:inline text-[11px] font-medium text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                  {formatDateSafe(att.date || att.createdTime)}
                </span>

                {/* Indicatore Scadenza / Pagato */}
                {(() => {
                  if (att.expiryDate && att.expiryPaid) {
                    return (
                      <span
                        className="hidden sm:inline-flex items-center gap-0.5 text-[10px] font-extrabold px-1.5 py-0.5 rounded shrink-0 bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200"
                        title={`Pagato • Scadenza originale: ${formatDateSafe(att.expiryDate)}`}
                      >
                        <Check className="w-2.5 h-2.5" />
                        <span>Pagato</span>
                      </span>
                    )
                  }
                  const exp = getExpiryStatus(att.expiryDate, att.expiryPaid)
                  if (!exp || exp.state === 'ok') return null
                  return (
                    <span
                      className={`hidden sm:inline-block text-[10px] font-extrabold px-1.5 py-0.5 rounded shrink-0 ${
                        exp.state === 'expired'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
                          : 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200'
                      }`}
                      title={`Scadenza: ${formatDateSafe(att.expiryDate)}`}
                    >
                      {exp.state === 'expired' ? 'Scaduto' : exp.daysLeft === 0 ? 'Oggi' : `${exp.daysLeft}g`}
                    </span>
                  )
                })()}

                {/* Azioni rapide */}
                <div
                  className="flex items-center gap-0.5 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => openEditModal(att)}
                    className="p-1.5 text-slate-500 hover:text-purple-700 hover:bg-purple-100/80 dark:text-slate-400 dark:hover:text-purple-300 dark:hover:bg-slate-700/80 rounded-lg transition cursor-pointer"
                    title="Modifica ID, Titolo, Tipologia, Formato, Nota e Categorie"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {att.webViewLink && hasActualFile && (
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
                  {onArchiveAttachment && !att.isLocal && isGoogleDriveConfigured && (
                    <button
                      type="button"
                      disabled={archivingId === att.id}
                      onClick={async () => {
                        setArchivingId(att.id)
                        try {
                          await onArchiveAttachment(att)
                        } finally {
                          setArchivingId(null)
                        }
                      }}
                      className="p-1.5 text-slate-400 hover:text-amber-700 hover:bg-amber-50 dark:hover:text-amber-300 dark:hover:bg-amber-950/50 rounded-lg transition cursor-pointer disabled:opacity-50"
                      title="Archivia documento (non verrà più caricato all'avvio, consultabile in Archivio)"
                    >
                      {archivingId === att.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Archive className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm(`Vuoi eliminare il documento "${att.title || att.name}"?`)) {
                        onDeleteAttachment(att.id)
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

      {/* Modale Registro Protocollo Stampabile */}
      <ProtocolRegisterModal
        isOpen={isRegisterOpen}
        attachments={realAttachments}
        onClose={() => setIsRegisterOpen(false)}
        onSelectDocument={(att) =>
          att.hasFile !== false ? onPreviewAttachment(att) : openEditModal(att)
        }
      />

      {/* Modale Archivio Storico (caricamento solo su richiesta) */}
      <ArchivedDocumentsModal
        isOpen={isArchiveOpen}
        isGoogleDriveConfigured={isGoogleDriveConfigured}
        onClose={() => setIsArchiveOpen(false)}
        onPreviewAttachment={onPreviewAttachment}
        onRestoreAttachment={async (att) => {
          if (onRestoreAttachment) await onRestoreAttachment(att)
        }}
        onDeleteAttachment={onDeleteAttachment}
      />

      {/* Modale Nuovo Documento */}
      <NewDocumentModal
        isOpen={isNewModalOpen}
        existingAttachments={realAttachments}
        defaultCategories={
          selectedCategory !== 'all' && selectedCategory !== 'none' ? [selectedCategory] : []
        }
        onClose={() => setIsNewModalOpen(false)}
        onSubmit={handleNewDocumentSubmit}
      />

      {/* Modale Modifica Dettagli Documento */}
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
                  Dettagli Documento
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 truncate">
                  {editingAttachment.hasFile === false
                    ? 'Scheda senza file allegato'
                    : `File: ${editingAttachment.name}`}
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
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-4">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    ID Sequenziale
                  </label>
                  <div className="relative flex items-center">
                    <Hash className="w-4 h-4 text-violet-600 dark:text-violet-400 absolute left-3 pointer-events-none" />
                    <input
                      type="number"
                      min={1}
                      value={editDocNumber}
                      onChange={(e) => setEditDocNumber(e.target.value)}
                      placeholder="Auto"
                      className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-violet-50/70 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800 text-sm font-extrabold text-violet-900 dark:text-violet-200 outline-none focus:ring-2 focus:ring-violet-400"
                    />
                  </div>
                </div>

                <div className="sm:col-span-8">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Formato
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => setEditStorageFormat('digitale')}
                      className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                        editStorageFormat === 'digitale'
                          ? 'bg-violet-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-700/60'
                      }`}
                    >
                      <Monitor className="w-3.5 h-3.5" />
                      <span>Digitale</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditStorageFormat('cartaceo')}
                      className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                        editStorageFormat === 'cartaceo'
                          ? 'bg-amber-500 text-slate-950 shadow-xs'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-700/60'
                      }`}
                    >
                      <Archive className="w-3.5 h-3.5" />
                      <span>Cartaceo</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-6">
                  <label className="block text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Titolo personalizzato
                  </label>
                  <input
                    type="text"
                    autoFocus
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    placeholder="es. Fattura Elettricità, Contratto..."
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm sm:text-base font-bold text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-purple-400"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Data
                  </label>
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full px-2.5 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-purple-400"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Scadenza
                  </label>
                  <input
                    type="date"
                    value={editExpiryDate}
                    onChange={(e) => {
                      setEditExpiryDate(e.target.value)
                      if (!e.target.value) setEditExpiryPaid(false)
                    }}
                    className="w-full px-2.5 py-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-amber-200 dark:border-amber-800/70 text-xs sm:text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-400"
                  />
                  {editExpiryDate && (
                    <label className="mt-1.5 flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300 cursor-pointer select-none">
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

              <DocumentTypePicker value={editDocType} onChange={setEditDocType} />

              <div>
                <label className="block text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                  Nota / Appunti / Dove si trova
                </label>
                <textarea
                  rows={3}
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  placeholder="Inserisci una nota, una scadenza o la posizione della cartella cartacea..."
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
