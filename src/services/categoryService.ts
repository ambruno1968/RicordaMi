// src/services/categoryService.ts
// Gestione dinamica delle Categorie per Eventi e Attività (To-Do)
// Sincronizzazione automatica bidirezionale multi-dispositivo (Google Drive + Google Calendar Metadata Mirror)

export type { CategoryColorName, AppCategoryItem, CategoriesCloudPayload } from '../types/category.ts'
import type { CategoryColorName, AppCategoryItem, CategoriesCloudPayload } from '../types/category.ts'
import { googleClientSide } from './googleClientSide.ts'

export const MAX_CATEGORIES = 15

export interface CategoryStyle {
  bg: string
  text: string
  border: string
  dot: string
  label: string
  badge: string
  cardGradient: string
}

export const COLOR_PALETTE: Record<
  CategoryColorName,
  { label: string; badge: string; dot: string; border: string; bg: string; text: string; gradient: string }
> = {
  teal: {
    label: 'Acquamarina Vivace',
    bg: 'bg-teal-600 dark:bg-teal-600',
    text: 'text-white dark:text-white',
    border: 'border-teal-600 dark:border-teal-500',
    dot: 'bg-teal-500 dark:bg-teal-400',
    badge: 'bg-teal-600 text-white border-teal-700 dark:bg-teal-600 dark:text-white',
    gradient: 'from-teal-600 to-teal-500',
  },
  emerald: {
    label: 'Verde Smeraldo',
    bg: 'bg-emerald-600 dark:bg-emerald-600',
    text: 'text-white dark:text-white',
    border: 'border-emerald-600 dark:border-emerald-500',
    dot: 'bg-emerald-500 dark:bg-emerald-400',
    badge: 'bg-emerald-600 text-white border-emerald-700 dark:bg-emerald-600 dark:text-white',
    gradient: 'from-emerald-600 to-emerald-500',
  },
  purple: {
    label: 'Viola Vivace',
    bg: 'bg-violet-600 dark:bg-violet-600',
    text: 'text-white dark:text-white',
    border: 'border-violet-600 dark:border-violet-500',
    dot: 'bg-violet-500 dark:bg-violet-400',
    badge: 'bg-violet-600 text-white border-violet-700 dark:bg-violet-600 dark:text-white',
    gradient: 'from-violet-600 to-purple-500',
  },
  indigo: {
    label: 'Blu Indaco',
    bg: 'bg-indigo-600 dark:bg-indigo-600',
    text: 'text-white dark:text-white',
    border: 'border-indigo-600 dark:border-indigo-500',
    dot: 'bg-indigo-500 dark:bg-indigo-400',
    badge: 'bg-indigo-600 text-white border-indigo-700 dark:bg-indigo-600 dark:text-white',
    gradient: 'from-indigo-600 to-indigo-500',
  },
  sky: {
    label: 'Azzurro Elettrico',
    bg: 'bg-sky-600 dark:bg-sky-600',
    text: 'text-white dark:text-white',
    border: 'border-sky-600 dark:border-sky-500',
    dot: 'bg-sky-500 dark:bg-sky-400',
    badge: 'bg-sky-600 text-white border-sky-700 dark:bg-sky-600 dark:text-white',
    gradient: 'from-sky-600 to-blue-500',
  },
  amber: {
    label: 'Ambra / Oro',
    bg: 'bg-amber-500 dark:bg-amber-500',
    text: 'text-slate-950 dark:text-slate-950',
    border: 'border-amber-500 dark:border-amber-400',
    dot: 'bg-amber-500 dark:bg-amber-400',
    badge: 'bg-amber-500 text-slate-950 border-amber-600 dark:bg-amber-500 dark:text-slate-950',
    gradient: 'from-amber-500 to-orange-500',
  },
  rose: {
    label: 'Rosso / Corallo',
    bg: 'bg-rose-600 dark:bg-rose-600',
    text: 'text-white dark:text-white',
    border: 'border-rose-600 dark:border-rose-500',
    dot: 'bg-rose-500 dark:bg-rose-400',
    badge: 'bg-rose-600 text-white border-rose-700 dark:bg-rose-600 dark:text-white',
    gradient: 'from-rose-600 to-pink-500',
  },
  slate: {
    label: 'Antracite / Neutro',
    bg: 'bg-slate-700 dark:bg-zinc-700',
    text: 'text-white dark:text-white',
    border: 'border-slate-700 dark:border-zinc-500',
    dot: 'bg-slate-600 dark:bg-zinc-400',
    badge: 'bg-slate-700 text-white border-slate-800 dark:bg-zinc-700 dark:text-white',
    gradient: 'from-slate-700 to-slate-600',
  },
}

