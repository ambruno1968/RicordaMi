import writeXlsxFile, { type Row, type Sheet, type FileContent } from 'write-excel-file/browser'
import {
  FREQUENCY_MONTHS_MAP,
  type OccasionalEntry,
  type RecurringItem,
  type SpeseSettings,
} from './types.ts'
import {
  entryHasUtilityCategory,
  getCategoryGroupLabel,
  getCategoryMeta,
  getEntryCategoryGroupKey,
} from './categories.ts'
import {
  computeCategoryBreakdown,
  computeSummary,
  getAnnualEquivalent,
  getMonthlyEquivalent,
  isRecurringExpired,
  isRecurringNotStarted,
  todayIsoDate,
} from './calculations.ts'

const CURRENCY_FORMAT = '#,##0.00 "€"'
const HEADER_BG = '#0891b2'
const HEADER_TEXT = '#ffffff'
const SECTION_BG = '#ecfeff'
const SECTION_TEXT = '#164e63'
const TOTAL_BG = '#f1f5f9'

function headerCell(value: string) {
  return {
    type: String as StringConstructor,
    value,
    fontWeight: 'bold' as const,
    backgroundColor: HEADER_BG,
    textColor: HEADER_TEXT,
    align: 'left' as const,
    alignVertical: 'center' as const,
    height: 22,
  }
}

function currencyCell(value: number, opts?: { bold?: boolean; bg?: string; color?: string }) {
  return {
    type: Number as NumberConstructor,
    value: Math.round((Number.isFinite(value) ? value : 0) * 100) / 100,
    format: CURRENCY_FORMAT,
    align: 'right' as const,
    ...(opts?.bold ? { fontWeight: 'bold' as const } : {}),
    ...(opts?.bg ? { backgroundColor: opts.bg } : {}),
    ...(opts?.color ? { textColor: opts.color } : {}),
  }
}

function parseIsoToLocalDate(iso: string): Date | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return null
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return null
  return new Date(y, m - 1, d)
}

