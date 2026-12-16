import React, { useState, useEffect, useRef } from 'react'
import {
  StickyNote,
  Plus,
  Search,
  Pin,
  Trash2,
  Sparkles,
  Share2,
  ChevronDown,
  ChevronUp,
  Pencil,
  Mic,
  Square,
  Play,
  X,
  Loader2,
  SlidersHorizontal,
} from 'lucide-react'
import {
  NOTE_COLORS,
  normalizeNoteCategories,
  type AppNoteItem,
  type NoteColor,
} from '../types/note.ts'
import type { UploadedAttachment } from '../types/attachment.ts'
import { categoryService, type AppCategoryItem } from '../services/categoryService.ts'
import { formatDateSafe } from '../utils/date.ts'
import { ShareNoteModal } from './ShareNoteModal.tsx'

interface NotesViewProps {
  notes: AppNoteItem[]
  attachments?: UploadedAttachment[]
  onOpenNoteModal: (note?: AppNoteItem) => void
  onQuickAddNote: (content: string, color: NoteColor, categoryId?: string) => void
  onCreateVoiceNote: (
    file: File,
    color: NoteColor,
    categoryId?: string,
    transcript?: string,
    durationSec?: number
  ) => Promise<void>
  onTogglePinNote: (id: string) => void
  onDeleteNote: (id: string) => void
  onPreviewAttachment?: (att: UploadedAttachment) => void
}

