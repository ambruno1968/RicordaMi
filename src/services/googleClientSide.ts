// src/services/googleClientSide.ts
// Modulo client-side autonomo per Google Identity Services (GIS), Google Calendar v3 e Google Drive v3
// Gestisce il collegamento dell'utente al PROPRIO account Google personale (nessun account memorizzato di default).

import type { AppCalendarEvent } from '../types/event.ts'
import type { UploadedAttachment } from '../types/attachment.ts'
import type { AppTaskItem } from '../types/task.ts'
import type { AppNoteItem } from '../types/note.ts'
import type { AppDiaryEntry } from '../types/diary.ts'
import type { CategoriesCloudPayload } from '../types/category.ts'
import { localDB } from './db.ts'

export interface GoogleUserInfo {
  id?: string
  email?: string
  name?: string
  picture?: string
  verified_email?: boolean
}

export interface GoogleCalendarOption {
  id: string
  summary: string
  primary: boolean
  accessRole?: string
  backgroundColor?: string
}

// Configurazione OAuth ufficiale dell'applicazione RicordaMi (nessun account utente preimpostato).
// Il Client ID pubblico OAuth 2.0 identifica l'app su Google Cloud (ricordami-516509) per il login personale dell'utente.
export const GOOGLE_APP_CONFIG = {
  defaultClientId: (
    import.meta.env.VITE_GOOGLE_CLIENT_ID ||
    '761035424002-or0ourvmc7jbo82q0l795esf3qf1jmb2.apps.googleusercontent.com'
  ).trim(),
  defaultCalendarId: 'primary',
  defaultCalendarName: 'Calendario Principale',
  defaultDriveFolderName: 'AppRicordami',
  scopes: [
    'https://www.googleapis.com/auth/calendar',
    'https://www.googleapis.com/auth/calendar.events',
    'https://www.googleapis.com/auth/tasks',
    'https://www.googleapis.com/auth/drive.file',
    'https://www.googleapis.com/auth/userinfo.email',
    'https://www.googleapis.com/auth/userinfo.profile',
    'openid',
  ].join(' '),
}

const STORAGE_KEYS = {
  CUSTOM_CLIENT_ID: 'ricordami_google_client_id',
  CLIENT_SECRET: 'ricordami_google_client_secret',
  TOKEN: 'ricordami_google_token',
  TOKEN_EXPIRES: 'ricordami_google_token_exp',
  REFRESH_TOKEN: 'ricordami_google_refresh_token',
  USER: 'ricordami_google_user',
  EXPLICIT_LOGOUT: 'ricordami_google_explicit_logout',
  CALENDAR_ID: 'ricordami_selected_cal_id',
  CALENDAR_NAME: 'ricordami_selected_cal_name',
  VISIBLE_CALENDARS: 'ricordami_visible_cal_ids',
  CALENDAR_COLORS: 'ricordami_calendar_colors_v2',
  SETTINGS_UPDATED_AT: 'ricordami_settings_updated_at_v2',
  DRIVE_FOLDER_NAME: 'ricordami_drive_folder_name',
  FOLDER_ID: 'ricordami_resolved_folder_id',
  TASK_FOLDER_ID: 'ricordami_task_folder_id',
  ATTACHMENTS_FOLDER_ID: 'ricordami_attachments_folder_id',
  ARCHIVED_FOLDER_ID: 'ricordami_archived_folder_id',
  PREVIEWS_FOLDER_ID: 'ricordami_previews_folder_id',
  MAX_DOC_NUMBER: 'ricordami_max_doc_number_v1',
  VOICE_FOLDER_ID: 'ricordami_voice_folder_id',
  NOTES_FOLDER_ID: 'ricordami_notes_folder_id',
  DIARY_FOLDER_ID: 'ricordami_diary_folder_id',
  USER_CALENDARS_CACHE: 'ricordami_user_calendars_cache_v1',
}

export const CALENDAR_PRESET_COLORS = [
  { id: 'blue', label: 'Blu', hex: '#2563eb' },
  { id: 'emerald', label: 'Verde', hex: '#16a34a' },
  { id: 'amber', label: 'Giallo', hex: '#eab308' },
  { id: 'orange', label: 'Arancio', hex: '#ea580c' },
  { id: 'violet', label: 'Viola', hex: '#7c3aed' },
  { id: 'rose', label: 'Rosso', hex: '#dc2626' },
  { id: 'pink', label: 'Fucsia', hex: '#db2777' },
  { id: 'teal', label: 'Acquamarina', hex: '#0d9488' },
  { id: 'indigo', label: 'Indaco', hex: '#4f46e5' },
  { id: 'slate', label: 'Grigio', hex: '#475569' },
] as const

function shiftDateOnly(dateStr: string, days: number): string {
  const clean = dateStr.split('T')[0]
  const parts = clean.split('-').map(Number)
  if (parts.length !== 3 || parts.some(isNaN)) return clean
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + days))
  return dt.toISOString().split('T')[0]
}

function parseTimestampMs(ts?: string | number | null): number {
  if (typeof ts === 'number') return Number.isFinite(ts) ? ts : 0
  if (!ts) return 0
  const ms = Date.parse(ts)
  return Number.isFinite(ms) ? ms : 0
}

class GoogleClientSide {
  private gisPromise: Promise<void> | null = null
  private cachedCalendarId: string | null = null
  private cachedFolderId: string | null = null
  private cachedTaskFolderId: string | null = null
  private cachedAttachmentsFolderId: string | null = null
  private cachedArchivedFolderId: string | null = null
  private cachedPreviewsFolderId: string | null = null
  private cachedVoiceFolderId: string | null = null
  private cachedNotesFolderId: string | null = null
  private cachedDiaryFolderId: string | null = null
  private cachedUserCalendars: GoogleCalendarOption[] = []
  private refreshTimer: any = null
  private refreshPromise: Promise<string | null> | null = null
  private reorganizePromise: Promise<void> | null = null
  private pendingRootFolderPromise: Promise<string> | null = null
  private pendingSubfolderPromises = new Map<string, Promise<string>>()
  private verifiedRootFolderInSession = false
  private saveCategoriesMutex: Promise<void> = Promise.resolve()
  private saveSettingsMutex: Promise<void> = Promise.resolve()
  public lastAuthError: boolean = false
  public lastCalendarListError: string | null = null
  public lastTasksScopeMissing: boolean = false

  constructor() {
    if (typeof window !== 'undefined') {
      this.cachedCalendarId = localStorage.getItem(STORAGE_KEYS.CALENDAR_ID)
      this.cachedFolderId = localStorage.getItem(STORAGE_KEYS.FOLDER_ID)
      this.cachedTaskFolderId = localStorage.getItem(STORAGE_KEYS.TASK_FOLDER_ID)
      this.cachedAttachmentsFolderId = localStorage.getItem(STORAGE_KEYS.ATTACHMENTS_FOLDER_ID)
      this.cachedArchivedFolderId = localStorage.getItem(STORAGE_KEYS.ARCHIVED_FOLDER_ID)
      this.cachedPreviewsFolderId = localStorage.getItem(STORAGE_KEYS.PREVIEWS_FOLDER_ID)
      this.cachedVoiceFolderId = localStorage.getItem(STORAGE_KEYS.VOICE_FOLDER_ID)
      this.cachedNotesFolderId = localStorage.getItem(STORAGE_KEYS.NOTES_FOLDER_ID)
      this.cachedDiaryFolderId = localStorage.getItem(STORAGE_KEYS.DIARY_FOLDER_ID)
      try {
        const cachedCals = localStorage.getItem(STORAGE_KEYS.USER_CALENDARS_CACHE)
        if (cachedCals) {
          const parsed = JSON.parse(cachedCals)
          if (Array.isArray(parsed)) this.cachedUserCalendars = parsed
        }
      } catch {}

      this.restoreSessionFromIndexedDB()
      this.setupLifecycleListeners()
      this.scheduleAutoRefresh()
    }
  }

  // Restituisce il Client ID OAuth configurato (da ambiente/build oppure inserito nelle impostazioni)
  public getClientId(): string {
    try {
      const custom = localStorage.getItem(STORAGE_KEYS.CUSTOM_CLIENT_ID)
      if (custom && custom.trim()) return custom.trim()
    } catch {}
    return GOOGLE_APP_CONFIG.defaultClientId
  }

  public hasClientIdConfigured(): boolean {
    const cid = this.getClientId()
    return cid.length > 15
  }

  public getCustomClientId(): string {
    try {
      return localStorage.getItem(STORAGE_KEYS.CUSTOM_CLIENT_ID) || ''
    } catch {
      return ''
    }
  }

  public setCustomClientConfig(clientId: string, clientSecret?: string): void {
    try {
      const cleanId = clientId.trim()
      if (cleanId) {
        localStorage.setItem(STORAGE_KEYS.CUSTOM_CLIENT_ID, cleanId)
      } else {
        localStorage.removeItem(STORAGE_KEYS.CUSTOM_CLIENT_ID)
      }
      if (clientSecret !== undefined) {
        const cleanSecret = clientSecret.trim()
        if (cleanSecret) {
          localStorage.setItem(STORAGE_KEYS.CLIENT_SECRET, cleanSecret)
        } else {
          localStorage.removeItem(STORAGE_KEYS.CLIENT_SECRET)
        }
      }
    } catch {}
  }

  /**
   * Il nome della cartella Drive è fisso per tutti i dispositivi (non più personalizzabile),
   * così ogni dispositivo sincronizza sempre sulla stessa cartella.
   * Eventuali nomi personalizzati salvati in precedenza vengono rimossi.
   */
  public getDriveFolderName(): string {
    try {
      const legacy = localStorage.getItem(STORAGE_KEYS.DRIVE_FOLDER_NAME)
      if (legacy !== null) {
        localStorage.removeItem(STORAGE_KEYS.DRIVE_FOLDER_NAME)
        if (legacy.trim() !== GOOGLE_APP_CONFIG.defaultDriveFolderName) {
          this.clearCachedIds()
        }
      }
    } catch {}
    return GOOGLE_APP_CONFIG.defaultDriveFolderName
  }

  public getSelectedCalendarName(): string {
    try {
      return (
        localStorage.getItem(STORAGE_KEYS.CALENDAR_NAME) ||
        GOOGLE_APP_CONFIG.defaultCalendarName
      )
    } catch {
      return GOOGLE_APP_CONFIG.defaultCalendarName
    }
  }

  public async setSelectedCalendar(calendarId: string, summary?: string): Promise<void> {
    const cleanId = calendarId.trim() || 'primary'
    this.cachedCalendarId = cleanId
    try {
      localStorage.setItem(STORAGE_KEYS.CALENDAR_ID, cleanId)
      if (summary) {
        localStorage.setItem(STORAGE_KEYS.CALENDAR_NAME, summary)
      }
      // Assicura che il calendario predefinito sia anche tra quelli visibili
      const visible = this.getVisibleCalendarIds()
      if (!visible.includes(cleanId)) {
        const nextVisible = [cleanId, ...visible]
        localStorage.setItem(STORAGE_KEYS.VISIBLE_CALENDARS, JSON.stringify(nextVisible))
      }
      localStorage.setItem(STORAGE_KEYS.SETTINGS_UPDATED_AT, String(Date.now()))
    } catch {}
    this.persistSessionToIndexedDB()
    await this.pushSettingsToDrive()
  }

  public isCalendarReadOnly(accessRole?: string): boolean {
    return accessRole === 'reader' || accessRole === 'freeBusyReader'
  }

