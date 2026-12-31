import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { UploadedAttachment } from '../types/attachment.ts'
import type { AppNoteItem } from '../types/note.ts'
import type { AppDiaryEntry } from '../types/diary.ts'

interface AuthSessionRecord {
  id: string
  token?: string | null
  tokenExpires?: number | null
  refreshToken?: string | null
  user?: any | null
  calendarId?: string | null
  folderId?: string | null
  taskFolderId?: string | null
  explicitlyDisconnected?: boolean
  updatedAt: number
}

interface BootCacheRecord {
  key: string
  data: unknown
  savedAt: number
}

interface RicordaMiDB extends DBSchema {
  attachments: {
    key: string
    value: UploadedAttachment
  }
  cachedFiles: {
    key: string
    value: { id: string; dataUrl: string; name: string; type: string }
  }
  authSession: {
    key: string
    value: AuthSessionRecord
  }
  notes: {
    key: string
    value: AppNoteItem
  }
  diary: {
    key: string
    value: AppDiaryEntry
  }
  bootCache: {
    key: string
    value: BootCacheRecord
  }
}

let dbPromise: Promise<IDBPDatabase<RicordaMiDB>> | null = null

function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<RicordaMiDB>('ricordami_pwa_db', 4, {
      upgrade(db) {
        // Rimuovi gli archivi locali obsoleti: calendario e attività sono solo cloud
        const rawDb = db as unknown as IDBDatabase
        if (rawDb.objectStoreNames.contains('events')) {
          rawDb.deleteObjectStore('events')
        }
        if (rawDb.objectStoreNames.contains('tasks')) {
          rawDb.deleteObjectStore('tasks')
        }
        if (!db.objectStoreNames.contains('attachments')) {
          db.createObjectStore('attachments', { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains('cachedFiles')) {
          db.createObjectStore('cachedFiles', { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains('authSession')) {
          db.createObjectStore('authSession', { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains('notes')) {
          db.createObjectStore('notes', { keyPath: 'id' })
        }
        if (!db.objectStoreNames.contains('diary')) {
          db.createObjectStore('diary', { keyPath: 'id' })
        }
        // Snapshot locale solo per l'avvio immediato (sovrascritto ad ogni sync cloud, mai usato come fallback)
        if (!db.objectStoreNames.contains('bootCache')) {
          db.createObjectStore('bootCache', { keyPath: 'key' })
        }
      },
    })
  }
  return dbPromise
}

export const localDB = {
  // Attachments
  async getAllAttachments(): Promise<UploadedAttachment[]> {
    const db = await getDB()
    return db.getAll('attachments')
  },
  async saveAttachment(att: UploadedAttachment): Promise<void> {
    const db = await getDB()
    await db.put('attachments', att)
  },
  async saveAttachments(atts: UploadedAttachment[]): Promise<void> {
    const db = await getDB()
    const tx = db.transaction('attachments', 'readwrite')
    await tx.store.clear()
    for (const a of atts) {
      await tx.store.put(a)
    }
    await tx.done
  },
  async deleteAttachment(id: string): Promise<void> {
    const db = await getDB()
    await db.delete('attachments', id)
    await db.delete('cachedFiles', id)
  },

  // Notes (Post-it)
  async getAllNotes(): Promise<AppNoteItem[]> {
    const db = await getDB()
    return db.getAll('notes')
  },
  async saveNote(note: AppNoteItem): Promise<void> {
    const db = await getDB()
    await db.put('notes', note)
  },
  async saveNotes(notes: AppNoteItem[]): Promise<void> {
    const db = await getDB()
    const tx = db.transaction('notes', 'readwrite')
    await tx.store.clear()
    for (const n of notes) {
      await tx.store.put(n)
    }
    await tx.done
  },
  async deleteNote(id: string): Promise<void> {
    const db = await getDB()
    await db.delete('notes', id)
  },

  // Diary (Attività svolte)
  async getAllDiaryEntries(): Promise<AppDiaryEntry[]> {
    const db = await getDB()
    return db.getAll('diary')
  },
  async saveDiaryEntry(entry: AppDiaryEntry): Promise<void> {
    const db = await getDB()
    await db.put('diary', entry)
  },
  async saveDiaryEntries(entries: AppDiaryEntry[]): Promise<void> {
    const db = await getDB()
    const tx = db.transaction('diary', 'readwrite')
    await tx.store.clear()
    for (const e of entries) {
      await tx.store.put(e)
    }
    await tx.done
  },
  async deleteDiaryEntry(id: string): Promise<void> {
    const db = await getDB()
    await db.delete('diary', id)
  },

  // Cache File blob data
  async cacheFileData(id: string, name: string, type: string, dataUrl: string) {
    const db = await getDB()
    await db.put('cachedFiles', { id, name, type, dataUrl })
  },
  async getCachedFileData(id: string) {
    const db = await getDB()
    return db.get('cachedFiles', id)
  },
  async clearCachedFiles(): Promise<void> {
    const db = await getDB()
    await db.clear('cachedFiles')
  },

  // Snapshot locale solo per l'avvio istantaneo (letto una volta all'apertura, poi sostituito dal cloud)
  async getBootCache<T>(key: string): Promise<T | null> {
    try {
      const db = await getDB()
      const rec = await db.get('bootCache', key)
      return rec ? (rec.data as T) : null
    } catch {
      return null
    }
  },
  async setBootCache<T>(key: string, data: T): Promise<void> {
    try {
      const db = await getDB()
      await db.put('bootCache', { key, data, savedAt: Date.now() })
    } catch (e) {
      console.warn('[DB] Errore salvataggio bootCache:', key, e)
    }
  },
  async deleteBootCache(key: string): Promise<void> {
    try {
      const db = await getDB()
      await db.delete('bootCache', key)
    } catch {}
  },
  async clearBootCache(): Promise<void> {
    try {
      const db = await getDB()
      await db.clear('bootCache')
    } catch {}
  },

  // Persistenza sessione Account Google personale dell'utente in IndexedDB
  async saveAuthSession(session: Omit<AuthSessionRecord, 'id' | 'updatedAt'>): Promise<void> {
    try {
      const db = await getDB()
      const existing = await db.get('authSession', 'google_account')
      await db.put('authSession', {
        ...(existing || {}),
        ...session,
        id: 'google_account',
        updatedAt: Date.now(),
      })
    } catch (e) {
      console.warn('[DB] Errore salvataggio authSession in IndexedDB:', e)
    }
  },
  async getAuthSession(): Promise<AuthSessionRecord | undefined> {
    try {
      const db = await getDB()
      return await db.get('authSession', 'google_account')
    } catch {
      return undefined
    }
  },
  async clearAuthSession(): Promise<void> {
    try {
      const db = await getDB()
      await db.put('authSession', {
        id: 'google_account',
        token: null,
        tokenExpires: null,
        refreshToken: null,
        user: null,
        calendarId: null,
        folderId: null,
        taskFolderId: null,
        explicitlyDisconnected: true,
        updatedAt: Date.now(),
      })
    } catch {}
  },

  // Export & Import full backup (dati locali; eventi e attività risiedono su Google Cloud)
  async exportAllData() {
    const db = await getDB()
    const notes = await db.getAll('notes')
    const diary = await db.getAll('diary')
    const attachments = await db.getAll('attachments')
    return {
      version: 3,
      appName: 'RicordaMi',
      exportedAt: new Date().toISOString(),
      notes,
      diary,
      attachments,
    }
  },
  async importAllData(data: any) {
    const db = await getDB()
    if (data?.notes && Array.isArray(data.notes)) {
      const tx = db.transaction('notes', 'readwrite')
      for (const n of data.notes) {
        await tx.store.put(n)
      }
      await tx.done
    }
    if (data?.diary && Array.isArray(data.diary)) {
      const tx = db.transaction('diary', 'readwrite')
      for (const d of data.diary) {
        await tx.store.put(d)
      }
      await tx.done
    }
    if (data?.attachments && Array.isArray(data.attachments)) {
      const tx = db.transaction('attachments', 'readwrite')
      for (const a of data.attachments) {
        await tx.store.put(a)
      }
      await tx.done
    }
  },
}
