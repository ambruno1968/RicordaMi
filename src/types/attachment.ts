export type DocumentStorageFormat = 'cartaceo' | 'digitale'
export type DocumentSource = 'agenda' | 'task' | 'note' | 'documenti'

export interface UploadedAttachment {
  id: string
  name: string
  title?: string
  note?: string
  date?: string // YYYY-MM-DD
  expiryDate?: string // YYYY-MM-DD (scadenza opzionale: bolletta, assicurazione, garanzia, contratto...)
  expiryPaid?: boolean // true se pagato/chiuso (ignora la scadenza nei badge e nelle scadenze imminenti)
  docNumber?: number // ID sequenziale progressivo (es. 1, 2, 3...)
  docType?: string // Tipologia di documento (gestita manualmente)
  storageFormat?: DocumentStorageFormat // 'cartaceo' | 'digitale'
  hasFile?: boolean // false per documenti cartacei salvati solo come scheda (senza file allegato)
  previewId?: string // ID file anteprima leggera salvata in Archivio_Anteprime su Google Drive
  source?: DocumentSource // Origine caricamento: agenda, task, note o documenti
  mimeType: string
  size: number
  webViewLink?: string
  webContentLink?: string
  thumbnailLink?: string
  createdTime: string
  isLocal?: boolean
  category?: string
  categories?: string[]
}

export function formatDocId(docNumber?: number, dateOrYear?: string | number): string {
  if (!docNumber || docNumber <= 0 || !Number.isFinite(docNumber)) return ''
  let year = new Date().getFullYear()
  if (typeof dateOrYear === 'number' && Number.isFinite(dateOrYear) && dateOrYear >= 1900) {
    year = Math.floor(dateOrYear)
  } else if (typeof dateOrYear === 'string' && dateOrYear.trim()) {
    const match = dateOrYear.trim().match(/^(\d{4})/)
    if (match) {
      const parsed = Number(match[1])
      if (parsed >= 1900 && parsed <= 9999) year = parsed
    }
  }
  const yy = String(year % 100).padStart(2, '0')
  const seq = String(Math.floor(docNumber)).padStart(5, '0')
  return `${yy}/${seq}`
}

export function getNextDocNumber(attachments: UploadedAttachment[]): number {
  let max = 0
  for (const att of attachments) {
    if (typeof att.docNumber === 'number' && Number.isFinite(att.docNumber) && att.docNumber > max) {
      max = Math.floor(att.docNumber)
    }
  }
  return max + 1
}

export function getExpiryStatus(
  expiryDate?: string,
  expiryPaid?: boolean
): { state: 'expired' | 'soon' | 'ok'; daysLeft: number } | null {
  if (expiryPaid) return null
  if (!expiryDate || !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate.trim())) return null
  const [y, m, d] = expiryDate.trim().split('-').map(Number)
  const target = new Date(y, m - 1, d)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const daysLeft = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
  if (daysLeft < 0) return { state: 'expired', daysLeft }
  if (daysLeft <= 30) return { state: 'soon', daysLeft }
  return { state: 'ok', daysLeft }
}
