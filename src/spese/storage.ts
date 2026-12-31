import { googleClientSide } from '../services/googleClientSide.ts'
import { localDB } from '../services/db.ts'
import type {
  OccasionalEntry,
  RecurringItem,
  SpeseExportPayload,
  SpeseSettings,
} from './types.ts'
import { todayIsoDate } from './calculations.ts'

// Archivio ESCLUSIVAMENTE su Google Drive in AppRicordami/Archivio_Spese/_spese_data.json
// La bootCache locale in IndexedDB è letta una sola volta all'apertura per evitare il vuoto iniziale,
// poi sostituita dai dati Drive e riscritta (mai usata come fallback o merge durante la sessione).
export const SPESE_DRIVE_SUBFOLDER_NAME = 'Archivio_Spese'
export const SPESE_DRIVE_FILENAME = '_spese_data.json'
const SPESE_FOLDER_CACHE_KEY = 'ricordami_spese_folder_id'
const SPESE_BOOT_CACHE_KEY = 'spese'

export interface SpeseBootSnapshot {
  recurring: RecurringItem[]
  occasional: OccasionalEntry[]
  settings: SpeseSettings
  updatedAt?: string
}

let cachedFileId: string | null = null
let writeQueue: Promise<void> = Promise.resolve()

export interface SpeseCloudState {
  recurring: RecurringItem[]
  occasional: OccasionalEntry[]
  settings: SpeseSettings
  updatedAt?: string
  fileId?: string | null
  folderId?: string | null
}

export function getDefaultSpeseSettings(): SpeseSettings {
  return {
    averagePeriod: '12m',
    selectedYear: new Date().getFullYear(),
  }
}

function normalizeSettings(
  raw?: Partial<SpeseSettings> | null,
  lastExportedAt?: string | null
): SpeseSettings {
  const fallback = getDefaultSpeseSettings()
  if (!raw || typeof raw !== 'object') return fallback
  const validPeriods = new Set(['3m', '6m', '12m', 'year', 'all'])
  const currentYear = new Date().getFullYear()
  const exportedYear =
    typeof lastExportedAt === 'string' && /^\d{4}/.test(lastExportedAt)
      ? Number(lastExportedAt.slice(0, 4))
      : null
  const isValidSavedYear =
    typeof raw.selectedYear === 'number' && raw.selectedYear >= 2000 && raw.selectedYear <= 2100

  // Se l'ultimo salvataggio risale a un anno precedente, al primo accesso del nuovo anno
  // avanza automaticamente all'anno corrente (mantenendo selezionabili gli anni passati).
  const isNewYearRollover = exportedYear === null || exportedYear < currentYear
  const resolvedYear =
    isNewYearRollover && (!isValidSavedYear || (raw.selectedYear as number) < currentYear)
      ? currentYear
      : isValidSavedYear
        ? (raw.selectedYear as number)
        : fallback.selectedYear

  return {
    averagePeriod:
      raw.averagePeriod && validPeriods.has(raw.averagePeriod)
        ? raw.averagePeriod
        : fallback.averagePeriod,
    selectedYear: resolvedYear,
  }
}

function ensureConnected(): void {
  if (!googleClientSide.isConnected()) {
    throw new Error('Collega il tuo account Google per accedere ai dati Spese su Drive.')
  }
}

async function resolveSpeseFolderId(): Promise<string> {
  ensureConnected()
  const folderId = await googleClientSide.resolveAppSubfolderId(
    SPESE_DRIVE_SUBFOLDER_NAME,
    SPESE_FOLDER_CACHE_KEY,
    'Archivio esclusivo dati Spese & Bilancio (RicordaMi)'
  )
  if (!folderId) {
    throw new Error(`Impossibile risolvere o creare la sottocartella ${SPESE_DRIVE_SUBFOLDER_NAME} su Google Drive.`)
  }
  return folderId
}

async function findDataFileId(folderId: string): Promise<string | null> {
  const q = `'${folderId}' in parents and name = '${SPESE_DRIVE_FILENAME}' and trashed = false`
  const res = await googleClientSide.driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
      q
    )}&orderBy=modifiedTime%20desc&fields=files(id,name,modifiedTime)&pageSize=10`,
    { cache: 'no-store' }
  )
  if (!res.ok) {
    if (res.status === 401) {
      throw new Error('Sessione Google scaduta: rinnova il collegamento al tuo account Google.')
    }
    throw new Error(`Errore ricerca archivio Spese su Drive (HTTP ${res.status}).`)
  }
  const data = await res.json()
  const files: Array<{ id: string }> = Array.isArray(data.files) ? data.files : []
  if (files.length === 0) return null
  cachedFileId = files[0].id
  return files[0].id
}

async function createDataFile(folderId: string, payload: SpeseExportPayload): Promise<string> {
  const boundary = `ricordami_spese_${Date.now()}`
  const metadata = {
    name: SPESE_DRIVE_FILENAME,
    mimeType: 'application/json',
    parents: [folderId],
    description: 'Archivio Spese & Bilancio RicordaMi (solo Google Drive)',
  }
  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(payload, null, 2)}\r\n` +
    `--${boundary}--`

  const res = await googleClientSide.driveFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
    {
      method: 'POST',
      headers: {
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  )
  if (!res.ok) {
    if (res.status === 401) {
      throw new Error('Sessione Google scaduta: rinnova il collegamento al tuo account Google.')
    }
    throw new Error(`Errore creazione archivio Spese su Drive (HTTP ${res.status}).`)
  }
  const created = await res.json()
  cachedFileId = created.id
  return created.id
}

