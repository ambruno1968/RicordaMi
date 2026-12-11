import React, { useState, useRef, useEffect } from 'react'
import {
  X,
  Sparkles,
  Send,
  KeyRound,
  CalendarPlus,
  CheckSquare,
  CheckCircle2,
  Mic,
  MicOff,
  Loader2,
  ExternalLink,
  RefreshCw,
} from 'lucide-react'
import { geminiService, type GeminiAction } from '../services/geminiService.ts'
import { googleClientSide } from '../services/googleClientSide.ts'
import type { AppCalendarEvent } from '../types/event.ts'
import type { AppTaskItem } from '../types/task.ts'

interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  actions?: GeminiAction[]
  appliedIndices?: number[]
}

interface GeminiAssistantModalProps {
  isOpen: boolean
  onClose: () => void
  events: AppCalendarEvent[]
  tasks: AppTaskItem[]
  categories: string[]
  userName?: string
  calendarName?: string
  isGoogleConnected: boolean
  onCreateEvent: (action: GeminiAction) => Promise<void>
  onCreateTask: (action: GeminiAction) => Promise<void>
  onCompleteTask: (action: GeminiAction) => Promise<void>
  onAuthorizeGoogleTasks: () => Promise<void>
}

const QUICK_PROMPTS = [
  'Cosa ho in agenda oggi?',
  'Pianifica e riassumi la mia settimana',
  'Aggiungi appuntamento domani alle 10:00',
  'Crea attività urgente per oggi',
]

