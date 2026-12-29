import React, { useState, useEffect, useRef } from 'react'
import {
  X,
  Upload,
  FileText,
  Archive,
  Monitor,
  Loader2,
  Check,
  Hash,
  Trash2,
  Sparkles,
  Camera,
} from 'lucide-react'
import type { DocumentStorageFormat, UploadedAttachment } from '../types/attachment.ts'
import { formatDocId, getNextDocNumber } from '../types/attachment.ts'
import { formatFileSize } from '../utils/file.ts'
import { geminiService } from '../services/geminiService.ts'
import { documentTypeService } from '../services/documentTypeService.ts'
import { DocumentTypePicker } from './DocumentTypePicker.tsx'
import { CategoryPicker } from './CategoryPicker.tsx'
import { CameraScannerModal } from './CameraScannerModal.tsx'

export interface NewDocumentSubmitPayload {
  title: string
  note: string
  date: string
  expiryDate: string
  docNumber: number
  docType: string
  storageFormat: DocumentStorageFormat
  categories: string[]
  files: File[]
}

interface NewDocumentModalProps {
  isOpen: boolean
  existingAttachments: UploadedAttachment[]
  defaultCategories?: string[]
  onClose: () => void
  onSubmit: (payload: NewDocumentSubmitPayload) => Promise<void>
}