async function writePayloadToDrive(payload: SpeseExportPayload): Promise<void> {
  ensureConnected()
  const folderId = await resolveSpeseFolderId()
  let fileId = cachedFileId || (await findDataFileId(folderId))

  if (!fileId) {
    await createDataFile(folderId, payload)
    return
  }

  const res = await googleClientSide.driveFetch(
    `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=media`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json; charset=UTF-8',
      },
      body: JSON.stringify(payload, null, 2),
    }
  )

  if (res.status === 404) {
    // Il file è stato rimosso manualmente su Drive: ricrea subito
    cachedFileId = null
    const freshId = await findDataFileId(folderId)
    if (!freshId) {
      await createDataFile(folderId, payload)
      return
    }
    const retryRes = await googleClientSide.driveFetch(
      `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(
        freshId
      )}?uploadType=media`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json; charset=UTF-8' },
        body: JSON.stringify(payload, null, 2),
      }
    )
    if (!retryRes.ok) {
      throw new Error(`Errore aggiornamento archivio Spese su Drive (HTTP ${retryRes.status}).`)
    }
    return
  }

  if (!res.ok) {
    if (res.status === 401) {
      throw new Error('Sessione Google scaduta: rinnova il collegamento al tuo account Google.')
    }
    throw new Error(`Errore salvataggio su Google Drive (HTTP ${res.status}).`)
  }
}

function enqueueWrite(payload: SpeseExportPayload): Promise<void> {
  const next = writeQueue.then(() => writePayloadToDrive(payload))
  // Mantiene la coda utilizzabile anche dopo un eventuale errore
  writeQueue = next.catch(() => {})
  return next
}

export const speseStorage = {
  isConnected(): boolean {
    return googleClientSide.isConnected()
  },

  resetSessionCache(): void {
    cachedFileId = null
  },

  async loadBootSnapshot(): Promise<SpeseBootSnapshot | null> {
    if (!googleClientSide.isConnected()) return null
    const snap = await localDB.getBootCache<SpeseBootSnapshot>(SPESE_BOOT_CACHE_KEY)
    if (!snap || !Array.isArray(snap.recurring) || !Array.isArray(snap.occasional)) return null
    return {
      recurring: snap.recurring,
      occasional: snap.occasional,
      settings: normalizeSettings(snap.settings, snap.updatedAt),
      updatedAt: snap.updatedAt,
    }
  },

  async saveBootSnapshot(snapshot: SpeseBootSnapshot): Promise<void> {
    if (!googleClientSide.isConnected()) return
    await localDB.setBootCache(SPESE_BOOT_CACHE_KEY, snapshot)
  },

  async clearBootSnapshot(): Promise<void> {
    await localDB.deleteBootCache(SPESE_BOOT_CACHE_KEY)
  },

  async loadAll(): Promise<SpeseCloudState> {
    ensureConnected()
    const folderId = await resolveSpeseFolderId()
    const fileId = await findDataFileId(folderId)

    if (!fileId) {
      return {
        recurring: [],
        occasional: [],
        settings: getDefaultSpeseSettings(),
        fileId: null,
        folderId,
      }
    }

    const res = await googleClientSide.driveFetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
      { cache: 'no-store' }
    )
    if (res.status === 404) {
      cachedFileId = null
      return {
        recurring: [],
        occasional: [],
        settings: getDefaultSpeseSettings(),
        fileId: null,
        folderId,
      }
    }
    if (!res.ok) {
      if (res.status === 401) {
        throw new Error('Sessione Google scaduta: rinnova il collegamento al tuo account Google.')
      }
      throw new Error(`Errore lettura archivio Spese da Drive (HTTP ${res.status}).`)
    }

    const rawText = await res.text()
    if (!rawText.trim()) {
      return {
        recurring: [],
        occasional: [],
        settings: getDefaultSpeseSettings(),
        fileId,
        folderId,
      }
    }

    const normalized = parseSpeseImportJson(rawText)
    const parsedMeta = JSON.parse(rawText) as Partial<SpeseExportPayload>
    return {
      recurring: normalized.recurring,
      occasional: normalized.occasional,
      settings: normalizeSettings(parsedMeta.settings, parsedMeta.exportedAt),
      updatedAt: parsedMeta.exportedAt,
      fileId,
      folderId,
    }
  },

  async saveAll(
    recurring: RecurringItem[],
    occasional: OccasionalEntry[],
    settings: SpeseSettings
  ): Promise<string> {
    const exportedAt = new Date().toISOString()
    const payload: SpeseExportPayload = {
      app: 'RicordaMi-Spese',
      schemaVersion: 1,
      exportedAt,
      recurring,
      occasional,
      settings,
    }
    await enqueueWrite(payload)
    return exportedAt
  },
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function exportSpeseJson(
  recurring: RecurringItem[],
  occasional: OccasionalEntry[],
  settings?: SpeseSettings
): void {
  const payload: SpeseExportPayload = {
    app: 'RicordaMi-Spese',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    recurring,
    occasional,
    ...(settings ? { settings } : {}),
  }
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  })
  triggerDownload(blob, `ricordami-spese-${todayIsoDate()}.json`)
}