  public getVisibleCalendarIds(): string[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.VISIBLE_CALENDARS)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed)) {
          const clean = parsed.filter((id) => typeof id === 'string' && id.trim().length > 0)
          if (clean.length > 0) return Array.from(new Set(clean))
        }
      }
    } catch {}
    const fallback = this.cachedCalendarId || localStorage.getItem(STORAGE_KEYS.CALENDAR_ID) || 'primary'
    return [fallback]
  }

  public async setVisibleCalendarIds(ids: string[]): Promise<void> {
    try {
      const clean = Array.from(new Set(ids.map((id) => id.trim()).filter(Boolean)))
      if (clean.length > 0) {
        localStorage.setItem(STORAGE_KEYS.VISIBLE_CALENDARS, JSON.stringify(clean))
      } else {
        const fallback = this.cachedCalendarId || 'primary'
        localStorage.setItem(STORAGE_KEYS.VISIBLE_CALENDARS, JSON.stringify([fallback]))
      }
      localStorage.setItem(STORAGE_KEYS.SETTINGS_UPDATED_AT, String(Date.now()))
    } catch {}
    await this.pushSettingsToDrive()
  }

  public getCalendarColorOverrides(): Record<string, string> {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.CALENDAR_COLORS)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (parsed && typeof parsed === 'object') return parsed
      }
    } catch {}
    return {}
  }

  public async setCalendarColorOverride(calendarId: string, hexColor: string): Promise<void> {
    try {
      const map = this.getCalendarColorOverrides()
      const primaryCal = this.cachedUserCalendars.find((c) => c.primary)
      const primaryEmail = this.getUserInfo()?.email
      const isPrimary =
        calendarId === 'primary' ||
        (primaryCal && calendarId === primaryCal.id) ||
        (primaryEmail && calendarId === primaryEmail)

      if (hexColor && hexColor.trim()) {
        const cleanHex = hexColor.trim()
        map[calendarId] = cleanHex
        if (isPrimary) {
          map['primary'] = cleanHex
          if (primaryCal?.id) map[primaryCal.id] = cleanHex
          if (primaryEmail) map[primaryEmail] = cleanHex
        }
      } else {
        delete map[calendarId]
      }
      localStorage.setItem(STORAGE_KEYS.CALENDAR_COLORS, JSON.stringify(map))
      localStorage.setItem(STORAGE_KEYS.SETTINGS_UPDATED_AT, String(Date.now()))
    } catch {}
    await this.pushSettingsToDrive()
  }

  public saveThemeSetting(theme: 'light' | 'dark'): void {
    try {
      localStorage.setItem('ricordami_theme', theme)
      localStorage.setItem(STORAGE_KEYS.SETTINGS_UPDATED_AT, String(Date.now()))
    } catch {}
    this.pushSettingsToDrive()
  }

  public getStandardColorForIndex(index: number): string {
    return CALENDAR_PRESET_COLORS[index % CALENDAR_PRESET_COLORS.length].hex
  }

  public async resetStandardCalendarColors(calendars: GoogleCalendarOption[]): Promise<Record<string, string>> {
    const map: Record<string, string> = {}
    const sorted = [...calendars].sort((a, b) => {
      if (a.primary && !b.primary) return -1
      if (!a.primary && b.primary) return 1
      return a.summary.localeCompare(b.summary)
    })
    sorted.forEach((c, idx) => {
      const hex = this.getStandardColorForIndex(idx)
      map[c.id] = hex
      if (c.primary) {
        map['primary'] = hex
      }
    })
    try {
      localStorage.setItem(STORAGE_KEYS.CALENDAR_COLORS, JSON.stringify(map))
      localStorage.setItem(STORAGE_KEYS.SETTINGS_UPDATED_AT, String(Date.now()))
    } catch {}
    await this.pushSettingsToDrive()
    return map
  }

  public getDefaultColorForCalendar(
    calendarId?: string,
    calendars: GoogleCalendarOption[] = this.cachedUserCalendars
  ): string {
    if (!calendarId || calendars.length === 0) {
      return CALENDAR_PRESET_COLORS[0].hex
    }
    const sorted = [...calendars].sort((a, b) => {
      if (a.primary && !b.primary) return -1
      if (!a.primary && b.primary) return 1
      return a.summary.localeCompare(b.summary)
    })
    const idx = sorted.findIndex(
      (c) => c.id === calendarId || (calendarId === 'primary' && c.primary)
    )
    return this.getStandardColorForIndex(idx >= 0 ? idx : 0)
  }

  public getEffectiveCalendarColor(calendarId?: string, fallbackColor?: string): string {
    const overrides = this.getCalendarColorOverrides()
    if (calendarId && overrides[calendarId]) {
      return overrides[calendarId]
    }
    const primaryCal = this.cachedUserCalendars.find((c) => c.primary)
    const primaryUserEmail = primaryCal?.id || this.getUserInfo()?.email
    if (calendarId === 'primary' && primaryUserEmail && overrides[primaryUserEmail]) {
      return overrides[primaryUserEmail]
    }
    if (calendarId && primaryUserEmail && calendarId === primaryUserEmail && overrides['primary']) {
      return overrides['primary']
    }
    if (this.cachedUserCalendars.length > 0 && calendarId) {
      return this.getDefaultColorForCalendar(calendarId, this.cachedUserCalendars)
    }
    return fallbackColor || CALENDAR_PRESET_COLORS[0].hex
  }

  private async restoreSessionFromIndexedDB() {
    try {
      const explicitLogout = localStorage.getItem(STORAGE_KEYS.EXPLICIT_LOGOUT) === 'true'
      const savedSession = await localDB.getAuthSession()

      if (savedSession?.explicitlyDisconnected || explicitLogout) {
        return
      }

      if (savedSession) {
        if (!localStorage.getItem(STORAGE_KEYS.USER) && savedSession.user) {
          localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(savedSession.user))
        }
        if (!localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN) && savedSession.refreshToken) {
          localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, savedSession.refreshToken)
        }
        if (
          !localStorage.getItem(STORAGE_KEYS.TOKEN) &&
          savedSession.token &&
          savedSession.tokenExpires &&
          savedSession.tokenExpires > Date.now()
        ) {
          localStorage.setItem(STORAGE_KEYS.TOKEN, savedSession.token)
          localStorage.setItem(STORAGE_KEYS.TOKEN_EXPIRES, String(savedSession.tokenExpires))
        }
      }

      const currentRefresh = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN)
      const currentUser = this.getUserInfo()
      if (currentUser || currentRefresh) {
        await this.persistSessionToIndexedDB()
      }

      if (!this.getToken() && this.isConnected() && this.hasClientIdConfigured()) {
        this.silentRefreshToken().catch(() => {})
      }
    } catch (e) {
      console.warn('[Google Auth] Errore ripristino sessione da IndexedDB:', e)
    }
  }

  private async persistSessionToIndexedDB() {
    try {
      const user = this.getUserInfo()
      const token = localStorage.getItem(STORAGE_KEYS.TOKEN)
      const exp = localStorage.getItem(STORAGE_KEYS.TOKEN_EXPIRES)
      const refreshToken = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN)
      const explicitlyDisconnected = localStorage.getItem(STORAGE_KEYS.EXPLICIT_LOGOUT) === 'true'

      await localDB.saveAuthSession({
        token,
        tokenExpires: exp ? Number(exp) : null,
        refreshToken,
        user,
        calendarId: this.cachedCalendarId,
        folderId: this.cachedFolderId,
        taskFolderId: this.cachedTaskFolderId,
        explicitlyDisconnected,
      })
    } catch {}
  }

  private setupLifecycleListeners() {
    if (typeof window === 'undefined') return

    const checkAndRefresh = () => {
      if (!this.isConnected() || !this.hasClientIdConfigured()) return
      const exp = localStorage.getItem(STORAGE_KEYS.TOKEN_EXPIRES)
      const token = localStorage.getItem(STORAGE_KEYS.TOKEN)
      if (!token || !exp || Number(exp) - Date.now() < 15 * 60 * 1000) {
        this.silentRefreshToken().catch(() => {})
      }
    }

    window.addEventListener('focus', checkAndRefresh)
    window.addEventListener('online', checkAndRefresh)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        checkAndRefresh()
      }
    })
  }

  public loadGis(): Promise<void> {
    if (typeof window !== 'undefined' && (window as any).google?.accounts?.oauth2) {
      return Promise.resolve()
    }
    if (this.gisPromise) return this.gisPromise

    this.gisPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[src*="accounts.google.com/gsi/client"]')
      if (existing) {
        let settled = false
        const timer = setTimeout(() => {
          if (settled) return
          settled = true
          if ((window as any).google?.accounts?.oauth2) {
            resolve()
          } else {
            this.gisPromise = null
            reject(new Error('Timeout caricamento Google Identity Services'))
          }
        }, 6000)
        existing.addEventListener('load', () => {
          if (settled) return
          settled = true
          clearTimeout(timer)
          resolve()
        })
        existing.addEventListener('error', () => {
          if (settled) return
          settled = true
          clearTimeout(timer)
          this.gisPromise = null
          reject(new Error('Errore caricamento GIS'))
        })
        return
      }

      const script = document.createElement('script')
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true
      script.defer = true
      script.onload = () => resolve()
      script.onerror = () => {
        this.gisPromise = null
        reject(
          new Error(
            'Impossibile caricare Google Identity Services. Controlla la connessione internet.'
          )
        )
      }
      document.head.appendChild(script)
    })
    return this.gisPromise
  }

  public isConnected(): boolean {
    try {
      if (localStorage.getItem(STORAGE_KEYS.EXPLICIT_LOGOUT) === 'true') {
        return false
      }
    } catch {}

    const token = this.getToken()
    if (token && token.trim().length > 10) return true

    const refreshToken = this.getRefreshToken()
    const user = this.getUserInfo()
    if (((user && user.email) || refreshToken) && this.hasClientIdConfigured()) {
      this.silentRefreshToken().catch(() => {})
      return true
    }
    return false
  }

  public getRefreshToken(): string | null {
    try {
      if (localStorage.getItem(STORAGE_KEYS.EXPLICIT_LOGOUT) === 'true') return null
      const saved = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN)
      if (saved && saved.trim().length > 10) return saved.trim()
      return null
    } catch {
      return null
    }
  }

  public getToken(): string | null {
    try {
      if (localStorage.getItem(STORAGE_KEYS.EXPLICIT_LOGOUT) === 'true') return null
      const token = localStorage.getItem(STORAGE_KEYS.TOKEN)
      const exp = localStorage.getItem(STORAGE_KEYS.TOKEN_EXPIRES)
      if (exp) {
        const expNum = Number(exp)
        if (Date.now() > expNum - 10 * 60 * 1000 && this.hasClientIdConfigured()) {
          this.silentRefreshToken().catch(() => {})
        }
        if (Date.now() > expNum) {
          return null
        }
      }
      return token
    } catch {
      return null
    }
  }

  public async getValidToken(): Promise<string | null> {
    const current = this.getToken()
    if (current) return current

    if (this.isConnected() && this.hasClientIdConfigured()) {
      return await this.silentRefreshToken()
    }
    return null
  }

  public setToken(token: string, expiresInSeconds: number = 3600, refreshToken?: string) {
    try {
      localStorage.removeItem(STORAGE_KEYS.EXPLICIT_LOGOUT)
      localStorage.setItem(STORAGE_KEYS.TOKEN, token.trim())
      const expTime = Date.now() + Math.max(300, expiresInSeconds - 90) * 1000
      localStorage.setItem(STORAGE_KEYS.TOKEN_EXPIRES, String(expTime))
      if (refreshToken && refreshToken.trim().length > 10) {
        localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, refreshToken.trim())
      }
      this.persistSessionToIndexedDB()
      this.scheduleAutoRefresh(expiresInSeconds)
    } catch (e) {
      console.warn('Errore salvataggio token:', e)
    }
  }

  public scheduleAutoRefresh(expiresInSeconds?: number) {
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer)
      this.refreshTimer = null
    }

    if (!this.hasClientIdConfigured()) return

    let delayMs = 45 * 60 * 1000
    if (expiresInSeconds && expiresInSeconds > 600) {
      delayMs = (expiresInSeconds - 300) * 1000
    } else {
      const exp = localStorage.getItem(STORAGE_KEYS.TOKEN_EXPIRES)
      if (exp) {
        delayMs = Math.max(15000, Number(exp) - Date.now() - 300000)
      }
    }

    this.refreshTimer = setTimeout(() => {
      if (this.isConnected() && this.hasClientIdConfigured()) {
        this.silentRefreshToken().catch((err) => {
          console.warn('[Google Auth] Rinnovo schedulato fallito:', err)
        })
      }
    }, delayMs)
  }

  private invalidateExpiredAccessToken() {
    try {
      localStorage.removeItem(STORAGE_KEYS.TOKEN)
      localStorage.removeItem(STORAGE_KEYS.TOKEN_EXPIRES)
    } catch {}
  }

  // Scollega completamente l'account Google corrente dall'app
  public clearToken() {
    try {
      if (this.refreshTimer) {
        clearTimeout(this.refreshTimer)
        this.refreshTimer = null
      }
      const currentToken = localStorage.getItem(STORAGE_KEYS.TOKEN)
      if (currentToken && typeof window !== 'undefined' && (window as any).google?.accounts?.oauth2?.revoke) {
        try {
          ;(window as any).google.accounts.oauth2.revoke(currentToken, () => {})
        } catch {}
      }

      localStorage.setItem(STORAGE_KEYS.EXPLICIT_LOGOUT, 'true')
      localStorage.removeItem(STORAGE_KEYS.TOKEN)
      localStorage.removeItem(STORAGE_KEYS.TOKEN_EXPIRES)
      localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN)
      localStorage.removeItem(STORAGE_KEYS.USER)
      localStorage.removeItem(STORAGE_KEYS.CALENDAR_ID)
      localStorage.removeItem(STORAGE_KEYS.CALENDAR_NAME)
      localStorage.removeItem(STORAGE_KEYS.VISIBLE_CALENDARS)
      this.clearCachedIds()
      localDB.clearAuthSession().catch(() => {})
    } catch {}
  }

  public getUserInfo(): GoogleUserInfo | null {
    try {
      if (localStorage.getItem(STORAGE_KEYS.EXPLICIT_LOGOUT) === 'true') return null
      const data = localStorage.getItem(STORAGE_KEYS.USER)
      if (data) return JSON.parse(data)
      return null
    } catch {
      return null
    }
  }

  public async silentRefreshToken(): Promise<string | null> {
    const clientId = this.getClientId()
    if (!clientId) return null
    if (this.refreshPromise) return this.refreshPromise

    this.refreshPromise = (async () => {
      try {
        const refreshToken = this.getRefreshToken()
        const clientSecret = localStorage.getItem(STORAGE_KEYS.CLIENT_SECRET)
        if (refreshToken && clientId && clientSecret) {
          try {
            const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
              },
              body: new URLSearchParams({
                client_id: clientId,
                client_secret: clientSecret,
                refresh_token: refreshToken,
                grant_type: 'refresh_token',
              }),
            })

            if (tokenRes.ok) {
              const tokenData = await tokenRes.json()
              if (tokenData && tokenData.access_token) {
                const newAccessToken = tokenData.access_token
                const expiresIn = tokenData.expires_in ? Number(tokenData.expires_in) : 3600
                this.setToken(newAccessToken, expiresIn, refreshToken)
                return newAccessToken
              }
            }
          } catch (httpErr) {
            console.warn('[Google OAuth2] Errore rete durante refresh HTTP:', httpErr)
          }
        }

        await this.loadGis()
        const user = this.getUserInfo()
        const oauth2 = (window as any).google?.accounts?.oauth2
        if (!oauth2) return null

        return await new Promise<string | null>((resolve) => {
          let resolved = false
          const timeout = setTimeout(() => {
            if (!resolved) {
              resolved = true
              resolve(null)
            }
          }, 8000)

          try {
            const client = oauth2.initTokenClient({
              client_id: clientId,
              scope: GOOGLE_APP_CONFIG.scopes,
              callback: (resp: any) => {
                if (resolved) return
                resolved = true
                clearTimeout(timeout)
                if (resp && resp.access_token) {
                  const token = resp.access_token
                  const expiresIn = resp.expires_in ? Number(resp.expires_in) : 3600
                  this.setToken(token, expiresIn)
                  resolve(token)
                } else {
                  resolve(null)
                }
              },
              error_callback: () => {
                if (resolved) return
                resolved = true
                clearTimeout(timeout)
                resolve(null)
              },
            })

            client.requestAccessToken({
              prompt: '',
              ...(user?.email ? { hint: user.email } : {}),
            })
          } catch {
            if (!resolved) {
              resolved = true
              clearTimeout(timeout)
              resolve(null)
            }
          }
        })
      } finally {
        this.refreshPromise = null
      }
    })()

    return this.refreshPromise
  }

  private async fetchWithTimeout(
    url: string,
    init: RequestInit | undefined,
    timeoutMs: number
  ): Promise<Response> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(new Error('Request timeout')), timeoutMs)
    const externalSignal = init?.signal
    const onExternalAbort = () => controller.abort(externalSignal?.reason)
    if (externalSignal) {
      if (externalSignal.aborted) {
        clearTimeout(timer)
        controller.abort(externalSignal.reason)
      } else {
        externalSignal.addEventListener('abort', onExternalAbort, { once: true })
      }
    }
    try {
      return await fetch(url, { ...init, signal: controller.signal })
    } finally {
      clearTimeout(timer)
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort)
      }
    }
  }

  private async fetchWithAuth(url: string, init?: RequestInit): Promise<Response> {
    let token = await this.getValidToken()
    if (!token) {
      token = this.getToken()
    }

    const headers = new Headers(init?.headers || {})
    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }

    const isHeavyTransfer =
      url.includes('/upload/') ||
      url.includes('alt=media') ||
      init?.body instanceof Blob ||
      init?.body instanceof FormData
    const timeoutMs = isHeavyTransfer ? 45000 : 15000

    let res = await this.fetchWithTimeout(url, { ...init, headers }, timeoutMs)

    if (res.status === 401) {
      console.info('[Google API] Token scaduto (401), rinnovo automatico in corso...')
      this.invalidateExpiredAccessToken()
      const refreshed = await this.silentRefreshToken()
      if (refreshed) {
        this.lastAuthError = false
        headers.set('Authorization', `Bearer ${refreshed}`)
        res = await this.fetchWithTimeout(url, { ...init, headers }, timeoutMs)
      } else {
        this.lastAuthError = true
      }
    } else if (res.ok) {
      this.lastAuthError = false
    }

    return res
  }

  // Collegamento esplicito al proprio account Google tramite selettore account Google
  public async signIn(): Promise<{ token: string; user: GoogleUserInfo }> {
    const clientId = this.getClientId()
    if (!clientId) {
      throw new Error(
        'Credenziali identificative Google Cloud non ancora configurate. Inserisci il Client ID OAuth 2.0 nelle impostazioni o attendi la configurazione ufficiale dell\'app.'
      )
    }

    localStorage.removeItem(STORAGE_KEYS.EXPLICIT_LOGOUT)
    await this.loadGis()

    return new Promise((resolve, reject) => {
      try {
        const oauth2 = (window as any).google.accounts.oauth2
        const clientSecret = localStorage.getItem(STORAGE_KEYS.CLIENT_SECRET)

        if (oauth2.initCodeClient && clientSecret) {
          const codeClient = oauth2.initCodeClient({
            client_id: clientId,
            scope: GOOGLE_APP_CONFIG.scopes,
            ux_mode: 'popup',
            select_account: true,
            callback: async (codeResp: any) => {
              if (codeResp && codeResp.code) {
                try {
                  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                    body: new URLSearchParams({
                      client_id: clientId,
                      client_secret: clientSecret,
                      code: codeResp.code,
                      grant_type: 'authorization_code',
                      redirect_uri: 'postmessage',
                    }),
                  })

                  if (tokenRes.ok) {
                    const tokenData = await tokenRes.json()
                    const token = tokenData.access_token
                    const expiresIn = tokenData.expires_in ? Number(tokenData.expires_in) : 3600
                    const refreshToken =
                      tokenData.refresh_token ||
                      localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN) ||
                      undefined

                    this.setToken(token, expiresIn, refreshToken)
                    const user = await this.fetchAndSaveUserProfile(token)

                    try {
                      await this.resolveCalendarId()
                      await this.resolveDriveFolderId()
                    } catch {}

                    resolve({ token, user })
                    return
                  }
                } catch (err) {
                  console.warn('Scambio codice OAuth fallito, uso token client:', err)
                }
              }

              this.signInWithTokenClient(clientId).then(resolve).catch(reject)
            },
            error_callback: () => {
              this.signInWithTokenClient(clientId).then(resolve).catch(reject)
            },
          })

          codeClient.requestCode()
          return
        }

        this.signInWithTokenClient(clientId).then(resolve).catch(reject)
      } catch (err: any) {
        reject(err)
      }
    })
  }

  private async fetchAndSaveUserProfile(token: string): Promise<GoogleUserInfo> {
    let user: GoogleUserInfo = {}
    try {
      const uRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (uRes.ok) {
        user = await uRes.json()
      }
    } catch {}

    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user))
    await this.persistSessionToIndexedDB()
    return user
  }

  private signInWithTokenClient(
    clientId: string
  ): Promise<{ token: string; user: GoogleUserInfo }> {
    return new Promise((resolve, reject) => {
      try {
        const client = (window as any).google.accounts.oauth2.initTokenClient({
          client_id: clientId,
          scope: GOOGLE_APP_CONFIG.scopes,
          callback: async (resp: any) => {
            if (resp && resp.access_token) {
              const token = resp.access_token
              const expiresIn = resp.expires_in ? Number(resp.expires_in) : 3600
              const refreshToken = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN) || undefined
              this.setToken(token, expiresIn, refreshToken)

              const user = await this.fetchAndSaveUserProfile(token)

              try {
                await this.resolveCalendarId()
                await this.resolveDriveFolderId()
              } catch {}

              resolve({ token, user })
            } else {
              const err =
                resp?.error_description || resp?.error || 'Accesso Google annullato o non riuscito'
              reject(new Error(err))
            }
          },
          error_callback: (err: any) => {
            reject(new Error(err?.message || 'Accesso Google non completato'))
          },
        })

        client.requestAccessToken({ prompt: 'select_account' })
      } catch (err: any) {
        reject(err)
      }
    })
  }

  public signOut() {
    this.clearToken()
  }

  // ==========================================
  // GOOGLE CALENDAR DIRECT INTEGRATION
  // ==========================================

  public getCachedUserCalendars(): GoogleCalendarOption[] {
    return this.cachedUserCalendars
  }

  public async listUserCalendars(): Promise<GoogleCalendarOption[]> {
    try {
      this.lastCalendarListError = null
      const res = await this.fetchWithAuth(
        'https://www.googleapis.com/calendar/v3/users/me/calendarList?maxResults=100'
      )
      if (!res.ok) {
        this.lastCalendarListError =
          res.status === 401 || res.status === 403
            ? 'Sessione Google scaduta o permessi calendario insufficienti.'
            : `Errore caricamento calendari (${res.status}).`
        return this.cachedUserCalendars.length > 0 ? this.cachedUserCalendars : []
      }
      const data = await res.json()
      const items: any[] = data.items || []
      const mapped = items
        .filter((c) => c?.id && !c.id.includes('#holiday@') && !c.id.includes('#contacts@'))
        .map((c) => ({
          id: c.id,
          summary: c.summaryOverride || c.summary || c.id,
          primary: Boolean(c.primary),
          accessRole: c.accessRole,
          backgroundColor: c.backgroundColor,
        }))
      this.cachedUserCalendars = mapped
      try {
        localStorage.setItem(STORAGE_KEYS.USER_CALENDARS_CACHE, JSON.stringify(mapped))
      } catch {}
      return mapped
    } catch {
      this.lastCalendarListError = 'Impossibile contattare Google Calendar. Verifica la connessione.'
      return this.cachedUserCalendars.length > 0 ? this.cachedUserCalendars : []
    }
  }

  public async resolveCalendarId(): Promise<string> {
    if (this.cachedCalendarId) return this.cachedCalendarId

    try {
      const savedId = localStorage.getItem(STORAGE_KEYS.CALENDAR_ID)
      if (savedId && savedId.trim()) {
        this.cachedCalendarId = savedId.trim()
        return this.cachedCalendarId
      }

      const calendars = await this.listUserCalendars()
      const primary = calendars.find((c) => c.primary) || calendars[0]
      if (primary?.id) {
        this.cachedCalendarId = primary.id
        localStorage.setItem(STORAGE_KEYS.CALENDAR_ID, primary.id)
        localStorage.setItem(
          STORAGE_KEYS.CALENDAR_NAME,
          primary.primary ? `${primary.summary} (Principale)` : primary.summary
        )
        this.persistSessionToIndexedDB()
        return primary.id
      }
    } catch (e) {
      console.warn('[Google Calendar] Risoluzione id calendario fallita:', e)
    }

    return 'primary'
  }

  private async resolveRelevantCalendarIds(): Promise<string[]> {
    const selectedId = await this.resolveCalendarId()
    const visibleIds = this.getVisibleCalendarIds()
    const ids = new Set<string>([selectedId, ...visibleIds])
    return Array.from(ids).filter(Boolean)
  }

  private async fetchEventsFromSingleCalendar(
    calId: string,
    timeMin: string,
    timeMax: string
  ): Promise<any[]> {
    const allItems: any[] = []
    let pageToken: string | undefined = undefined

    do {
      const pageParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''
      const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
        calId
      )}/events?maxResults=2500&singleEvents=true&orderBy=startTime&timeMin=${encodeURIComponent(
        timeMin
      )}&timeMax=${encodeURIComponent(timeMax)}${pageParam}`

      const res = await this.fetchWithAuth(url, { cache: 'no-store' })

      if (!res.ok) {
        throw new Error(`Errore Calendar Google (${res.status}): ${res.statusText}`)
      }

      const data = await res.json()
      if (Array.isArray(data.items)) {
        for (const item of data.items) {
          allItems.push({ ...item, __calendarId: calId })
        }
      }
      pageToken = data.nextPageToken
    } while (pageToken && allItems.length < 5000)

    return allItems
  }

  public async getCalendarEvents(): Promise<AppCalendarEvent[]> {
    const [calendarIds, userCalendars] = await Promise.all([
      this.resolveRelevantCalendarIds(),
      this.listUserCalendars(),
    ])
    const calMetaMap = new Map(userCalendars.map((c) => [c.id, c]))
    const primaryCal = userCalendars.find((c) => c.primary)
    if (primaryCal) {
      calMetaMap.set('primary', primaryCal)
    }

    const timeMin = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString()
    const timeMax = new Date(Date.now() + 5 * 365 * 24 * 60 * 60 * 1000).toISOString()

    const results = await Promise.allSettled(
      calendarIds.map((cId) => this.fetchEventsFromSingleCalendar(cId, timeMin, timeMax))
    )

    const allItems: any[] = []
    const seenIds = new Set<string>()
    let anySuccess = false
    let firstError: any = null

    for (const r of results) {
      if (r.status === 'fulfilled') {
        anySuccess = true
        for (const item of r.value) {
          if (item?.id && !seenIds.has(item.id)) {
            seenIds.add(item.id)
            allItems.push(item)
          }
        }
      } else if (!firstError) {
        firstError = r.reason
      }
    }

    if (!anySuccess && firstError) {
      throw firstError
    }

    return allItems
      .filter((item) => item && item.status !== 'cancelled')
      .map((item) => {
        const isAllDay = Boolean(item.start?.date)
        const start =
          (isAllDay ? item.start?.date : item.start?.dateTime) || new Date().toISOString()
        let end = (isAllDay ? item.end?.date : item.end?.dateTime) || start

        if (isAllDay && item.start?.date && item.end?.date && item.end.date > item.start.date) {
          end = shiftDateOnly(item.end.date, -1)
        }

        let category: any = undefined
        let categories: string[] = []
        let attachments: any[] = []

        const extProps = item.extendedProperties?.private || item.extendedProperties?.shared
        if (extProps) {
          if (extProps.categories) {
            try {
              const parsed = JSON.parse(extProps.categories)
              if (Array.isArray(parsed)) {
                categories = parsed.filter(
                  (c: any) =>
                    typeof c === 'string' && c.trim() && c.trim().toLowerCase() !== 'altro'
                )
              }
            } catch {}
          }

          const rawCat = extProps.category
          if (
            typeof rawCat === 'string' &&
            rawCat.trim() &&
            rawCat.trim().toLowerCase() !== 'altro'
          ) {
            const splitCats = rawCat
              .split(',')
              .map((s: string) => s.trim())
              .filter((s: string) => Boolean(s) && s.toLowerCase() !== 'altro')
            for (const sc of splitCats) {
              if (!categories.includes(sc)) categories.push(sc)
            }
          }

          if (categories.length > 0) {
            category = categories.join(',')
          }

          if (extProps.attachments) {
            try {
              attachments = JSON.parse(extProps.attachments)
            } catch {
              attachments = []
            }
          }
        }

        const calMeta = calMetaMap.get(item.__calendarId)
        const isCalReadOnly = calMeta ? this.isCalendarReadOnly(calMeta.accessRole) : false
        const effectiveColor = this.getEffectiveCalendarColor(
          calMeta?.id || item.__calendarId
        )
        const isTentative =
          extProps?.tentative !== undefined
            ? extProps.tentative === 'true'
            : item.transparency === 'transparent'

        return {
          id: item.id || `evt_${Date.now()}`,
          title: item.summary || '(Senza titolo)',
          description: item.description || '',
          location: item.location || '',
          start,
          end,
          allDay: isAllDay,
          category,
          categories,
          attachments,
          googleEventId: item.id,
          calendarId: item.__calendarId,
          calendarName: calMeta?.summary,
          calendarColor: effectiveColor,
          readOnly: isCalReadOnly,
          tentative: isTentative,
        }
      })
  }

  public async createCalendarEvent(
    eventData: Omit<AppCalendarEvent, 'id'>
  ): Promise<AppCalendarEvent> {
    // Rispetta il calendario scelto dall'utente (prima veniva sempre usato quello predefinito)
    const calId = eventData.calendarId || (await this.resolveCalendarId())

    const startDateOnly = eventData.start.split('T')[0]
    const rawEndDateOnly = (eventData.end || eventData.start).split('T')[0]
    const inclusiveEndDateOnly = rawEndDateOnly < startDateOnly ? startDateOnly : rawEndDateOnly

    const startProp = eventData.allDay
      ? { date: startDateOnly }
      : { dateTime: new Date(eventData.start).toISOString() }
    const endProp = eventData.allDay
      ? { date: shiftDateOnly(inclusiveEndDateOnly, 1) }
      : { dateTime: new Date(eventData.end || eventData.start).toISOString() }

    const catsArray = Array.isArray(eventData.categories)
      ? eventData.categories.filter((c) => c && c.trim() && c.trim().toLowerCase() !== 'altro')
      : eventData.category && eventData.category.trim().toLowerCase() !== 'altro'
        ? eventData.category
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : []
    const catStr = catsArray.join(',')

    const body: any = {
      summary: eventData.title,
      description: eventData.description,
      location: eventData.location,
      start: startProp,
      end: endProp,
      ...(eventData.tentative !== undefined
        ? { transparency: eventData.tentative ? 'transparent' : 'opaque' }
        : {}),
      extendedProperties: {
        private: {
          category: catStr,
          categories: JSON.stringify(catsArray),
          attachments: JSON.stringify(eventData.attachments || []),
          source: 'ricordami',
          ...(eventData.tentative !== undefined
            ? { tentative: eventData.tentative ? 'true' : 'false' }
            : {}),
        },
        shared: {
          category: catStr,
          categories: JSON.stringify(catsArray),
          source: 'ricordami',
          ...(eventData.tentative !== undefined
            ? { tentative: eventData.tentative ? 'true' : 'false' }
            : {}),
        },
      },
    }

    const res = await this.fetchWithAuth(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calId)}/events`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      }
    )

    if (!res.ok) {
      throw new Error(`Errore creazione evento Google Calendar: ${res.statusText}`)
    }

    const item = await res.json()
    const createdEvent: AppCalendarEvent = {
      id: item.id,
      title: item.summary || eventData.title,
      description: item.description || eventData.description,
      location: item.location || eventData.location,
      start: eventData.allDay ? startDateOnly : item.start?.dateTime || eventData.start,
      end: eventData.allDay ? inclusiveEndDateOnly : item.end?.dateTime || eventData.end,
      allDay: eventData.allDay,
      category: catStr || undefined,
      categories: catsArray,
      attachments: eventData.attachments,
      googleEventId: item.id,
      calendarId: calId,
      calendarName: eventData.calendarName,
      calendarColor: eventData.calendarColor || this.getEffectiveCalendarColor(calId),
      tentative: Boolean(eventData.tentative),
    }
    return createdEvent
  }

  public async updateCalendarEvent(
    id: string,
    eventData: Partial<AppCalendarEvent>
  ): Promise<AppCalendarEvent> {
    const calId = eventData.calendarId || (await this.resolveCalendarId())

    const patchBody: any = {}
    if (eventData.title !== undefined) patchBody.summary = eventData.title
    if (eventData.description !== undefined) patchBody.description = eventData.description
    if (eventData.location !== undefined) patchBody.location = eventData.location
    if (eventData.tentative !== undefined) {
      patchBody.transparency = eventData.tentative ? 'transparent' : 'opaque'
    }

    const startDateOnly = (eventData.start || '').split('T')[0]
    const rawEndDateOnly = (eventData.end || eventData.start || '').split('T')[0]
    const inclusiveEndDateOnly = rawEndDateOnly < startDateOnly ? startDateOnly : rawEndDateOnly

    if (eventData.start !== undefined || eventData.allDay !== undefined) {
      patchBody.start = eventData.allDay
        ? { date: startDateOnly }
        : { dateTime: new Date(eventData.start || new Date()).toISOString() }
    }
    if (eventData.end !== undefined || eventData.allDay !== undefined) {
      patchBody.end = eventData.allDay
        ? { date: shiftDateOnly(inclusiveEndDateOnly, 1) }
        : { dateTime: new Date(eventData.end || new Date()).toISOString() }
    }

    const catsArray = Array.isArray(eventData.categories)
      ? eventData.categories.filter((c) => c && c.trim() && c.trim().toLowerCase() !== 'altro')
      : eventData.category && eventData.category.trim().toLowerCase() !== 'altro'
        ? eventData.category
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : []
    const catStr = catsArray.join(',')

    if (
      eventData.categories !== undefined ||
      eventData.category !== undefined ||
      eventData.attachments !== undefined ||
      eventData.tentative !== undefined
    ) {
      const privateExt: Record<string, string> = { source: 'ricordami' }
      const sharedExt: Record<string, string> = { source: 'ricordami' }
      if (eventData.categories !== undefined || eventData.category !== undefined) {
        privateExt.category = catStr
        privateExt.categories = JSON.stringify(catsArray)
        sharedExt.category = catStr
        sharedExt.categories = JSON.stringify(catsArray)
      }
      if (eventData.attachments !== undefined) {
        privateExt.attachments = JSON.stringify(eventData.attachments || [])
      }
      if (eventData.tentative !== undefined) {
        const val = eventData.tentative ? 'true' : 'false'
        privateExt.tentative = val
        sharedExt.tentative = val
      }
      patchBody.extendedProperties = {
        private: privateExt,
        shared: sharedExt,
      }
    }

    let res = await this.fetchWithAuth(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calId)}/events/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(patchBody),
      }
    )

    let usedCalId = calId
    if (res.status === 404) {
      const candidates = await this.resolveRelevantCalendarIds()
      for (const altCalId of candidates) {
        if (altCalId === calId) continue
        const retryRes = await this.fetchWithAuth(
          `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(altCalId)}/events/${encodeURIComponent(id)}`,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(patchBody),
          }
        )
        if (retryRes.ok) {
          res = retryRes
          usedCalId = altCalId
          break
        }
      }
    }

    if (!res.ok) {
      throw new Error(`Errore aggiornamento evento Google: ${res.statusText}`)
    }

    const item = await res.json()
    const isAllDay = Boolean(item.start?.date)
    const itemExt = item.extendedProperties?.private || item.extendedProperties?.shared
    const updatedTentative =
      eventData.tentative !== undefined
        ? eventData.tentative
        : itemExt?.tentative !== undefined
          ? itemExt.tentative === 'true'
          : item.transparency === 'transparent'
    const updatedEvent: AppCalendarEvent = {
      id: item.id,
      title: item.summary,
      description: item.description || '',
      location: item.location || '',
      start: isAllDay
        ? startDateOnly || item.start?.date
        : item.start?.dateTime || eventData.start || '',
      end: isAllDay
        ? inclusiveEndDateOnly || item.end?.date
        : item.end?.dateTime || eventData.end || '',
      allDay: isAllDay,
      category: catStr || undefined,
      categories: catsArray,
      attachments: eventData.attachments,
      googleEventId: item.id,
      calendarId: usedCalId,
      calendarName: eventData.calendarName,
      calendarColor: eventData.calendarColor,
      readOnly: eventData.readOnly,
      tentative: updatedTentative,
    }
    return updatedEvent
  }

  public async moveCalendarEvent(
    id: string,
    sourceCalendarId: string,
    destinationCalendarId: string
  ): Promise<boolean> {
    if (!sourceCalendarId || !destinationCalendarId || sourceCalendarId === destinationCalendarId) {
      return true
    }
    const res = await this.fetchWithAuth(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
        sourceCalendarId
      )}/events/${encodeURIComponent(id)}/move?destination=${encodeURIComponent(
        destinationCalendarId
      )}`,
      { method: 'POST' }
    )
    return res.ok
  }

  public async deleteCalendarEvent(id: string, calendarId?: string): Promise<boolean> {
    const calId = calendarId || (await this.resolveCalendarId())

    const res = await this.fetchWithAuth(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calId)}/events/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
      }
    )

    if (res.status === 404) {
      const candidates = await this.resolveRelevantCalendarIds()
      for (const altCalId of candidates) {
        if (altCalId === calId) continue
        const retryRes = await this.fetchWithAuth(
          `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(altCalId)}/events/${encodeURIComponent(id)}`,
          {
            method: 'DELETE',
          }
        )
        if (retryRes.ok) return true
      }
    }

    return res.ok || res.status === 404 || res.status === 410
  }

  // ==========================================
  // GOOGLE DRIVE PERSONAL ACCOUNT INTEGRATION
  // ==========================================

  private async isDriveFolderEmpty(folderId: string): Promise<boolean> {
    try {
      const q = `'${folderId}' in parents and trashed = false`
      const res = await this.fetchWithAuth(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id)&pageSize=1`
      )
      if (!res.ok) return false
      const data = await res.json()
      return !Array.isArray(data.files) || data.files.length === 0
    } catch {
      return false
    }
  }

  private async pickCanonicalAndCleanupDuplicates(
    candidates: Array<{ id: string; name?: string }>,
    preferredId?: string | null
  ): Promise<string> {
    if (candidates.length === 0) return ''
    if (candidates.length === 1) return candidates[0].id

    // Verifica quali cartelle contengono dati e scegli quella canonica (non vuota, preferendo preferredId o la più vecchia)
    const emptyMap = new Map<string, boolean>()
    for (const c of candidates) {
      emptyMap.set(c.id, await this.isDriveFolderEmpty(c.id))
    }

    let canonicalId =
      (preferredId &&
        candidates.some((c) => c.id === preferredId) &&
        !emptyMap.get(preferredId) &&
        preferredId) ||
      candidates.find((c) => !emptyMap.get(c.id))?.id ||
      (preferredId && candidates.some((c) => c.id === preferredId) ? preferredId : candidates[0].id)

    // Sposta nel cestino le eventuali cartelle duplicate completamente vuote
    for (const c of candidates) {
      if (c.id !== canonicalId && emptyMap.get(c.id)) {
        try {
          await this.fetchWithAuth(`https://www.googleapis.com/drive/v3/files/${c.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ trashed: true }),
          })
        } catch {}
      }
    }

    return canonicalId
  }

  public async resolveDriveFolderId(): Promise<string> {
    if (this.cachedFolderId && this.verifiedRootFolderInSession) {
      return this.cachedFolderId
    }

    if (this.pendingRootFolderPromise) {
      return this.pendingRootFolderPromise
    }

    this.pendingRootFolderPromise = (async () => {
      const folderName = this.getDriveFolderName() // 'AppRicordami'

      try {
        const folderQuery = `'root' in parents and name = '${folderName.replace(/'/g, "\\'")}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
        const res = await this.fetchWithAuth(
          `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(folderQuery)}&orderBy=createdTime%20asc&fields=files(id,name,createdTime)&pageSize=20`
        )

        if (res.ok) {
          const data = await res.json()
          const files: Array<{ id: string; name?: string }> = Array.isArray(data.files)
            ? data.files
            : []
          if (files.length > 0) {
            const canonicalId = await this.pickCanonicalAndCleanupDuplicates(
              files,
              this.cachedFolderId
            )
            if (canonicalId) {
              this.cachedFolderId = canonicalId
              this.verifiedRootFolderInSession = true
              localStorage.setItem(STORAGE_KEYS.FOLDER_ID, canonicalId)
              return canonicalId
            }
          }
        }

        // Crea la cartella unica "AppRicordami" nella root del Google Drive personale
        const createRes = await this.fetchWithAuth('https://www.googleapis.com/drive/v3/files', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: folderName,
            parents: ['root'],
            mimeType: 'application/vnd.google-apps.folder',
            description: 'Cartella unica dati, note, attività e allegati di AppRicordami',
          }),
        })

        if (createRes.ok) {
          const created = await createRes.json()
          if (created.id) {
            this.cachedFolderId = created.id
            this.verifiedRootFolderInSession = true
            localStorage.setItem(STORAGE_KEYS.FOLDER_ID, created.id)
            return created.id
          }
        }
      } catch (e) {
        console.warn('[Google Drive] Risoluzione cartella fallita:', e)
      }

      return this.cachedFolderId || ''
    })()

    try {
      return await this.pendingRootFolderPromise
    } finally {
      this.pendingRootFolderPromise = null
    }
  }

  private parseDriveAttachmentCategories(appProperties?: Record<string, string>): string[] {
    const rawProp = appProperties?.ricordami_categories
    if (!rawProp) return []
    try {
      const parsed = JSON.parse(rawProp)
      if (Array.isArray(parsed)) {
        return parsed.filter((c) => typeof c === 'string' && c.trim().length > 0)
      }
    } catch {}
    return []
  }

  private buildDriveDescriptionAndProps(
    categories: string[],
    title?: string,
    note?: string,
    date?: string,
    docMeta?: {
      docNumber?: number
      docType?: string
      storageFormat?: 'cartaceo' | 'digitale'
      hasFile?: boolean
      previewId?: string
      expiryDate?: string
      expiryPaid?: boolean
      source?: 'agenda' | 'task' | 'note' | 'documenti'
    }
  ): { description: string; appProperties: Record<string, string> } {
    const cleanCats = categories.filter((c) => c && c.trim().length > 0)
    const cleanTitle = (title || '').trim()
    const cleanNote = (note || '').trim()
    const cleanDate = (date || '').trim()

    const description =
      cleanTitle && cleanNote
        ? `${cleanTitle}\n${cleanNote}`
        : cleanTitle
          ? cleanTitle
          : cleanNote

    const appProperties: Record<string, string> = {
      ricordami_tlen: String(cleanTitle.length),
      ricordami_categories: cleanCats.length > 0 ? JSON.stringify(cleanCats) : '',
      ricordami_date: cleanDate,
    }

    if (docMeta) {
      if (docMeta.docNumber !== undefined) {
        appProperties.ricordami_doc_num =
          docMeta.docNumber && docMeta.docNumber > 0 ? String(Math.floor(docMeta.docNumber)) : ''
      }
      if (docMeta.docType !== undefined) {
        appProperties.ricordami_doc_type = docMeta.docType.trim().slice(0, 60)
      }
      if (docMeta.storageFormat !== undefined) {
        appProperties.ricordami_format = docMeta.storageFormat
      }
      if (docMeta.hasFile !== undefined) {
        appProperties.ricordami_no_file = docMeta.hasFile ? '0' : '1'
      }
      if (docMeta.previewId !== undefined) {
        appProperties.ricordami_preview_id = docMeta.previewId.trim()
      }
      if (docMeta.expiryDate !== undefined) {
        appProperties.ricordami_expiry = docMeta.expiryDate.trim()
      }
      if (docMeta.expiryPaid !== undefined) {
        appProperties.ricordami_exp_paid = docMeta.expiryPaid ? '1' : '0'
      }
      if (docMeta.source !== undefined) {
        appProperties.ricordami_source = docMeta.source
      }
    }

    return { description, appProperties }
  }

  private parseDriveTitleAndNote(
    description?: string,
    appProperties?: Record<string, string>
  ): {
    title?: string
    note?: string
    date?: string
    docNumber?: number
    docType?: string
    storageFormat?: 'cartaceo' | 'digitale'
    hasFile?: boolean
    previewId?: string
    expiryDate?: string
    expiryPaid?: boolean
    source?: 'agenda' | 'task' | 'note' | 'documenti'
  } {
    const date = appProperties?.ricordami_date?.trim() || undefined
    const expiryDate = appProperties?.ricordami_expiry?.trim() || undefined
    const expiryPaid =
      appProperties?.ricordami_exp_paid === '1'
        ? true
        : appProperties?.ricordami_exp_paid === '0'
          ? false
          : undefined
    const rawSource = appProperties?.ricordami_source
    const source: 'agenda' | 'task' | 'note' | 'documenti' | undefined =
      rawSource === 'agenda' || rawSource === 'task' || rawSource === 'note' || rawSource === 'documenti'
        ? rawSource
        : undefined
    const rawNum = appProperties?.ricordami_doc_num
    const parsedNum = rawNum !== undefined && rawNum !== '' ? Number(rawNum) : NaN
    const docNumber = Number.isFinite(parsedNum) && parsedNum > 0 ? Math.floor(parsedNum) : undefined
    const docType = appProperties?.ricordami_doc_type?.trim() || undefined
    const rawFormat = appProperties?.ricordami_format
    const storageFormat: 'cartaceo' | 'digitale' | undefined =
      rawFormat === 'cartaceo' || rawFormat === 'digitale' ? rawFormat : undefined
    const hasFile = appProperties?.ricordami_no_file === '1' ? false : true
    const previewId = appProperties?.ricordami_preview_id?.trim() || undefined
    const extraMeta = { date, docNumber, docType, storageFormat, hasFile, previewId, expiryDate, expiryPaid, source }

    const rawDesc = description || ''
    if (!rawDesc.trim()) return extraMeta

    if (appProperties && appProperties.ricordami_tlen !== undefined) {
      const tlen = Number(appProperties.ricordami_tlen || 0)
      if (!isNaN(tlen) && tlen > 0) {
        const title = rawDesc.slice(0, tlen).trim()
        const note = rawDesc.slice(tlen).replace(/^\r?\n/, '').trim()
        return {
          title: title || undefined,
          note: note || undefined,
          ...extraMeta,
        }
      }
      return {
        note: rawDesc.trim() || undefined,
        ...extraMeta,
      }
    }

    // Ignora vecchie descrizioni di sistema automatiche
    if (rawDesc.startsWith('Allegato caricato tramite ')) {
      return extraMeta
    }

    return { note: rawDesc.trim() || undefined, ...extraMeta }
  }

  private isVoiceNoteFile(mimeType?: string, fileName?: string): boolean {
    const mime = (mimeType || '').toLowerCase()
    const name = (fileName || '').toLowerCase()
    const ext = name.split('.').pop() || ''
    return (
      mime.startsWith('audio/') ||
      name.startsWith('nota_vocale_') ||
      ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'opus', 'webm'].includes(ext)
    )
  }

  private async resolveSubfolderId(
    folderName: string,
    storageKey: string,
    description: string
  ): Promise<string> {
    const parentFolderId = await this.resolveDriveFolderId()
    const lockKey = `${parentFolderId || 'root'}:${folderName}`
    const existingPending = this.pendingSubfolderPromises.get(lockKey)
    if (existingPending) return existingPending

    const promise = (async () => {
      try {
        const parentClause = parentFolderId ? `'${parentFolderId}' in parents and ` : ''
        const q = `${parentClause}name = '${folderName.replace(
          /'/g,
          "\\'"
        )}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
        const searchRes = await this.fetchWithAuth(
          `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&orderBy=createdTime%20asc&fields=files(id,name,createdTime)&pageSize=20`
        )
        if (searchRes.ok) {
          const data = await searchRes.json()
          const files: Array<{ id: string; name?: string }> = Array.isArray(data.files)
            ? data.files
            : []
          if (files.length > 0) {
            const canonicalId = await this.pickCanonicalAndCleanupDuplicates(
              files,
              localStorage.getItem(storageKey)
            )
            if (canonicalId) {
              localStorage.setItem(storageKey, canonicalId)
              return canonicalId
            }
          }
        }

        const body: Record<string, any> = {
          name: folderName,
          mimeType: 'application/vnd.google-apps.folder',
          description,
        }
        if (parentFolderId) {
          body.parents = [parentFolderId]
        }

        const createRes = await this.fetchWithAuth('https://www.googleapis.com/drive/v3/files', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
        if (createRes.ok) {
          const created = await createRes.json()
          if (created?.id) {
            localStorage.setItem(storageKey, created.id)
            return created.id
          }
        }
      } catch (e) {
        console.warn(`[Google Drive] Risoluzione sottocartella "${folderName}" fallita:`, e)
      }
      return parentFolderId
    })()

    this.pendingSubfolderPromises.set(lockKey, promise)
    try {
      return await promise
    } finally {
      this.pendingSubfolderPromises.delete(lockKey)
    }
  }

  public async resolveAttachmentsArchiveFolderId(): Promise<string> {
    if (this.cachedAttachmentsFolderId) return this.cachedAttachmentsFolderId
    const id = await this.resolveSubfolderId(
      'Archivio_Allegati',
      STORAGE_KEYS.ATTACHMENTS_FOLDER_ID,
      'Archivio documenti e allegati RicordaMi'
    )
    this.cachedAttachmentsFolderId = id
    return id
  }

  public async resolveArchivedFolderId(): Promise<string> {
    if (this.cachedArchivedFolderId) return this.cachedArchivedFolderId
    const id = await this.resolveSubfolderId(
      'Archivio_Storico',
      STORAGE_KEYS.ARCHIVED_FOLDER_ID,
      'Documenti archiviati RicordaMi (non caricati all\'avvio, consultabili su richiesta)'
    )
    this.cachedArchivedFolderId = id
    return id
  }

  public async resolvePreviewsArchiveFolderId(): Promise<string> {
    if (this.cachedPreviewsFolderId) return this.cachedPreviewsFolderId
    const id = await this.resolveSubfolderId(
      'Archivio_Anteprime',
      STORAGE_KEYS.PREVIEWS_FOLDER_ID,
      'Anteprime leggere immagini per caricamento e sincronizzazione veloce AppRicordami'
    )
    this.cachedPreviewsFolderId = id
    return id
  }

  public async uploadPreviewFile(
    previewBlob: Blob,
    originalId: string,
    originalName: string
  ): Promise<string | null> {
    try {
      const folderId = await this.resolvePreviewsArchiveFolderId()
      const boundary = '-------RICORDAMIPREVIEW' + Math.random().toString(36).substring(2)
      const delimiter = `\r\n--${boundary}\r\n`
      const closeDelim = `\r\n--${boundary}--`
      const fileName = `preview_${originalId}.jpg`

      const metadata: Record<string, any> = {
        name: fileName,
        mimeType: 'image/jpeg',
        description: `Anteprima leggera di ${originalName}`,
        appProperties: {
          ricordami_is_preview: '1',
          ricordami_original_id: originalId,
        },
      }
      if (folderId) {
        metadata.parents = [folderId]
      }

      const metadataPart = new Blob(
        [
          delimiter,
          'Content-Type: application/json; charset=UTF-8\r\n\r\n',
          JSON.stringify(metadata),
          delimiter,
          'Content-Type: image/jpeg\r\n\r\n',
        ],
        { type: 'text/plain' }
      )
      const endPart = new Blob([closeDelim], { type: 'text/plain' })
      const body = new Blob([metadataPart, previewBlob, endPart])

      const res = await this.fetchWithAuth(
        'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
        {
          method: 'POST',
          headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
          body,
        }
      )
      if (!res.ok) return null
      const data = await res.json()
      return data?.id || null
    } catch (e) {
      console.warn('[Google Drive] Upload anteprima leggera fallito:', e)
      return null
    }
  }

  public async setDriveFilePreviewId(fileId: string, previewId: string): Promise<void> {
    try {
      await this.fetchWithAuth(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=id`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            appProperties: {
              ricordami_preview_id: previewId,
            },
          }),
        }
      )
    } catch (e) {
      console.warn('[Google Drive] Collegamento previewId fallito:', e)
    }
  }

  public async resolveVoiceNotesArchiveFolderId(): Promise<string> {
    if (this.cachedVoiceFolderId) return this.cachedVoiceFolderId
    const id = await this.resolveSubfolderId(
      'Archivio_Note_Vocali',
      STORAGE_KEYS.VOICE_FOLDER_ID,
      'Archivio note vocali e registrazioni audio RicordaMi'
    )
    this.cachedVoiceFolderId = id
    return id
  }

  public async resolveNotesArchiveFolderId(): Promise<string> {
    if (this.cachedNotesFolderId) return this.cachedNotesFolderId
    const id = await this.resolveSubfolderId(
      'Archivio_Note',
      STORAGE_KEYS.NOTES_FOLDER_ID,
      'Archivio delle note Post-it RicordaMi'
    )
    this.cachedNotesFolderId = id
    return id
  }

  public async resolveDiaryArchiveFolderId(): Promise<string> {
    if (this.cachedDiaryFolderId) return this.cachedDiaryFolderId
    const id = await this.resolveSubfolderId(
      'Archivio_Diario',
      STORAGE_KEYS.DIARY_FOLDER_ID,
      'Archivio del diario attività svolte RicordaMi'
    )
    this.cachedDiaryFolderId = id
    return id
  }

  public async uploadFile(
    file: File,
    categories: string[] = [],
    meta?: {
      title?: string
      note?: string
      date?: string
      docNumber?: number
      docType?: string
      storageFormat?: 'cartaceo' | 'digitale'
      hasFile?: boolean
      expiryDate?: string
      expiryPaid?: boolean
      source?: 'agenda' | 'task' | 'note' | 'documenti'
    }
  ): Promise<UploadedAttachment> {
    const isVoice = this.isVoiceNoteFile(file.type, file.name)
    const folderId = isVoice
      ? await this.resolveVoiceNotesArchiveFolderId()
      : await this.resolveAttachmentsArchiveFolderId()

    const boundary = '-------RICORDAMI' + Math.random().toString(36).substring(2)
    const delimiter = `\r\n--${boundary}\r\n`
    const closeDelim = `\r\n--${boundary}--`

    const cleanCats = categories.filter((c) => c && c.trim().length > 0)
    const effectiveHasFile = meta?.hasFile !== undefined ? meta.hasFile : true
    const { description, appProperties } = this.buildDriveDescriptionAndProps(
      cleanCats,
      meta?.title,
      meta?.note,
      meta?.date,
      {
        docNumber: meta?.docNumber,
        docType: meta?.docType,
        storageFormat: meta?.storageFormat || 'digitale',
        hasFile: effectiveHasFile,
        expiryDate: meta?.expiryDate,
        expiryPaid: meta?.expiryPaid,
        source: meta?.source,
      }
    )

    const metadata: Record<string, any> = {
      name: file.name,
      mimeType: file.type || 'application/octet-stream',
      description,
      appProperties,
    }
    if (folderId) {
      metadata.parents = [folderId]
    }

    const metadataPart = new Blob(
      [
        delimiter,
        'Content-Type: application/json; charset=UTF-8\r\n\r\n',
        JSON.stringify(metadata),
        delimiter,
        `Content-Type: ${file.type || 'application/octet-stream'}\r\n\r\n`,
      ],
      { type: 'text/plain' }
    )
    const endPart = new Blob([closeDelim], { type: 'text/plain' })
    const multipartBody = new Blob([metadataPart, file, endPart])

    const uploadRes = await this.fetchWithAuth(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,description,mimeType,size,webViewLink,webContentLink,thumbnailLink,createdTime,appProperties',
      {
        method: 'POST',
        headers: {
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body: multipartBody,
      }
    )

    if (!uploadRes.ok) {
      throw new Error(
        `Upload su Google Drive fallito (${uploadRes.status}): ${uploadRes.statusText}`
      )
    }

    const uploaded = await uploadRes.json()
    const uploadedCats = this.parseDriveAttachmentCategories(uploaded.appProperties)
    const finalCats = uploadedCats.length > 0 ? uploadedCats : cleanCats
    const parsedMeta = this.parseDriveTitleAndNote(uploaded.description, uploaded.appProperties)

    return {
      id: uploaded.id,
      name: uploaded.name || file.name,
      title: parsedMeta.title ?? (meta?.title?.trim() || undefined),
      note: parsedMeta.note ?? (meta?.note?.trim() || undefined),
      date:
        parsedMeta.date ??
        (meta?.date?.trim() || (uploaded.createdTime || new Date().toISOString()).slice(0, 10)),
      docNumber: parsedMeta.docNumber ?? meta?.docNumber,
      docType: parsedMeta.docType ?? (meta?.docType?.trim() || undefined),
      storageFormat: parsedMeta.storageFormat ?? meta?.storageFormat ?? 'digitale',
      hasFile: parsedMeta.hasFile !== undefined ? parsedMeta.hasFile : effectiveHasFile,
      previewId: parsedMeta.previewId,
      expiryDate: parsedMeta.expiryDate ?? (meta?.expiryDate?.trim() || undefined),
      expiryPaid: parsedMeta.expiryPaid ?? meta?.expiryPaid,
      source: parsedMeta.source ?? meta?.source,
      mimeType: uploaded.mimeType || file.type,
      size: Number(uploaded.size || file.size),
      webViewLink: uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`,
      webContentLink: uploaded.webContentLink,
      thumbnailLink: uploaded.thumbnailLink,
      createdTime: uploaded.createdTime || new Date().toISOString(),
      isLocal: false,
      categories: finalCats,
      category: finalCats.length > 0 ? finalCats.join(',') : undefined,
    }
  }

  public async updateDriveFileMetadata(
    fileId: string,
    payload: {
      categories?: string[]
      title?: string
      note?: string
      date?: string
      docNumber?: number
      docType?: string
      storageFormat?: 'cartaceo' | 'digitale'
      hasFile?: boolean
      expiryDate?: string
      expiryPaid?: boolean
      source?: 'agenda' | 'task' | 'note' | 'documenti'
    }
  ): Promise<void> {
    const cleanCats = (payload.categories || []).filter((c) => c && c.trim().length > 0)
    const { description, appProperties } = this.buildDriveDescriptionAndProps(
      cleanCats,
      payload.title,
      payload.note,
      payload.date,
      {
        docNumber: payload.docNumber,
        docType: payload.docType,
        storageFormat: payload.storageFormat,
        hasFile: payload.hasFile,
        expiryDate: payload.expiryDate,
        expiryPaid: payload.expiryPaid,
        source: payload.source,
      }
    )

    const res = await this.fetchWithAuth(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=id,description,appProperties`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          description,
          appProperties,
        }),
      }
    )
    if (!res.ok) {
      throw new Error(
        `Errore aggiornamento metadati file Drive (${res.status}): ${res.statusText}`
      )
    }
  }

  public async updateDriveFileCategories(fileId: string, categories: string[]): Promise<void> {
    const cleanCats = categories.filter((c) => c && c.trim().length > 0)
    const res = await this.fetchWithAuth(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=id,appProperties`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          appProperties: {
            ricordami_categories: cleanCats.length > 0 ? JSON.stringify(cleanCats) : '',
          },
        }),
      }
    )
    if (!res.ok) {
      throw new Error(
        `Errore aggiornamento categorie file Drive (${res.status}): ${res.statusText}`
      )
    }
  }

  private isSystemOrIgnoredDriveFile(f: any): boolean {
    if (!f || !f.name) return true
    if (f.mimeType === 'application/vnd.google-apps.folder') return true
    const n = f.name.toLowerCase()
    if (
      n === 'tasks.json' ||
      n === '_tasks_index.json' ||
      n === '_categories.json' ||
      n === '_doc_types.json' ||
      n === '_notes.json' ||
      n === '_diary.json' ||
      n === '_settings.json' ||
      n === '_spese_data.json' ||
      n.includes('client secret') ||
      n.includes('service-account')
    ) {
      return true
    }
    if (n.startsWith('[') && n.endsWith('.json')) return true
    return false
  }

  public async reorganizeDriveFolders(): Promise<void> {
    if (this.reorganizePromise) return this.reorganizePromise

    this.reorganizePromise = (async () => {
      try {
        const rootFolderId = await this.resolveDriveFolderId()
        if (!rootFolderId) return
        const [attachmentsFolderId, voiceFolderId] = await Promise.all([
          this.resolveAttachmentsArchiveFolderId(),
          this.resolveVoiceNotesArchiveFolderId(),
          this.resolveNotesArchiveFolderId(),
        ])

        const rootQuery = `'${rootFolderId}' in parents and trashed = false and mimeType != 'application/vnd.google-apps.folder'`
        const rootRes = await this.fetchWithAuth(
          `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
            rootQuery
          )}&fields=files(id,name,mimeType,parents)&pageSize=100`
        )
        if (rootRes.ok) {
          const rootData = await rootRes.json()
          const looseFiles: any[] = rootData.files || []
          for (const f of looseFiles) {
            if (this.isSystemOrIgnoredDriveFile(f)) continue
            const targetFolderId = this.isVoiceNoteFile(f.mimeType, f.name)
              ? voiceFolderId
              : attachmentsFolderId
            if (!targetFolderId || targetFolderId === rootFolderId) continue

            await this.fetchWithAuth(
              `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
                f.id
              )}?addParents=${encodeURIComponent(targetFolderId)}&removeParents=${encodeURIComponent(
                rootFolderId
              )}`,
              { method: 'PATCH' }
            ).catch(() => {})
          }
        }

        // Pulizia sicura dei _settings.json finiti per errore in Archivio_Allegati
        if (attachmentsFolderId && attachmentsFolderId !== rootFolderId) {
          const strayQuery = `'${attachmentsFolderId}' in parents and name = '_settings.json' and trashed = false`
          const straySettings: Array<{ id: string }> = []
          let pageToken = ''
          let strayFetchOk = true
          for (let page = 0; page < 20; page++) {
            const strayRes = await this.fetchWithAuth(
              `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
                strayQuery
              )}&orderBy=modifiedTime%20desc&fields=nextPageToken,files(id)&pageSize=100${
                pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''
              }`,
              { cache: 'no-store' }
            )
            if (!strayRes.ok) {
              strayFetchOk = false
              break
            }
            const strayData = await strayRes.json()
            if (Array.isArray(strayData.files)) {
              for (const sf of strayData.files) {
                if (sf?.id) straySettings.push(sf)
              }
            }
            pageToken = strayData.nextPageToken || ''
            if (!pageToken) break
          }

          if (strayFetchOk && straySettings.length > 0) {
            const rootSettingsQuery = `'${rootFolderId}' in parents and name = '_settings.json' and trashed = false`
            const rootSettingsRes = await this.fetchWithAuth(
              `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
                rootSettingsQuery
              )}&fields=files(id)&pageSize=5`,
              { cache: 'no-store' }
            )
            if (rootSettingsRes.ok) {
              const rootSettingsData = await rootSettingsRes.json()
              const rootHasSettings =
                Array.isArray(rootSettingsData.files) && rootSettingsData.files.length > 0

              let startTrashIdx = 0
              if (!rootHasSettings) {
                const newestId = straySettings[0].id
                const moveRes = await this.fetchWithAuth(
                  `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
                    newestId
                  )}?addParents=${encodeURIComponent(
                    rootFolderId
                  )}&removeParents=${encodeURIComponent(attachmentsFolderId)}`,
                  { method: 'PATCH' }
                ).catch(() => null)
                if (!moveRes?.ok) {
                  // Se non riusciamo a ripristinare l'unica copia in radice, non cestiniamo nulla
                  startTrashIdx = straySettings.length
                } else {
                  startTrashIdx = 1
                }
              }

              for (let i = startTrashIdx; i < straySettings.length; i++) {
                await this.fetchWithAuth(
                  `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
                    straySettings[i].id
                  )}`,
                  {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ trashed: true }),
                  }
                ).catch(() => {})
              }
            }
          }
        }
      } catch (e) {
        console.warn('[Google Drive] Riorganizzazione cartelle non completata:', e)
      } finally {
        this.reorganizePromise = null
      }
    })()

    return this.reorganizePromise
  }

  private mapDriveFileToAttachment(f: any): UploadedAttachment {
    const cats = this.parseDriveAttachmentCategories(f.appProperties)
    const meta = this.parseDriveTitleAndNote(f.description, f.appProperties)
    const created = f.createdTime || new Date().toISOString()
    return {
      id: f.id,
      name: f.name,
      title: meta.title,
      note: meta.note,
      date: meta.date || created.slice(0, 10),
      docNumber: meta.docNumber,
      docType: meta.docType,
      storageFormat: meta.storageFormat || 'digitale',
      hasFile: meta.hasFile !== false,
      previewId: meta.previewId,
      expiryDate: meta.expiryDate,
      expiryPaid: meta.expiryPaid,
      source: meta.source,
      mimeType: f.mimeType,
      size: Number(f.size || 0),
      webViewLink: f.webViewLink || `https://drive.google.com/file/d/${f.id}/view`,
      webContentLink: f.webContentLink,
      thumbnailLink: f.thumbnailLink,
      createdTime: created,
      isLocal: false,
      categories: cats,
      category: cats.length > 0 ? cats.join(',') : undefined,
    }
  }

  private async fetchAllDriveFilesForQuery(query: string, maxPages = 25): Promise<UploadedAttachment[]> {
    const allFiles: any[] = []
    let pageToken = ''
    for (let page = 0; page < maxPages; page++) {
      const res = await this.fetchWithAuth(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
          query
        )}&fields=nextPageToken,files(id,name,description,mimeType,size,webViewLink,webContentLink,thumbnailLink,createdTime,appProperties)&pageSize=200&orderBy=createdTime%20desc${
          pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''
        }`,
        { cache: 'no-store' }
      )
      if (!res.ok) {
        throw new Error(`Errore lettura allegati Google Drive (${res.status})`)
      }
      const data = await res.json()
      if (Array.isArray(data.files)) allFiles.push(...data.files)
      pageToken = data.nextPageToken || ''
      if (!pageToken) break
    }

    const seen = new Set<string>()
    return allFiles
      .filter((f) => {
        if (!f?.id || seen.has(f.id)) return false
        seen.add(f.id)
        return !this.isSystemOrIgnoredDriveFile(f)
      })
      .map((f) => this.mapDriveFileToAttachment(f))
  }

  public async listDriveFiles(): Promise<UploadedAttachment[]> {
    const rootFolderId = await this.resolveDriveFolderId()
    const [attachmentsFolderId, voiceFolderId] = await Promise.all([
      this.resolveAttachmentsArchiveFolderId(),
      this.resolveVoiceNotesArchiveFolderId(),
    ])

    if (!sessionStorage.getItem('ricordami_drive_reorganized_v1')) {
      sessionStorage.setItem('ricordami_drive_reorganized_v1', 'true')
      this.reorganizeDriveFolders().catch(() => {})
    }

    const folderIds = Array.from(
      new Set([attachmentsFolderId, voiceFolderId, rootFolderId].filter(Boolean))
    )
    const parentClause =
      folderIds.length > 0
        ? `(${folderIds.map((id) => `'${id}' in parents`).join(' or ')}) and `
        : ''
    const query = `${parentClause}trashed = false and mimeType != 'application/vnd.google-apps.folder'`
    return this.fetchAllDriveFilesForQuery(query)
  }

  public async listArchivedDriveFiles(): Promise<UploadedAttachment[]> {
    const archivedFolderId = await this.resolveArchivedFolderId()
    if (!archivedFolderId) return []
    const query = `'${archivedFolderId}' in parents and trashed = false and mimeType != 'application/vnd.google-apps.folder'`
    return this.fetchAllDriveFilesForQuery(query)
  }

  public async archiveDriveFile(fileId: string): Promise<boolean> {
    if (!fileId) return false
    try {
      const archivedFolderId = await this.resolveArchivedFolderId()
      if (!archivedFolderId) return false
      const metaRes = await this.fetchWithAuth(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=parents`,
        { cache: 'no-store' }
      )
      if (!metaRes.ok) return false
      const metaData = await metaRes.json()
      const currentParents: string[] = Array.isArray(metaData.parents) ? metaData.parents : []
      if (currentParents.includes(archivedFolderId)) return true
      const removeParents = currentParents.join(',')
      const patchRes = await this.fetchWithAuth(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
          fileId
        )}?addParents=${encodeURIComponent(archivedFolderId)}${
          removeParents ? `&removeParents=${encodeURIComponent(removeParents)}` : ''
        }&fields=id,parents`,
        { method: 'PATCH' }
      )
      return patchRes.ok
    } catch (e) {
      console.warn('[Google Drive] Archiviazione documento fallita:', e)
      return false
    }
  }

  public async unarchiveDriveFile(
    fileId: string,
    mimeType?: string,
    fileName?: string
  ): Promise<boolean> {
    if (!fileId) return false
    try {
      const isVoice = this.isVoiceNoteFile(mimeType, fileName)
      const targetFolderId = isVoice
        ? await this.resolveVoiceNotesArchiveFolderId()
        : await this.resolveAttachmentsArchiveFolderId()
      if (!targetFolderId) return false
      const metaRes = await this.fetchWithAuth(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=parents`,
        { cache: 'no-store' }
      )
      if (!metaRes.ok) return false
      const metaData = await metaRes.json()
      const currentParents: string[] = Array.isArray(metaData.parents) ? metaData.parents : []
      if (currentParents.includes(targetFolderId)) return true
      const removeParents = currentParents.join(',')
      const patchRes = await this.fetchWithAuth(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
          fileId
        )}?addParents=${encodeURIComponent(targetFolderId)}${
          removeParents ? `&removeParents=${encodeURIComponent(removeParents)}` : ''
        }&fields=id,parents`,
        { method: 'PATCH' }
      )
      return patchRes.ok
    } catch (e) {
      console.warn('[Google Drive] Ripristino documento archiviato fallito:', e)
      return false
    }
  }

  // ==========================================
  // GOOGLE DRIVE TASK ARCHIVE INTEGRATION
  // ==========================================

  public async resolveTaskArchiveFolderId(): Promise<string> {
    if (this.cachedTaskFolderId) return this.cachedTaskFolderId
    const id = await this.resolveSubfolderId(
      'Archivio_Task',
      STORAGE_KEYS.TASK_FOLDER_ID,
      'Archivio delle attività RicordaMi organizzate per data e descrizione'
    )
    // Se la risoluzione fallisce, resolveSubfolderId restituisce la cartella padre: non va mai
    // memorizzata come cartella dei task (altrimenti l'indice verrebbe cercato nel posto sbagliato).
    const rootId = await this.resolveDriveFolderId()
    if (!id || id === rootId) {
      throw new Error('Cartella Archivio_Task non risolta')
    }
    this.cachedTaskFolderId = id
    return id
  }

  private tasksMutex: Promise<unknown> = Promise.resolve()

  // Serializza le scritture sull'indice dei task (evita read-modify-write concorrenti)
  private withTasksLock<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.tasksMutex.then(fn, fn)
    this.tasksMutex = run.catch(() => {})
    return run
  }

  private async readRemoteTaskIndex(folderId: string): Promise<AppTaskItem[]> {
    const q = `'${folderId}' in parents and name = '_tasks_index.json' and trashed = false`
    const res = await this.fetchWithAuth(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&orderBy=modifiedTime%20desc&fields=files(id)&pageSize=1`,
      { cache: 'no-store' }
    )
    if (!res.ok) throw new Error(`Lettura indice task fallita (${res.status})`)
    const data = await res.json()
    const fileId = data.files?.[0]?.id
    if (!fileId) return []
    const content = await this.fetchWithAuth(
      `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
      { cache: 'no-store' }
    )
    if (!content.ok) throw new Error(`Lettura contenuto indice task fallita (${content.status})`)
    const parsed = await content.json()
    return Array.isArray(parsed) ? parsed.filter((t) => t && t.id) : []
  }

  public getTaskFileName(task: AppTaskItem): string {
    const date =
      task.dueDate ||
      (task.createdAt ? task.createdAt.split('T')[0] : new Date().toISOString().split('T')[0])
    const cleanTitle = (task.title || 'Attivita')
      .replace(/[\\/:*?"<>|\r\n\t]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
    const cleanDesc = task.description
      ? task.description
          .replace(/[\\/:*?"<>|\r\n\t]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 40)
      : ''
    const base = cleanDesc ? `${cleanTitle} - ${cleanDesc}` : cleanTitle
    const shortBase = base.slice(0, 70).trim()
    return `[${date}] ${shortBase}_${task.id}.json`
  }

  private async uploadOrUpdateJsonFile(
    folderId: string,
    fileName: string,
    data: any,
    description?: string,
    matchSuffix?: string
  ): Promise<string> {
    if (!folderId) {
      throw new Error('Cartella Drive RicordaMi non risolta: salvataggio JSON annullato per evitare file nella radice.')
    }

    const contentStr = JSON.stringify(data, null, 2)
    const jsonBlob = new Blob([contentStr], { type: 'application/json' })

    // La ricerca del file esistente NON deve fallire in silenzio: se fallisse, verrebbe creato
    // un duplicato e i dispositivi vedrebbero versioni diverse dello stesso indice.
    let existingFileId: string | null = null
    {
      const q = matchSuffix
        ? `'${folderId}' in parents and trashed = false`
        : `'${folderId}' in parents and name = '${fileName.replace(/'/g, "\\'")}' and trashed = false`
      let pageToken = ''
      for (let page = 0; page < 20 && !existingFileId; page++) {
        const searchRes = await this.fetchWithAuth(
          `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&orderBy=modifiedTime%20desc&fields=nextPageToken,files(id,name)&pageSize=200${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`,
          { cache: 'no-store' }
        )
        if (!searchRes.ok) {
          throw new Error(`Ricerca file Drive fallita (${searchRes.status})`)
        }
        const searchData = await searchRes.json()
        const files: any[] = searchData.files || []
        const match = matchSuffix
          ? files.find((f) => f.name?.endsWith(matchSuffix))
          : files.find((f) => f.name === fileName)
        if (match?.id) existingFileId = match.id
        pageToken = searchData.nextPageToken || ''
        if (!pageToken) break
      }
    }

    const boundary = '-------RICORDAMI' + Math.random().toString(36).substring(2)
    const delimiter = `\r\n--${boundary}\r\n`
    const closeDelim = `\r\n--${boundary}--`

    if (existingFileId) {
      const metadata = { name: fileName, description }
      const metadataPart = new Blob(
        [
          delimiter,
          'Content-Type: application/json; charset=UTF-8\r\n\r\n',
          JSON.stringify(metadata),
          delimiter,
          'Content-Type: application/json\r\n\r\n',
        ],
        { type: 'text/plain' }
      )
      const endPart = new Blob([closeDelim], { type: 'text/plain' })
      const multipartBody = new Blob([metadataPart, jsonBlob, endPart])

      const res = await this.fetchWithAuth(
        `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart&fields=id,name`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': `multipart/related; boundary=${boundary}`,
          },
          body: multipartBody,
        }
      )
      if (res.ok) {
        const d = await res.json()
        return d.id
      }
      throw new Error(`Aggiornamento file Drive fallito (${res.status})`)
    }

    const buildPostBody = (withParent: boolean) => {
      const metadata: any = {
        name: fileName,
        description,
        mimeType: 'application/json',
      }
      if (withParent && folderId) {
        metadata.parents = [folderId]
      }
      const metadataPart = new Blob(
        [
          delimiter,
          'Content-Type: application/json; charset=UTF-8\r\n\r\n',
          JSON.stringify(metadata),
          delimiter,
          'Content-Type: application/json\r\n\r\n',
        ],
        { type: 'text/plain' }
      )
      const endPart = new Blob([closeDelim], { type: 'text/plain' })
      return new Blob([metadataPart, jsonBlob, endPart])
    }

    const res = await this.fetchWithAuth(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name',
      {
        method: 'POST',
        headers: {
          'Content-Type': `multipart/related; boundary=${boundary}`,
        },
        body: buildPostBody(true),
      }
    )
    if (res.ok) {
      const d = await res.json()
      return d.id
    }

    // Nessun fallback nella radice di Drive: meglio un errore esplicito (che mantiene il dato
    // "in attesa di sync") che un file finito nel posto sbagliato.
    throw new Error(`Creazione file Drive fallita (${res.status})`)
  }

  /**
   * Legge l'elenco delle attività dall'indice su Drive (fonte di verità multi-dispositivo).
   * Lancia un errore in caso di problemi di rete/autorizzazione: il chiamante mantiene lo stato corrente.
   */
  public async getDriveTasks(): Promise<AppTaskItem[]> {
    const folderId = await this.resolveTaskArchiveFolderId()
    const indexQuery = `'${folderId}' in parents and name = '_tasks_index.json' and trashed = false`
    const indexRes = await this.fetchWithAuth(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(indexQuery)}&orderBy=modifiedTime%20desc&fields=files(id,name)&pageSize=5`,
      { cache: 'no-store' }
    )
    if (!indexRes.ok) throw new Error(`Lettura indice attività fallita (${indexRes.status})`)

    const indexData = await indexRes.json()
    const indexFile = indexData.files?.[0]
    if (indexFile?.id) {
      const contentRes = await this.fetchWithAuth(
        `https://www.googleapis.com/drive/v3/files/${indexFile.id}?alt=media`,
        { cache: 'no-store' }
      )
      if (!contentRes.ok) throw new Error(`Lettura contenuto indice attività fallita (${contentRes.status})`)
      const tasks = await contentRes.json()
      return Array.isArray(tasks) ? tasks.filter((t) => t && t.id) : []
    }

    // Nessun indice (archivio legacy): ricostruisci dai singoli file JSON delle attività
    const filesQuery = `'${folderId}' in parents and trashed = false and mimeType = 'application/json' and name != '_tasks_index.json'`
    const filesRes = await this.fetchWithAuth(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(filesQuery)}&fields=files(id,name)&pageSize=200`,
      { cache: 'no-store' }
    )
    if (!filesRes.ok) throw new Error(`Lettura archivio attività fallita (${filesRes.status})`)

    const files: any[] = (await filesRes.json()).files || []
    const loadedTasks: AppTaskItem[] = []
    for (const f of files) {
      try {
        const taskRes = await this.fetchWithAuth(
          `https://www.googleapis.com/drive/v3/files/${f.id}?alt=media`,
          { cache: 'no-store' }
        )
        if (taskRes.ok) {
          const t = await taskRes.json()
          if (t && t.id && t.title) loadedTasks.push(t)
        }
      } catch {}
    }
    loadedTasks.sort(
      (a, b) =>
        parseTimestampMs(b.updatedAt || b.createdAt) - parseTimestampMs(a.updatedAt || a.createdAt)
    )
    return loadedTasks
  }

  /**
   * Applica modifiche puntuali all'indice remoto rileggendolo sotto lock (read-modify-write atomico
   * rispetto a questo dispositivo): evita di sovrascrivere con una lista obsoleta le modifiche
   * fatte nel frattempo da altri dispositivi. Tra due versioni dello stesso task vince la più recente.
   */
  public applyDriveTaskChanges(upserts: AppTaskItem[], removedIds: string[] = []): Promise<AppTaskItem[]> {
    return this.withTasksLock(async () => {
      const folderId = await this.resolveTaskArchiveFolderId()
      const remote = await this.readRemoteTaskIndex(folderId)
      const removed = new Set(removedIds)
      const byId = new Map(remote.filter((t) => !removed.has(t.id)).map((t) => [t.id, t]))
      const written: AppTaskItem[] = []

      for (const t of upserts) {
        if (removed.has(t.id)) continue
        const existing = byId.get(t.id)
        if (
          existing &&
          parseTimestampMs(existing.updatedAt || existing.createdAt) >
            parseTimestampMs(t.updatedAt || t.createdAt)
        ) {
          continue
        }
        byId.set(t.id, t)
        written.push(t)
      }

      const next = Array.from(byId.values())
      if (written.length === 0 && removed.size === 0) return next

      await this.uploadOrUpdateJsonFile(
        folderId,
        '_tasks_index.json',
        next,
        'Indice generale delle cose da fare RicordaMi'
      )

      const BATCH_SIZE = 4
      for (let i = 0; i < written.length; i += BATCH_SIZE) {
        await Promise.all(
          written.slice(i, i + BATCH_SIZE).map((task) =>
            this.uploadOrUpdateJsonFile(
              folderId,
              this.getTaskFileName(task),
              task,
              `Attività: ${task.title} - Scadenza: ${task.dueDate || 'Nessuna'}`,
              `_${task.id}.json`
            ).catch((err) => {
              console.warn('[Google Drive Task Archive] Errore file singolo task:', task.id, err)
            })
          )
        )
      }
      if (removed.size > 0) {
        await this.deleteTaskFiles(folderId, removed).catch(() => {})
      }
      return next
    })
  }

  /**
   * Salva un singolo task su Drive con merge sull'indice REMOTO aggiornato
   * (non sulla copia locale, che può essere obsoleta rispetto agli altri dispositivi).
   * Con `force: true` (modifica esplicita dell'utente) non viene mai scartato per clock skew.
   * Lancia un errore se il salvataggio fallisce, così il chiamante mantiene il task "pending".
   */
  public saveDriveTask(
    task: AppTaskItem,
    options?: { force?: boolean }
  ): Promise<AppTaskItem> {
    return this.withTasksLock(async () => {
      const folderId = await this.resolveTaskArchiveFolderId()
      const remote = await this.readRemoteTaskIndex(folderId)
      const existing = remote.find((t) => t.id === task.id)
      const taskMs = parseTimestampMs(task.updatedAt || task.createdAt)
      const existingMs = parseTimestampMs(existing?.updatedAt || existing?.createdAt)

      let taskToSave = task
      if (existing && existingMs >= taskMs) {
        if (!options?.force) {
          // Modalità flush offline: il cloud è più recente o uguale, vince il cloud
          return existing
        }
        // Modifica esplicita dell'utente: garantisci timestamp strettamente maggiore del cloud
        taskToSave = {
          ...task,
          updatedAt: new Date(Math.max(Date.now(), existingMs + 1)).toISOString(),
        }
      }

      await this.uploadOrUpdateJsonFile(
        folderId,
        this.getTaskFileName(taskToSave),
        taskToSave,
        `Attività: ${taskToSave.title} - Scadenza: ${taskToSave.dueDate || 'Nessuna'}`,
        `_${taskToSave.id}.json`
      )
      const next = [taskToSave, ...remote.filter((t) => t.id !== taskToSave.id)]
      await this.uploadOrUpdateJsonFile(
        folderId,
        '_tasks_index.json',
        next,
        'Indice generale delle cose da fare RicordaMi'
      )
      return taskToSave
    })
  }

  public deleteDriveTasks(taskIds: string[]): Promise<boolean> {
    const cleanIds = Array.from(new Set(taskIds.filter(Boolean)))
    if (cleanIds.length === 0) return Promise.resolve(true)
    return this.withTasksLock(() => this.deleteDriveTasksLocked(cleanIds)).catch((e) => {
      console.warn('[Google Drive Task Archive] Errore eliminazione task:', e)
      return false
    })
  }

  private async deleteDriveTasksLocked(taskIds: string[]): Promise<boolean> {
    const idSet = new Set(taskIds)
    const folderId = await this.resolveTaskArchiveFolderId()
    const remote = await this.readRemoteTaskIndex(folderId)
    await this.uploadOrUpdateJsonFile(
      folderId,
      '_tasks_index.json',
      remote.filter((t) => !idSet.has(t.id)),
      'Indice generale delle cose da fare RicordaMi'
    )
    // I singoli file sono solo un archivio leggibile: la loro rimozione non blocca l'eliminazione
    await this.deleteTaskFiles(folderId, idSet).catch(() => {})
    return true
  }

  private async deleteTaskFiles(folderId: string, idSet: Set<string>): Promise<void> {
    let pageToken = ''
    const toDeleteFileIds: string[] = []
    for (let page = 0; page < 10; page++) {
      const searchRes = await this.fetchWithAuth(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
          `'${folderId}' in parents and trashed = false`
        )}&fields=nextPageToken,files(id,name)&pageSize=200${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`
      )
      if (!searchRes.ok) break
      const data = await searchRes.json()
      for (const f of (data.files || []) as any[]) {
        const match = f.name?.match(/_([^_]+)\.json$/)
        if (match && idSet.has(match[1])) toDeleteFileIds.push(f.id)
      }
      pageToken = data.nextPageToken || ''
      if (!pageToken) break
    }

    const BATCH_SIZE = 4
    for (let i = 0; i < toDeleteFileIds.length; i += BATCH_SIZE) {
      await Promise.all(
        toDeleteFileIds.slice(i, i + BATCH_SIZE).map((fileId) =>
          this.fetchWithAuth(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
            method: 'DELETE',
          }).catch(() => {})
        )
      )
    }
  }

  public async fetchDriveFileBlob(fileId: string, mimeType?: string): Promise<Blob | null> {
    try {
      const res = await this.fetchWithAuth(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`
      )
      if (!res.ok) return null
      const rawBlob = await res.blob()
      if (mimeType && (!rawBlob.type || rawBlob.type === 'application/octet-stream')) {
        return new Blob([rawBlob], { type: mimeType })
      }
      return rawBlob
    } catch {
      return null
    }
  }

  public async deleteDriveFile(fileId: string): Promise<boolean> {
    if (!fileId) return false
    try {
      const res = await this.fetchWithAuth(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
        {
          method: 'DELETE',
        }
      )
      return res.ok || res.status === 404
    } catch (e) {
      console.warn('[Google Drive] Errore cancellazione fisica file:', e)
      return false
    }
  }

  public clearCachedIds(): void {
    this.cachedFolderId = null
    this.cachedTaskFolderId = null
    this.cachedAttachmentsFolderId = null
    this.cachedArchivedFolderId = null
    this.cachedPreviewsFolderId = null
    this.cachedVoiceFolderId = null
    this.cachedNotesFolderId = null
    this.cachedDiaryFolderId = null
    this.pendingRootFolderPromise = null
    this.pendingSubfolderPromises.clear()
    this.verifiedRootFolderInSession = false
    try {
      localStorage.removeItem(STORAGE_KEYS.FOLDER_ID)
      localStorage.removeItem(STORAGE_KEYS.TASK_FOLDER_ID)
      localStorage.removeItem(STORAGE_KEYS.ATTACHMENTS_FOLDER_ID)
      localStorage.removeItem(STORAGE_KEYS.ARCHIVED_FOLDER_ID)
      localStorage.removeItem(STORAGE_KEYS.PREVIEWS_FOLDER_ID)
      localStorage.removeItem(STORAGE_KEYS.VOICE_FOLDER_ID)
      localStorage.removeItem(STORAGE_KEYS.NOTES_FOLDER_ID)
      localStorage.removeItem(STORAGE_KEYS.DIARY_FOLDER_ID)
      localStorage.removeItem('ricordami_spese_folder_id')
    } catch {}
  }

  public async getDriveCategories(): Promise<CategoriesCloudPayload | null> {
    const normalizePayload = (raw: any): CategoriesCloudPayload | null => {
      if (!raw) return null
      if (Array.isArray(raw) && raw.length > 0) {
        return {
          version: 1,
          updatedAt: 0,
          categories: raw,
          deletedIds: [],
        }
      }
      if (raw && typeof raw === 'object' && Array.isArray(raw.categories)) {
        return {
          version: Number(raw.version || 2),
          updatedAt: Number(raw.updatedAt || 0),
          categories: raw.categories,
          deletedIds: Array.isArray(raw.deletedIds) ? raw.deletedIds : [],
          explicitReset: Boolean(raw.explicitReset),
        }
      }
      return null
    }

    try {
      const folderId = await this.resolveDriveFolderId()
      if (!folderId) {
        throw new Error('Cartella Drive RicordaMi non risolta')
      }
      let files: any[] = []

      const folderQuery = `'${folderId}' in parents and name = '_categories.json' and trashed = false`
      const res = await this.fetchWithAuth(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
          folderQuery
        )}&orderBy=modifiedTime%20desc&fields=files(id,name,modifiedTime)&pageSize=5`,
        { cache: 'no-store' }
      )
      if (!res.ok) {
        throw new Error(`Lettura _categories.json fallita (${res.status})`)
      }
      files = (await res.json()).files || []

      if (files.length === 0) {
        const globalQuery = `name = '_categories.json' and trashed = false`
        const globalRes = await this.fetchWithAuth(
          `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
            globalQuery
          )}&orderBy=modifiedTime%20desc&fields=files(id,name,modifiedTime)&pageSize=5`,
          { cache: 'no-store' }
        )
        if (!globalRes.ok) {
          throw new Error(`Ricerca globale _categories.json fallita (${globalRes.status})`)
        }
        files = (await globalRes.json()).files || []
      }

      const targetFile = files[0]
      if (!targetFile?.id) return null

      const contentRes = await this.fetchWithAuth(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(targetFile.id)}?alt=media`,
        { cache: 'no-store' }
      )
      if (!contentRes.ok) {
        throw new Error(`Lettura contenuto _categories.json fallita (${contentRes.status})`)
      }

      const json = await contentRes.json()
      return normalizePayload(json)
    } catch (e) {
      console.warn('[Google Drive Categories] Errore lettura _categories.json:', e)
      throw e
    }
  }

  public async getDriveDocumentTypes(): Promise<{
    version: number
    updatedAt: number
    types: string[]
    deletedIds?: string[]
  } | null> {
    try {
      const folderId = await this.resolveDriveFolderId()
      if (!folderId) return null
      const q = `'${folderId}' in parents and name = '_doc_types.json' and trashed = false`
      const res = await this.fetchWithAuth(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&orderBy=modifiedTime%20desc&fields=files(id,name)&pageSize=5`,
        { cache: 'no-store' }
      )
      if (!res.ok) return null
      const files: any[] = (await res.json()).files || []
      const target = files[0]
      if (!target?.id) return null
      const contentRes = await this.fetchWithAuth(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(target.id)}?alt=media`,
        { cache: 'no-store' }
      )
      if (!contentRes.ok) return null
      return await contentRes.json()
    } catch (e) {
      console.warn('[Google Drive] Errore lettura _doc_types.json:', e)
      return null
    }
  }

  public async saveDriveDocumentTypes(payload: {
    version: number
    updatedAt: number
    types: string[]
    deletedIds?: string[]
  }): Promise<void> {
    try {
      const folderId = await this.resolveDriveFolderId()
      await this.uploadOrUpdateJsonFile(
        folderId,
        '_doc_types.json',
        payload,
        'Tipologie documento RicordaMi'
      )
    } catch (e) {
      console.warn('[Google Drive] Errore salvataggio _doc_types.json:', e)
    }
  }

  public async saveDriveCategories(payload: CategoriesCloudPayload): Promise<void> {
    this.saveCategoriesMutex = this.saveCategoriesMutex.then(async () => {
      try {
        const folderId = await this.resolveDriveFolderId()
        await this.uploadOrUpdateJsonFile(
          folderId,
          '_categories.json',
          payload,
          'Categorie RicordaMi'
        )
      } catch (e) {
        console.warn('[Google Drive Categories] Errore salvataggio _categories.json:', e)
      }
    })

    return this.saveCategoriesMutex
  }

  public async getDriveNotes(): Promise<AppNoteItem[] | null> {
    try {
      const folderId = await this.resolveNotesArchiveFolderId()
      const parentClause = folderId ? `'${folderId}' in parents and ` : ''
      const query = `${parentClause}name = '_notes.json' and trashed = false`
      const res = await this.fetchWithAuth(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
          query
        )}&orderBy=modifiedTime%20desc&fields=files(id,name,modifiedTime)&pageSize=5`,
        { cache: 'no-store' }
      )
      if (!res.ok) return null
      const data = await res.json()
      const file = data.files?.[0]
      if (!file?.id) return []
      const contentRes = await this.fetchWithAuth(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`,
        { cache: 'no-store' }
      )
      if (!contentRes.ok) return null
      const parsed = await contentRes.json()
      return Array.isArray(parsed) ? parsed : []
    } catch (e) {
      console.warn('[Google Drive Notes] Errore lettura _notes.json:', e)
      return null
    }
  }

  public async saveDriveNotes(notes: AppNoteItem[]): Promise<void> {
    try {
      const folderId = await this.resolveNotesArchiveFolderId()
      await this.uploadOrUpdateJsonFile(
        folderId,
        '_notes.json',
        notes,
        'Note Post-it RicordaMi'
      )
    } catch (e) {
      console.warn('[Google Drive Notes] Errore salvataggio _notes.json:', e)
      throw e
    }
  }

  public async getDriveDiary(): Promise<AppDiaryEntry[] | null> {
    try {
      const folderId = await this.resolveDiaryArchiveFolderId()
      const parentClause = folderId ? `'${folderId}' in parents and ` : ''
      const query = `${parentClause}name = '_diary.json' and trashed = false`
      const res = await this.fetchWithAuth(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
          query
        )}&orderBy=modifiedTime%20desc&fields=files(id,name,modifiedTime)&pageSize=5`,
        { cache: 'no-store' }
      )
      if (!res.ok) return null
      const data = await res.json()
      const file = data.files?.[0]
      if (!file?.id) return []
      const contentRes = await this.fetchWithAuth(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`,
        { cache: 'no-store' }
      )
      if (!contentRes.ok) return null
      const parsed = await contentRes.json()
      return Array.isArray(parsed) ? parsed : []
    } catch (e) {
      console.warn('[Google Drive Diary] Errore lettura _diary.json:', e)
      return null
    }
  }

  public async saveDriveDiary(entries: AppDiaryEntry[]): Promise<void> {
    try {
      const folderId = await this.resolveDiaryArchiveFolderId()
      await this.uploadOrUpdateJsonFile(
        folderId,
        '_diary.json',
        entries,
        'Diario attività svolte RicordaMi'
      )
    } catch (e) {
      console.warn('[Google Drive Diary] Errore salvataggio _diary.json:', e)
      throw e
    }
  }

  public getMaxKnownDocNumber(): number {
    try {
      const raw = Number(localStorage.getItem(STORAGE_KEYS.MAX_DOC_NUMBER) || 0)
      return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0
    } catch {
      return 0
    }
  }

  public recordMaxDocNumber(num?: number): void {
    if (!num || !Number.isFinite(num) || num <= 0) return
    const clean = Math.floor(num)
    const current = this.getMaxKnownDocNumber()
    if (clean <= current) return
    try {
      localStorage.setItem(STORAGE_KEYS.MAX_DOC_NUMBER, String(clean))
      localStorage.setItem(STORAGE_KEYS.SETTINGS_UPDATED_AT, String(Date.now()))
    } catch {}
    if (this.isConnected()) {
      this.pushSettingsToDrive().catch(() => {})
    }
  }

  private getLocalSettingsSnapshot() {
    let selectedCalendarId = this.cachedCalendarId || 'primary'
    const selectedCalendarName = this.getSelectedCalendarName()
    let theme: 'light' | 'dark' = 'light'
    let updatedAt = 0
    let geminiApiKey = ''
    const maxDocNumber = this.getMaxKnownDocNumber()
    try {
      selectedCalendarId = localStorage.getItem(STORAGE_KEYS.CALENDAR_ID) || selectedCalendarId
      theme = localStorage.getItem('ricordami_theme') === 'dark' ? 'dark' : 'light'
      updatedAt = Number(localStorage.getItem(STORAGE_KEYS.SETTINGS_UPDATED_AT) || 0)
      geminiApiKey = (localStorage.getItem('ricordami_gemini_api_key_v1') || '').trim()
    } catch {}
    return {
      schemaVersion: 2,
      selectedCalendarId,
      selectedCalendarName,
      visibleCalendarIds: this.getVisibleCalendarIds(),
      calendarColors: this.getCalendarColorOverrides(),
      theme,
      geminiApiKey: geminiApiKey || undefined,
      maxDocNumber: maxDocNumber > 0 ? maxDocNumber : undefined,
      updatedAt,
    }
  }

  private applySettingsSnapshot(s: any): void {
    if (!s || typeof s !== 'object') return
    try {
      if (typeof s.selectedCalendarId === 'string' && s.selectedCalendarId.trim()) {
        const nextCalId = s.selectedCalendarId.trim()
        this.cachedCalendarId = nextCalId
        localStorage.setItem(STORAGE_KEYS.CALENDAR_ID, nextCalId)
      }
      if (typeof s.selectedCalendarName === 'string' && s.selectedCalendarName.trim()) {
        localStorage.setItem(STORAGE_KEYS.CALENDAR_NAME, s.selectedCalendarName.trim())
      }
      if (Array.isArray(s.visibleCalendarIds) && s.visibleCalendarIds.length > 0) {
        const clean = Array.from(
          new Set(s.visibleCalendarIds.filter((id: any) => typeof id === 'string' && id.trim()))
        )
        if (clean.length > 0) {
          localStorage.setItem(STORAGE_KEYS.VISIBLE_CALENDARS, JSON.stringify(clean))
        }
      }
      if (s.calendarColors && typeof s.calendarColors === 'object') {
        localStorage.setItem(STORAGE_KEYS.CALENDAR_COLORS, JSON.stringify(s.calendarColors))
      }
      if (s.theme === 'dark' || s.theme === 'light') {
        localStorage.setItem('ricordami_theme', s.theme)
        document.documentElement.classList.toggle('dark', s.theme === 'dark')
      }
      if (typeof s.geminiApiKey === 'string' && s.geminiApiKey.trim()) {
        localStorage.setItem('ricordami_gemini_api_key_v1', s.geminiApiKey.trim())
      }
      if (typeof s.maxDocNumber === 'number' && Number.isFinite(s.maxDocNumber) && s.maxDocNumber > 0) {
        const mergedMax = Math.max(this.getMaxKnownDocNumber(), Math.floor(s.maxDocNumber))
        localStorage.setItem(STORAGE_KEYS.MAX_DOC_NUMBER, String(mergedMax))
      }
      if (typeof s.updatedAt === 'number' && s.updatedAt > 0) {
        localStorage.setItem(STORAGE_KEYS.SETTINGS_UPDATED_AT, String(s.updatedAt))
      }
    } catch {}
  }

  public async saveGeminiApiKeySetting(key: string): Promise<void> {
    try {
      const clean = key.trim()
      if (clean) {
        localStorage.setItem('ricordami_gemini_api_key_v1', clean)
      } else {
        localStorage.removeItem('ricordami_gemini_api_key_v1')
      }
      localStorage.setItem(STORAGE_KEYS.SETTINGS_UPDATED_AT, String(Date.now()))
      await this.pushSettingsToDrive()
    } catch {}
  }

  public pushSettingsToDrive(): Promise<void> {
    if (!this.isConnected()) return Promise.resolve()
    this.saveSettingsMutex = this.saveSettingsMutex.then(async () => {
      try {
        const folderId = await this.resolveDriveFolderId()
        if (!folderId) return
        const snapshot = this.getLocalSettingsSnapshot()
        if (!snapshot.updatedAt) {
          snapshot.updatedAt = Date.now()
          localStorage.setItem(STORAGE_KEYS.SETTINGS_UPDATED_AT, String(snapshot.updatedAt))
        }
        await this.uploadOrUpdateJsonFile(
          folderId,
          '_settings.json',
          snapshot,
          'Preferenze unificate RicordaMi (calendari, colori, tema)'
        )
      } catch (e) {
        console.warn('[Google Drive Settings] Errore salvataggio _settings.json:', e)
      }
    })
    return this.saveSettingsMutex
  }

  public async syncSettingsWithDrive(): Promise<void> {
    if (!this.isConnected()) return
    try {
      const folderId = await this.resolveDriveFolderId()
      if (!folderId) return
      const q = `'${folderId}' in parents and name = '_settings.json' and trashed = false`
      const res = await this.fetchWithAuth(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&orderBy=modifiedTime%20desc&fields=files(id,name)&pageSize=5`,
        { cache: 'no-store' }
      )
      if (!res.ok) return
      const data = await res.json()
      const file = data.files?.[0]
      const local = this.getLocalSettingsSnapshot()

      if (!file?.id) {
        const cals = await this.listUserCalendars()
        if (Object.keys(local.calendarColors || {}).length === 0 && cals.length > 0) {
          await this.resetStandardCalendarColors(cals)
        } else {
          await this.pushSettingsToDrive()
        }
        return
      }

      const contentRes = await this.fetchWithAuth(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.id)}?alt=media`,
        { cache: 'no-store' }
      )
      if (!contentRes.ok) return
      const cloud = await contentRes.json()
      const cloudSchema = Number(cloud?.schemaVersion || 1)
      const cloudUpdatedAt = Number(cloud?.updatedAt || 0)
      const hasCloudColors =
        cloud?.calendarColors && Object.keys(cloud.calendarColors).length > 0

      // Se su Drive c'è ancora il vecchio schema v1 o mancano i colori standard, assegna e salva v2
      if (cloudSchema < 2 || !hasCloudColors) {
        const cals = await this.listUserCalendars()
        await this.resetStandardCalendarColors(cals)
        return
      }

      if (typeof cloud?.geminiApiKey === 'string' && cloud.geminiApiKey.trim() && !local.geminiApiKey) {
        localStorage.setItem('ricordami_gemini_api_key_v1', cloud.geminiApiKey.trim())
      }

      // maxDocNumber è monotono: conserva sempre il massimo tra cloud e locale
      const cloudMaxDoc =
        typeof cloud?.maxDocNumber === 'number' && Number.isFinite(cloud.maxDocNumber)
          ? Math.floor(cloud.maxDocNumber)
          : 0
      const localMaxDoc = this.getMaxKnownDocNumber()
      if (cloudMaxDoc > localMaxDoc) {
        localStorage.setItem(STORAGE_KEYS.MAX_DOC_NUMBER, String(cloudMaxDoc))
      }

      if (cloudUpdatedAt >= local.updatedAt) {
        this.applySettingsSnapshot(cloud)
      } else if (local.updatedAt > cloudUpdatedAt) {
        await this.pushSettingsToDrive()
      }
    } catch (e) {
      console.warn('[Google Drive Settings] Errore sync _settings.json:', e)
    }
  }

  // ==========================================
  // GOOGLE TASKS API v1 (per integrazione Gemini Account / Any.do)
  // ==========================================

  private toGoogleTaskDue(dueDate?: string): string | undefined {
    if (!dueDate) return undefined
    const clean = dueDate.split('T')[0]
    if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return undefined
    return `${clean}T00:00:00.000Z`
  }

  public async upsertGoogleTask(task: AppTaskItem): Promise<AppTaskItem> {
    if (!this.isConnected()) return task
    const listId = task.googleTaskListId || '@default'
    const payload: Record<string, any> = {
      title: task.title || 'Attività',
      notes: task.description || '',
      status: task.completed ? 'completed' : 'needsAction',
    }
    const dueIso = this.toGoogleTaskDue(task.dueDate)
    if (dueIso) payload.due = dueIso

    try {
      if (task.googleTaskId) {
        const res = await this.fetchWithAuth(
          `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(task.googleTaskId)}`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          }
        )
        if (res.status === 403) {
          this.lastTasksScopeMissing = true
          return task
        }
        if (res.ok) {
          this.lastTasksScopeMissing = false
          const updated = await res.json()
          return { ...task, googleTaskId: updated.id || task.googleTaskId, googleTaskListId: listId }
        }
      }

      const res = await this.fetchWithAuth(
        `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      )
      if (res.status === 403) {
        this.lastTasksScopeMissing = true
        return task
      }
      if (res.ok) {
        this.lastTasksScopeMissing = false
        const created = await res.json()
        return { ...task, googleTaskId: created.id, googleTaskListId: listId }
      }
    } catch (e) {
      console.warn('[Google Tasks] Errore upsertGoogleTask:', e)
    }
    return task
  }

  public async deleteGoogleTask(googleTaskId?: string, listId: string = '@default'): Promise<boolean> {
    if (!this.isConnected() || !googleTaskId) return true
    try {
      const res = await this.fetchWithAuth(
        `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(googleTaskId)}`,
        { method: 'DELETE' }
      )
      if (res.status === 403) {
        this.lastTasksScopeMissing = true
        return false
      }
      return res.ok || res.status === 404 || res.status === 410
    } catch (e) {
      console.warn('[Google Tasks] Errore deleteGoogleTask:', e)
      return false
    }
  }

  public async syncGoogleTasks(
    currentTasks: AppTaskItem[]
  ): Promise<{ upserts: AppTaskItem[]; removedIds: string[]; scopeMissing: boolean }> {
    if (!this.isConnected()) {
      return { upserts: [], removedIds: [], scopeMissing: false }
    }
    try {
      const remoteItems: any[] = []
      let pageToken = ''
      let completeFetch = true
      for (let page = 0; page < 10; page++) {
        const pageParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''
        const res = await this.fetchWithAuth(
          `https://tasks.googleapis.com/tasks/v1/lists/@default/tasks?showCompleted=true&showHidden=true&maxResults=100${pageParam}`,
          { cache: 'no-store' }
        )
        if (res.status === 403 || res.status === 401) {
          if (res.status === 403) this.lastTasksScopeMissing = true
          return { upserts: [], removedIds: [], scopeMissing: res.status === 403 }
        }
        if (!res.ok) {
          return { upserts: [], removedIds: [], scopeMissing: false }
        }
        const data = await res.json()
        if (Array.isArray(data?.items)) {
          remoteItems.push(...data.items)
        }
        pageToken = data?.nextPageToken || ''
        if (!pageToken) break
        if (page === 9) completeFetch = false
      }

      this.lastTasksScopeMissing = false
      const remoteById = new Map<string, any>()
      for (const item of remoteItems) {
        if (item?.id && item?.title && !item?.deleted) {
          remoteById.set(item.id, item)
        }
      }

      const upserts: AppTaskItem[] = []
      const removedIds: string[] = []
      const matchedRemoteIds = new Set<string>()

      // Deduplica eventuali task locali che condividono lo stesso googleTaskId
      // (es. race tra task_... creato da RicordaMi e gtask_... importato da Google Tasks).
      // Preferisce sempre l'ID originale non-gtask_ (preserva allegati/categorie/priorità),
      // poi il più recente.
      const dedupedTasks: AppTaskItem[] = []
      const seenByGoogleId = new Map<string, AppTaskItem>()
      for (const t of currentTasks) {
        if (!t.googleTaskId) {
          dedupedTasks.push(t)
          continue
        }
        const existing = seenByGoogleId.get(t.googleTaskId)
        if (!existing) {
          seenByGoogleId.set(t.googleTaskId, t)
          continue
        }
        const tIsImported = t.id.startsWith('gtask_')
        const exIsImported = existing.id.startsWith('gtask_')
        const keepT =
          exIsImported && !tIsImported
            ? true
            : !exIsImported && tIsImported
              ? false
              : parseTimestampMs(t.updatedAt || t.createdAt) >
                parseTimestampMs(existing.updatedAt || existing.createdAt)
        if (keepT) {
          removedIds.push(existing.id)
          seenByGoogleId.set(t.googleTaskId, t)
        } else {
          removedIds.push(t.id)
        }
      }
      for (const keeper of seenByGoogleId.values()) {
        dedupedTasks.push(keeper)
      }

      for (const t of dedupedTasks) {
        if (t.googleTaskId && remoteById.has(t.googleTaskId)) {
          const g = remoteById.get(t.googleTaskId)
          matchedRemoteIds.add(g.id)
          const gCompleted = g.status === 'completed'
          const gDue = typeof g.due === 'string' ? g.due.slice(0, 10) : undefined
          const gUpdatedMs = parseTimestampMs(g.updated)
          const tUpdatedMs = parseTimestampMs(t.updatedAt || t.createdAt)
          const differs =
            (g.title || '') !== (t.title || '') ||
            gCompleted !== Boolean(t.completed) ||
            (g.notes || '') !== (t.description || '') ||
            (gDue || '') !== (t.dueDate || '')

          if (differs && gUpdatedMs > tUpdatedMs) {
            upserts.push({
              ...t,
              title: g.title || t.title,
              description: g.notes ?? t.description,
              completed: gCompleted,
              completedAt: gCompleted
                ? t.completed
                  ? t.completedAt || t.updatedAt || g.completed || g.updated || new Date().toISOString()
                  : g.completed || g.updated || new Date().toISOString()
                : undefined,
              dueDate: gDue ?? t.dueDate,
              updatedAt: g.updated || new Date().toISOString(),
            })
          } else if (differs && tUpdatedMs > gUpdatedMs) {
            await this.upsertGoogleTask(t)
          }
        } else if (t.googleTaskId && completeFetch && t.id.startsWith('gtask_')) {
          // Attività originata da Google Tasks e rimossa lato Google
          removedIds.push(t.id)
        } else if (!t.googleTaskId) {
          // Cerca eventuale corrispondenza per titolo per evitare duplicati al primo collegamento
          const normTitle = (t.title || '').trim().toLowerCase()
          const matchByTitle = remoteItems.find(
            (g) =>
              !matchedRemoteIds.has(g.id) &&
              !g.deleted &&
              (g.title || '').trim().toLowerCase() === normTitle
          )
          if (matchByTitle) {
            matchedRemoteIds.add(matchByTitle.id)
            const gCompleted = matchByTitle.status === 'completed'
            const gDue = typeof matchByTitle.due === 'string' ? matchByTitle.due.slice(0, 10) : undefined
            const gUpdatedMs = parseTimestampMs(matchByTitle.updated)
            const tUpdatedMs = parseTimestampMs(t.updatedAt || t.createdAt)
            const linked: AppTaskItem = {
              ...t,
              googleTaskId: matchByTitle.id,
              googleTaskListId: '@default',
            }
            const differs =
              gCompleted !== Boolean(t.completed) ||
              (matchByTitle.notes || '') !== (t.description || '') ||
              (gDue || '') !== (t.dueDate || '')
            if (gUpdatedMs > tUpdatedMs && differs) {
              upserts.push({
                ...linked,
                description: matchByTitle.notes ?? t.description,
                completed: gCompleted,
                completedAt: gCompleted
                  ? t.completed
                    ? t.completedAt || t.updatedAt || matchByTitle.completed || matchByTitle.updated || new Date().toISOString()
                    : matchByTitle.completed || matchByTitle.updated || new Date().toISOString()
                  : undefined,
                dueDate: gDue ?? t.dueDate,
                updatedAt: matchByTitle.updated || new Date().toISOString(),
              })
            } else if (tUpdatedMs > gUpdatedMs && differs) {
              await this.upsertGoogleTask(linked)
              upserts.push(linked)
            } else {
              upserts.push(linked)
            }
          } else {
            const created = await this.upsertGoogleTask(t)
            if (created.googleTaskId) {
              upserts.push(created)
            }
          }
        }
      }

      // Importa nuovi task creati da Gemini / Google Tasks su smartphone o web
      for (const [gId, g] of remoteById.entries()) {
        if (matchedRemoteIds.has(gId)) continue
        const importedId = `gtask_${gId}`
        const gIsCompleted = g.status === 'completed'
        upserts.push({
          id: importedId,
          googleTaskId: gId,
          googleTaskListId: '@default',
          title: g.title,
          description: g.notes || undefined,
          completed: gIsCompleted,
          completedAt: gIsCompleted ? g.completed || g.updated || new Date().toISOString() : undefined,
          dueDate: typeof g.due === 'string' ? g.due.slice(0, 10) : undefined,
          priority: 'media',
          createdAt: g.updated || new Date().toISOString(),
          updatedAt: g.updated || new Date().toISOString(),
        })
      }

      return { upserts, removedIds, scopeMissing: false }
    } catch (e) {
      console.warn('[Google Tasks] Errore syncGoogleTasks:', e)
      return { upserts: [], removedIds: [], scopeMissing: false }
    }
  }
  /** Helper autenticato generico per moduli isolati (es. Spese) */
  public async driveFetch(url: string, init?: RequestInit): Promise<Response> {
    return this.fetchWithAuth(url, init)
  }

  /** Risolve o crea una sottocartella dedicata dentro AppRicordami su Google Drive */
  public async resolveAppSubfolderId(
    folderName: string,
    storageKey: string,
    description: string
  ): Promise<string> {
    return this.resolveSubfolderId(folderName, storageKey, description)
  }
}

export const googleClientSide = new GoogleClientSide()