export const GeminiAssistantModal: React.FC<GeminiAssistantModalProps> = ({
  isOpen,
  onClose,
  events,
  tasks,
  categories,
  userName,
  calendarName,
  isGoogleConnected,
  onCreateEvent,
  onCreateTask,
  onCompleteTask,
  onAuthorizeGoogleTasks,
}) => {
  const [apiKeyInput, setApiKeyInput] = useState(() => geminiService.getApiKey())
  const [showKeyConfig, setShowKeyConfig] = useState(() => !geminiService.hasApiKey())
  const [prompt, setPrompt] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Ciao, sono il tuo assistente Gemini.',
    },
  ])

  const bottomRef = useRef<HTMLDivElement>(null)
  const recognitionRef = useRef<any>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isLoading])

  useEffect(() => {
    if (!isOpen) return
    const current = geminiService.getApiKey()
    setApiKeyInput(current)
    setShowKeyConfig(!current)
    if (isGoogleConnected) {
      googleClientSide
        .syncSettingsWithDrive()
        .then(() => {
          const synced = geminiService.getApiKey()
          if (synced) {
            setApiKeyInput(synced)
            setShowKeyConfig(false)
          }
        })
        .catch(() => {})
    }
  }, [isOpen, isGoogleConnected])

  if (!isOpen) return null

  const todayStr = new Date().toISOString().split('T')[0]
  const todayEventsCount = events.filter((e) => (e.start || '').startsWith(todayStr)).length
  const todayTasksCount = tasks.filter(
    (t) => !t.completed && (!t.dueDate || t.dueDate <= todayStr)
  ).length

  async function handleSaveKey(e: React.FormEvent) {
    e.preventDefault()
    geminiService.setApiKey(apiKeyInput)
    setShowKeyConfig(false)
    setErrorMsg(null)
    await googleClientSide.saveGeminiApiKeySetting(apiKeyInput)
  }

  async function sendPrompt(textToSend?: string) {
    const clean = (textToSend ?? prompt).trim()
    if (!clean || isLoading) return

    if (!geminiService.hasApiKey()) {
      setShowKeyConfig(true)
      setErrorMsg('Inserisci prima la tua Gemini API Key per usare l\'assistente.')
      return
    }

    setErrorMsg(null)
    if (!textToSend) setPrompt('')

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: clean,
    }
    const historySnapshot = messages
      .filter((m) => m.id !== 'welcome')
      .map((m) => ({ role: m.role, text: m.text }))

    setMessages((prev) => [...prev, userMsg])
    setIsLoading(true)

    try {
      const result = await geminiService.askAssistant(
        clean,
        { events, tasks, categories, userName, calendarName },
        historySnapshot
      )
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: result.reply,
          actions: result.actions,
          appliedIndices: [],
        },
      ])
    } catch (err: any) {
      setErrorMsg(err?.message || 'Errore nella comunicazione con Gemini.')
    } finally {
      setIsLoading(false)
    }
  }

  async function applyAction(msgId: string, idx: number, action: GeminiAction) {
    try {
      if (action.type === 'create_event') {
        await onCreateEvent(action)
      } else if (action.type === 'create_task') {
        await onCreateTask(action)
      } else if (action.type === 'complete_task') {
        await onCompleteTask(action)
      }
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msgId
            ? { ...m, appliedIndices: [...(m.appliedIndices || []), idx] }
            : m
        )
      )
    } catch (err: any) {
      setErrorMsg(err?.message || 'Impossibile applicare azione.')
    }
  }

  function toggleVoice() {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SpeechRecognition) {
      setErrorMsg('Riconoscimento vocale non supportato in questo browser.')
      return
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop()
      setIsListening(false)
      return
    }

    const rec = new SpeechRecognition()
    rec.lang = 'it-IT'
    rec.interimResults = false
    rec.maxAlternatives = 1
    rec.onresult = (event: any) => {
      const transcript = event?.results?.[0]?.[0]?.transcript || ''
      if (transcript) {
        setPrompt((prev) => (prev ? `${prev} ${transcript}` : transcript))
      }
      setIsListening(false)
    }
    rec.onerror = () => setIsListening(false)
    rec.onend = () => setIsListening(false)
    recognitionRef.current = rec
    setIsListening(true)
    rec.start()
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-2xl bg-[#fbfcfe] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-indigo-50 via-sky-50 to-violet-50 dark:from-indigo-950/60 dark:via-slate-900 dark:to-violet-950/50 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
                Gemini AI • Assistente Agenda
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 truncate">
                Stile Any.do • Oggi: {todayEventsCount} eventi, {todayTasksCount} task da fare
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowKeyConfig((v) => !v)}
              className={`p-2 rounded-xl border text-xs font-bold transition cursor-pointer flex items-center gap-1 ${
                geminiService.hasApiKey()
                  ? 'bg-white/80 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  : 'bg-amber-100 border-amber-300 text-amber-900'
              }`}
              title="Configura Gemini API Key"
            >
              <KeyRound className="w-4 h-4" />
              <span className="hidden sm:inline">API Key</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 cursor-pointer"
              aria-label="Chiudi"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Google Account Gemini Sync Strip */}
        <div className="px-5 py-2 bg-sky-50/70 dark:bg-sky-950/30 border-b border-sky-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-sky-900 dark:text-sky-200 font-medium">
            {isGoogleConnected
              ? 'Collegato a Google Calendar & Google Tasks (condiviso con Gemini del tuo account Google)'
              : 'Collega il tuo account Google per sincronizzare eventi e task anche con Gemini su smartphone.'}
          </span>
          {isGoogleConnected && googleClientSide.lastTasksScopeMissing && (
            <button
              type="button"
              onClick={onAuthorizeGoogleTasks}
              className="px-2.5 py-1 rounded-lg bg-amber-200/80 hover:bg-amber-300/80 text-amber-950 font-bold cursor-pointer flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Autorizza Google Tasks</span>
            </button>
          )}
        </div>

        {/* Collapsible API Key Config */}
        {showKeyConfig && (
          <form
            onSubmit={handleSaveKey}
            className="px-5 py-3 bg-indigo-50/60 dark:bg-indigo-950/30 border-b border-indigo-100 dark:border-slate-800 space-y-2"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-extrabold text-indigo-950 dark:text-indigo-200">
                Gemini API Key (sincronizzata sul tuo Google Drive privato per tutti i dispositivi)
              </label>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
              >
                <span>Ottieni chiave gratuita su Google AI Studio</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <div className="flex gap-2">
              <input
                type="password"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                placeholder="AIza..."
                className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-indigo-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-400"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold cursor-pointer"
              >
                Salva Key
              </button>
            </div>
          </form>
        )}

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-indigo-600 text-white font-medium rounded-br-sm'
                    : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-bl-sm shadow-2xs'
                }`}
              >
                {m.text}
              </div>

              {m.actions && m.actions.length > 0 && (
                <div className="mt-2 w-full max-w-[88%] space-y-2">
                  {m.actions.map((act, idx) => {
                    const isApplied = (m.appliedIndices || []).includes(idx)
                    return (
                      <div
                        key={idx}
                        className="p-3 rounded-2xl bg-gradient-to-r from-emerald-50 to-sky-50 dark:from-slate-800 dark:to-slate-800 border border-emerald-200 dark:border-slate-700 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          {act.type === 'create_event' ? (
                            <CalendarPlus className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                          ) : (
                            <CheckSquare className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold uppercase text-slate-500 dark:text-slate-400">
                              {act.type === 'create_event'
                                ? 'Nuovo Evento Calendario'
                                : act.type === 'complete_task'
                                ? 'Completa Attività'
                                : 'Nuova Attività / Task'}
                            </div>
                            <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                              {act.title}
                            </div>
                            <div className="text-xs text-slate-600 dark:text-slate-300">
                              {act.date ? `Data: ${act.date}` : ''}
                              {act.startTime ? ` • ${act.startTime}${act.endTime ? `-${act.endTime}` : ''}` : ''}
                              {act.priority ? ` • Priorità: ${act.priority}` : ''}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={isApplied}
                          onClick={() => applyAction(m.id, idx, act)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-extrabold shrink-0 transition cursor-pointer flex items-center gap-1 ${
                            isApplied
                              ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 cursor-default'
                              : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs'
                          }`}
                        >
                          {isApplied ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Applicato</span>
                            </>
                          ) : (
                            <span>Conferma</span>
                          )}
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          ))}

          {isLoading && (
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
              <span>Gemini sta analizzando agenda e attività...</span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 font-medium">
              {errorMsg}
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Quick Prompts (Any.do style) */}
        <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto bg-slate-50/70 dark:bg-slate-900/60">
          {QUICK_PROMPTS.map((qp) => (
            <button
              key={qp}
              type="button"
              onClick={() => sendPrompt(qp)}
              className="px-3 py-1.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-indigo-300 text-xs font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap cursor-pointer transition"
            >
              {qp}
            </button>
          ))}
        </div>

        {/* Input Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            sendPrompt()
          }}
          className="p-3 sm:p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
        >
          <button
            type="button"
            onClick={toggleVoice}
            className={`p-2.5 rounded-2xl border transition cursor-pointer shrink-0 ${
              isListening
                ? 'bg-rose-100 border-rose-300 text-rose-700 animate-pulse'
                : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
            title="Parla con Gemini"
          >
            {isListening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Scrivi o detta a Gemini (es. 'Riunione domani alle 15' o 'Cosa ho oggi?')..."
            className="flex-1 px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-indigo-400 focus:bg-white dark:focus:bg-slate-900 text-sm text-slate-900 dark:text-white outline-none transition"
          />
          <button
            type="submit"
            disabled={!prompt.trim() || isLoading}
            className="p-2.5 px-4 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-bold text-sm flex items-center gap-1.5 cursor-pointer transition shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Invia</span>
          </button>
        </form>
      </div>
    </div>
  )
}
