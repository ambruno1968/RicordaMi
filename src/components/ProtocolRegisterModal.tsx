import React, { useMemo, useState } from 'react'
import { X, Printer, Download, ArrowUpDown, Archive, Monitor, FileText } from 'lucide-react'
import type { UploadedAttachment } from '../types/attachment.ts'
import { formatDocId, getExpiryStatus } from '../types/attachment.ts'
import { formatDateSafe } from '../utils/date.ts'

interface ProtocolRegisterModalProps {
  isOpen: boolean
  attachments: UploadedAttachment[]
  onClose: () => void
  onSelectDocument?: (att: UploadedAttachment) => void
}

type SortKey = 'docNumber' | 'date' | 'expiryDate' | 'title'

export const ProtocolRegisterModal: React.FC<ProtocolRegisterModalProps> = ({
  isOpen,
  attachments,
  onClose,
  onSelectDocument,
}) => {
  const [sortKey, setSortKey] = useState<SortKey>('docNumber')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [formatFilter, setFormatFilter] = useState<'all' | 'cartaceo' | 'digitale'>('all')

  const rows = useMemo(() => {
    const filtered = attachments.filter((a) => {
      if (formatFilter === 'all') return true
      return (a.storageFormat || 'digitale') === formatFilter
    })
    return [...filtered].sort((a, b) => {
      let cmp = 0
      if (sortKey === 'docNumber') {
        cmp = (a.docNumber || 0) - (b.docNumber || 0)
      } else if (sortKey === 'date') {
        cmp = (a.date || a.createdTime || '').localeCompare(b.date || b.createdTime || '')
      } else if (sortKey === 'expiryDate') {
        cmp = (a.expiryDate || '9999-99-99').localeCompare(b.expiryDate || '9999-99-99')
      } else {
        cmp = (a.title || a.name).localeCompare(b.title || b.name, 'it')
      }
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [attachments, sortKey, sortDir, formatFilter])

  if (!isOpen) return null

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir(key === 'title' ? 'asc' : 'desc')
    }
  }

  function handleExportCsv() {
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`
    const header = ['Protocollo', 'Titolo', 'Tipologia', 'Formato', 'Data', 'Scadenza', 'Nota / Ubicazione']
    const lines = rows.map((att) => [
      esc(formatDocId(att.docNumber, att.date || att.createdTime)),
      esc(att.title || att.name),
      esc(att.docType || ''),
      esc(att.storageFormat === 'cartaceo' ? 'Cartaceo' : 'Digitale'),
      esc(formatDateSafe(att.date || att.createdTime)),
      esc(att.expiryDate ? formatDateSafe(att.expiryDate) : ''),
      esc((att.note || '').replace(/\r?\n/g, ' ')),
    ].join(';'))
    const csv = '\uFEFF' + [header.join(';'), ...lines].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `Registro_Protocollo_AppRicordami_${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  function handlePrint() {
    const rowsHtml = rows
      .map((att) => {
        const proto = formatDocId(att.docNumber, att.date || att.createdTime)
        const fmt = att.storageFormat === 'cartaceo' ? 'Cartaceo' : 'Digitale'
        const exp = att.expiryDate ? formatDateSafe(att.expiryDate) : '—'
        const note = (att.note || '—').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        const title = (att.title || att.name).replace(/</g, '&lt;').replace(/>/g, '&gt;')
        return `<tr>
          <td style="font-family:monospace;font-weight:bold;white-space:nowrap">${proto}</td>
          <td>${title}</td>
          <td>${att.docType || '—'}</td>
          <td>${fmt}</td>
          <td style="white-space:nowrap">${formatDateSafe(att.date || att.createdTime)}</td>
          <td style="white-space:nowrap">${exp}</td>
          <td>${note}</td>
        </tr>`
      })
      .join('')
    const win = window.open('', '_blank', 'width=1024,height=720')
    if (!win) return
    win.document.write(`<!doctype html><html lang="it"><head><meta charset="utf-8" />
      <title>Registro Protocollo — RicordaMi</title>
      <style>
        body { font-family: system-ui, -apple-system, sans-serif; padding: 24px; color: #0f172a; }
        h1 { margin: 0 0 4px; font-size: 20px; }
        p { margin: 0 0 16px; color: #475569; font-size: 12px; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
        th { background: #f1f5f9; font-weight: 700; }
        tr:nth-child(even) { background: #f8fafc; }
        @media print { body { padding: 0; } }
      </style></head><body>
      <h1>Registro Protocollo Documenti — RicordaMi</h1>
      <p>Generato il ${new Date().toLocaleDateString('it-IT')} • Totale: ${rows.length} documenti (${formatFilter === 'all' ? 'Tutti i formati' : formatFilter})</p>
      <table>
        <thead><tr><th>ID</th><th>Titolo</th><th>Tipologia</th><th>Formato</th><th>Data</th><th>Scadenza</th><th>Nota / Ubicazione</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <script>window.onload = () => { window.print(); }</script>
      </body></html>`)
    win.document.close()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150 safe-top safe-bottom"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-5xl max-h-[90dvh] bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-r from-[#f3edfe] via-white to-[#e7f3fe] dark:from-slate-800 dark:to-slate-900 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-violet-600 text-white shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
                Registro Protocollo ({rows.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Elenco ordinabile e stampabile dei documenti protocollati
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 text-xs font-bold transition cursor-pointer"
              title="Esporta CSV (apribile in Excel / Google Fogli)"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold transition cursor-pointer shadow-2xs"
              title="Stampa o salva come PDF"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Stampa</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Barra filtri formato (visibile anche su cellulare) */}
        <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1 bg-slate-200/70 dark:bg-slate-800 p-0.5 rounded-xl">
            {(['all', 'cartaceo', 'digitale'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFormatFilter(f)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  formatFilter === f
                    ? 'bg-violet-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-700'
                }`}
              >
                {f === 'all' ? 'Tutti' : f === 'cartaceo' ? 'Cartacei' : 'Digitali'}
              </button>
            ))}
          </div>
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            {rows.length} doc.
          </span>
        </div>

        {/* Elenco compatto su cellulare */}
        <div className="flex-1 overflow-auto sm:hidden divide-y divide-slate-100 dark:divide-slate-800">
          {rows.length === 0 ? (
            <p className="px-4 py-10 text-center text-xs text-slate-400">
              Nessun documento da mostrare.
            </p>
          ) : (
            rows.map((att) => {
              const expStatus = getExpiryStatus(att.expiryDate, att.expiryPaid)
              const isPaper = att.storageFormat === 'cartaceo'
              return (
                <button
                  key={att.id}
                  type="button"
                  onClick={() => {
                    if (onSelectDocument) {
                      onClose()
                      onSelectDocument(att)
                    }
                  }}
                  className="w-full text-left px-4 py-3 hover:bg-purple-50/60 dark:hover:bg-slate-800/60 transition space-y-1 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-extrabold text-violet-700 dark:text-violet-300">
                      {formatDocId(att.docNumber, att.date || att.createdTime) || '—'}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                        isPaper
                          ? 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700'
                          : 'bg-sky-50 text-sky-900 border-sky-200 dark:bg-sky-950/60 dark:text-sky-200 dark:border-sky-800'
                      }`}
                    >
                      {isPaper ? 'Cartaceo' : 'Digitale'}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {att.title || att.name}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {att.docType && <span className="font-semibold text-purple-700 dark:text-purple-300">{att.docType}</span>}
                    <span>{formatDateSafe(att.date || att.createdTime)}</span>
                    {att.expiryDate && (
                      <span
                        className={`font-bold ${
                          att.expiryPaid
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : expStatus?.state === 'expired'
                              ? 'text-rose-600 dark:text-rose-300'
                              : expStatus?.state === 'soon'
                                ? 'text-amber-600 dark:text-amber-300'
                                : ''
                        }`}
                      >
                        {att.expiryPaid ? 'Pagato ' : 'Scad. '}
                        {formatDateSafe(att.expiryDate)}
                      </span>
                    )}
                  </div>
                </button>
              )
            })
          )}
        </div>

        {/* Table desktop/tablet */}
        <div className="hidden sm:block flex-1 overflow-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700 z-10">
              <tr>
                <th className="px-3 py-2.5 whitespace-nowrap">
                  <button type="button" onClick={() => toggleSort('docNumber')} className="inline-flex items-center gap-1 font-extrabold cursor-pointer">
                    <span>ID</span>
                    <ArrowUpDown className="w-3 h-3 opacity-60" />
                  </button>
                </th>
                <th className="px-3 py-2.5">
                  <button type="button" onClick={() => toggleSort('title')} className="inline-flex items-center gap-1 font-extrabold cursor-pointer">
                    <span>Titolo</span>
                    <ArrowUpDown className="w-3 h-3 opacity-60" />
                  </button>
                </th>
                <th className="px-3 py-2.5 hidden md:table-cell font-extrabold">Tipologia</th>
                <th className="px-3 py-2.5 hidden sm:table-cell font-extrabold">Formato</th>
                <th className="px-3 py-2.5 whitespace-nowrap">
                  <button type="button" onClick={() => toggleSort('date')} className="inline-flex items-center gap-1 font-extrabold cursor-pointer">
                    <span>Data</span>
                    <ArrowUpDown className="w-3 h-3 opacity-60" />
                  </button>
                </th>
                <th className="px-3 py-2.5 whitespace-nowrap">
                  <button type="button" onClick={() => toggleSort('expiryDate')} className="inline-flex items-center gap-1 font-extrabold cursor-pointer">
                    <span>Scadenza</span>
                    <ArrowUpDown className="w-3 h-3 opacity-60" />
                  </button>
                </th>
                <th className="px-3 py-2.5 hidden lg:table-cell font-extrabold">Nota / Ubicazione</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                    Nessun documento da mostrare.
                  </td>
                </tr>
              ) : (
                rows.map((att) => {
                  const expStatus = getExpiryStatus(att.expiryDate, att.expiryPaid)
                  const isPaper = att.storageFormat === 'cartaceo'
                  return (
                    <tr
                      key={att.id}
                      onClick={() => {
                        if (onSelectDocument) {
                          onClose()
                          onSelectDocument(att)
                        }
                      }}
                      className="hover:bg-purple-50/60 dark:hover:bg-slate-800/60 transition cursor-pointer"
                    >
                      <td className="px-3 py-2 font-mono font-extrabold text-violet-700 dark:text-violet-300 whitespace-nowrap">
                        {formatDocId(att.docNumber, att.date || att.createdTime) || '—'}
                      </td>
                      <td className="px-3 py-2 font-bold text-slate-900 dark:text-white max-w-[220px] truncate">
                        {att.title || att.name}
                      </td>
                      <td className="px-3 py-2 hidden md:table-cell text-slate-600 dark:text-slate-300">
                        {att.docType || '—'}
                      </td>
                      <td className="px-3 py-2 hidden sm:table-cell">
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-bold px-1.5 py-0.5 rounded border ${
                            isPaper
                              ? 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700'
                              : 'bg-sky-50 text-sky-900 border-sky-200 dark:bg-sky-950/60 dark:text-sky-200 dark:border-sky-800'
                          }`}
                        >
                          {isPaper ? <Archive className="w-3 h-3" /> : <Monitor className="w-3 h-3" />}
                          <span>{isPaper ? 'Cartaceo' : 'Digitale'}</span>
                        </span>
                      </td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-300 whitespace-nowrap tabular-nums">
                        {formatDateSafe(att.date || att.createdTime)}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap tabular-nums">
                        {att.expiryDate ? (
                          <span
                            className={`inline-block text-[11px] font-bold px-1.5 py-0.5 rounded border ${
                              att.expiryPaid
                                ? 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800'
                                : expStatus?.state === 'expired'
                                  ? 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800'
                                  : expStatus?.state === 'soon'
                                    ? 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700'
                                    : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                            }`}
                          >
                            {att.expiryPaid ? 'Pagato' : formatDateSafe(att.expiryDate)}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2 hidden lg:table-cell text-slate-500 dark:text-slate-400 max-w-[240px] truncate">
                        {att.note || '—'}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
