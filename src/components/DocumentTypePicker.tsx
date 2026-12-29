import React, { useState, useEffect } from 'react'
import { Plus, Settings2, Check, X, Trash2, Pencil, RotateCcw } from 'lucide-react'
import { documentTypeService } from '../services/documentTypeService.ts'

interface DocumentTypePickerProps {
  value: string
  onChange: (value: string) => void
  label?: string
}

export const DocumentTypePicker: React.FC<DocumentTypePickerProps> = ({
  value,
  onChange,
  label = 'Tipologia di documento',
}) => {
  const [types, setTypes] = useState<string[]>(() => documentTypeService.getTypes())
  const [isAdding, setIsAdding] = useState(false)
  const [isManaging, setIsManaging] = useState(false)
  const [newType, setNewType] = useState('')
  const [editingType, setEditingType] = useState<string | null>(null)
  const [editingValue, setEditingValue] = useState('')

  useEffect(() => {
    return documentTypeService.subscribe(setTypes)
  }, [])

  function handleAdd() {
    const clean = newType.trim()
    if (!clean) return
    const saved = documentTypeService.addType(clean)
    onChange(saved)
    setNewType('')
    setIsAdding(false)
  }

  function handleSaveRename(oldLabel: string) {
    const clean = editingValue.trim()
    if (!clean) return
    const updated = documentTypeService.updateType(oldLabel, clean)
    if (updated && value.toLowerCase() === oldLabel.toLowerCase()) {
      onChange(updated)
    }
    setEditingType(null)
    setEditingValue('')
  }

  function handleDelete(t: string) {
    if (!confirm(`Vuoi rimuovere la tipologia "${t}" dall'elenco?`)) return
    documentTypeService.deleteType(t)
    if (value.toLowerCase() === t.toLowerCase()) {
      onChange('')
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
          {label}
        </label>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setIsAdding((v) => !v)
              setIsManaging(false)
            }}
            className="inline-flex items-center gap-1 text-xs font-bold text-violet-700 dark:text-violet-300 hover:underline cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Aggiungi</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsManaging((v) => !v)
              setIsAdding(false)
            }}
            className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span>{isManaging ? 'Chiudi' : 'Gestisci'}</span>
          </button>
        </div>
      </div>

      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-violet-400 cursor-pointer"
      >
        <option value="">— Seleziona tipologia (facoltativa) —</option>
        {value && !types.some((t) => t.toLowerCase() === value.toLowerCase()) && (
          <option value={value}>{value}</option>
        )}
        {types.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>

      {isAdding && (
        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-violet-50/80 dark:bg-slate-800/80 border border-violet-200 dark:border-violet-800/60">
          <input
            type="text"
            value={newType}
            onChange={(e) => setNewType(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                handleAdd()
              }
            }}
            placeholder="Nuova tipologia (es. Atto notarile, Condominio...)"
            autoFocus
            className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-violet-400"
          />
          <button
            type="button"
            onClick={handleAdd}
            disabled={!newType.trim()}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Salva</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsAdding(false)
              setNewType('')
            }}
            className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {isManaging && (
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Elenco tipologie ({types.length})
            </span>
            <button
              type="button"
              onClick={() => {
                if (confirm('Vuoi ripristinare le tipologie essenziali predefinite?')) {
                  documentTypeService.resetToDefaults()
                }
              }}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-violet-600 dark:text-slate-400 dark:hover:text-violet-300 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Ripristina</span>
            </button>
          </div>
          <div className="max-h-40 overflow-y-auto space-y-1 pr-1">
            {types.map((t) => (
              <div
                key={t}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80"
              >
                {editingType === t ? (
                  <>
                    <input
                      type="text"
                      value={editingValue}
                      onChange={(e) => setEditingValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          handleSaveRename(t)
                        }
                      }}
                      autoFocus
                      className="flex-1 min-w-0 px-2 py-0.5 rounded bg-slate-50 dark:bg-slate-800 border border-violet-300 dark:border-violet-600 text-xs font-semibold text-slate-900 dark:text-white outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveRename(t)}
                      className="p-1 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded cursor-pointer"
                      title="Salva nome"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingType(null)}
                      className="p-1 text-slate-400 hover:text-slate-600 rounded cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </>
                ) : (
                  <>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {t}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingType(t)
                          setEditingValue(t)
                        }}
                        className="p-1 text-slate-400 hover:text-violet-600 hover:bg-violet-50 dark:hover:bg-slate-800 rounded cursor-pointer"
                        title="Rinomina"
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(t)}
                        className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded cursor-pointer"
                        title="Elimina"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