export const DEFAULT_CATEGORIES: AppCategoryItem[] = [
  { id: 'personale', label: 'Personale', color: 'sky', isDefault: true },
  { id: 'lavoro', label: 'Lavoro', color: 'indigo', isDefault: true },
  { id: 'famiglia', label: 'Famiglia', color: 'rose', isDefault: true },
  { id: 'casa_spesa', label: 'Casa & Spesa', color: 'emerald', isDefault: true },
  { id: 'salute', label: 'Salute', color: 'teal', isDefault: true },
  { id: 'importante', label: 'Importante', color: 'amber', isDefault: true },
]

const STORAGE_KEY = 'ricordami_custom_categories_v1'
const META_STORAGE_KEY = 'ricordami_categories_meta_v1'

type Listener = (cats: AppCategoryItem[]) => void
const listeners = new Set<Listener>()

function isSameAsDefaults(cats: AppCategoryItem[]): boolean {
  if (!Array.isArray(cats) || cats.length !== DEFAULT_CATEGORIES.length) return false
  return cats.every((c, idx) => {
    const def = DEFAULT_CATEGORIES[idx]
    return def && c.id === def.id && c.label === def.label && c.color === def.color
  })
}

class CategoryService {
  private categories: AppCategoryItem[] = []
  private updatedAt: number = 0
  private deletedIds: string[] = []
  private explicitReset: boolean = false
  private syncPromise: Promise<AppCategoryItem[]> | null = null

  constructor() {
    this.load()
  }

