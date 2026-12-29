// src/services/documentTypeService.ts
// Gestione manuale e persistente delle tipologie di documento (localStorage)

const STORAGE_KEY = 'ricordami_document_types_v1'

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

  constructor() {
    this.load()
  }

  private load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed)) {
          const clean = parsed
            .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
            .map((t) => t.trim())
          if (clean.length > 0) {
            this.types = Array.from(new Set(clean))
            return
          }
        }
      }
    } catch {}
    this.types = [...DEFAULT_DOCUMENT_TYPES]
  }

  private save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.types))
    } catch {}
    const snapshot = [...this.types]
    listeners.forEach((l) => l(snapshot))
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
    this.save()
    return clean
  }

  public updateType(oldLabel: string, newLabel: string): string | null {
    const clean = newLabel.trim()
    if (!clean) return null
    const idx = this.types.findIndex((t) => t.toLowerCase() === oldLabel.toLowerCase())
    if (idx === -1) return null
    // Evita duplicati
    const dupIdx = this.types.findIndex(
      (t, i) => i !== idx && t.toLowerCase() === clean.toLowerCase()
    )
    if (dupIdx !== -1) return this.types[dupIdx]
    this.types[idx] = clean
    this.save()
    return clean
  }

  public deleteType(label: string): boolean {
    const prev = this.types.length
    this.types = this.types.filter((t) => t.toLowerCase() !== label.toLowerCase())
    if (this.types.length !== prev) {
      this.save()
      return true
    }
    return false
  }

  public resetToDefaults(): string[] {
    this.types = [...DEFAULT_DOCUMENT_TYPES]
    this.save()
    return [...this.types]
  }
}

export const documentTypeService = new DocumentTypeService()