export function parseSpeseImportJson(rawText: string): {
  recurring: RecurringItem[]
  occasional: OccasionalEntry[]
} {
  const parsed = JSON.parse(rawText) as Partial<SpeseExportPayload>
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('File JSON non valido.')
  }
  const recurring = Array.isArray(parsed.recurring) ? parsed.recurring : null
  const occasional = Array.isArray(parsed.occasional) ? parsed.occasional : null
  if (!recurring || !occasional) {
    throw new Error('Struttura non riconosciuta: mancano gli elenchi "recurring" e "occasional".')
  }

  const nowIso = new Date().toISOString()
  const validFreqs = new Set([
    'mensile',
    'bimestrale',
    'trimestrale',
    'quadrimestrale',
    'semestrale',
    'annuale',
  ])

  const cleanRecurring: RecurringItem[] = recurring
    .filter((r) => r && typeof r.name === 'string' && Number.isFinite(Number(r.amount)))
    .map((r) => ({
      id: String(r.id || `rec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`),
      type: r.type === 'income' ? 'income' : 'expense',
      name: r.name.trim(),
      amount: Math.max(0, Number(r.amount)),
      frequency: validFreqs.has(r.frequency) ? r.frequency : 'mensile',
      category: String(r.category || (r.type === 'income' ? 'altro_entrata' : 'altro_uscita')),
      dueDay:
        typeof r.dueDay === 'number' && r.dueDay >= 1 && r.dueDay <= 31 ? r.dueDay : undefined,
      startDate:
        typeof r.startDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(r.startDate)
          ? r.startDate.slice(0, 10)
          : undefined,
      endDate:
        typeof r.endDate === 'string' && /^\d{4}-\d{2}-\d{2}/.test(r.endDate)
          ? r.endDate.slice(0, 10)
          : undefined,
      active: r.active !== false,
      note: typeof r.note === 'string' && r.note.trim() ? r.note.trim() : undefined,
      createdAt: r.createdAt || nowIso,
      updatedAt: r.updatedAt || nowIso,
    }))

  const cleanOccasional: OccasionalEntry[] = occasional
    .filter((e) => e && typeof e.name === 'string' && Number.isFinite(Number(e.amount)))
    .map((e) => {
      const fallbackCat = String(e.category || (e.type === 'income' ? 'altro_entrata' : 'altro_uscita'))
      const cleanCats = Array.isArray(e.categories)
        ? Array.from(
            new Set(
              e.categories
                .filter((c) => typeof c === 'string' && c.trim().length > 0)
                .map((c) => c.trim())
            )
          )
        : []
      const primaryCat = cleanCats[0] || fallbackCat
      return {
        id: String(e.id || `occ_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`),
        type: e.type === 'income' ? 'income' : 'expense',
        name: e.name.trim(),
        amount: Math.max(0, Number(e.amount)),
        date:
          typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(e.date)
            ? e.date.slice(0, 10)
            : todayIsoDate(),
        category: primaryCat,
        ...(cleanCats.length > 1 ? { categories: cleanCats } : {}),
        isUtility: Boolean(e.isUtility),
        billingPeriodMonths:
          typeof e.billingPeriodMonths === 'number' && e.billingPeriodMonths >= 1
            ? Math.round(e.billingPeriodMonths)
            : undefined,
        note: typeof e.note === 'string' && e.note.trim() ? e.note.trim() : undefined,
        createdAt: e.createdAt || nowIso,
        updatedAt: e.updatedAt || nowIso,
      }
    })

  return { recurring: cleanRecurring, occasional: cleanOccasional }
}
