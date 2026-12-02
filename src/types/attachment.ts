export interface UploadedAttachment {
  id: string
  name: string
  title?: string
  note?: string
  date?: string // YYYY-MM-DD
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
