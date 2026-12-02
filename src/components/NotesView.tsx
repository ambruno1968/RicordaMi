import React, { useState, useEffect } from 'react'
import {
  StickyNote,
  Plus,
  Search,
  Pin,
  Trash2,
  Sparkles,
  Share2,
} from 'lucide-react'
import {
  NOTE_COLORS,
  normalizeNoteCategories,
  type AppNoteItem,
  type NoteColor,
} from '../types/note.ts'
import { categoryService, type AppCategoryItem } from '../services/categoryService.ts'
import { formatDateSafe } from '../utils/date.ts'
import { ShareNoteModal } from './ShareNoteModal.tsx'

interface NotesViewProps {
  notes: AppNoteItem[]
  onOpenNoteModal: (note?: AppNoteItem) => void
  onQuickAddNote: (content: string, color: NoteColor, categoryId?: string) => void
  onTogglePinNote: (id: string) => void
  onDeleteNote: (id: string) => void
}

export const NotesView: React.FC<NotesViewProps> = ({
  notes,
  onOpenNoteModal,
  onQuickAddNote,
  onTogglePinNote,
  onDeleteNote,
}) => {
  const [quickText, setQuickText] = useState('')
  const [quickColor, setQuickColor] = useState<NoteColor>('yellow')
  const [filterCategory, setFilterCategory] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [categories, setCategories] = useState<AppCategoryItem[]>(categoryService.getCategories())
  const [shareNote, setShareNote] = useState<AppNoteItem | null>(null)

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

  return (
    <div className="space-y-4 sm:space-y-6 max-w-6xl mx-auto pb-8 sm:pb-12">
      {/* Top Pastel Banner & Quick Post-it Bar */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#fff5d6] via-[#ffecd9] to-[#fde8ef] dark:from-slate-800 dark:via-amber-950/45 dark:to-slate-800 rounded-2xl p-3.5 sm:p-4 sm:px-5 text-slate-800 dark:text-white shadow-sm border border-amber-200/80 dark:border-slate-700">
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center space-x-1.5 text-slate-900 dark:text-white">
              <span>Note &amp; Post-it</span>
              <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
            </h1>
            <p className="text-slate-700 dark:text-slate-300 text-xs sm:text-sm mt-0.5 font-medium">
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

        {/* Quick Post-it Input */}
        <form onSubmit={handleQuickSubmit} className="relative z-10 space-y-3">
          <div className="relative">
            <input
              type="text"
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              placeholder="Scrivi un post-it veloce qui e premi Invio..."
              className="w-full pl-5 pr-28 py-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 text-sm sm:text-base font-medium focus:outline-none focus:ring-2 focus:ring-amber-400 transition shadow-2xs"
            />
            <button
              type="submit"
              disabled={!quickText.trim()}
              className="absolute right-2 top-2 bottom-2 px-4 bg-[#fde8b8] hover:bg-[#fbdb96] dark:bg-amber-700 text-amber-950 dark:text-white disabled:opacity-40 rounded-xl font-extrabold text-sm transition flex items-center space-x-1 cursor-pointer border border-amber-300/80 dark:border-amber-600"
            >
              <span>Attacca</span>
            </button>
          </div>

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

      {/* Post-it Board Grid */}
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
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filteredNotes.map((note) => {
            const cConf = NOTE_COLORS[note.color || 'yellow']
            const noteCats = normalizeNoteCategories(note)

            return (
              <div
                key={note.id}
                onClick={() => onOpenNoteModal(note)}
                className={`group relative rounded-2xl rounded-br-none border-2 p-4 sm:p-5 shadow-md hover:shadow-xl hover:-translate-y-1 transition-all duration-200 cursor-pointer flex flex-col justify-between min-h-[170px] ${cConf.card} ${cConf.border}`}
              >
                {/* Top Tape / Pin Bar */}
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="min-w-0 flex-1">
                    {note.title && (
                      <h3 className="text-base sm:text-lg font-extrabold tracking-tight leading-snug break-words">
                        {note.title}
                      </h3>
                    )}
                  </div>

                  <div
                    className="flex items-center space-x-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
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
                </div>

                {/* Body text */}
                <p className="text-sm sm:text-base font-medium whitespace-pre-wrap break-words flex-1 leading-relaxed">
                  {note.content}
                </p>

                {/* Footer: Categories & Date + Folded Corner */}
                <div className="mt-4 pt-2.5 border-t border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-1.5">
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
                  className={`pointer-events-none absolute bottom-0 right-0 w-0 h-0 border-t-[16px] border-r-[16px] border-r-transparent ${cConf.fold} opacity-80`}
                />
              </div>
            )
          })}
        </div>
      )}

      {shareNote && (
        <ShareNoteModal
          note={shareNote}
          onClose={() => setShareNote(null)}
        />
      )}
    </div>
  )
}