export const NewDocumentModal: React.FC<NewDocumentModalProps> = ({
  isOpen,
  existingAttachments,
  defaultCategories = [],
  onClose,
  onSubmit,
}) => {
  const [title, setTitle] = useState('')
  const [docType, setDocType] = useState('')
  const [storageFormat, setStorageFormat] = useState<DocumentStorageFormat>('digitale')
  const [docNumber, setDocNumber] = useState<number>(1)
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [expiryDate, setExpiryDate] = useState('')
  const [note, setNote] = useState('')
  const [categories, setCategories] = useState<string[]>([])
  const [files, setFiles] = useState<File[]>([])
  const [dragActive, setDragActive] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isScannerOpen, setIsScannerOpen] = useState(false)
  const [isAnalyzingAi, setIsAnalyzingAi] = useState(false)
  const [aiStatus, setAiStatus] = useState<string | null>(null)
  const [aiError, setAiError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!isOpen) return
    setTitle('')
    setDocType('')
    setStorageFormat('digitale')
    setDocNumber(getNextDocNumber(existingAttachments))
    setDate(new Date().toISOString().slice(0, 10))
    setExpiryDate('')
    setNote('')
    setCategories(defaultCategories)
    setFiles([])
    setDragActive(false)
    setAiStatus(null)
    setAiError(null)
    setIsScannerOpen(false)
    setError(null)
  }, [isOpen])

  if (!isOpen) return null

  function addFileList(incoming: File[]) {
    if (incoming.length === 0) return
    setFiles((prev) => [...prev, ...incoming])
    if (!title.trim() && incoming.length === 1) {
      const baseName = incoming[0].name.replace(/\.[^/.]+$/, '')
      setTitle(baseName)
    }
    setError(null)
  }

  function addFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return
    addFileList(Array.from(fileList))
  }

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index))
  }

  async function handleAnalyzeWithGemini() {
    const firstFile = files[0]
    if (!firstFile) return
    setIsAnalyzingAi(true)
    setAiStatus(null)
    setAiError(null)
    setIsScannerOpen(false)
    setError(null)
    try {
      const result = await geminiService.analyzeDocument(firstFile, documentTypeService.getTypes())
      if (result.title) setTitle(result.title)
      if (result.date) setDate(result.date)
      if (result.expiryDate) setExpiryDate(result.expiryDate)
      if (result.docType) setDocType(result.docType)
      if (result.note) setNote(result.note)
      setAiStatus(
        `Compilato con ${result.modelUsed || 'Gemini'} — verifica i campi e premi Salva.`
      )
    } catch (err: any) {
      setAiError(err?.message || 'Analisi Gemini OCR non riuscita.')
    } finally {
      setIsAnalyzingAi(false)
    }
  }

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim() && files.length === 0) {
      setError('Inserisci almeno un titolo oppure trascina un documento.')
      return
    }
    setIsSaving(true)
    setError(null)
    try {
      await onSubmit({
        title: title.trim(),
        note: note.trim(),
        date: date || new Date().toISOString().slice(0, 10),
        expiryDate: expiryDate.trim(),
        docNumber: docNumber > 0 ? Math.floor(docNumber) : getNextDocNumber(existingAttachments),
        docType: docType.trim(),
        storageFormat,
        categories,
        files,
      })
      onClose()
    } catch (err) {
      console.error('[NewDocumentModal] Errore salvataggio documento:', err)
      setError('Si è verificato un errore durante il salvataggio. Riprova.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/55 backdrop-blur-sm animate-in fade-in duration-150 safe-top safe-bottom"
      onClick={onClose}
    >
      <form
        onSubmit={handleFormSubmit}
        className="relative w-full max-w-xl max-h-[92dvh] bg-[#fcfbf9] dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-r from-[#f3edfe] via-[#fcfbf9] to-[#e7f3fe] dark:from-slate-800 dark:to-slate-900 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-violet-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-lg font-extrabold text-slate-900 dark:text-white truncate">
                Nuovo Documento
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                Cataloga un documento digitale o cartaceo di casa
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 rounded-xl hover:bg-white/80 dark:hover:bg-slate-800 transition shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4">
          {error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs font-bold">
              {error}
            </div>
          )}

          {/* Riga 1: ID Sequenziale + Opzione Cartaceo / Digitale */}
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
                  value={docNumber}
                  onChange={(e) => setDocNumber(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-violet-50/70 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-800 text-sm font-extrabold text-violet-900 dark:text-violet-200 outline-none focus:ring-2 focus:ring-violet-400"
                />
              </div>
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                Riferimento: <span className="font-extrabold text-violet-700 dark:text-violet-300">{formatDocId(docNumber, date)}</span>
              </p>
            </div>

            <div className="sm:col-span-8">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                Formato documento
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setStorageFormat('digitale')}
                  className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                    storageFormat === 'digitale'
                      ? 'bg-violet-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-700/60'
                  }`}
                >
                  <Monitor className="w-4 h-4" />
                  <span>Digitale</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStorageFormat('cartaceo')}
                  className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs sm:text-sm font-extrabold transition cursor-pointer ${
                    storageFormat === 'cartaceo'
                      ? 'bg-amber-500 text-slate-950 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-700/60'
                  }`}
                >
                  <Archive className="w-4 h-4" />
                  <span>Cartaceo</span>
                </button>
              </div>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1">
                {storageFormat === 'cartaceo'
                  ? 'Per i documenti di casa: puoi salvare anche senza caricare un file.'
                  : 'Documento salvato in formato digitale con file allegato.'}
              </p>
            </div>
          </div>

          {/* Riga 2: Titolo + Data + Scadenza */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                Titolo
              </label>
              <input
                type="text"
                autoFocus
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value)
                  if (error) setError(null)
                }}
                placeholder="es. Contratto luce, Garanzia lavatrice..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-violet-400"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                Data
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-2.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-violet-400"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                Scadenza
              </label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                title="Scadenza opzionale (es. bolletta, garanzia, assicurazione)"
                className="w-full px-2.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-amber-200 dark:border-amber-800/70 text-xs sm:text-sm font-bold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>
          </div>

          {/* Tipologia di documento (con gestione manuale) */}
          <DocumentTypePicker value={docType} onChange={setDocType} />

          {/* Area Trascinamento / Selezione / Scansione Fotocamera */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                File documento / Scanner
              </label>
              <button
                type="button"
                onClick={() => setIsScannerOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-100 hover:bg-violet-200 dark:bg-violet-950/70 dark:hover:bg-violet-900/70 text-violet-900 dark:text-violet-200 border border-violet-300 dark:border-violet-700 text-xs font-extrabold transition cursor-pointer"
                title="Apri la fotocamera per scansionare il documento"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Scansiona</span>
              </button>
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => {
                  addFiles(e.target.files)
                  e.target.value = ''
                }}
                className="sr-only"
              />
            </div>
            <div
              onClick={() => fileInputRef.current?.click()}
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
                  addFiles(e.dataTransfer.files)
                }
              }}
              className={`border-2 border-dashed rounded-2xl p-5 text-center transition cursor-pointer ${
                dragActive
                  ? 'border-violet-500 bg-violet-50 dark:bg-violet-950/30'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:border-violet-400 hover:bg-violet-50/40 dark:hover:bg-slate-800'
              }`}
            >
              <Upload className="w-6 h-6 text-violet-600 dark:text-violet-400 mx-auto mb-1.5" />
              <p className="text-sm font-bold text-slate-800 dark:text-white">
                Trascina qui il documento oppure clicca per sceglierlo
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                PDF, immagini, foto di documenti cartacei, ricevute, Word...
              </p>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                onChange={(e) => {
                  addFiles(e.target.files)
                  e.target.value = ''
                }}
                className="sr-only"
              />
            </div>

            {files.length > 0 && (
              <div className="space-y-1.5">
                {files.map((file, idx) => (
                  <div
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-violet-50/80 dark:bg-slate-800 border border-violet-200/80 dark:border-slate-700"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {file.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {formatFileSize(file.size)}
                          {files.length > 1 ? ` • ID ${formatDocId(docNumber + idx, date)}` : ''}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
                      title="Rimuovi file"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                {(files[0].type.startsWith('image/') ||
                  files[0].type === 'application/pdf' ||
                  /\.(pdf|jpe?g|png|webp)$/i.test(files[0].name)) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    {geminiService.hasApiKey() ? (
                      <button
                        type="button"
                        disabled={isAnalyzingAi}
                        onClick={handleAnalyzeWithGemini}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white text-xs font-extrabold transition cursor-pointer shadow-2xs disabled:opacity-60"
                      >
                        {isAnalyzingAi ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        <span>{isAnalyzingAi ? 'Lettura AI in corso...' : 'Compila con Gemini AI'}</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        <span>Per OCR automatico, imposta la Gemini API Key nell&apos;assistente AI</span>
                      </span>
                    )}
                    {aiStatus && (
                      <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                        {aiStatus}
                      </span>
                    )}
                    {aiError && (
                      <div className="w-full px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-[11px] font-bold">
                        {aiError}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Nota / Ubicazione */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
              Nota / Dove si trova (facoltativa)
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                storageFormat === 'cartaceo'
                  ? 'es. Cartella blu in studio, ripiano 2, scadenza 2027...'
                  : 'Inserisci note o scadenze utili su questo documento...'
              }
              className="w-full p-3 rounded-xl bg-[#fffbeb] dark:bg-slate-800 border border-amber-200 dark:border-slate-700 text-sm font-medium text-slate-900 dark:text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-amber-400 resize-none"
            />
          </div>

          {/* Categorie */}
          <CategoryPicker
            values={categories}
            onChange={setCategories}
            label="Categorie Documento"
          />
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-slate-200/80 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-800/60 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 rounded-xl transition cursor-pointer"
          >
            Annulla
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex items-center space-x-2 px-5 py-2.5 text-sm font-extrabold text-white bg-violet-600 hover:bg-violet-700 rounded-xl shadow-xs transition cursor-pointer disabled:opacity-50"
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Check className="w-4 h-4" />
            )}
            <span>
              {files.length > 1
                ? `Salva ${files.length} Documenti`
                : 'Salva Documento'}
            </span>
          </button>
        </div>
      </form>

      <CameraScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        onCapture={(file) => addFileList([file])}
        onFallbackFilePicker={() => cameraInputRef.current?.click()}
      />
    </div>
  )
}