export const NotesView: React.FC<NotesViewProps> = ({
  notes,
  attachments = [],
  onOpenNoteModal,
  onQuickAddNote,
  onCreateVoiceNote,
  onTogglePinNote,
  onDeleteNote,
  onPreviewAttachment,
}) => {
  const [quickText, setQuickText] = useState('')
  const [quickColor, setQuickColor] = useState<NoteColor>('yellow')
  const [filterCategory, setFilterCategory] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [categories, setCategories] = useState<AppCategoryItem[]>(categoryService.getCategories())
  const [shareNote, setShareNote] = useState<AppNoteItem | null>(null)
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({})

  // Registrazione nota vocale veloce ("Premo e parlo")
  const [isRecordingVoice, setIsRecordingVoice] = useState(false)
  const [isSavingVoice, setIsSavingVoice] = useState(false)
  const [voiceSeconds, setVoiceSeconds] = useState(0)
  const [voiceTranscript, setVoiceTranscript] = useState('')
  const [voiceError, setVoiceError] = useState<string | null>(null)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const mediaStreamRef = useRef<MediaStream | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const voiceTimerRef = useRef<any>(null)
  const recognitionRef = useRef<any>(null)
  const voiceActionRef = useRef<'save' | 'cancel'>('save')
  const voiceSecondsRef = useRef(0)
  const voiceTranscriptRef = useRef('')

  useEffect(() => {
    return () => {
      if (voiceTimerRef.current) clearInterval(voiceTimerRef.current)
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop())
      }
      try {
        recognitionRef.current?.stop()
      } catch {}
    }
  }, [])

  function formatVoiceTime(sec: number): string {
    const m = Math.floor(sec / 60)
    const s = sec % 60
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }

  async function startQuickVoiceRecording() {
    if (isRecordingVoice || isSavingVoice) return
    setVoiceError(null)
    setVoiceTranscript('')
    voiceTranscriptRef.current = ''
    setVoiceSeconds(0)
    voiceSecondsRef.current = 0
    audioChunksRef.current = []
    voiceActionRef.current = 'save'

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      mediaStreamRef.current = stream
      const recorder = new MediaRecorder(stream)
      mediaRecorderRef.current = recorder

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data)
      }

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop())
        mediaStreamRef.current = null
        if (voiceTimerRef.current) {
          clearInterval(voiceTimerRef.current)
          voiceTimerRef.current = null
        }
        try {
          recognitionRef.current?.stop()
        } catch {}

        if (voiceActionRef.current === 'cancel') {
          setIsRecordingVoice(false)
          return
        }

        const mimeType = recorder.mimeType || 'audio/webm'
        const blob = new Blob(audioChunksRef.current, { type: mimeType })
        if (blob.size === 0) {
          setIsRecordingVoice(false)
          return
        }

        setIsSavingVoice(true)
        try {
          const now = new Date()
          const pad = (n: number) => String(n).padStart(2, '0')
          const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(
            now.getHours()
          )}${pad(now.getMinutes())}${pad(now.getSeconds())}`
          const ext = mimeType.includes('mp4') || mimeType.includes('m4a') ? 'm4a' : 'webm'
          const file = new File([blob], `Nota_Vocale_${stamp}.${ext}`, { type: mimeType })
          const activeCat =
            filterCategory !== 'all' && filterCategory !== 'none' ? filterCategory : undefined

          await onCreateVoiceNote(
            file,
            quickColor,
            activeCat,
            voiceTranscriptRef.current.trim() || undefined,
            voiceSecondsRef.current
          )
        } catch (err) {
          console.error('Errore salvataggio nota vocale:', err)
          setVoiceError('Impossibile salvare la nota vocale.')
        } finally {
          setIsSavingVoice(false)
          setIsRecordingVoice(false)
          setVoiceTranscript('')
          voiceTranscriptRef.current = ''
        }
      }

      recorder.start()
      setIsRecordingVoice(true)

      voiceTimerRef.current = setInterval(() => {
        voiceSecondsRef.current += 1
        setVoiceSeconds(voiceSecondsRef.current)
      }, 1000)

      // Trascrizione vocale live opzionale se supportata dal browser
      const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
      if (SpeechRec) {
        try {
          const rec = new SpeechRec()
          rec.lang = 'it-IT'
          rec.continuous = true
          rec.interimResults = true
          rec.onresult = (event: any) => {
            let full = ''
            for (let i = 0; i < event.results.length; i++) {
              full += event.results[i][0].transcript + ' '
            }
            const clean = full.trim()
            voiceTranscriptRef.current = clean
            setVoiceTranscript(clean)
          }
          rec.onerror = () => {}
          rec.start()
          recognitionRef.current = rec
        } catch {}
      }
    } catch (err) {
      console.error('Microfono non disponibile:', err)
      setVoiceError('Accesso al microfono negato o non supportato.')
      setIsRecordingVoice(false)
    }
  }

  function stopAndSaveVoiceRecording() {
    if (!mediaRecorderRef.current || !isRecordingVoice) return
    voiceActionRef.current = 'save'
    mediaRecorderRef.current.stop()
  }

  function cancelVoiceRecording() {
    if (!mediaRecorderRef.current || !isRecordingVoice) return
    voiceActionRef.current = 'cancel'
    mediaRecorderRef.current.stop()
  }

  function toggleExpand(id: string) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  useEffect(() => {
    return categoryService.subscribe(setCategories)
  }, [])

  function handleQuickSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!quickText.trim()) return
    const activeCat =
      filterCategory !== 'all' && filterCategory !== 'none' ? filterCategory : undefined
    onQuickAddNote(quickText.trim(), quickColor, activeCat)
    setQuickText('')
  }

  const filteredNotes = notes
    .filter((n) => {
      if (filterCategory !== 'all') {
        const cats = normalizeNoteCategories(n)
        if (filterCategory === 'none') {
          if (cats.length > 0) return false
        } else {
          if (!cats.includes(filterCategory)) return false
        }
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const matchTitle = (n.title || '').toLowerCase().includes(q)
        const matchContent = (n.content || '').toLowerCase().includes(q)
        return matchTitle || matchContent
      }

      return true
    })
    .sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) {
        return a.pinned ? -1 : 1
      }
      return (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt)
    })

  const colorList = Object.keys(NOTE_COLORS) as NoteColor[]
  const [showHeaderPanel, setShowHeaderPanel] = useState(false)

  return (
    <div className="h-full min-h-0 flex flex-col gap-2.5 max-w-6xl w-full mx-auto">
      {/* Barra Compatta Note Sempre Visibile */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 bg-white/95 dark:bg-slate-900/95 px-3 py-2 rounded-xl border border-amber-200/80 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-2 min-w-0">
          <StickyNote className="w-4 h-4 text-amber-500 shrink-0" />
          <span className="text-xs sm:text-sm font-extrabold text-slate-800 dark:text-white truncate">
            Note &amp; Post-it ({filteredNotes.length})
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenNoteModal()}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold transition cursor-pointer shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Post-it</span>
          </button>
          <button
            type="button"
            onClick={() => setShowHeaderPanel((v) => !v)}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
              showHeaderPanel
                ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
            }`}
            title={showHeaderPanel ? 'Nascondi barra strumenti' : 'Mostra nota rapida, vocale e filtri'}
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

      {/* Pannello Espandibile: Quick Post-it, Vocale e Filtri */}
      {showHeaderPanel && (
        <div className="shrink-0 max-h-[55dvh] overflow-y-auto space-y-2.5 pr-0.5">
      {/* Top Banner Vivace & Quick Post-it Bar */}
      <div className="relative overflow-hidden bg-amber-500 dark:bg-zinc-950 rounded-xl p-3.5 sm:p-4 sm:px-5 text-slate-950 dark:text-white shadow-xs border border-amber-600 dark:border-amber-500">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center space-x-1.5 text-slate-950 dark:text-white">
              <span>Note &amp; Post-it</span>
              <Sparkles className="w-4 h-4 text-slate-950 dark:text-amber-400 shrink-0" />
            </h1>
            <p className="text-slate-900 dark:text-zinc-300 text-xs sm:text-sm mt-0.5 font-semibold">
              {notes.length} {notes.length === 1 ? 'post-it salvato' : 'post-it salvati'} • appunti rapidi sempre leggibili
            </p>
          </div>

          <button
            onClick={() => onOpenNoteModal()}
            className="flex items-center justify-center space-x-2 px-5 py-3 bg-[#fde6b0] hover:bg-[#fbd98d] dark:bg-amber-700 dark:hover:bg-amber-600 text-amber-950 dark:text-white border border-amber-300 dark:border-amber-600 rounded-2xl font-extrabold text-sm sm:text-base shadow-xs transition shrink-0 cursor-pointer"
          >
            <Plus className="w-5 h-5 text-amber-800 dark:text-white" />
            <span>Nuovo Post-it</span>
          </button>
        </div>

        {/* Quick Post-it Input + Tasto Nota Vocale discreto */}
        <form onSubmit={handleQuickSubmit} className="relative z-10 space-y-2.5">
          {isRecordingVoice ? (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white dark:bg-zinc-900 border-2 border-rose-500 shadow-xs">
              <div className="flex items-center space-x-2.5 min-w-0 flex-1">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-ping shrink-0" />
                <span className="text-xs font-mono font-extrabold text-rose-600 dark:text-rose-400 shrink-0">
                  {formatVoiceTime(voiceSeconds)}
                </span>
                <span className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-zinc-200 truncate">
                  {voiceTranscript || 'Parla ora... registrazione nota vocale'}
                </span>
              </div>
              <div className="flex items-center space-x-1.5 shrink-0">
                <button
                  type="button"
                  onClick={cancelVoiceRecording}
                  disabled={isSavingVoice}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:hover:bg-zinc-800 transition cursor-pointer"
                  title="Annulla registrazione"
                >
                  <X className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={stopAndSaveVoiceRecording}
                  disabled={isSavingVoice}
                  className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer disabled:opacity-60"
                >
                  {isSavingVoice ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Square className="w-3 h-3 fill-current" />
                  )}
                  <span>{isSavingVoice ? 'Salvataggio...' : 'Salva vocale'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="relative flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={quickText}
                  onChange={(e) => setQuickText(e.target.value)}
                  placeholder="Scrivi un post-it veloce qui e premi Invio..."
                  className="w-full pl-4 pr-24 py-3 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 text-slate-900 dark:text-white placeholder-slate-400 text-sm sm:text-base font-medium focus:outline-none focus:ring-2 focus:ring-amber-500 transition shadow-2xs"
                />
                <button
                  type="submit"
                  disabled={!quickText.trim()}
                  className="absolute right-1.5 top-1.5 bottom-1.5 px-3.5 bg-slate-900 hover:bg-slate-800 dark:bg-amber-500 dark:hover:bg-amber-400 text-white dark:text-slate-950 disabled:opacity-40 rounded-lg font-bold text-xs sm:text-sm transition flex items-center cursor-pointer"
                >
                  <span>Attacca</span>
                </button>
              </div>

              <button
                type="button"
                onClick={startQuickVoiceRecording}
                disabled={isSavingVoice}
                className="p-3 rounded-xl bg-white/90 hover:bg-white dark:bg-zinc-900 dark:hover:bg-zinc-800 text-slate-800 dark:text-amber-400 border border-slate-200 dark:border-zinc-700 shadow-2xs transition cursor-pointer shrink-0"
                title="Nota vocale veloce: premi e parla"
                aria-label="Crea nota vocale"
              >
                <Mic className="w-5 h-5" />
              </button>
            </div>
          )}

          {voiceError && (
            <p className="text-xs font-bold text-rose-800 dark:text-rose-300 bg-white/80 dark:bg-zinc-900 px-3 py-1.5 rounded-lg">
              {voiceError}
            </p>
          )}

          <div className="flex items-center space-x-2.5">
            <span className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300">Colore pastello:</span>
            {colorList.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setQuickColor(c)}
                className={`w-6 h-6 rounded-full ${NOTE_COLORS[c].dot} border border-slate-400/50 transition cursor-pointer ${
                  quickColor === c ? 'ring-2 ring-slate-700 dark:ring-white scale-110' : 'opacity-80 hover:opacity-100'
                }`}
                title={NOTE_COLORS[c].label}
              />
            ))}
          </div>
        </form>
      </div>

      {/* Filter & Search Bar (Uniformata con Task, Agenda e Allegati) */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md p-3 sm:p-3.5 rounded-2xl sm:rounded-3xl border border-white/80 dark:border-slate-800 shadow-md shadow-indigo-950/5">
        <div className="flex items-center space-x-2 text-xs font-black text-slate-600 dark:text-slate-300 px-1">
          <StickyNote className="w-4 h-4 text-amber-500 shrink-0" />
          <span>Bacheca Post-it ({filteredNotes.length})</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="flex-1 sm:flex-none min-w-0 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer"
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
              placeholder="Cerca nelle note..."
              className="w-full pl-8 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 outline-none focus:ring-2 focus:ring-amber-500 font-medium"
            />
          </div>
        </div>
      </div>
        </div>
      )}

      {/* Post-it Board Grid in frame indipendente */}
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain rounded-2xl border border-amber-200/70 dark:border-slate-800 bg-white/50 dark:bg-slate-950/30 p-2 sm:p-3 pb-6">
      {filteredNotes.length === 0 ? (
        <div className="text-center py-16 bg-white/90 dark:bg-slate-900/90 rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 p-8 shadow-sm">
          <StickyNote className="w-12 h-12 text-amber-300 dark:text-amber-700 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-700 dark:text-slate-300">
            Nessuna nota Post-it trovata
          </h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            Scrivi un appunto veloce nella barra in alto o clicca su "Nuovo Post-it".
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
          {filteredNotes.map((note) => {
            const cConf = NOTE_COLORS[note.color || 'yellow']
            const noteCats = normalizeNoteCategories(note)
            const isExpanded = Boolean(expandedIds[note.id])
            const mobileTitle =
              note.title?.trim() || note.content.split('\n')[0]?.trim() || 'Nota senza titolo'

            return (
              <div
                key={note.id}
                onClick={() => {
                  if (typeof window !== 'undefined' && window.innerWidth < 640) {
                    toggleExpand(note.id)
                  } else {
                    onOpenNoteModal(note)
                  }
                }}
                className={`group relative rounded-2xl rounded-br-none border-2 shadow-sm sm:shadow-md hover:shadow-xl sm:hover:-translate-y-1 transition-all duration-200 cursor-pointer flex flex-col justify-between ${
                  isExpanded ? 'p-4' : 'px-3.5 py-2.5'
                } sm:p-5 sm:min-h-[170px] ${cConf.card} ${cConf.border}`}
              >
                {/* Top Tape / Pin Bar */}
                <div className={`flex items-center sm:items-start justify-between gap-2 ${isExpanded ? 'mb-2' : 'mb-0 sm:mb-2'}`}>
                  <div className="min-w-0 flex-1 flex items-center space-x-1.5 sm:block">
                    {note.pinned && (
                      <Pin className={`w-3.5 h-3.5 shrink-0 sm:hidden fill-current ${cConf.pin}`} />
                    )}
                    {/* Titolo compatto su mobile quando compresso; titolo standard su espanso/desktop */}
                    <h3
                      className={`text-sm sm:text-lg font-extrabold tracking-tight leading-snug ${
                        isExpanded
                          ? 'break-words'
                          : 'truncate sm:whitespace-normal sm:break-words'
                      } ${!note.title ? 'sm:hidden' : ''}`}
                    >
                      {note.title?.trim() || mobileTitle}
                    </h3>
                  </div>

                  <div
                    className="flex items-center space-x-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className={`${isExpanded ? 'flex' : 'hidden sm:flex'} items-center space-x-1`}>
                      <button
                        type="button"
                        onClick={() => onOpenNoteModal(note)}
                        className="sm:hidden p-1.5 rounded-lg opacity-65 hover:opacity-100 hover:bg-black/10 dark:hover:bg-white/10 transition cursor-pointer"
                        title="Modifica nota"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setShareNote(note)}
                        className="p-1.5 rounded-lg opacity-55 hover:opacity-100 hover:text-indigo-600 hover:bg-black/10 dark:hover:bg-white/10 transition cursor-pointer"
                        title="Condividi nota (WhatsApp / Logo)"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onTogglePinNote(note.id)}
                        className={`p-1.5 rounded-lg transition hover:bg-black/10 dark:hover:bg-white/10 ${
                          note.pinned ? cConf.pin : 'opacity-45 hover:opacity-100'
                        }`}
                        title={note.pinned ? 'Rimuovi fissaggio' : 'Fissa in alto'}
                      >
                        <Pin className={`w-3.5 h-3.5 ${note.pinned ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm('Vuoi eliminare questo Post-it?')) {
                            onDeleteNote(note.id)
                          }
                        }}
                        className="p-1.5 rounded-lg opacity-45 hover:opacity-100 hover:text-rose-600 hover:bg-black/10 dark:hover:bg-white/10 transition"
                        title="Elimina nota"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleExpand(note.id)}
                      className="sm:hidden p-1 rounded-lg opacity-60 hover:opacity-100 transition cursor-pointer"
                      aria-label={isExpanded ? 'Comprimi nota' : 'Espandi nota'}
                    >
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Body text */}
                <p
                  onClick={(e) => {
                    if (typeof window !== 'undefined' && window.innerWidth < 640 && isExpanded) {
                      e.stopPropagation()
                      onOpenNoteModal(note)
                    }
                  }}
                  className={`${
                    isExpanded ? 'block' : 'hidden sm:block'
                  } text-sm sm:text-base font-medium whitespace-pre-wrap break-words flex-1 leading-relaxed`}
                >
                  {note.content}
                </p>

                {note.audioAttachmentId && onPreviewAttachment && (
                  <div
                    className={`${isExpanded ? 'block' : 'hidden sm:block'} mt-2.5`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        const found = attachments.find((a) => a.id === note.audioAttachmentId)
                        onPreviewAttachment(
                          found || {
                            id: note.audioAttachmentId!,
                            name: note.audioAttachmentName || 'Nota_Vocale.webm',
                            title: note.title || 'Nota vocale',
                            mimeType: 'audio/webm',
                            size: 0,
                            createdTime: note.createdAt,
                          }
                        )
                      }}
                      className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-900/10 hover:bg-slate-900/20 dark:bg-white/15 dark:hover:bg-white/25 text-xs font-bold transition cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Ascolta nota vocale</span>
                    </button>
                  </div>
                )}

                {/* Footer: Categories & Date + Folded Corner */}
                <div
                  className={`${
                    isExpanded ? 'flex' : 'hidden sm:flex'
                  } mt-3 sm:mt-4 pt-2 sm:pt-2.5 border-t border-black/10 dark:border-white/10 flex-wrap items-center justify-between gap-1.5`}
                >
                  <div className="flex flex-wrap items-center gap-1">
                    {noteCats.map((cId) => {
                      const st = categoryService.getCategoryStyle(cId)
                      return (
                        <span
                          key={cId}
                          className={`inline-flex items-center space-x-1 text-[10px] font-bold px-2 py-0.5 rounded-md border ${st.badge}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                          <span>{st.label}</span>
                        </span>
                      )
                    })}
                  </div>
                  <span className="text-[10px] font-bold opacity-65 ml-auto pr-3">
                    {formatDateSafe(note.updatedAt || note.createdAt, 'd MMM')}
                  </span>
                </div>

                {/* Angolo piegato effetto Post-it */}
                <div
                  className={`pointer-events-none absolute bottom-0 right-0 w-0 h-0 border-r-transparent ${
                    isExpanded
                      ? 'border-t-[16px] border-r-[16px]'
                      : 'border-t-[10px] border-r-[10px] sm:border-t-[16px] sm:border-r-[16px]'
                  } ${cConf.fold} opacity-80`}
                />
              </div>
            )
          })}
        </div>
      )}
      </div>

      {shareNote && (
        <ShareNoteModal
          note={shareNote}
          onClose={() => setShareNote(null)}
        />
      )}
    </div>
  )
}

