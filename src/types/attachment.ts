export type DocumentStorageFormat = 'cartaceo' | 'digitale'

export interface UploadedAttachment {
  id: string
  name: string
  title?: string
  note?: string
  date?: string // YYYY-MM-DD
  docNumber?: number // ID sequenziale progressivo (es. 1, 2, 3...)
  docType?: string // Tipologia di documento (gestita manualmente)
  storageFormat?: DocumentStorageFormat // 'cartaceo' | 'digitale'
  hasFile?: boolean // false per documenti cartacei salvati solo come scheda (senza file allegato)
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

export function formatDocId(docNumber?: number): string {
  if (!docNumber || docNumber <= 0 || !Number.isFinite(docNumber)) return ''
  return `#${String(Math.floor(docNumber)).padStart(3, '0')}`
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
