import type { AppCalendarEvent } from '../types/event.ts'
import type { AppTaskItem } from '../types/task.ts'
import type { UploadedAttachment } from '../types/attachment.ts'
import type { AppNoteItem } from '../types/note.ts'
import type { AppDiaryEntry } from '../types/diary.ts'
import { localDB } from './db.ts'
import { googleClientSide, GOOGLE_APP_CONFIG, type GoogleUserInfo } from './googleClientSide.ts'

export interface GoogleStatus {
  isOnline: boolean
  isGoogleConfigured: boolean
  authType?: 'service_account' | 'oauth2' | 'none'
  credentialType?: 'service_account' | 'oauth_client' | 'none'
  calendarId: string | null
  resolvedCalendar?: string | null
  driveFolderId: string | null
  serviceAccountConfigured: boolean
  oauthConnected?: boolean
  userInfo?: GoogleUserInfo | null
}

export function isRealAttachment(f: { name?: string; mimeType?: string }): boolean {
  if (!f || !f.name) return false
  if (f.mimeType === 'application/vnd.google-apps.folder') return false
  const n = f.name.toLowerCase()
  if (
    n === 'tasks.json' ||
    n === '_tasks_index.json' ||
    n === '_categories.json' ||
    n === '_notes.json' ||
    n === '_diary.json' ||
    n === '_settings.json' ||
    n.includes('client secret') ||
    n.includes('service-account')
  ) {
    return false
  }
  if (n.startsWith('[') && n.endsWith('.json')) return false
  return true
}

/**
 * Pulizia automatica e completa della cache:
 * - Cancella tutte le cache del CacheStorage (PWA / Service Worker)
 * - Svuota i file temporanei in IndexedDB
 * - Pulisce chiavi obsolete da localStorage
 * - Invalida le cache di identificativi Google Drive e Calendar
 */
export async function clearAppCaches(): Promise<void> {
  // 1. Svuota CacheStorage (PWA / Service Worker)
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const cacheNames = await window.caches.keys()
      await Promise.all(cacheNames.map((name) => window.caches.delete(name)))
      console.log(`[Cache Purge] Svuotate ${cacheNames.length} cache PWA / Service Worker.`)
    } catch (e) {
      console.warn('[Cache Purge] Errore svuotamento caches:', e)
    }
  }

  // 2. Svuota file memorizzati nella cache locale IndexedDB
  try {
    await localDB.clearCachedFiles()
    console.log('[Cache Purge] File temporanei IndexedDB svuotati.')
  } catch (e) {
    console.warn('[Cache Purge] Errore svuotamento localDB.clearCachedFiles:', e)
  }

  // 3. Rimuovi chiavi localStorage obsolete
  try {
    const obsolete = ['ricordami_cached_status']
    for (const key of obsolete) {
      localStorage.removeItem(key)
    }
  } catch {}

  // 4. Invalida cache ID Google Drive e Calendar
  googleClientSide.clearCachedIds()
}

// Gestione eliminazioni definitive (Tombstones) e task creati offline in attesa di sync
const DELETED_TASKS_KEY = 'ricordami_deleted_tasks'
const PENDING_TASKS_KEY = 'ricordami_pending_tasks'

function parseTimestampMs(ts?: string | number | null): number {
  if (typeof ts === 'number') return Number.isFinite(ts) ? ts : 0
  if (!ts) return 0
  const ms = Date.parse(ts)
  return Number.isFinite(ms) ? ms : 0
}

function getPendingTaskIds(): Set<string> {
  try {
    const raw = localStorage.getItem(PENDING_TASKS_KEY)
    return raw ? new Set(JSON.parse(raw)) : new Set()
  } catch {
    return new Set()
  }
}

function markTaskAsPendingSync(taskId: string) {
  try {
    const set = getPendingTaskIds()
    set.add(taskId)
    localStorage.setItem(PENDING_TASKS_KEY, JSON.stringify(Array.from(set).slice(-300)))
  } catch {}
}

function unmarkTaskAsPendingSync(taskId: string) {
  try {
    const set = getPendingTaskIds()
    set.delete(taskId)
    localStorage.setItem(PENDING_TASKS_KEY, JSON.stringify(Array.from(set)))
  } catch {}
}

