export interface AppDiaryEntry {
  id: string
  date: string // YYYY-MM-DD
  time?: string // HH:mm
  title: string
  description?: string
  category?: string
  categories?: string[]
  attachmentId?: string
  attachmentName?: string
  source?: 'manual' | 'attachment' | 'task'
  createdAt: string
  updatedAt: string
}
