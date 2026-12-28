export type EventCategory = string

export interface EventAttachment {
  id: string
  name: string
  title?: string
  note?: string
  mimeType: string
  size: number
  url?: string
  webViewLink?: string
  webContentLink?: string
  isLocal?: boolean
}

export interface AppCalendarEvent {
  id: string
  title: string
  description?: string
  location?: string
  start: string // ISO string or YYYY-MM-DD
  end: string // ISO string or YYYY-MM-DD
  allDay: boolean
  category?: EventCategory
  categories?: string[]
  color?: string
  attachments?: EventAttachment[]
  googleEventId?: string
  calendarId?: string
  calendarName?: string
  calendarColor?: string
  readOnly?: boolean
  tentative?: boolean
}