export async function exportSpeseExcel(
  recurring: RecurringItem[],
  occasional: OccasionalEntry[],
  settings: SpeseSettings
): Promise<void> {
  const summary = computeSummary(
    recurring,
    occasional,
    settings.averagePeriod,
    settings.selectedYear
  )
  const expenseBreakdown = computeCategoryBreakdown(
    recurring,
    occasional,
    'expense',
    settings.averagePeriod,
    settings.selectedYear
  )

  // ---------- FOGLIO 1: RIEPILOGO ----------
  const summaryRows: Row[] = [
    [
      {
        type: String,
        value: 'RicordaMi — Riepilogo Spese & Bilancio',
        fontWeight: 'bold',
        fontSize: 13,
        backgroundColor: HEADER_BG,
        textColor: HEADER_TEXT,
        columnSpan: 3,
        height: 26,
        alignVertical: 'center',
      },
      null,
      null,
    ],
    [
      { type: String, value: 'Data esportazione', fontWeight: 'bold' },
      { type: Date, value: new Date(), format: 'dd/mm/yyyy' },
      null,
    ],
    [
      { type: String, value: 'Periodo calcolo media occasionali', fontWeight: 'bold' },
      { type: String, value: summary.windowLabel },
      { type: String, value: `Divisore: ${summary.divisorMonths} mesi` },
    ],
    [],
    [headerCell('Indicatore'), headerCell('Media Mensile'), headerCell('Proiezione Annua')],
    [
      { type: String, value: 'Uscite fisse (attive)' },
      currencyCell(summary.fixedExpenseMonthly, { color: '#be123c' }),
      currencyCell(summary.fixedExpenseMonthly * 12, { color: '#be123c' }),
    ],
    [
      { type: String, value: 'Utenze / Bollette (media)' },
      currencyCell(summary.occasionalExpenseMonthlyAvg, { color: '#be123c' }),
      currencyCell(summary.occasionalExpenseMonthlyAvg * 12, { color: '#be123c' }),
    ],
    [
      { type: String, value: 'TOTALE USCITE MEDIE', fontWeight: 'bold', backgroundColor: TOTAL_BG },
      currencyCell(summary.totalExpenseMonthlyAvg, { bold: true, bg: TOTAL_BG, color: '#9f1239' }),
      currencyCell(summary.annualExpenseProjection, { bold: true, bg: TOTAL_BG, color: '#9f1239' }),
    ],
    [
      { type: String, value: 'Entrate fisse (attive)' },
      currencyCell(summary.fixedIncomeMonthly, { color: '#047857' }),
      currencyCell(summary.fixedIncomeMonthly * 12, { color: '#047857' }),
    ],
    [
      { type: String, value: 'TOTALE ENTRATE MEDIE', fontWeight: 'bold', backgroundColor: TOTAL_BG },
      currencyCell(summary.totalIncomeMonthlyAvg, { bold: true, bg: TOTAL_BG, color: '#065f46' }),
      currencyCell(summary.annualIncomeProjection, { bold: true, bg: TOTAL_BG, color: '#065f46' }),
    ],
    [
      {
        type: String,
        value: 'SALDO MEDIO',
        fontWeight: 'bold',
        backgroundColor: SECTION_BG,
        textColor: SECTION_TEXT,
      },
      currencyCell(summary.netMonthlyAvg, {
        bold: true,
        bg: SECTION_BG,
        color: summary.netMonthlyAvg >= 0 ? '#0f766e' : '#be123c',
      }),
      currencyCell(summary.annualNetProjection, {
        bold: true,
        bg: SECTION_BG,
        color: summary.annualNetProjection >= 0 ? '#0f766e' : '#be123c',
      }),
    ],
    [
      { type: String, value: 'Accantonamento fisse non mensili' },
      currencyCell(summary.nonMonthlyFixedReserve, { color: '#4338ca' }),
      currencyCell(summary.nonMonthlyFixedReserve * 12, { color: '#4338ca' }),
    ],
  ]

  if (summary.savingsRate !== null) {
    summaryRows.push([
      { type: String, value: 'Tasso di risparmio (%)' },
      {
        type: Number,
        value: Math.round(summary.savingsRate * 10) / 1000,
        format: '0.0%',
        align: 'right',
      },
      null,
    ])
  }

  if (expenseBreakdown.length > 0) {
    summaryRows.push(
      [],
      [
        headerCell('Categoria Uscite'),
        headerCell('Media Mensile'),
        headerCell('Quota %'),
      ]
    )
    for (const c of expenseBreakdown) {
      summaryRows.push([
        { type: String, value: c.label },
        currencyCell(c.totalMonthly),
        {
          type: Number,
          value: Math.round(c.sharePct * 10) / 1000,
          format: '0.0%',
          align: 'right',
        },
      ])
    }
  }

  // ---------- FOGLIO 2: FISSE E RICORRENTI ----------
  const sortedRec = [...recurring].sort((a, b) => {
    if (a.active !== b.active) return a.active ? -1 : 1
    if (a.type !== b.type) return a.type === 'expense' ? -1 : 1
    return getMonthlyEquivalent(b) - getMonthlyEquivalent(a)
  })

  const recRows: Row[] = [
    [
      headerCell('Tipo'),
      headerCell('Descrizione'),
      headerCell('Categoria'),
      headerCell('Importo Rata'),
      headerCell('Frequenza'),
      headerCell('Mesi/Ciclo'),
      headerCell('Quota Mensile Eq.'),
      headerCell('Proiezione Annua'),
      headerCell('Giorno Scad.'),
      headerCell('Inizio'),
      headerCell('Fine / Scadenza'),
      headerCell('Stato'),
      headerCell('Note'),
    ],
    ...sortedRec.map<Row>((r) => {
      const monthly = getMonthlyEquivalent(r)
      const annual = getAnnualEquivalent(r)
      const startObj = r.startDate ? parseIsoToLocalDate(r.startDate) : null
      const endObj = r.endDate ? parseIsoToLocalDate(r.endDate) : null
      const statusLabel = !r.active
        ? 'Sospesa'
        : isRecurringExpired(r)
          ? 'Scaduta'
          : isRecurringNotStarted(r)
            ? 'In attesa'
            : 'Attiva'
      return [
        {
          type: String,
          value: r.type === 'income' ? 'Entrata' : 'Uscita',
          textColor: r.type === 'income' ? '#047857' : '#be123c',
          fontWeight: 'bold',
        },
        { type: String, value: r.name },
        { type: String, value: getCategoryMeta(r.category).label },
        currencyCell(r.amount),
        { type: String, value: r.frequency },
        { type: Number, value: FREQUENCY_MONTHS_MAP[r.frequency], align: 'center' },
        currencyCell(monthly, { bold: true }),
        currencyCell(annual),
        r.dueDay ? { type: Number, value: r.dueDay, align: 'center' } : null,
        startObj ? { type: Date, value: startObj, format: 'dd/mm/yyyy' } : null,
        endObj ? { type: Date, value: endObj, format: 'dd/mm/yyyy' } : null,
        { type: String, value: statusLabel },
        { type: String, value: r.note || '' },
      ]
    }),
    [],
    [
      { type: String, value: 'TOTALI ATTIVE', fontWeight: 'bold', backgroundColor: TOTAL_BG },
      { type: String, value: 'Uscite fisse', backgroundColor: TOTAL_BG },
      null,
      null,
      null,
      null,
      currencyCell(summary.fixedExpenseMonthly, { bold: true, bg: TOTAL_BG, color: '#9f1239' }),
      currencyCell(summary.fixedExpenseMonthly * 12, { bold: true, bg: TOTAL_BG, color: '#9f1239' }),
      null,
      null,
      null,
      null,
      null,
    ],
    [
      { type: String, value: 'TOTALI ATTIVE', fontWeight: 'bold', backgroundColor: TOTAL_BG },
      { type: String, value: 'Entrate fisse', backgroundColor: TOTAL_BG },
      null,
      null,
      null,
      null,
      currencyCell(summary.fixedIncomeMonthly, { bold: true, bg: TOTAL_BG, color: '#065f46' }),
      currencyCell(summary.fixedIncomeMonthly * 12, { bold: true, bg: TOTAL_BG, color: '#065f46' }),
      null,
      null,
      null,
      null,
      null,
    ],
  ]

  // ---------- FOGLIO 3: UTENZE E OCCASIONALI ----------
  const sortedOcc = [...occasional].sort((a, b) => (b.date || '').localeCompare(a.date || ''))
  const totalOccExp = sortedOcc
    .filter((e) => e.type === 'expense')
    .reduce((s, e) => s + e.amount, 0)
  const totalOccInc = sortedOcc
    .filter((e) => e.type === 'income')
    .reduce((s, e) => s + e.amount, 0)

  const occRows: Row[] = [
    [
      headerCell('Data'),
      headerCell('Tipo'),
      headerCell('Descrizione'),
      headerCell('Categoria'),
      headerCell('Importo'),
      headerCell('Utenza'),
      headerCell('Mesi Coperti'),
      headerCell('Note'),
    ],
    ...sortedOcc.map<Row>((e) => {
      const dateObj = parseIsoToLocalDate(e.date)
      const isUtil = e.type === 'expense' && entryHasUtilityCategory(e)
      return [
        dateObj
          ? { type: Date, value: dateObj, format: 'dd/mm/yyyy' }
          : { type: String, value: e.date || '' },
        {
          type: String,
          value: e.type === 'income' ? 'Entrata' : 'Uscita',
          textColor: e.type === 'income' ? '#047857' : '#be123c',
          fontWeight: 'bold',
        },
        { type: String, value: e.name },
        { type: String, value: getCategoryGroupLabel(getEntryCategoryGroupKey(e)) },
        currencyCell(e.amount, {
          bold: true,
          color: e.type === 'income' ? '#047857' : '#be123c',
        }),
        { type: String, value: isUtil ? 'Sì' : 'No', align: 'center' },
        e.billingPeriodMonths
          ? { type: Number, value: e.billingPeriodMonths, align: 'center' }
          : null,
        { type: String, value: e.note || '' },
      ]
    }),
    [],
    [
      null,
      { type: String, value: 'TOTALE USCITE', fontWeight: 'bold', backgroundColor: TOTAL_BG },
      null,
      null,
      currencyCell(totalOccExp, { bold: true, bg: TOTAL_BG, color: '#9f1239' }),
      null,
      null,
      null,
    ],
    [
      null,
      { type: String, value: 'TOTALE ENTRATE', fontWeight: 'bold', backgroundColor: TOTAL_BG },
      null,
      null,
      currencyCell(totalOccInc, { bold: true, bg: TOTAL_BG, color: '#065f46' }),
      null,
      null,
      null,
    ],
  ]

  const sheets: Sheet<FileContent>[] = [
    {
      sheet: 'Riepilogo',
      data: summaryRows,
      columns: [{ width: 38 }, { width: 22 }, { width: 22 }],
      showGridLines: true,
    },
    {
      sheet: 'Fisse e Ricorrenti',
      data: recRows,
      columns: [
        { width: 12 },
        { width: 30 },
        { width: 24 },
        { width: 16 },
        { width: 15 },
        { width: 12 },
        { width: 18 },
        { width: 18 },
        { width: 13 },
        { width: 14 },
        { width: 16 },
        { width: 12 },
        { width: 30 },
      ],
      showGridLines: true,
      stickyRowsCount: 1,
    },
    {
      sheet: 'Utenze e Occasionali',
      data: occRows,
      columns: [
        { width: 14 },
        { width: 14 },
        { width: 32 },
        { width: 24 },
        { width: 16 },
        { width: 10 },
        { width: 14 },
        { width: 32 },
      ],
      showGridLines: true,
      stickyRowsCount: 1,
    },
  ]

  await writeXlsxFile(sheets).toFile(`ricordami-spese-${todayIsoDate()}.xlsx`)
}
