export type NoteColor = 'yellow' | 'pink' | 'blue' | 'green' | 'purple' | 'orange'

export interface AppNoteItem {
  id: string
  title?: string
  content: string
  color?: NoteColor
  pinned?: boolean
  category?: string
  categories?: string[]
  audioAttachmentId?: string
  audioAttachmentName?: string
  audioDurationSec?: number
  createdAt: string
  updatedAt: string
}

export function normalizeNoteCategories(note?: AppNoteItem | null): string[] {
  if (!note) return []
  if (Array.isArray(note.categories) && note.categories.length > 0) {
    return note.categories.filter((c) => c && c.trim().toLowerCase() !== 'altro')
  }
  if (typeof note.category === 'string' && note.category.trim()) {
    return note.category
      .split(',')
      .map((s) => s.trim())
      .filter((c) => Boolean(c) && c.toLowerCase() !== 'altro')
  }
  return []
}

export const NOTE_COLORS: Record<
  NoteColor,
  {
    label: string
    card: string
    border: string
    pin: string
    dot: string
    fold: string
  }
> = {
  yellow: {
    label: 'Crema / Giallo',
    card: 'bg-[#fff9db] dark:bg-amber-950/60 text-slate-800 dark:text-amber-100',
    border: 'border-[#f5dfa3] dark:border-amber-700/70',
    pin: 'text-amber-600 dark:text-amber-300',
    dot: 'bg-[#f6d365]',
    fold: 'border-t-[#f5dfa3] dark:border-t-amber-700/80',
  },
  pink: {
    label: 'Rosa Pastello',
    card: 'bg-[#fdebf1] dark:bg-rose-950/60 text-slate-800 dark:text-rose-100',
    border: 'border-[#f6c6d6] dark:border-rose-700/70',
    pin: 'text-rose-500 dark:text-rose-300',
    dot: 'bg-[#f4a2b8]',
    fold: 'border-t-[#f6c6d6] dark:border-t-rose-700/80',
  },
  blue: {
    label: 'Azzurro Cielo',
    card: 'bg-[#e8f4fe] dark:bg-sky-950/60 text-slate-800 dark:text-sky-100',
    border: 'border-[#bce0fd] dark:border-sky-700/70',
    pin: 'text-sky-600 dark:text-sky-300',
    dot: 'bg-[#8ec5fc]',
    fold: 'border-t-[#bce0fd] dark:border-t-sky-700/80',
  },
  green: {
    label: 'Menta / Salvia',
    card: 'bg-[#e7f8ef] dark:bg-emerald-950/60 text-slate-800 dark:text-emerald-100',
    border: 'border-[#bce8d0] dark:border-emerald-700/70',
    pin: 'text-emerald-600 dark:text-emerald-300',
    dot: 'bg-[#84fab0]',
    fold: 'border-t-[#bce8d0] dark:border-t-emerald-700/80',
  },
  purple: {
    label: 'Lavanda',
    card: 'bg-[#f2ecfe] dark:bg-purple-950/60 text-slate-800 dark:text-purple-100',
    border: 'border-[#d8c8fa] dark:border-purple-700/70',
    pin: 'text-purple-600 dark:text-purple-300',
    dot: 'bg-[#c4b5fd]',
    fold: 'border-t-[#d8c8fa] dark:border-t-purple-700/80',
  },
  orange: {
    label: 'Pesca',
    card: 'bg-[#fff0e3] dark:bg-orange-950/60 text-slate-800 dark:text-orange-100',
    border: 'border-[#fbd3b0] dark:border-orange-700/70',
    pin: 'text-orange-500 dark:text-orange-300',
    dot: 'bg-[#fdba8c]',
    fold: 'border-t-[#fbd3b0] dark:border-t-orange-700/80',
  },
}