  private load() {
    let loadedCats: AppCategoryItem[] | null = null
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed) && parsed.length > 0) {
          loadedCats = parsed.filter((c) => c && typeof c.id === 'string' && typeof c.label === 'string')
        }
      }
    } catch {}

    try {
      const rawMeta = localStorage.getItem(META_STORAGE_KEY)
      if (rawMeta) {
        const meta = JSON.parse(rawMeta)
        this.updatedAt = Number(meta.updatedAt || 0)
        this.deletedIds = Array.isArray(meta.deletedIds) ? meta.deletedIds : []
        this.explicitReset = Boolean(meta.explicitReset)
      }
    } catch {}

    if (loadedCats && loadedCats.length > 0) {
      this.categories = loadedCats
      // Se l'utente aveva già personalizzato le categorie in v1.2.4/v1.2.5 ma non aveva ancora il timestamp meta:
      if (this.updatedAt === 0 && !isSameAsDefaults(this.categories)) {
        this.updatedAt = Date.now()
        const currentIds = new Set(this.categories.map((c) => c.id))
        this.deletedIds = DEFAULT_CATEGORIES.filter((d) => !currentIds.has(d.id)).map((d) => d.id)
        this.saveMeta()
      }
      return
    }

    // Inizializzazione con le categorie default (updatedAt = 0 così cede sempre il passo a eventuali personalizzazioni cloud)
    this.categories = DEFAULT_CATEGORIES.map((c) => ({ ...c }))
    this.updatedAt = 0
    this.deletedIds = []
    this.explicitReset = false
    this.save(false)
  }

  private saveMeta() {
    try {
      localStorage.setItem(
        META_STORAGE_KEY,
        JSON.stringify({
          updatedAt: this.updatedAt,
          deletedIds: this.deletedIds,
          explicitReset: this.explicitReset,
        })
      )
    } catch {}
  }

  private buildPayload(): CategoriesCloudPayload {
    return {
      version: 2,
      updatedAt: this.updatedAt,
      categories: [...this.categories],
      deletedIds: [...this.deletedIds],
      explicitReset: this.explicitReset,
    }
  }

  private save(syncCloud = true) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.categories))
      this.saveMeta()
    } catch {}
    listeners.forEach((l) => l([...this.categories]))

    if (syncCloud) {
      if (googleClientSide.isConnected()) {
        googleClientSide.saveDriveCategories(this.buildPayload()).catch((e) => {
          console.warn('[CategoryService] Errore salvataggio automatico categorie nel cloud:', e)
        })
      } else {
        fetch('/api/categories', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(this.buildPayload()),
        }).catch(() => {})
      }
    }
  }

  /**
   * Sincronizza bidirezionalmente le categorie con il Cloud (Google Drive + Google Calendar Metadata Mirror):
   * - Evita chiamate concorrenti (mutex syncPromise)
   * - Confronta updatedAt locale e remoto così le categorie personalizzate non vengono mai sovrascritte
   *   dalle categorie predefinite di un dispositivo non ancora allineato.
   */
  public async syncWithDrive(): Promise<AppCategoryItem[]> {
    if (this.syncPromise) {
      return this.syncPromise
    }

    this.syncPromise = (async () => {
      try {
        let cloudPayload: CategoriesCloudPayload | null = null
        let driveReadFailed = false

        if (googleClientSide.isConnected()) {
          try {
            cloudPayload = await googleClientSide.getDriveCategories()
          } catch {
            driveReadFailed = true
          }
        }

        // Fallback a server locale (/api/categories) se in esecuzione in locale senza token browser
        if (!cloudPayload && !driveReadFailed) {
          try {
            const res = await fetch('/api/categories', {
              cache: 'no-store',
              signal: AbortSignal.timeout(4000),
            })
            if (res.ok) {
              cloudPayload = await res.json()
            }
          } catch {}
        }

        if (driveReadFailed) {
          return [...this.categories]
        }

        if (cloudPayload && Array.isArray(cloudPayload.categories) && cloudPayload.categories.length > 0) {
          const validCloudCats = cloudPayload.categories.filter(
            (c) => c && typeof c.id === 'string' && typeof c.label === 'string'
          )

          if (validCloudCats.length > 0) {
            const cloudIsUntouchedDefault =
              isSameAsDefaults(validCloudCats) && !cloudPayload.explicitReset && cloudPayload.updatedAt === 0
            const effectiveCloudUpdatedAt = cloudIsUntouchedDefault
              ? 0
              : cloudPayload.updatedAt > 0
                ? cloudPayload.updatedAt
                : !isSameAsDefaults(validCloudCats)
                  ? 1000
                  : 0

            if (effectiveCloudUpdatedAt >= this.updatedAt) {
              // Il file _categories.json su Drive è aggiornato o uguale: adotta esattamente il dataset del file
              this.categories = [...validCloudCats]
              this.updatedAt = effectiveCloudUpdatedAt
              this.deletedIds = cloudPayload.deletedIds || []
              this.explicitReset = Boolean(cloudPayload.explicitReset)
              this.save(false)
              return [...this.categories]
            } else {
              // Questo dispositivo ha personalizzazioni più recenti rispetto al file su Drive
              let addedFromCloud = false
              if (!this.explicitReset) {
                const localIds = new Set(this.categories.map((c) => c.id))
                const localDeleted = new Set(this.deletedIds)
                for (const cloudCat of validCloudCats) {
                  if (!localIds.has(cloudCat.id) && !localDeleted.has(cloudCat.id)) {
                    this.categories.push(cloudCat)
                    localIds.add(cloudCat.id)
                    addedFromCloud = true
                  }
                }
                if (addedFromCloud) {
                  this.save(false)
                }
              }
              if (googleClientSide.isConnected()) {
                await googleClientSide.saveDriveCategories(this.buildPayload())
              } else {
                fetch('/api/categories', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(this.buildPayload()),
                }).catch(() => {})
              }
              return [...this.categories]
            }
          }
        } else if (this.categories.length > 0 && googleClientSide.isConnected()) {
          // Nessun file nel Cloud: carica lo stato corrente
          await googleClientSide.saveDriveCategories(this.buildPayload())
        }
      } catch (e) {
        console.warn('[CategoryService] Errore durante syncWithDrive:', e)
      } finally {
        this.syncPromise = null
      }

      return [...this.categories]
    })()

    return this.syncPromise
  }

  public subscribe(listener: Listener): () => void {
    listeners.add(listener)
    listener([...this.categories])
    return () => {
      listeners.delete(listener)
    }
  }

  public getCategories(): AppCategoryItem[] {
    return [...this.categories]
  }

  public hasCategory(idOrLabel: string): boolean {
    const lower = idOrLabel.toLowerCase().trim()
    return this.categories.some((c) => c.id.toLowerCase() === lower || c.label.toLowerCase() === lower)
  }

  public addCategory(label: string, color: CategoryColorName = 'teal'): AppCategoryItem {
    const trimmed = label.trim()
    const id =
      trimmed
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '_')
        .replace(/_+/g, '_')
        .slice(0, 24) || `cat_${Date.now()}`

    this.deletedIds = this.deletedIds.filter((d) => d !== id)
    this.explicitReset = false
    this.updatedAt = Date.now()

    // Se esiste già con questo ID, aggiornalo
    const existingIndex = this.categories.findIndex((c) => c.id === id)
    if (existingIndex >= 0) {
      this.categories[existingIndex].label = trimmed
      this.categories[existingIndex].color = color
      this.save(true)
      return this.categories[existingIndex]
    }

    if (this.categories.length >= MAX_CATEGORIES) {
      throw new Error('Bisogna cancellarne una per crearne una nuova')
    }

    const newCat: AppCategoryItem = {
      id,
      label: trimmed,
      color,
      isDefault: false,
    }
    this.categories.push(newCat)
    this.save(true)
    return newCat
  }

  public updateCategory(id: string, newLabel: string, newColor?: CategoryColorName): AppCategoryItem | null {
    const trimmed = newLabel.trim()
    if (!trimmed) return null

    const index = this.categories.findIndex((c) => c.id === id)
    if (index === -1) return null

    this.categories[index] = {
      ...this.categories[index],
      label: trimmed,
      color: newColor || this.categories[index].color,
    }

    this.explicitReset = false
    this.updatedAt = Date.now()
    this.save(true)
    return this.categories[index]
  }

  public deleteCategory(id: string): boolean {
    const prevLen = this.categories.length
    // Permette di eliminare qualsiasi categoria senza intaccare i task
    this.categories = this.categories.filter((c) => c.id !== id)
    if (this.categories.length !== prevLen) {
      if (!this.deletedIds.includes(id)) {
        this.deletedIds.push(id)
      }
      this.explicitReset = false
      this.updatedAt = Date.now()
      this.save(true)
      return true
    }
    return false
  }

  public resetToDefaults(): AppCategoryItem[] {
    this.categories = DEFAULT_CATEGORIES.map((c) => ({ ...c }))
    this.deletedIds = []
    this.explicitReset = true
    this.updatedAt = Date.now()
    this.save(true)
    return [...this.categories]
  }

  public syncFromUsedCategories(
    usedRawCategories: string[],
    options?: { pruneUnused?: boolean }
  ): { added: AppCategoryItem[]; removed: AppCategoryItem[] } {
    const cleanUsed = Array.from(
      new Set(
        usedRawCategories
          .map((c) => (typeof c === 'string' ? c.trim() : ''))
          .filter((c) => Boolean(c) && c.toLowerCase() !== 'altro')
      )
    )
    const usedLowerSet = new Set(cleanUsed.map((c) => c.toLowerCase()))
    const paletteKeys: CategoryColorName[] = [
      'teal',
      'sky',
      'indigo',
      'emerald',
      'rose',
      'amber',
      'purple',
    ]

    const added: AppCategoryItem[] = []
    const removed: AppCategoryItem[] = []

    const formatImportedLabel = (raw: string): string => {
      const spaced = raw.replace(/[_-]+/g, ' ').trim()
      if (!spaced) return raw
      if (spaced === spaced.toUpperCase() || spaced === spaced.toLowerCase()) {
        return spaced
          .split(/\s+/)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
          .join(' ')
      }
      return spaced
    }

    for (const raw of cleanUsed) {
      const lower = raw.toLowerCase()
      const exists = this.categories.some(
        (c) => c.id.toLowerCase() === lower || c.label.toLowerCase() === lower
      )
      if (!exists) {
        const color = paletteKeys[(this.categories.length + added.length) % paletteKeys.length]
        const newCat: AppCategoryItem = {
          id: raw,
          label: formatImportedLabel(raw),
          color,
        }
        this.categories.push(newCat)
        this.deletedIds = this.deletedIds.filter((d) => d.toLowerCase() !== lower)
        added.push(newCat)
      }
    }

    if (options?.pruneUnused) {
      const kept: AppCategoryItem[] = []
      for (const cat of this.categories) {
        const isUsed =
          usedLowerSet.has(cat.id.toLowerCase()) ||
          usedLowerSet.has(cat.label.toLowerCase())
        if (isUsed) {
          kept.push(cat)
        } else {
          removed.push(cat)
          if (!this.deletedIds.includes(cat.id)) {
            this.deletedIds.push(cat.id)
          }
        }
      }
      this.categories = kept
    }

    if (added.length > 0 || removed.length > 0) {
      this.explicitReset = false
      this.updatedAt = Date.now()
      this.save(true)
    }

    return { added, removed }
  }

  public getCategoryStyle(catIdOrName?: string): CategoryStyle {
    if (!catIdOrName) {
      const def = COLOR_PALETTE.teal
      return {
        bg: def.bg,
        text: def.text,
        border: def.border,
        dot: def.dot,
        label: 'Generale',
        badge: def.badge,
        cardGradient: def.gradient,
      }
    }

    const lower = catIdOrName.toLowerCase().trim()
    const match = this.categories.find(
      (c) => c.id.toLowerCase() === lower || c.label.toLowerCase() === lower
    )

    const colorKey = match?.color || 'teal'
    const conf = COLOR_PALETTE[colorKey] || COLOR_PALETTE.teal
    const label = match ? match.label : catIdOrName

    return {
      bg: conf.bg,
      text: conf.text,
      border: conf.border,
      dot: conf.dot,
      label,
      badge: conf.badge,
      cardGradient: conf.gradient,
    }
  }
}

export const categoryService = new CategoryService()

/**
 * Normalizza le categorie di un task o evento in un array di stringhe pulito.
 * Se non è impostata alcuna categoria, restituisce un array vuoto [] (categoria facoltativa).
 * Ignora l'etichetta legacy "altro" se non è stata creata esplicitamente come categoria.
 */
export function normalizeCategories(item?: { category?: string; categories?: string[] } | null): string[] {
  if (!item) return []
  const result: string[] = []

  const isLegacyAltro = (val: string) =>
    val.toLowerCase() === 'altro' && !categoryService.hasCategory('altro')

  if (Array.isArray(item.categories)) {
    for (const c of item.categories) {
      if (typeof c === 'string' && c.trim() && !isLegacyAltro(c.trim()) && !result.includes(c.trim())) {
        result.push(c.trim())
      }
    }
  }

  if (typeof item.category === 'string' && item.category.trim()) {
    const parts = item.category
      .split(',')
      .map((p) => p.trim())
      .filter((p) => Boolean(p) && !isLegacyAltro(p))
    for (const p of parts) {
      if (!result.includes(p)) {
        result.push(p)
      }
    }
  }

  return result
}
