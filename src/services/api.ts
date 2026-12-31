import type { AppCalendarEvent } from '../types/event.ts'
import type { AppTaskItem } from '../types/task.ts'
import { formatDocId, getNextDocNumber, type UploadedAttachment } from '../types/attachment.ts'
import type { AppNoteItem } from '../types/note.ts'
import type { AppDiaryEntry } from '../types/diary.ts'
import { localDB } from './db.ts'
import { googleClientSide, type GoogleUserInfo } from './googleClientSide.ts'
import {
  blobToDataUrl,
  generateImagePreviewBlob,
  getFileTypeCategory,
  PREVIEW_MIN_SIZE_BYTES,
} from '../utils/file.ts'

export interface GoogleStatus {
  isOnline: boolean
  isGoogleConfigured: boolean
  calendarId: string | null
  resolvedCalendar?: string | null
  driveFolderId: string | null
  userInfo?: GoogleUserInfo | null
}

/** Errore sollevato quando un'operazione cloud-only viene richiesta senza account Google collegato. */
export class GoogleNotConnectedError extends Error {
  constructor() {
    super('Collega il tuo account Google per gestire calendario e attività.')
    this.name = 'GoogleNotConnectedError'
  }
}

function requireGoogle(): void {
  if (!googleClientSide.isConnected()) throw new GoogleNotConnectedError()
}

export function isRealAttachment(f: { name?: string; mimeType?: string }): boolean {
  if (!f || !f.name) return false
  if (f.mimeType === 'application/vnd.google-apps.folder') return false
  const n = f.name.toLowerCase()
  if (
    n === 'tasks.json' ||
    n === '_tasks_index.json' ||
    n === '_categories.json' ||
    n === '_doc_types.json' ||
    n === '_notes.json' ||
    n === '_diary.json' ||
    n === '_settings.json' ||
    n === '_spese_data.json' ||
    n.includes('client secret') ||
    n.includes('service-account')
  ) {
    return false
  }
  if (n.startsWith('[') && n.endsWith('.json')) return false
  return true
}

// Chiavi localStorage di versioni precedenti (cache locale di eventi/task, ora solo cloud)
const OBSOLETE_LOCAL_KEYS = [
  'ricordami_cached_status',
  'ricordami_deleted_tasks',
  'ricordami_pending_tasks',
  'ricordami_recent_events_v1',
  'ricordami_deleted_events_v1',
]

/**
 * Pulizia automatica e completa della cache:
 * - Cancella tutte le cache del CacheStorage (PWA / Service Worker)
 * - Svuota i file temporanei in IndexedDB
 * - Pulisce chiavi obsolete da localStorage
 * - Invalida le cache di identificativi Google Drive e Calendar
 */
export async function clearAppCaches(): Promise<void> {
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cacheNames = await window.caches.keys()
      await Promise.all(cacheNames.map((name) => window.caches.delete(name)))
    } catch (e) {
      console.warn('[Cache Purge] Errore svuotamento caches:', e)
    }
  }

  try {
    await localDB.clearCachedFiles()
    await localDB.clearBootCache()
  } catch (e) {
    console.warn('[Cache Purge] Errore svuotamento file IndexedDB:', e)
  }

  try {
    for (const key of OBSOLETE_LOCAL_KEYS) localStorage.removeItem(key)
  } catch {}

  googleClientSide.clearCachedIds()
}

// Tombstones per prevenire la ricomparsa degli allegati eliminati offline
const DELETED_ATTACHMENTS_KEY = 'ricordami_deleted_attachments'

function getDeletedAttachmentIds(): Set<string> {
  try {
    const raw = localStorage.getItem(DELETED_ATTACHMENTS_KEY)
    return raw ? new Set(JSON.parse(raw)) : new Set()
  } catch {
    return new Set()
  }
}

function markAttachmentAsDeleted(id: string) {
  try {
    const set = getDeletedAttachmentIds()
    set.add(id)
    localStorage.setItem(DELETED_ATTACHMENTS_KEY, JSON.stringify(Array.from(set).slice(-300)))
  } catch {}
}

