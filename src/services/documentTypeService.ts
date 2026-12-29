// src/services/documentTypeService.ts
// Gestione manuale e persistente delle tipologie di documento con sincronizzazione automatica Google Drive (_doc_types.json)

import { googleClientSide } from './googleClientSide.ts'

const STORAGE_KEY = 'ricordami_document_types_v1'
const META_STORAGE_KEY = 'ricordami_document_types_meta_v1'

export interface DocumentTypesCloudPayload {
  version: number
  updatedAt: number
  types: string[]
  deletedIds?: string[]
}

export const DEFAULT_DOCUMENT_TYPES: string[] = [
  'Contratto',
  'Bolletta / Utenza',
  'Fattura / Ricevuta',
  'Garanzia',
  'Assicurazione',
  'Casa / Immobile',
  'Auto / Moto',
  'Salute / Referto',
  'Fiscale / Tasse',
  "Documento d'identità",
  'Altro',
]

type Listener = (types: string[]) => void
const listeners = new Set<Listener>()

class DocumentTypeService {
  private types: string[] = []
  private updatedAt: number = 0
  private deletedIds: string[] = []
  private syncPromise: Promise<string[]> | null = null

  constructor() {
    this.load()
  }

  private load() {
    let loadedTypes: string[] | null = null
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed)) {
          loadedTypes = Array.from(
            new Set(
              parsed
                .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
                .map((t) => t.trim())
            )
          )
        }
      }
    } catch {}

    try {
      const rawMeta = localStorage.getItem(META_STORAGE_KEY)
      if (rawMeta) {
        const meta = JSON.parse(rawMeta)
        this.updatedAt = Number(meta.updatedAt || 0)
        this.deletedIds = Array.isArray(meta.deletedIds) ? meta.deletedIds : []
      }
    } catch {}

    if (loadedTypes !== null && (loadedTypes.length > 0 || this.updatedAt > 0)) {
      this.types = loadedTypes
      return
    }
    this.types = [...DEFAULT_DOCUMENT_TYPES]
    this.updatedAt = 0
    this.deletedIds = []
  }

  private buildPayload(): DocumentTypesCloudPayload {
    return {
      version: 1,
      updatedAt: this.updatedAt,
      types: [...this.types],
      deletedIds: [...this.deletedIds],
    }
  }

  private save(syncCloud = true) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.types))
      localStorage.setItem(
        META_STORAGE_KEY,
        JSON.stringify({ updatedAt: this.updatedAt, deletedIds: this.deletedIds })
      )
    } catch {}
    const snapshot = [...this.types]
    listeners.forEach((l) => l(snapshot))

    if (syncCloud && googleClientSide.isConnected()) {
      googleClientSide.saveDriveDocumentTypes(this.buildPayload()).catch((e) => {
        console.warn('[DocumentTypeService] Errore salvataggio cloud tipologie:', e)
      })
    }
  }

  public async syncWithDrive(): Promise<string[]> {
    if (this.syncPromise) return this.syncPromise
    if (!googleClientSide.isConnected()) return [...this.types]

    this.syncPromise = (async () => {
      try {
        const cloud = await googleClientSide.getDriveDocumentTypes()
        if (cloud && Array.isArray(cloud.types)) {
          const validCloud = Array.from(
            new Set(
              cloud.types
                .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
                .map((t) => t.trim())
            )
          )
          const cloudUpdated = Number(cloud.updatedAt || 0)
          const cloudIsNewer =
            this.updatedAt === 0 ? cloudUpdated >= this.updatedAt : cloudUpdated > this.updatedAt

          if (cloudIsNewer && (validCloud.length > 0 || cloudUpdated > 0)) {
            this.types = validCloud
            this.updatedAt = cloudUpdated
            this.deletedIds = Array.isArray(cloud.deletedIds) ? cloud.deletedIds : []
            this.save(false)
            return [...this.types]
          }
          if (this.updatedAt > cloudUpdated) {
            await googleClientSide.saveDriveDocumentTypes(this.buildPayload())
          }
        } else if (this.updatedAt > 0 || this.types.length > 0) {
          await googleClientSide.saveDriveDocumentTypes(this.buildPayload())
        }
      } catch (e) {
        console.warn('[DocumentTypeService] Errore sync tipologie Drive:', e)
      } finally {
        this.syncPromise = null
      }
      return [...this.types]
    })()

    return this.syncPromise
  }

  public subscribe(listener: Listener): () => void {
    listeners.add(listener)
    listener([...this.types])
    return () => {
      listeners.delete(listener)
    }
  }

  public getTypes(): string[] {
    return [...this.types]
  }

  public addType(label: string): string {
    const clean = label.trim()
    if (!clean) return ''
    const existing = this.types.find((t) => t.toLowerCase() === clean.toLowerCase())
    if (existing) return existing
    this.types.push(clean)
    this.deletedIds = this.deletedIds.filter((d) => d.toLowerCase() !== clean.toLowerCase())
    this.updatedAt = Date.now()
    this.save(true)
    return clean
  }

  public updateType(oldLabel: string, newLabel: string): string | null {
    const clean = newLabel.trim()
    if (!clean) return null
    const idx = this.types.findIndex((t) => t.toLowerCase() === oldLabel.toLowerCase())
    if (idx === -1) return null
    const dupIdx = this.types.findIndex(
      (t, i) => i !== idx && t.toLowerCase() === clean.toLowerCase()
    )
    if (dupIdx !== -1) return this.types[dupIdx]
    this.types[idx] = clean
    this.updatedAt = Date.now()
    this.save(true)
    return clean
  }

  public deleteType(label: string): boolean {
    const prev = this.types.length
    this.types = this.types.filter((t) => t.toLowerCase() !== label.toLowerCase())
    if (this.types.length !== prev) {
      if (!this.deletedIds.some((d) => d.toLowerCase() === label.toLowerCase())) {
        this.deletedIds.push(label)
      }
      this.updatedAt = Date.now()
      this.save(true)
      return true
    }
    return false
  }

  public resetToDefaults(): string[] {
    this.types = [...DEFAULT_DOCUMENT_TYPES]
    this.deletedIds = []
    this.updatedAt = Date.now()
    this.save(true)
    return [...this.types]
  }
}

export const documentTypeService = new DocumentTypeService()
