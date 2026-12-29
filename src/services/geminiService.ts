import type { AppCalendarEvent } from '../types/event.ts'
import type { AppTaskItem, TaskPriority } from '../types/task.ts'

import { generateImagePreviewBlob } from '../utils/file.ts'

const GEMINI_KEY_STORAGE = 'ricordami_gemini_api_key_v1'
let cachedModelsForKey: { key: string; models: string[] } | null = null

const FALLBACK_MODELS = [
  'gemini-2.5-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
  'gemini-1.5-flash',
  'gemini-1.5-pro',
]

const EXCLUDED_MODEL_KEYWORDS = [
  'embedding',
  'imagen',
  'veo',
  'tts',
  'audio',
  'live',
  'robotics',
  'computer-use',
  'dialog',
  'whisper',
]

async function resolveAvailableModels(apiKey: string): Promise<string[]> {
  if (cachedModelsForKey && cachedModelsForKey.key === apiKey && cachedModelsForKey.models.length > 0) {
    return cachedModelsForKey.models
  }
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
    )
    if (res.ok) {
      const data = await res.json()
      const items: any[] = Array.isArray(data?.models) ? data.models : []
      const supported = items
        .filter(
          (m) =>
            typeof m?.name === 'string' &&
            m.name.includes('gemini') &&
            Array.isArray(m.supportedGenerationMethods) &&
            m.supportedGenerationMethods.includes('generateContent') &&
            !EXCLUDED_MODEL_KEYWORDS.some((kw) => m.name.toLowerCase().includes(kw))
        )
        .map((m) => m.name.replace(/^models\//, ''))

      if (supported.length > 0) {
        const prioritized = [
          ...supported.filter((n) => n === 'gemini-2.5-flash'),
          ...supported.filter((n) => n.includes('2.5-flash') && !n.includes('preview') && !n.includes('image') && !n.includes('lite')),
          ...supported.filter((n) => n.includes('2.5-flash-lite') && !n.includes('preview')),
          ...supported.filter((n) => n === 'gemini-2.0-flash'),
          ...supported.filter((n) => n.includes('2.0-flash') && !n.includes('image') && !n.includes('lite')),
          ...supported.filter((n) => n.includes('flash') && !n.includes('image') && !n.includes('thinking')),
          ...supported.filter((n) => !n.includes('image')),
        ]
        const unique = Array.from(new Set(prioritized))
        if (unique.length > 0) {
          cachedModelsForKey = { key: apiKey, models: unique }
          return unique
        }
      }
    }
  } catch {}
  return FALLBACK_MODELS
}

function extractResponseText(data: any): string {
  const parts: any[] = Array.isArray(data?.candidates?.[0]?.content?.parts)
    ? data.candidates[0].content.parts
    : []
  const nonThought = parts.filter((p) => !p?.thought && typeof p?.text === 'string')
  if (nonThought.length > 0) {
    return nonThought.map((p) => p.text).join('\n').trim()
  }
  const anyText = parts.filter((p) => typeof p?.text === 'string')
  return anyText.map((p) => p.text).join('\n').trim()
}

function parseJsonSafe(rawText: string): any | null {
  if (!rawText) return null
  const stripped = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
  try {
    return JSON.parse(stripped)
  } catch {
    const match = stripped.match(/\{[\s\S]*\}/)
    if (match) {
      try {
        return JSON.parse(match[0])
      } catch {}
    }
  }
  return null
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const res = String(reader.result || '')
      const idx = res.indexOf(',')
      resolve(idx >= 0 ? res.slice(idx + 1) : res)
    }
    reader.onerror = () => reject(reader.error || new Error('Errore lettura file'))
    reader.readAsDataURL(blob)
  })
}

export interface GeminiAction {
  type: 'create_event' | 'create_task' | 'complete_task'
  title: string
  date?: string // YYYY-MM-DD
  startTime?: string // HH:mm
  endTime?: string // HH:mm
  priority?: TaskPriority
  description?: string
  category?: string
  taskId?: string
}

export interface GeminiAssistantResponse {
  reply: string
  actions: GeminiAction[]
}

export interface GeminiContextData {
  events: AppCalendarEvent[]
  tasks: AppTaskItem[]
  categories: string[]
  userName?: string
  calendarName?: string
}