function unmarkAttachmentAsDeleted(id: string) {
  try {
    const set = getDeletedAttachmentIds()
    if (set.delete(id)) {
      localStorage.setItem(DELETED_ATTACHMENTS_KEY, JSON.stringify(Array.from(set)))
    }
  } catch {}
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

function buildStatus(): GoogleStatus {
  const online = typeof navigator !== 'undefined' ? navigator.onLine : true
  if (googleClientSide.isConnected()) {
    const user = googleClientSide.getUserInfo()
    return {
      isOnline: online,
      isGoogleConfigured: true,
      calendarId: user?.email || 'primary',
      resolvedCalendar: googleClientSide.getSelectedCalendarName(),
      driveFolderId: googleClientSide.getDriveFolderName(),
      userInfo: user,
    }
  }
  return {
    isOnline: online,
    isGoogleConfigured: false,
    calendarId: null,
    resolvedCalendar: null,
    driveFolderId: googleClientSide.getDriveFolderName(),
    userInfo: null,
  }
}

// Prenotazione atomica del numero sequenziale ID documento (sicura anche per upload paralleli via Promise.all)
let lastReservedDocNumber = 0
let docNumberLock: Promise<void> = Promise.resolve()
let inFlightTaskSaves = 0

async function reserveNextDocNumber(requested?: number): Promise<number> {
  let resolveLock!: () => void
  const prevLock = docNumberLock
  docNumberLock = new Promise<void>((res) => {
    resolveLock = res
  })
  await prevLock
  try {
    const existing = await localDB.getAllAttachments().catch(() => [] as UploadedAttachment[])
    let maxKnown = Math.max(
      getNextDocNumber(existing) - 1,
      lastReservedDocNumber,
      googleClientSide.getMaxKnownDocNumber()
    )

    // Se connessi a Google Drive, verifica anche gli ID presenti sul cloud per evitare collisioni multi-dispositivo
    if (!requested && googleClientSide.isConnected() && (typeof navigator === 'undefined' || navigator.onLine)) {
      try {
        const driveFiles = await googleClientSide.listDriveFiles()
        const driveMax = getNextDocNumber(driveFiles) - 1
        if (driveMax > maxKnown) maxKnown = driveMax
      } catch {}
    }

    if (typeof requested === 'number' && Number.isFinite(requested) && requested > 0) {
      const clean = Math.floor(requested)
      lastReservedDocNumber = Math.max(maxKnown, clean)
      return clean
    }
    const next = maxKnown + 1
    lastReservedDocNumber = next
    return next
  } finally {
    resolveLock()
  }
}

async function assignMissingDocNumbers(
  items: UploadedAttachment[],
  syncToDrive: boolean
): Promise<UploadedAttachment[]> {
  // Ordina cronologicamente (il più vecchio mantiene il suo ID originale in caso di duplicato)
  const chronological = [...items].sort((a, b) =>
    (a.createdTime || '').localeCompare(b.createdTime || '')
  )

  const usedNumbers = new Set<number>()
  let maxNum = lastReservedDocNumber
  const needsReassign: UploadedAttachment[] = []

  for (const att of chronological) {
    const num =
      typeof att.docNumber === 'number' && Number.isFinite(att.docNumber) && att.docNumber > 0
        ? Math.floor(att.docNumber)
        : 0
    if (num > 0 && !usedNumbers.has(num)) {
      usedNumbers.add(num)
      if (num > maxNum) maxNum = num
    } else {
      needsReassign.push(att)
    }
  }

  lastReservedDocNumber = Math.max(lastReservedDocNumber, maxNum)

  if (needsReassign.length === 0) return items

  let nextNum = maxNum + 1
  const assignedMap = new Map<string, number>()

  for (const att of needsReassign) {
    assignedMap.set(att.id, nextNum)
    usedNumbers.add(nextNum)
    nextNum++
  }
  lastReservedDocNumber = nextNum - 1

  const updated = items.map((att) => {
    const newNum = assignedMap.get(att.id)
    if (!newNum) return att
    return {
      ...att,
      docNumber: newNum,
      storageFormat: att.storageFormat || ('digitale' as const),
    }
  })

  await localDB.saveAttachments(updated)

  if (syncToDrive && googleClientSide.isConnected()) {
    for (const att of updated) {
      if (!assignedMap.has(att.id) || att.id.startsWith('local_file_')) continue
      googleClientSide
        .updateDriveFileMetadata(att.id, {
          categories: att.categories || [],
          title: att.title,
          note: att.note,
          date: att.date || att.createdTime?.slice(0, 10),
          docNumber: att.docNumber,
          docType: att.docType,
          storageFormat: att.storageFormat || 'digitale',
          hasFile: att.hasFile,
        })
        .catch((err) => {
          console.warn('[Google Drive] Backfill ID documento fallito:', att.id, err)
        })
    }
  }

  return updated
}

export const api = {
  /**
   * Snapshot istantaneo dalla cache locale per un avvio immediato dell'app.
   * Calendario e attività provengono da `bootCache` SOLO all'avvio iniziale:
   * vengono poi sostituiti dai dati cloud e riscritti (mai usati come fallback o merge).
   */
  async getCachedSnapshot(): Promise<{
    status: GoogleStatus
    events: AppCalendarEvent[]
    tasks: AppTaskItem[]
    notes: AppNoteItem[]
    diaryEntries: AppDiaryEntry[]
    attachments: UploadedAttachment[]
  }> {
    const deletedAttachmentIds = getDeletedAttachmentIds()
    const isConnected = googleClientSide.isConnected()
    const [notes, diaryEntries, rawAttachments, bootEvents, bootTasks] = await Promise.all([
      localDB.getAllNotes().catch(() => [] as AppNoteItem[]),
      localDB.getAllDiaryEntries().catch(() => [] as AppDiaryEntry[]),
      localDB.getAllAttachments().catch(() => [] as UploadedAttachment[]),
      isConnected ? localDB.getBootCache<AppCalendarEvent[]>('events') : Promise.resolve(null),
      isConnected ? localDB.getBootCache<AppTaskItem[]>('tasks') : Promise.resolve(null),
    ])

    return {
      status: buildStatus(),
      events: Array.isArray(bootEvents) ? bootEvents : [],
      tasks: Array.isArray(bootTasks) ? bootTasks : [],
      notes,
      diaryEntries,
      attachments: rawAttachments.filter((f) => isRealAttachment(f) && !deletedAttachmentIds.has(f.id)),
    }
  },

  async saveBootCacheEvents(events: AppCalendarEvent[]): Promise<void> {
    if (!googleClientSide.isConnected()) return
    await localDB.setBootCache('events', events)
  },

  async saveBootCacheTasks(tasks: AppTaskItem[]): Promise<void> {
    if (!googleClientSide.isConnected()) return
    await localDB.setBootCache('tasks', tasks)
  },

  async clearBootCache(): Promise<void> {
    await localDB.clearBootCache()
  },

  async getStatus(): Promise<GoogleStatus> {
    return buildStatus()
  },

  async disconnectGoogle(): Promise<boolean> {
    googleClientSide.signOut()
    await localDB.clearBootCache().catch(() => {})
    return true
  },

  // ==========================================
  // CALENDARIO — solo Google Calendar (nessuna copia locale)
  // ==========================================

  async getEvents(): Promise<AppCalendarEvent[]> {
    if (!googleClientSide.isConnected()) return []
    return googleClientSide.getCalendarEvents()
  },

  async createEvent(eventData: Omit<AppCalendarEvent, 'id'>): Promise<AppCalendarEvent> {
    requireGoogle()
    return googleClientSide.createCalendarEvent(eventData)
  },

  async updateEvent(id: string, eventData: Partial<AppCalendarEvent>): Promise<AppCalendarEvent> {
    requireGoogle()
    return googleClientSide.updateCalendarEvent(id, eventData)
  },

  async deleteEvent(id: string, calendarId?: string): Promise<void> {
    requireGoogle()
    const ok = await googleClientSide.deleteCalendarEvent(id, calendarId)
    if (!ok) throw new Error('Eliminazione evento da Google Calendar non riuscita.')
  },

  // ==========================================
  // ATTIVITÀ — solo cloud: indice su Google Drive + mirror Google Tasks
  // ==========================================

  async getTasks(): Promise<AppTaskItem[]> {
    if (!googleClientSide.isConnected()) return []
    const driveTasks = await googleClientSide.getDriveTasks()

    // Evita di avviare la sync con Google Tasks mentre un saveTask() sta scrivendo su Drive
    // (impedisce la creazione di un secondo task duplicato con prefisso gtask_)
    if (inFlightTaskSaves > 0) {
      return driveTasks
    }

    // Sincronizzazione bidirezionale con Google Tasks (integrazione Gemini / smartphone)
    try {
      const gSync = await googleClientSide.syncGoogleTasks(driveTasks)
      if (inFlightTaskSaves > 0) {
        return driveTasks
      }
      if (gSync.upserts.length > 0 || gSync.removedIds.length > 0) {
        return await googleClientSide.applyDriveTaskChanges(gSync.upserts, gSync.removedIds)
      }
    } catch (gErr) {
      console.warn('[Google Tasks] Sync non riuscita, uso indice Drive:', gErr)
    }
    return driveTasks
  },

  async createTask(taskData: AppTaskItem): Promise<AppTaskItem> {
    return this.saveTask({
      ...taskData,
      id: taskData.id || `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: taskData.createdAt || new Date().toISOString(),
    })
  },

  async saveTask(task: AppTaskItem): Promise<AppTaskItem> {
    requireGoogle()
    inFlightTaskSaves++
    try {
      const baseTask: AppTaskItem = { ...task, updatedAt: new Date().toISOString() }
      // 1. Salva prima su Drive così eventuali altri dispositivi trovano il task già nell'indice
      //    (evita che syncGoogleTasks importi lo stesso task come duplicato gtask_...)
      let savedTask = await googleClientSide.saveDriveTask(baseTask, { force: true })
      // 2. Sincronizza con Google Tasks
      const withGoogle = await googleClientSide.upsertGoogleTask(savedTask)
      // 3. Se Google Tasks ha appena assegnato o aggiornato googleTaskId, aggiorna il record su Drive
      if (withGoogle.googleTaskId && withGoogle.googleTaskId !== savedTask.googleTaskId) {
        savedTask = await googleClientSide.saveDriveTask(withGoogle, { force: true })
      }
      return savedTask
    } finally {
      inFlightTaskSaves = Math.max(0, inFlightTaskSaves - 1)
    }
  },

  /**
   * Elimina le attività dal cloud (indice Drive + Google Tasks) e gli allegati collegati.
   * `knownTasks` (stato corrente dell'app) evita una lettura aggiuntiva da Drive.
   */
  async deleteTasks(taskIds: string[], knownTasks: AppTaskItem[] = []): Promise<void> {
    requireGoogle()
    const cleanIds = Array.from(new Set(taskIds.filter(Boolean)))
    if (cleanIds.length === 0) return
    const idSet = new Set(cleanIds)

    let targets = knownTasks.filter((t) => idSet.has(t.id))
    if (targets.length < cleanIds.length) {
      try {
        targets = (await googleClientSide.getDriveTasks()).filter((t) => idSet.has(t.id))
      } catch {}
    }

    // Prima Google Tasks: se restasse il task remoto, la sync successiva lo reimporterebbe
    for (const target of targets) {
      if (!target.googleTaskId) continue
      const removed = await googleClientSide.deleteGoogleTask(
        target.googleTaskId,
        target.googleTaskListId || '@default'
      )
      if (!removed) throw new Error('Eliminazione attività da Google Tasks non riuscita.')
    }

    const ok = await googleClientSide.deleteDriveTasks(cleanIds)
    if (!ok) throw new Error('Eliminazione attività da Google Drive non riuscita.')

    for (const target of targets) {
      for (const att of target.attachments || []) {
        if (att?.id) await this.deleteAttachment(att.id).catch(() => {})
      }
    }
  },

  // ==========================================
  // ALLEGATI — Google Drive con cache locale per anteprima offline
  // ==========================================

  async uploadFile(
    file: File,
    categories: string[] = [],
    meta?: {
      title?: string
      note?: string
      date?: string
      docNumber?: number
      docType?: string
      storageFormat?: 'cartaceo' | 'digitale'
      hasFile?: boolean
      expiryDate?: string
      expiryPaid?: boolean
      source?: 'agenda' | 'task' | 'note' | 'documenti'
    }
  ): Promise<UploadedAttachment> {
    const cleanCats = categories.filter((c) => c && c.trim().length > 0)
    const cleanTitle = meta?.title?.trim() || undefined
    const cleanNote = meta?.note?.trim() || undefined
    const cleanDate = meta?.date?.trim() || new Date().toISOString().slice(0, 10)
    const cleanExpiry = meta?.expiryDate?.trim() || undefined
    const cleanExpiryPaid = meta?.expiryPaid === true ? true : undefined
    const cleanSource = meta?.source || 'documenti'
    const cleanDocNumber = await reserveNextDocNumber(meta?.docNumber)
    const cleanDocType = meta?.docType?.trim() || undefined
    const cleanFormat: 'cartaceo' | 'digitale' = meta?.storageFormat || 'digitale'
    const effectiveHasFile = meta?.hasFile !== undefined ? meta.hasFile : true
    const isImage = effectiveHasFile && getFileTypeCategory(file.type, file.name) === 'image'
    const shouldGeneratePreview = isImage && file.size >= PREVIEW_MIN_SIZE_BYTES

    // Per immagini >= 250 KB generiamo un'anteprima leggerissima (~15-30 KB) da salvare in Archivio_Anteprime.
    // Sotto i 250 KB non duplichiamo file su Drive: l'originale è già rapido anche su rete mobile.
    const previewBlob = shouldGeneratePreview ? await generateImagePreviewBlob(file, 480, 0.65) : null
    const previewDataUrl = previewBlob ? await blobToDataUrl(previewBlob).catch(() => '') : ''

    if (googleClientSide.isConnected()) {
      try {
        const driveAttachment = await googleClientSide.uploadFile(file, cleanCats, {
          title: cleanTitle,
          note: cleanNote,
          date: cleanDate,
          docNumber: cleanDocNumber,
          docType: cleanDocType,
          storageFormat: cleanFormat,
          hasFile: effectiveHasFile,
          expiryDate: cleanExpiry,
          expiryPaid: cleanExpiryPaid,
          source: cleanSource,
        })

        // Carica l'anteprima leggera in Archivio_Anteprime e collegala al file originale
        if (previewBlob) {
          const previewId = await googleClientSide.uploadPreviewFile(
            previewBlob,
            driveAttachment.id,
            file.name
          )
          if (previewId) {
            driveAttachment.previewId = previewId
            googleClientSide.setDriveFilePreviewId(driveAttachment.id, previewId).catch(() => {})
          }
          if (previewDataUrl) {
            await localDB.cacheFileData(
              `preview_${driveAttachment.id}`,
              `preview_${driveAttachment.id}.jpg`,
              'image/jpeg',
              previewDataUrl
            )
          }
        } else if (effectiveHasFile) {
          const dataUrl = await readFileAsDataUrl(file)
          await localDB.cacheFileData(driveAttachment.id, file.name, file.type, dataUrl)
        }

        await localDB.saveAttachment(driveAttachment)
        return driveAttachment
      } catch (err) {
        console.warn('[Google Drive] Upload diretto fallito, salvataggio locale:', err)
      }
    }

    const dataUrl = effectiveHasFile ? await readFileAsDataUrl(file) : ''
    const localId = `local_file_${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`
    const localAttachment: UploadedAttachment = {
      id: localId,
      name: file.name,
      title: cleanTitle,
      note: cleanNote,
      date: cleanDate,
      docNumber: cleanDocNumber,
      docType: cleanDocType,
      storageFormat: cleanFormat,
      hasFile: effectiveHasFile,
      expiryDate: cleanExpiry,
      expiryPaid: cleanExpiryPaid,
      source: cleanSource,
      mimeType: file.type || 'application/octet-stream',
      size: effectiveHasFile ? file.size : 0,
      createdTime: new Date().toISOString(),
      isLocal: true,
      categories: cleanCats,
      category: cleanCats.length > 0 ? cleanCats.join(',') : undefined,
    }

    await localDB.saveAttachment(localAttachment)
    if (effectiveHasFile && dataUrl) {
      await localDB.cacheFileData(localId, file.name, file.type, dataUrl)
    }
    if (previewDataUrl) {
      await localDB.cacheFileData(
        `preview_${localId}`,
        `preview_${localId}.jpg`,
        'image/jpeg',
        previewDataUrl
      )
    }
    return localAttachment
  },

  async createDocumentRecord(
    meta: {
      title: string
      note?: string
      date?: string
      docNumber?: number
      docType?: string
      storageFormat?: 'cartaceo' | 'digitale'
      expiryDate?: string
      expiryPaid?: boolean
    },
    categories: string[] = []
  ): Promise<UploadedAttachment> {
    const cleanTitle = meta.title.trim() || 'Documento senza titolo'
    const resolvedFormat: 'cartaceo' | 'digitale' = meta.storageFormat || 'digitale'
    const resolvedNumber = await reserveNextDocNumber(meta.docNumber)
    const formattedProtocol = formatDocId(resolvedNumber, meta.date)
    const numPrefix = `${formattedProtocol.replace('/', '-')}_`
    const safeSlug = cleanTitle
      .replace(/[^a-zA-Z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48)
    const fileName = `${numPrefix}${safeSlug || 'documento'}.txt`
    const summaryLines = [
      `Protocollo ID: ${formattedProtocol}`,
      `Titolo: ${cleanTitle}`,
      meta.docType ? `Tipologia: ${meta.docType}` : '',
      `Formato: ${resolvedFormat === 'cartaceo' ? 'Cartaceo' : 'Digitale'}`,
      meta.date ? `Data: ${meta.date}` : '',
      meta.expiryDate ? `Scadenza: ${meta.expiryDate}` : '',
      meta.note ? `\nNote:\n${meta.note}` : '',
    ]
      .filter(Boolean)
      .join('\n')
    const markerFile = new File([summaryLines], fileName, { type: 'text/plain' })
    return this.uploadFile(markerFile, categories, {
      ...meta,
      docNumber: resolvedNumber,
      title: cleanTitle,
      storageFormat: resolvedFormat,
      hasFile: false,
    })
  },

  async updateAttachmentDetails(
    id: string,
    updates: {
      title?: string
      note?: string
      date?: string
      docNumber?: number
      docType?: string
      storageFormat?: 'cartaceo' | 'digitale'
      expiryDate?: string
      expiryPaid?: boolean
      categories?: string[]
    }
  ): Promise<UploadedAttachment | null> {
    const allLocal = await localDB.getAllAttachments()
    const existing = allLocal.find((a) => a.id === id)

    const nextCats =
      updates.categories !== undefined
        ? updates.categories.filter((c) => c && c.trim().length > 0)
        : existing?.categories || []
    const nextTitle =
      updates.title !== undefined ? updates.title.trim() || undefined : existing?.title
    const nextNote =
      updates.note !== undefined ? updates.note.trim() || undefined : existing?.note
    const nextDate =
      updates.date !== undefined
        ? updates.date.trim() || undefined
        : existing?.date || existing?.createdTime?.slice(0, 10)
    const nextExpiry =
      updates.expiryDate !== undefined ? updates.expiryDate.trim() || undefined : existing?.expiryDate
    const nextExpiryPaid =
      updates.expiryPaid !== undefined ? updates.expiryPaid : existing?.expiryPaid
    const nextDocNumber =
      updates.docNumber !== undefined
        ? updates.docNumber && updates.docNumber > 0
          ? Math.floor(updates.docNumber)
          : undefined
        : existing?.docNumber
    const nextDocType =
      updates.docType !== undefined ? updates.docType.trim() || undefined : existing?.docType
    const nextFormat: 'cartaceo' | 'digitale' =
      updates.storageFormat !== undefined
        ? updates.storageFormat
        : existing?.storageFormat || 'digitale'

    let updated: UploadedAttachment | null = null
    if (existing) {
      updated = {
        ...existing,
        title: nextTitle,
        note: nextNote,
        date: nextDate,
        docNumber: nextDocNumber,
        docType: nextDocType,
        storageFormat: nextFormat,
        expiryDate: nextExpiry,
        expiryPaid: nextExpiryPaid,
        categories: nextCats,
        category: nextCats.length > 0 ? nextCats.join(',') : undefined,
      }
      await localDB.saveAttachment(updated)
    }

    if (googleClientSide.isConnected() && !id.startsWith('local_file_')) {
      try {
        await googleClientSide.updateDriveFileMetadata(id, {
          categories: nextCats,
          title: nextTitle,
          note: nextNote,
          date: nextDate,
          docNumber: nextDocNumber,
          docType: nextDocType,
          storageFormat: nextFormat,
          hasFile: existing?.hasFile,
          expiryDate: nextExpiry,
          expiryPaid: nextExpiryPaid,
        })
      } catch (err) {
        console.warn('[Google Drive] Aggiornamento dettagli allegato fallito:', err)
      }
    }

    return updated
  },

  async updateAttachmentCategories(
    id: string,
    categories: string[]
  ): Promise<UploadedAttachment | null> {
    const cleanCats = categories.filter((c) => c && c.trim().length > 0)
    const allLocal = await localDB.getAllAttachments()
    const existing = allLocal.find((a) => a.id === id)

    let updated: UploadedAttachment | null = null
    if (existing) {
      updated = {
        ...existing,
        categories: cleanCats,
        category: cleanCats.length > 0 ? cleanCats.join(',') : undefined,
      }
      await localDB.saveAttachment(updated)
    }

    if (googleClientSide.isConnected() && !id.startsWith('local_file_')) {
      try {
        await googleClientSide.updateDriveFileCategories(id, cleanCats)
      } catch (err) {
        console.warn('[Google Drive] Aggiornamento categorie file fallito:', err)
      }
    }

    return updated
  },

  // Elenco allegati (solo allegati veri, esclusi cartelle e file di configurazione/task)
  async getAttachments(): Promise<UploadedAttachment[]> {
    const deletedIds = getDeletedAttachmentIds()
    const rawLocalFiles = await localDB.getAllAttachments()
    const localFiles = rawLocalFiles.filter((f) => isRealAttachment(f) && !deletedIds.has(f.id))

    if (!googleClientSide.isConnected()) {
      return assignMissingDocNumbers(localFiles, false)
    }

    try {
      // 1. Completa eventuali eliminazioni rimaste in sospeso su Google Drive
      if (deletedIds.size > 0 && (typeof navigator === 'undefined' || navigator.onLine)) {
        for (const delId of Array.from(deletedIds)) {
          if (delId.startsWith('local_file_') || (await googleClientSide.deleteDriveFile(delId))) {
            unmarkAttachmentAsDeleted(delId)
          }
        }
      }

      const rawDriveFiles = await googleClientSide.listDriveFiles()
      const rawDriveIds = new Set(rawDriveFiles.map((f) => f.id))

      // Se un file marcato come eliminato non esiste più su Drive, pulisci il tombstone
      for (const delId of Array.from(getDeletedAttachmentIds())) {
        if (!rawDriveIds.has(delId)) unmarkAttachmentAsDeleted(delId)
      }

      const finalDeletedIds = getDeletedAttachmentIds()
      const localMap = new Map(localFiles.map((f) => [f.id, f]))
      const driveFiles = rawDriveFiles
        .filter((f) => isRealAttachment(f) && !finalDeletedIds.has(f.id))
        .map((df): UploadedAttachment => {
          const loc = localMap.get(df.id)
          const mergedCats =
            (!df.categories || df.categories.length === 0) && loc?.categories?.length
              ? loc.categories
              : df.categories
          return {
            ...df,
            title: df.title || loc?.title,
            note: df.note || loc?.note,
            date: df.date || loc?.date || df.createdTime?.slice(0, 10),
            docNumber: df.docNumber ?? loc?.docNumber,
            docType: df.docType || loc?.docType,
            storageFormat: df.storageFormat || loc?.storageFormat || 'digitale',
            hasFile: df.hasFile !== undefined ? df.hasFile : loc?.hasFile !== false,
            previewId: df.previewId || loc?.previewId,
            expiryDate: df.expiryDate || loc?.expiryDate,
            expiryPaid: df.expiryPaid !== undefined ? df.expiryPaid : loc?.expiryPaid,
            source: df.source || loc?.source,
            categories: mergedCats,
            category: mergedCats && mergedCats.length > 0 ? mergedCats.join(',') : undefined,
          }
        })
      const driveIds = new Set(driveFiles.map((f) => f.id))

      // Unisci SOLO i file creati offline (isLocal === true) non ancora caricati su Drive.
      const merged = [...driveFiles]
      for (const lf of localFiles) {
        if (lf.isLocal === true && !driveIds.has(lf.id) && !finalDeletedIds.has(lf.id)) {
          merged.push(lf)
        }
      }
      return assignMissingDocNumbers(merged, true)
    } catch (e) {
      console.warn('Errore lettura file Google Drive:', e)
      return localFiles
    }
  },

  // Elimina un allegato fisicamente da Google Drive (inclusa eventuale anteprima) e dalla cache locale
  async deleteAttachment(id: string): Promise<boolean> {
    if (!id) return false

    let existingPreviewId: string | undefined
    try {
      const allLocal = await localDB.getAllAttachments()
      const found = allLocal.find((a) => a.id === id)
      existingPreviewId = found?.previewId
      if (found?.docNumber) {
        googleClientSide.recordMaxDocNumber(found.docNumber)
      }
    } catch {}

    markAttachmentAsDeleted(id)
    await localDB.deleteAttachment(id)

    if (id.startsWith('local_file_')) {
      unmarkAttachmentAsDeleted(id)
    } else if (googleClientSide.isConnected()) {
      try {
        if (existingPreviewId) {
          googleClientSide.deleteDriveFile(existingPreviewId).catch(() => {})
        }
        if (await googleClientSide.deleteDriveFile(id)) unmarkAttachmentAsDeleted(id)
      } catch (e) {
        console.warn('[API] Errore cancellazione file da Google Drive (verrà ritentata):', e)
      }
    }
    return true
  },

  /**
   * Crea e collega in background un'anteprima leggera in Archivio_Anteprime per un'immagine già presente (>= 250 KB) senza previewId.
   */
  async ensureImagePreview(
    att: { id: string; name: string; previewId?: string; isLocal?: boolean },
    sourceBlob: Blob
  ): Promise<string | null> {
    if (att.previewId || !att.id || sourceBlob.size < PREVIEW_MIN_SIZE_BYTES) {
      return att.previewId || null
    }
    try {
      const previewBlob = await generateImagePreviewBlob(sourceBlob, 480, 0.65)
      if (!previewBlob) return null
      const previewDataUrl = await blobToDataUrl(previewBlob).catch(() => '')
      if (previewDataUrl) {
        await localDB.cacheFileData(
          `preview_${att.id}`,
          `preview_${att.id}.jpg`,
          'image/jpeg',
          previewDataUrl
        )
      }
      if (!att.isLocal && !att.id.startsWith('local_file_') && googleClientSide.isConnected()) {
        const previewId = await googleClientSide.uploadPreviewFile(previewBlob, att.id, att.name)
        if (previewId) {
          await googleClientSide.setDriveFilePreviewId(att.id, previewId)
          const allLocal = await localDB.getAllAttachments()
          const existing = allLocal.find((a) => a.id === att.id)
          if (existing) {
            await localDB.saveAttachment({ ...existing, previewId })
          }
          return previewId
        }
      }
    } catch (err) {
      console.warn('[API] Creazione anteprima in background fallita:', err)
    }
    return null
  },

  /**
   * Sposta un documento su Google Drive nella cartella Archivio_Storico e lo rimuove dalla cache attiva
   * (così non viene più caricato all'avvio, ma resta consultabile su richiesta).
   */
  async archiveAttachment(att: UploadedAttachment): Promise<boolean> {
    if (!att?.id || att.isLocal || att.id.startsWith('local_file_')) return false
    if (!googleClientSide.isConnected()) return false
    const ok = await googleClientSide.archiveDriveFile(att.id)
    if (!ok) return false
    if (att.docNumber) {
      googleClientSide.recordMaxDocNumber(att.docNumber)
    }
    await localDB.deleteAttachment(att.id).catch(() => {})
    return true
  },

  /**
   * Carica su richiesta l'elenco dei documenti presenti in Archivio_Storico su Google Drive.
   */
  async listArchivedAttachments(): Promise<UploadedAttachment[]> {
    if (!googleClientSide.isConnected()) return []
    const files = await googleClientSide.listArchivedDriveFiles()
    return files.filter((f) => isRealAttachment(f))
  },

  /**
   * Ripristina un documento da Archivio_Storico alla cartella attiva (Archivio_Allegati o Archivio_NoteVocali).
   */
  async unarchiveAttachment(att: UploadedAttachment): Promise<UploadedAttachment | null> {
    if (!att?.id || !googleClientSide.isConnected()) return null
    const ok = await googleClientSide.unarchiveDriveFile(att.id, att.mimeType, att.name)
    if (!ok) return null
    await localDB.saveAttachment(att).catch(() => {})
    return att
  },

  // ==========================================
  // NOTE (Post-it) — merge sul remoto con coda "in attesa" per gli elementi non ancora caricati
  // ==========================================

  async getNotes(): Promise<AppNoteItem[]> {
    const localNotes = await localDB.getAllNotes()
    if (googleClientSide.isConnected()) {
      try {
        const remote = await googleClientSide.getDriveNotes()
        if (remote) {
          const merged = await mergePending('notes', remote, localNotes, async (all) => {
            await googleClientSide.saveDriveNotes(all)
          })
          await localDB.saveNotes(merged)
          return merged
        }
      } catch (e) {
        console.warn('[Google Drive Notes] Fallback a IndexedDB locale:', e)
      }
    }
    return localNotes
  },

  async saveNote(note: AppNoteItem): Promise<AppNoteItem> {
    await localDB.saveNote(note)
    markPending('notes', note.id)
    if (googleClientSide.isConnected()) {
      await withKindLock('notes', async () => {
        try {
          const remote = await googleClientSide.getDriveNotes()
          if (remote) {
            await googleClientSide.saveDriveNotes([note, ...remote.filter((n) => n.id !== note.id)])
            unmarkPending('notes', note.id)
          }
        } catch {}
      })
    }
    return note
  },

  async deleteNote(id: string): Promise<boolean> {
    await localDB.deleteNote(id)
    unmarkPending('notes', id)
    if (googleClientSide.isConnected()) {
      await withKindLock('notes', async () => {
        try {
          const remote = await googleClientSide.getDriveNotes()
          if (remote) await googleClientSide.saveDriveNotes(remote.filter((n) => n.id !== id))
        } catch {}
      })
    }
    return true
  },

  // ==========================================
  // DIARIO (Attività svolte nel giorno)
  // ==========================================

  async getDiaryEntries(): Promise<AppDiaryEntry[]> {
    const localEntries = await localDB.getAllDiaryEntries()
    if (googleClientSide.isConnected()) {
      try {
        const remote = await googleClientSide.getDriveDiary()
        if (remote) {
          const merged = await mergePending('diary', remote, localEntries, async (all) => {
            await googleClientSide.saveDriveDiary(all)
          })
          await localDB.saveDiaryEntries(merged)
          return merged
        }
      } catch (e) {
        console.warn('[Google Drive Diary] Fallback a IndexedDB locale:', e)
      }
    }
    return localEntries
  },

  async saveDiaryEntry(entry: AppDiaryEntry): Promise<AppDiaryEntry> {
    await localDB.saveDiaryEntry(entry)
    markPending('diary', entry.id)
    if (googleClientSide.isConnected()) {
      await withKindLock('diary', async () => {
        try {
          const remote = await googleClientSide.getDriveDiary()
          if (remote) {
            await googleClientSide.saveDriveDiary([entry, ...remote.filter((e) => e.id !== entry.id)])
            unmarkPending('diary', entry.id)
          }
        } catch {}
      })
    }
    return entry
  },

  async deleteDiaryEntry(id: string): Promise<boolean> {
    await localDB.deleteDiaryEntry(id)
    unmarkPending('diary', id)
    if (googleClientSide.isConnected()) {
      await withKindLock('diary', async () => {
        try {
          const remote = await googleClientSide.getDriveDiary()
          if (remote) await googleClientSide.saveDriveDiary(remote.filter((e) => e.id !== id))
        } catch {}
      })
    }
    return true
  },
}

const kindMutexes = new Map<string, Promise<void>>()
function withKindLock<T>(kind: string, fn: () => Promise<T>): Promise<T> {
  const prev = kindMutexes.get(kind) || Promise.resolve()
  const run = prev.then(fn, fn)
  kindMutexes.set(
    kind,
    run.then(
      () => undefined,
      () => undefined
    )
  )
  return run
}

// ---- Coda generica "in attesa di sync" per note e diario ----
function pendingKey(kind: string) {
  return `ricordami_pending_${kind}`
}
function readPending(kind: string): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(pendingKey(kind)) || '[]'))
  } catch {
    return new Set()
  }
}
function writePending(kind: string, s: Set<string>) {
  try {
    localStorage.setItem(pendingKey(kind), JSON.stringify(Array.from(s).slice(-300)))
  } catch {}
}
function markPending(kind: string, id: string) {
  const s = readPending(kind)
  s.add(id)
  writePending(kind, s)
}
function unmarkPending(kind: string, id: string) {
  const s = readPending(kind)
  if (s.delete(id)) writePending(kind, s)
}

// Remoto = fonte di verità, ma gli elementi locali ancora "in attesa" vengono mantenuti e rinviati
async function mergePending<T extends { id: string }>(
  kind: string,
  remote: T[],
  local: T[],
  push: (all: T[]) => Promise<void>
): Promise<T[]> {
  const pending = readPending(kind)
  if (pending.size === 0) return remote
  const remoteIds = new Set(remote.map((r) => r.id))
  const toPush = local.filter((l) => pending.has(l.id) && !remoteIds.has(l.id))
  for (const id of Array.from(pending)) {
    if (remoteIds.has(id)) unmarkPending(kind, id)
  }
  if (toPush.length === 0) return remote
  const merged = [...toPush, ...remote]
  try {
    await push(merged)
    toPush.forEach((t) => unmarkPending(kind, t.id))
  } catch {}
  return merged
}
