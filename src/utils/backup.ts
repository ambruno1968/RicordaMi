// Esportazione Backup completo 1-click di RicordaMi in formato JSON
import type { AppCalendarEvent } from '../types/event.ts'
import type { AppTaskItem } from '../types/task.ts'
import type { AppNoteItem } from '../types/note.ts'
import type { AppDiaryEntry } from '../types/diary.ts'
import type { UploadedAttachment } from '../types/attachment.ts'
import { APP_VERSION } from '../config/version.ts'
import { categoryService } from '../services/categoryService.ts'
import { documentTypeService } from '../services/documentTypeService.ts'

export function exportFullBackupJson(data: {
  events: AppCalendarEvent[]
  tasks: AppTaskItem[]
  notes: AppNoteItem[]
  diaryEntries: AppDiaryEntry[]
  attachments: UploadedAttachment[]
}): void {
  const payload = {
    app: 'RicordaMi',
    version: APP_VERSION,
    exportedAt: new Date().toISOString(),
    categories: categoryService.getCategories(),
    documentTypes: documentTypeService.getTypes(),
    counts: {
      events: data.events.length,
      tasks: data.tasks.length,
      notes: data.notes.length,
      diaryEntries: data.diaryEntries.length,
      attachments: data.attachments.length,
    },
    events: data.events,
    tasks: data.tasks,
    notes: data.notes,
    diaryEntries: data.diaryEntries,
    attachments: data.attachments,
  }

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `RicordaMi_Backup_${new Date().toISOString().slice(0, 10)}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