export const geminiService = {
  getApiKey(): string {
    try {
      return (localStorage.getItem(GEMINI_KEY_STORAGE) || '').trim()
    } catch {
      return ''
    }
  },

  setApiKey(key: string): void {
    try {
      const clean = key.trim()
      if (clean) {
        localStorage.setItem(GEMINI_KEY_STORAGE, clean)
      } else {
        localStorage.removeItem(GEMINI_KEY_STORAGE)
      }
      cachedModelsForKey = null
    } catch {}
  },

  hasApiKey(): boolean {
    return this.getApiKey().length > 10
  },

  async askAssistant(
    userPrompt: string,
    context: GeminiContextData,
    history: Array<{ role: 'user' | 'assistant'; text: string }> = []
  ): Promise<GeminiAssistantResponse> {
    const apiKey = this.getApiKey()
    if (!apiKey) {
      throw new Error('Configura prima la tua Gemini API Key nelle impostazioni dell\'assistente.')
    }

    const now = new Date()
    const todayIso = now.toISOString().split('T')[0]
    const localTime = now.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
    const weekday = now.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

    const upcomingEvents = [...context.events]
      .filter((e) => {
        const d = (e.start || '').split('T')[0]
        return d >= todayIso
      })
      .sort((a, b) => (a.start || '').localeCompare(b.start || ''))
      .slice(0, 40)
      .map((e) => ({
        title: e.title,
        start: e.start,
        end: e.end,
        allDay: e.allDay,
        location: e.location,
        calendar: e.calendarName,
      }))

    const pendingTasks = context.tasks
      .filter((t) => !t.completed)
      .slice(0, 40)
      .map((t) => ({
        id: t.id,
        title: t.title,
        dueDate: t.dueDate,
        priority: t.priority,
        category: t.category,
      }))

    const systemInstruction = `Sei l'assistente AI Gemini integrato in RicordaMi (stile Any.do).
Oggi è ${weekday} (${todayIso}), ore ${localTime}.
Utente: ${context.userName || 'Utente'}. Calendario predefinito: ${context.calendarName || 'Principale'}.
Categorie disponibili: ${context.categories.join(', ') || 'Personale, Lavoro, Salute, Casa'}.

Eventi prossimi dell'utente (JSON):
${JSON.stringify(upcomingEvents)}

Attività/Task da fare dell'utente (JSON):
${JSON.stringify(pendingTasks)}

Rispondi SEMPRE in italiano, in modo chiaro, conciso e operativo.
Restituisci ESCLUSIVAMENTE un oggetto JSON valido con questa struttura:
{
  "reply": "risposta testuale naturale per l'utente",
  "actions": [
    {
      "type": "create_event" | "create_task" | "complete_task",
      "title": "titolo breve",
      "date": "YYYY-MM-DD",
      "startTime": "HH:mm",
      "endTime": "HH:mm",
      "priority": "bassa" | "media" | "alta" | "urgente",
      "description": "dettagli opzionali",
      "category": "una delle categorie se pertinente",
      "taskId": "id del task esistente solo per complete_task"
    }
  ]
}
Regole:
- Se l'utente chiede informazioni, riepiloghi o pianificazione senza chiedere di creare/completare nulla, lascia "actions": [].
- Se l'utente chiede di aggiungere un appuntamento con un orario, usa "create_event" (default durata 1 ora se non specificata).
- Se l'utente chiede un promemoria, attività o cosa da fare, usa "create_task".
- Se l'utente dice di aver finito/completato un task presente in lista, usa "complete_task" con il suo "taskId".`

    const contents = [
      ...history.slice(-6).map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.text }],
      })),
      {
        role: 'user',
        parts: [{ text: userPrompt }],
      },
    ]

    const models = await resolveAvailableModels(apiKey)
    let lastErr = 'Errore richiesta Gemini'

    for (const model of models) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents,
          generationConfig: {
            temperature: 0.3,
            responseMimeType: 'application/json',
          },
        }),
      })

      if (res.status === 404) {
        const errData = await res.json().catch(() => ({}))
        lastErr = errData?.error?.message || `Modello ${model} non disponibile`
        continue
      }

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        const msg = errData?.error?.message || `Errore Gemini (${res.status})`
        throw new Error(msg)
      }

      const data = await res.json()
      const rawText = extractResponseText(data)
      const parsed = parseJsonSafe(rawText)
      if (parsed && typeof parsed === 'object') {
        return {
          reply: typeof parsed.reply === 'string' ? parsed.reply : 'Fatto!',
          actions: Array.isArray(parsed.actions) ? parsed.actions : [],
        }
      }
      return {
        reply: rawText || 'Risposta ricevuta da Gemini.',
        actions: [],
      }
    }

    throw new Error(lastErr)
  },

  /**
   * Analizza un'immagine o un PDF con Gemini multimodale (OCR intelligente)
   * ed estrae titolo, data documento, eventuale scadenza, tipologia e nota sintetica.
   */
  async analyzeDocument(
    file: File,
    availableDocTypes: string[] = []
  ): Promise<{
    title?: string
    date?: string
    expiryDate?: string
    docType?: string
    note?: string
    modelUsed?: string
  }> {
    const apiKey = this.getApiKey()
    if (!apiKey) {
      throw new Error('Configura prima la tua Gemini API Key nell\'assistente Gemini AI.')
    }

    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')

    let payloadBlob: Blob = file
    const lowerName = file.name.toLowerCase()
    let mime = isPdf
      ? 'application/pdf'
      : file.type ||
        (lowerName.endsWith('.png')
          ? 'image/png'
          : lowerName.endsWith('.webp')
            ? 'image/webp'
            : 'image/jpeg')

    // Per le immagini (soprattutto foto da fotocamera mobile da 4-12 MB),
    // ridimensioniamo a max 1600px JPEG q=0.82 (~200-400 KB) per lettura OCR rapida e affidabile.
    // L'originale ad alta definizione resta intatto su Google Drive.
    if (!isPdf) {
      const resized = await generateImagePreviewBlob(file, 1600, 0.82)
      if (resized) {
        payloadBlob = resized
        mime = 'image/jpeg'
      } else if (!mime.startsWith('image/')) {
        mime = 'image/jpeg'
      }
    }

    const base64 = await blobToBase64(payloadBlob)

    const typesList =
      availableDocTypes.length > 0
        ? availableDocTypes.join(', ')
        : "Contratto, Bolletta / Utenza, Fattura / Ricevuta, Garanzia, Assicurazione, Casa / Immobile, Auto / Moto, Salute / Referto, Fiscale / Tasse, Documento d'identità, Altro"

    const prompt = [
      'Sei un assistente OCR italiano per archiviazione documenti personali e di casa.',
      'Analizza attentamente questo documento e rispondi SOLO con un oggetto JSON valido (senza markdown) con queste chiavi opzionali:',
      '- "title": titolo breve e chiaro in italiano (max 60 caratteri, es. "Bolletta Luce Enel Dicembre 2026")',
      '- "date": data di emissione del documento in formato YYYY-MM-DD (se visibile)',
      '- "expiryDate": eventuale data di scadenza / pagamento / fine garanzia / rinnovo in formato YYYY-MM-DD (se visibile)',
      `- "docType": scegli la tipologia esatta più vicina tra [${typesList}]`,
      '- "note": nota sintetica con importo totale, fornitore, numero polizza/contratto o punti chiave utili (max 160 caratteri)',
    ].join('\n')

    const models = await resolveAvailableModels(apiKey)
    let lastErr = 'Nessun modello Gemini disponibile per OCR.'

    for (const model of models) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`
      let res: Response
      try {
        res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  { text: prompt },
                  { inlineData: { mimeType: mime, data: base64 } },
                ],
              },
            ],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.1,
            },
          }),
        })
      } catch (netErr: any) {
        lastErr = netErr?.message || `Errore di rete verso ${model}`
        console.warn('[Gemini OCR] Errore di rete:', model, netErr)
        continue
      }

      if (
        res.status === 404 ||
        res.status === 400 ||
        res.status === 429 ||
        res.status === 500 ||
        res.status === 502 ||
        res.status === 503 ||
        res.status === 504
      ) {
        const errData = await res.json().catch(() => ({}))
        const msg = errData?.error?.message || `Modello ${model} non disponibile (${res.status})`
        lastErr = `${model}: ${msg}`
        console.warn('[Gemini OCR] Fallback modello:', lastErr)
        // Se la chiave API è invalida, fermati subito con un messaggio chiaro
        if (msg.toLowerCase().includes('api key')) {
          throw new Error('Gemini API Key non valida. Verifica la chiave nell\'assistente Gemini AI.')
        }
        continue
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData?.error?.message || `Errore Gemini OCR (${res.status})`)
      }

      const data = await res.json()
      const blockReason = data?.promptFeedback?.blockReason
      if (blockReason) {
        lastErr = `Contenuto bloccato da ${model} (${blockReason}).`
        continue
      }
      const rawText = extractResponseText(data)
      const parsed = parseJsonSafe(rawText)
      if (!parsed || typeof parsed !== 'object') {
        console.warn('[Gemini OCR] Risposta non JSON da', model, rawText.slice(0, 200))
        lastErr = `Risposta non valida dal modello ${model}.`
        continue
      }

      const isDate = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.trim())
      const matchedType =
        typeof parsed.docType === 'string' && parsed.docType.trim()
          ? availableDocTypes.find((t) => t.toLowerCase() === parsed.docType.trim().toLowerCase()) ||
            parsed.docType.trim()
          : undefined

      return {
        title: typeof parsed.title === 'string' ? parsed.title.trim() : undefined,
        date: isDate(parsed.date) ? parsed.date.trim() : undefined,
        expiryDate: isDate(parsed.expiryDate) ? parsed.expiryDate.trim() : undefined,
        docType: matchedType,
        note: typeof parsed.note === 'string' ? parsed.note.trim() : undefined,
        modelUsed: model,
      }
    }

    throw new Error(lastErr)
  },
}
