import type { EventAttachment } from './event.ts'

export type TaskPriority = 'bassa' | 'media' | 'alta' | 'urgente'
export type TaskCategory = string

export interface SubtaskItem {
  id: string
  title: string
  completed: boolean
}

export interface AppTaskItem {
  id: string
  title: string
  description?: string
  completed: boolean
  dueDate?: string // YYYY-MM-DD
  priority: TaskPriority
  category?: TaskCategory
  categories?: string[]
  subtasks?: SubtaskItem[]
  attachments?: EventAttachment[]
  calendarEventId?: string // Link to calendar event if created
  driveFileId?: string // ID file archiviato su Google Drive
  googleTaskId?: string // ID sincronizzato con Google Tasks (per app Gemini)
  googleTaskListId?: string // ID lista Google Tasks (default '@default')
  createdAt: string
  updatedAt: string
  completedAt?: string
}

export const PRIORITY_CONFIG: Record<
  TaskPriority,
  { label: string; badge: string; color: string; border: string; glow: string }
> = {
  bassa: {
    label: 'Bassa',
    badge: 'bg-[#f1f5f9] text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
    color: 'text-slate-600',
    border: 'border-slate-200 dark:border-slate-700',
    glow: '',
  },
  media: {
    label: 'Media',
    badge: 'bg-[#e3f2fd] text-sky-950 border-sky-200 dark:bg-sky-950/70 dark:text-sky-100 dark:border-sky-800',
    color: 'text-sky-700 dark:text-sky-300',
    border: 'border-sky-200 dark:border-sky-700',
    glow: '',
  },
  alta: {
    label: 'Alta',
    badge: 'bg-[#fff2d6] text-amber-950 border-amber-200 dark:bg-amber-950/70 dark:text-amber-100 dark:border-amber-800',
    color: 'text-amber-700 dark:text-amber-300',
    border: 'border-amber-200 dark:border-amber-700',
    glow: '',
  },
  urgente: {
    label: 'Urgente',
    badge: 'bg-[#fde7ee] text-rose-950 border-rose-200 dark:bg-rose-950/70 dark:text-rose-100 dark:border-rose-800',
    color: 'text-rose-700 dark:text-rose-300',
    border: 'border-rose-200 dark:border-rose-700',
    glow: '',
  },
}