function getDeletedTaskIds(): Set<string> {
  try {
    const raw = localStorage.getItem(DELETED_TASKS_KEY)
    return raw ? new Set(JSON.parse(raw)) : new Set()
  } catch {
    return new Set()
  }
}

function markTaskAsDeleted(taskId: string) {
  try {
    const set = getDeletedTaskIds()
    set.add(taskId)
    const arr = Array.from(set).slice(-300)
    localStorage.setItem(DELETED_TASKS_KEY, JSON.stringify(arr))
  } catch {}
}

function unmarkTaskAsDeleted(taskId: string) {
  try {
    const set = getDeletedTaskIds()
    set.delete(taskId)
    localStorage.setItem(DELETED_TASKS_KEY, JSON.stringify(Array.from(set)))
  } catch {}
}

// Gestione eliminazioni definitive (Tombstones) per prevenire la ricomparsa degli allegati eliminati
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
    const arr = Array.from(set).slice(-300)
    localStorage.setItem(DELETED_ATTACHMENTS_KEY, JSON.stringify(arr))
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

export const api = {
  /**
   * Restituisce istantaneamente lo stato e i dati dalla cache locale (IndexedDB + localStorage)
   * senza attendere alcuna chiamata di rete, per un avvio immediato dell'app.
   */
  async getCachedSnapshot(): Promise<{
    status: GoogleStatus
    events: AppCalendarEvent[]
    tasks: AppTaskItem[]
    notes: AppNoteItem[]
    diaryEntries: AppDiaryEntry[]
    attachments: UploadedAttachment[]
  }> {
    const isConnected = googleClientSide.isConnected()
    const user = isConnected ? googleClientSide.getUserInfo() : null
    const status: GoogleStatus = isConnected
      ? {
          isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
          isGoogleConfigured: true,
          authType: 'oauth2',
          credentialType: 'oauth_client',
          calendarId: user?.email || 'primary',
          resolvedCalendar: googleClientSide.getSelectedCalendarName(),
          driveFolderId: googleClientSide.getDriveFolderName(),
          serviceAccountConfigured: false,
          oauthConnected: true,
          userInfo: user,
        }
      : {
          isOnline: typeof navigator !== 'undefined' ? navigator.onLine : false,
          isGoogleConfigured: false,
          calendarId: null,
          resolvedCalendar: null,
          driveFolderId: googleClientSide.getDriveFolderName(),
          serviceAccountConfigured: false,
          oauthConnected: false,
          userInfo: null,
        }

    const deletedTaskIds = getDeletedTaskIds()
    const deletedAttachmentIds = getDeletedAttachmentIds()

    const [events, rawTasks, notes, diaryEntries, rawAttachments] = await Promise.all([
      localDB.getAllEvents().catch(() => [] as AppCalendarEvent[]),
      localDB.getAllTasks().catch(() => [] as AppTaskItem[]),
      localDB.getAllNotes().catch(() => [] as AppNoteItem[]),
      localDB.getAllDiaryEntries().catch(() => [] as AppDiaryEntry[]),
      localDB.getAllAttachments().catch(() => [] as UploadedAttachment[]),
    ])

    return {
      status,
      events,
      tasks: rawTasks.filter((t) => !deletedTaskIds.has(t.id)),
      notes,
      diaryEntries,
      attachments: rawAttachments.filter((f) => isRealAttachment(f) && !deletedAttachmentIds.has(f.id)),
    }
  },

  // Check Google status (Direct Client-Side or Backend Fallback)
  async getStatus(): Promise<GoogleStatus> {
    // 1. Direct Client-Side GIS Check (Primary for PWA / GitHub Pages)
    if (googleClientSide.isConnected()) {
      const user = googleClientSide.getUserInfo()
      return {
        isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
        isGoogleConfigured: true,
        authType: 'oauth2',
        credentialType: 'oauth_client',
        calendarId: user?.email || 'primary',
        resolvedCalendar: googleClientSide.getSelectedCalendarName(),
        driveFolderId: googleClientSide.getDriveFolderName(),
        serviceAccountConfigured: false,
        oauthConnected: true,
        userInfo: user,
      }
    }

    // 2. Local Backend Check (if running locally on express)
    try {
      const res = await fetch('/api/status', { signal: AbortSignal.timeout(2000) })
      if (res.ok) {
        const data = await res.json()
        return {
          isOnline: true,
          isGoogleConfigured: Boolean(data.isGoogleConfigured),
          authType: data.authType,
          credentialType: data.credentialType,
          calendarId: data.calendarId || null,
          resolvedCalendar: data.resolvedCalendar || null,
          driveFolderId: data.driveFolderId || null,
          serviceAccountConfigured: Boolean(data.serviceAccountConfigured),
          oauthConnected: Boolean(data.oauthConnected),
        }
      }
    } catch {
      // Ignora, siamo in modalità PWA autonoma offline o su GitHub Pages
    }

    return {
      isOnline: typeof navigator !== 'undefined' ? navigator.onLine : false,
      isGoogleConfigured: false,
      calendarId: null,
      resolvedCalendar: null,
      driveFolderId: googleClientSide.getDriveFolderName(),
      serviceAccountConfigured: false,
      oauthConnected: false,
      userInfo: null,
    }
  },

  // Get accessible Google Calendars of the connected user
  async getCalendars(): Promise<{
    calendars: { id: string; summary: string; primary: boolean; accessRole: string }[]
    resolved?: { id: string; summary: string }
  }> {
    if (googleClientSide.isConnected()) {
      try {
        const list = await googleClientSide.listUserCalendars()
        const calId = await googleClientSide.resolveCalendarId()
        return {
          calendars: list.map((c) => ({
            id: c.id,
            summary: c.summary,
            primary: c.primary,
            accessRole: c.accessRole || 'owner',
          })),
          resolved: { id: calId, summary: googleClientSide.getSelectedCalendarName() },
        }
      } catch {}
    }

    try {
      const res = await fetch('/api/calendars', { signal: AbortSignal.timeout(4000) })
      if (res.ok) {
        return res.json()
      }
    } catch {
      // Fallback
    }

    return {
      calendars: [
        {
          id: 'primary',
          summary: GOOGLE_APP_CONFIG.defaultCalendarName,
          primary: true,
          accessRole: 'owner',
        },
      ],
    }
  },

  // Disconnect Google Account
  async disconnectGoogle(): Promise<boolean> {
    googleClientSide.signOut()
    try {
      await fetch('/api/auth/google/disconnect', { method: 'POST', signal: AbortSignal.timeout(2000) })
    } catch {}
    return true
  },

  // Save Google configuration
  async saveConfig(configData: {
    calendarId?: string
    driveFolderId?: string
    serviceAccountJson?: string
  }): Promise<{ success: boolean; error?: string }> {
    try {
      const res = await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(configData),
        signal: AbortSignal.timeout(3000),
      })
      if (res.ok) {
        return { success: true }
      }
    } catch {}
    // In ambiente statico salviamo in localStorage
    return { success: true }
  },

  // Events - Direct Google Calendar Sync
  async getEvents(): Promise<AppCalendarEvent[]> {
    const existingLocal = await localDB.getAllEvents()
    const pendingLocalEvents = existingLocal.filter((e) => e.id.startsWith('local_evt_'))

    // 1. Direct Client-Side Google Calendar Fetch
    if (googleClientSide.isConnected()) {
      try {
        // Se c'erano eventi creati offline localmente, sincronizzali ora su Google Calendar
        const newlySynced: AppCalendarEvent[] = []
        for (const pending of pendingLocalEvents) {
          try {
            const { id: _oldId, ...evtPayload } = pending
            const uploaded = await googleClientSide.createCalendarEvent(evtPayload)
            await localDB.deleteEvent(pending.id)
            newlySynced.push(uploaded)
          } catch {
            newlySynced.push(pending)
          }
        }

        const googleEvents = await googleClientSide.getCalendarEvents()
        const googleIds = new Set(googleEvents.map((e) => e.id))
        const merged = [...googleEvents]
        for (const item of newlySynced) {
          if (!googleIds.has(item.id)) {
            merged.push(item)
          }
        }

        await localDB.saveEvents(merged)
        return merged
      } catch (err) {
        console.warn('[Google Client] Errore lettura eventi da Google Calendar, uso database locale:', err)
        if (existingLocal.length > 0) {
          return existingLocal
        }
      }
    }

    // 2. Server API fallback
    try {
      const res = await fetch('/api/events', { signal: AbortSignal.timeout(4000) })
      if (res.ok) {
        const events: AppCalendarEvent[] = await res.json()
        const serverIds = new Set(events.map((e) => e.id))
        const merged = [...events, ...pendingLocalEvents.filter((p) => !serverIds.has(p.id))]
        await localDB.saveEvents(merged)
        return merged
      }
    } catch {
      // Fallback a database locale
    }

    return existingLocal
  },

  async createEvent(eventData: Omit<AppCalendarEvent, 'id'>): Promise<AppCalendarEvent> {
    // 1. Direct Client-Side Google Calendar Create
    if (googleClientSide.isConnected()) {
      try {
        const created = await googleClientSide.createCalendarEvent(eventData)
        await localDB.saveEvent(created)
        return created
      } catch (err) {
        console.error('[Google Client] Errore creazione diretta su Google Calendar:', err)
      }
    }

    // 2. Server API fallback
    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(eventData),
        signal: AbortSignal.timeout(5000),
      })
      if (res.ok) {
        const newEvt = await res.json()
        await localDB.saveEvent(newEvt)
        return newEvt
      }
    } catch {
      // Fallback
    }

    const localEvt: AppCalendarEvent = {
      ...eventData,
      id: `local_evt_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
    }
    await localDB.saveEvent(localEvt)
    return localEvt
  },

  async updateEvent(
    id: string,
    eventData: Partial<AppCalendarEvent>
  ): Promise<AppCalendarEvent | null> {
    // 1. Direct Client-Side Google Calendar Update
    if (googleClientSide.isConnected() && !id.startsWith('local_evt_')) {
      try {
        const updated = await googleClientSide.updateCalendarEvent(id, eventData)
        await localDB.saveEvent(updated)
        return updated
      } catch (err) {
        console.error('[Google Client] Errore aggiornamento diretto su Google Calendar:', err)
      }
    }

    // 2. Server API fallback
    try {
      const res = await fetch(`/api/events/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(eventData),
        signal: AbortSignal.timeout(5000),
      })
      if (res.ok) {
        const updated = await res.json()
        await localDB.saveEvent(updated)
        return updated
      }
    } catch {
      // Fallback
    }

    const events = await localDB.getAllEvents()
    const match = events.find((e) => e.id === id)
    if (match) {
      const updated = { ...match, ...eventData }
      await localDB.saveEvent(updated)
      return updated
    }
    return null
  },

  async deleteEvent(id: string): Promise<boolean> {
    // 1. Direct Client-Side Google Calendar Delete
    if (googleClientSide.isConnected() && !id.startsWith('local_evt_')) {
      try {
        await googleClientSide.deleteCalendarEvent(id)
      } catch (err) {
        console.warn('[Google Client] Errore cancellazione da Google Calendar:', err)
      }
    }

    // 2. Server API fallback
    try {
      await fetch(`/api/events/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        signal: AbortSignal.timeout(5000),
      })
    } catch {
      // Fallback
    }

    await localDB.deleteEvent(id)
    return true
  },

  // Tasks - Archiviazione Cose da Fare nella cartella Drive (sottocartella "Archivio_Task")
  async getTasks(): Promise<AppTaskItem[]> {
    const deletedIds = getDeletedTaskIds()
    const rawLocalTasks = await localDB.getAllTasks()
    const localTasks = rawLocalTasks.filter((t) => !deletedIds.has(t.id))

    // Se ci sono task cancellati ancora in localDB, rimuovili
    if (rawLocalTasks.length !== localTasks.length) {
      await localDB.saveTasks(localTasks)
    }

    // 1. Direct Client-Side Google Drive Task Archive (fonte di verità multi-dispositivo)
    if (googleClientSide.isConnected()) {
      try {
        const rawDriveTasks = await googleClientSide.getDriveTasks()
        if (Array.isArray(rawDriveTasks)) {
          // Completa eventuali eliminazioni offline rimaste in sospeso
          let driveTasks = rawDriveTasks.filter((t) => !deletedIds.has(t.id))
          if (deletedIds.size > 0 && rawDriveTasks.some((t) => deletedIds.has(t.id))) {
            await googleClientSide.saveDriveTasks(driveTasks).catch(() => {})
          }
          for (const delId of Array.from(deletedIds)) {
            if (!rawDriveTasks.some((t) => t.id === delId)) {
              unmarkTaskAsDeleted(delId)
            }
          }

          // Rileggi pendingIds e localDB dopo la chiamata di rete per non perdere modifiche avvenute durante il fetch
          const pendingIds = getPendingTaskIds()
          const freshLocalTasks = await localDB.getAllTasks()
          const driveMap = new Map(driveTasks.map((t) => [t.id, t]))
          const merged: AppTaskItem[] = [...driveTasks]
          const unsyncedToPush: AppTaskItem[] = []

          for (const lt of freshLocalTasks) {
            if (pendingIds.has(lt.id) && !deletedIds.has(lt.id)) {
              const remote = driveMap.get(lt.id)
              const localMs = parseTimestampMs(lt.updatedAt || lt.createdAt)
              const remoteMs = parseTimestampMs(remote?.updatedAt || remote?.createdAt)
              if (!remote) {
                merged.push(lt)
                unsyncedToPush.push(lt)
              } else if (localMs > remoteMs) {
                // Modifica locale più recente non ancora arrivata su Drive
                const idx = merged.findIndex((t) => t.id === lt.id)
                if (idx >= 0) merged[idx] = lt
                unsyncedToPush.push(lt)
              } else {
                // Cloud più recente o uguale: vince il cloud
                unmarkTaskAsPendingSync(lt.id)
              }
            }
          }

          for (const pt of unsyncedToPush) {
            try {
              const savedRemote = await googleClientSide.saveDriveTask(pt)
              const idx = merged.findIndex((t) => t.id === savedRemote.id)
              if (idx >= 0) merged[idx] = savedRemote
              unmarkTaskAsPendingSync(pt.id)
            } catch (err) {
              console.warn('[Archivio Drive] Re-invio task in sospeso fallito:', err)
            }
          }

          // Sincronizzazione bidirezionale con Google Tasks (per integrazione Gemini / Any.do)
          try {
            const gSync = await googleClientSide.syncGoogleTasks(merged, deletedIds)
            const finalSynced = gSync.tasks.filter((t) => !deletedIds.has(t.id))
            if (gSync.changed) {
              await googleClientSide
                .saveDriveTasks(finalSynced, { changedIds: gSync.changedIds })
                .catch(() => {})
              await localDB.saveTasks(finalSynced)
              return finalSynced
            }
          } catch (gErr) {
            console.warn('[Google Tasks] Sync non riuscita, uso task Drive:', gErr)
          }

          // Preserva eventuali task divenuti pending mentre syncGoogleTasks era in corso
          const latestPending = getPendingTaskIds()
          if (latestPending.size > 0) {
            const latestLocal = await localDB.getAllTasks()
            for (const lt of latestLocal) {
              if (latestPending.has(lt.id) && !deletedIds.has(lt.id)) {
                const idx = merged.findIndex((t) => t.id === lt.id)
                if (idx >= 0) merged[idx] = lt
                else merged.unshift(lt)
              }
            }
          }

          await localDB.saveTasks(merged)
          return merged
        }
      } catch (err) {
        console.warn('[Archivio Drive] Errore lettura task da Drive, uso database locale:', err)
      }
    }

    // 2. Server API fallback (Express server legge dalla sottocartella Drive o locale)
    try {
      const res = await fetch('/api/tasks', { signal: AbortSignal.timeout(3000) })
      if (res.ok) {
        const rawServerTasks: AppTaskItem[] = await res.json()
        const dedupMap = new Map<string, AppTaskItem>()
        for (const t of rawServerTasks) {
          if (!t?.id || deletedIds.has(t.id)) continue
          const prev = dedupMap.get(t.id)
          if (!prev || parseTimestampMs(t.updatedAt || t.createdAt) >= parseTimestampMs(prev.updatedAt || prev.createdAt)) {
            dedupMap.set(t.id, t)
          }
        }
        const serverTasks = Array.from(dedupMap.values())
        await localDB.saveTasks(serverTasks)
        return serverTasks
      }
    } catch {
      // Fallback
    }

    return localTasks
  },

  async createTask(taskData: AppTaskItem): Promise<AppTaskItem> {
    let finalTask = {
      ...taskData,
      id: taskData.id || `task_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      createdAt: taskData.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }

    unmarkTaskAsDeleted(finalTask.id)
    markTaskAsPendingSync(finalTask.id)
    await localDB.saveTask(finalTask)

    if (googleClientSide.isConnected()) {
      try {
        finalTask = await googleClientSide.upsertGoogleTask(finalTask)
        finalTask = await googleClientSide.saveDriveTask(finalTask, { force: true })
        await localDB.saveTask(finalTask)
        unmarkTaskAsPendingSync(finalTask.id)
      } catch (err) {
        console.warn('[Archivio Drive] Errore salvataggio remoto (resta in attesa di sync):', err)
      }
    }

    try {
      await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(finalTask),
        signal: AbortSignal.timeout(3000),
      })
    } catch {}

    return finalTask
  },

  async saveTask(task: AppTaskItem): Promise<AppTaskItem> {
    let finalTask = { ...task, updatedAt: new Date().toISOString() }

    unmarkTaskAsDeleted(finalTask.id)
    markTaskAsPendingSync(finalTask.id)
    await localDB.saveTask(finalTask)

    if (googleClientSide.isConnected()) {
      try {
        finalTask = await googleClientSide.upsertGoogleTask(finalTask)
        finalTask = await googleClientSide.saveDriveTask(finalTask, { force: true })
        await localDB.saveTask(finalTask)
        unmarkTaskAsPendingSync(finalTask.id)
      } catch (err) {
        console.warn('[Archivio Drive] Errore salvataggio remoto (resta in attesa di sync):', err)
      }
    }

    try {
      await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(finalTask),
        signal: AbortSignal.timeout(3000),
      })
    } catch {}

    return finalTask
  },

  async deleteTask(taskId: string): Promise<boolean> {
    return this.deleteTasks([taskId])
  },

  async deleteTasks(taskIds: string[]): Promise<boolean> {
    const cleanIds = Array.from(new Set(taskIds.filter(Boolean)))
    if (cleanIds.length === 0) return true
    const idSet = new Set(cleanIds)

    for (const id of cleanIds) {
      unmarkTaskAsPendingSync(id)
      markTaskAsDeleted(id)
    }

    // Recupera i task per eliminare fisicamente gli eventuali allegati collegati e Google Tasks
    const googleTargets: Array<{ googleTaskId: string; listId: string }> = []
    try {
      const all = await localDB.getAllTasks()
      const targets = all.filter((t) => idSet.has(t.id))
      for (const target of targets) {
        if (target.googleTaskId) {
          googleTargets.push({
            googleTaskId: target.googleTaskId,
            listId: target.googleTaskListId || '@default',
          })
        }
        if (target.attachments && target.attachments.length > 0) {
          for (const att of target.attachments) {
            if (att?.id) {
              try {
                await this.deleteAttachment(att.id)
              } catch {}
            }
          }
        }
      }
    } catch {}

    for (const id of cleanIds) {
      await localDB.deleteTask(id)
    }
    const remainingTasks = (await localDB.getAllTasks()).filter(
      (t) => !idSet.has(t.id) && !getDeletedTaskIds().has(t.id)
    )
    await localDB.saveTasks(remainingTasks)

    if (googleClientSide.isConnected()) {
      try {
        const BATCH_SIZE = 4
        for (let i = 0; i < googleTargets.length; i += BATCH_SIZE) {
          const batch = googleTargets.slice(i, i + BATCH_SIZE)
          await Promise.all(
            batch.map((gt) =>
              googleClientSide.deleteGoogleTask(gt.googleTaskId, gt.listId).catch(() => {})
            )
          )
        }
        const ok = await googleClientSide.deleteDriveTasks(cleanIds)
        if (ok) {
          for (const id of cleanIds) {
            unmarkTaskAsDeleted(id)
          }
        }
      } catch (err) {
        console.warn('[Archivio Drive] Errore eliminazione remota:', err)
      }
    }

    for (const id of cleanIds) {
      try {
        await fetch(`/api/tasks/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          signal: AbortSignal.timeout(3000),
        })
      } catch {}
    }

    return true
  },

  async saveTasks(tasks: AppTaskItem[]): Promise<boolean> {
    await localDB.saveTasks(tasks)

    if (googleClientSide.isConnected()) {
      try {
        await googleClientSide.saveDriveTasks(tasks)
      } catch (err) {
        console.warn('[Archivio Drive] Errore salvataggio massivo su Drive:', err)
      }
    }

    try {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(tasks),
        signal: AbortSignal.timeout(3000),
      })
      return res.ok
    } catch {
      return true
    }
  },

  // Attachments Upload - Direct Google Drive Sync (con supporto Titolo, Nota e Data)
  async uploadFile(
    file: File,
    categories: string[] = [],
    meta?: { title?: string; note?: string; date?: string }
  ): Promise<UploadedAttachment> {
    const cleanCats = categories.filter((c) => c && c.trim().length > 0)
    const cleanTitle = meta?.title?.trim() || undefined
    const cleanNote = meta?.note?.trim() || undefined
    const cleanDate = meta?.date?.trim() || new Date().toISOString().slice(0, 10)

    // Convert to dataUrl for immediate local caching & previewing
    const reader = new FileReader()
    const dataUrlPromise = new Promise<string>((resolve) => {
      reader.onload = () => resolve(reader.result as string)
      reader.readAsDataURL(file)
    })
    const dataUrl = await dataUrlPromise

    // 1. Direct Client-Side Google Drive Upload
    if (googleClientSide.isConnected()) {
      try {
        const driveAttachment = await googleClientSide.uploadFile(file, cleanCats, {
          title: cleanTitle,
          note: cleanNote,
          date: cleanDate,
        })
        await localDB.saveAttachment(driveAttachment)
        await localDB.cacheFileData(driveAttachment.id, file.name, file.type, dataUrl)
        return driveAttachment
      } catch (err) {
        console.warn('[Google Drive] Upload diretto fallito, fallback locale:', err)
      }
    }

    // 2. Backend API fallback
    try {
      const formData = new FormData()
      formData.append('file', file)
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
        signal: AbortSignal.timeout(30000),
      })

      if (res.ok) {
        const attachment: UploadedAttachment = await res.json()
        const enriched: UploadedAttachment = {
          ...attachment,
          title: cleanTitle,
          note: cleanNote,
          date: cleanDate,
          categories: cleanCats,
          category: cleanCats.length > 0 ? cleanCats.join(',') : undefined,
        }
        await localDB.saveAttachment(enriched)
        await localDB.cacheFileData(enriched.id, file.name, file.type, dataUrl)
        return enriched
      }
    } catch (err) {
      console.warn('Upload API fallito, salvataggio file in locale IndexedDB:', err)
    }

    // 3. Local IndexedDB attachment fallback
    const localId = `local_file_${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.-]/g, '_')}`
    const localAttachment: UploadedAttachment = {
      id: localId,
      name: file.name,
      title: cleanTitle,
      note: cleanNote,
      date: cleanDate,
      mimeType: file.type || 'application/octet-stream',
      size: file.size,
      createdTime: new Date().toISOString(),
      isLocal: true,
      categories: cleanCats,
      category: cleanCats.length > 0 ? cleanCats.join(',') : undefined,
    }

    await localDB.saveAttachment(localAttachment)
    await localDB.cacheFileData(localId, file.name, file.type, dataUrl)
    return localAttachment
  },

  async updateAttachmentDetails(
    id: string,
    updates: { title?: string; note?: string; date?: string; categories?: string[] }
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

    if (existing) {
      const updated: UploadedAttachment = {
        ...existing,
        title: nextTitle,
        note: nextNote,
        date: nextDate,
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
        })
      } catch (err) {
        console.warn('[Google Drive] Aggiornamento dettagli allegato fallito:', err)
      }
    }

    const refreshed = await localDB.getAllAttachments()
    return refreshed.find((a) => a.id === id) || null
  },

  async updateAttachmentCategories(
    id: string,
    categories: string[]
  ): Promise<UploadedAttachment | null> {
    const cleanCats = categories.filter((c) => c && c.trim().length > 0)
    const allLocal = await localDB.getAllAttachments()
    const existing = allLocal.find((a) => a.id === id)

    if (existing) {
      const updated: UploadedAttachment = {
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

    const refreshed = await localDB.getAllAttachments()
    return refreshed.find((a) => a.id === id) || null
  },

  // Get Attachments list (solo allegati veri, esclusi cartelle e file di configurazione/task)
  async getAttachments(): Promise<UploadedAttachment[]> {
    const deletedIds = getDeletedAttachmentIds()
    const rawLocalFiles = await localDB.getAllAttachments()
    const localFiles = rawLocalFiles.filter((f) => isRealAttachment(f) && !deletedIds.has(f.id))

    if (googleClientSide.isConnected()) {
      try {
        // 1. Completa eventuali eliminazioni rimaste in sospeso su Google Drive
        if (deletedIds.size > 0 && (typeof navigator === 'undefined' || navigator.onLine)) {
          for (const delId of Array.from(deletedIds)) {
            if (delId.startsWith('local_file_')) {
              unmarkAttachmentAsDeleted(delId)
              continue
            }
            const ok = await googleClientSide.deleteDriveFile(delId)
            if (ok) {
              unmarkAttachmentAsDeleted(delId)
            }
          }
        }

        const activeDeletedIds = getDeletedAttachmentIds()
        const rawDriveFiles = await googleClientSide.listDriveFiles()
        const rawDriveIds = new Set(rawDriveFiles.map((f) => f.id))

        // Se un file marcato come eliminato non esiste più su Drive, pulisci il tombstone
        for (const delId of Array.from(activeDeletedIds)) {
          if (!rawDriveIds.has(delId)) {
            unmarkAttachmentAsDeleted(delId)
          }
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
              categories: mergedCats,
              category: mergedCats && mergedCats.length > 0 ? mergedCats.join(',') : undefined,
            }
          })
        const driveMap = new Map(driveFiles.map((f) => [f.id, f]))

        // Unisci SOLO i file creati offline in locale (isLocal === true) non ancora caricati su Drive.
        // I file remoti (isLocal !== true) assenti da Drive sono stati eliminati su un altro dispositivo e non devono riapparire.
        const merged = [...driveFiles]
        for (const lf of localFiles) {
          if (lf.isLocal === true && !driveMap.has(lf.id) && !finalDeletedIds.has(lf.id)) {
            merged.push(lf)
          }
        }
        await localDB.saveAttachments(merged)
        return merged
      } catch (e) {
        console.warn('Errore lettura file Google Drive:', e)
      }
    }

    try {
      const res = await fetch('/api/files', { signal: AbortSignal.timeout(4000) })
      if (res.ok) {
        const rawFiles: UploadedAttachment[] = await res.json()
        const files = rawFiles.filter((f) => isRealAttachment(f) && !deletedIds.has(f.id))
        await localDB.saveAttachments(files)
        return files
      }
    } catch {
      // Fallback
    }

    return localFiles
  },

  // Delete Attachment fisicamente da Google Drive, server e database locale
  async deleteAttachment(id: string): Promise<boolean> {
    if (!id) return false

    // Registra tombstone ed elimina subito dalla cache locale per evitare ricomparse
    markAttachmentAsDeleted(id)
    await localDB.deleteAttachment(id)

    // 1. Eliminazione fisica da Google Drive (se autenticato e file remoto)
    if (googleClientSide.isConnected() && !id.startsWith('local_file_')) {
      try {
        const deleted = await googleClientSide.deleteDriveFile(id)
        if (deleted) {
          unmarkAttachmentAsDeleted(id)
        }
      } catch (e) {
        console.warn('[API] Errore cancellazione file da Google Drive (verrà ritentata):', e)
      }
    }

    // 2. Eliminazione fisica dal server locale se in esecuzione
    try {
      await fetch(`/api/files/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        signal: AbortSignal.timeout(4000),
      })
    } catch {
      // Fallback
    }

    return true
  },

  // Notes (Post-it) - sync con merge sul remoto e coda "in attesa" per gli elementi non ancora caricati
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
          const remote = (await googleClientSide.getDriveNotes()) || null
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

  // Diary (Attività svolte nel giorno)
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

// Remoto = fonte di verit\u00e0, ma gli elementi locali ancora "in attesa" vengono mantenuti e rinviati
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

