import type { OccasionalEntry, RecurringItem } from './types.ts'

function ymDate(monthsAgo: number, day: number): string {
  const now = new Date()
  const d = new Date(now.getFullYear(), now.getMonth() - monthsAgo, day)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`
}

export function createSampleSpeseData(): {
  recurring: RecurringItem[]
  occasional: OccasionalEntry[]
} {
  const nowIso = new Date().toISOString()

  const recurring: RecurringItem[] = [
    {
      id: 'sample_rec_1',
      type: 'income',
      name: 'Stipendio netto',
      amount: 1950,
      frequency: 'mensile',
      category: 'stipendio',
      dueDay: 27,
      active: true,
      note: 'Esempio dimostrativo',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sample_rec_2',
      type: 'expense',
      name: 'Mutuo / Affitto casa',
      amount: 650,
      frequency: 'mensile',
      category: 'casa',
      dueDay: 5,
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sample_rec_3',
      type: 'expense',
      name: 'Fibra Internet casa',
      amount: 29.9,
      frequency: 'mensile',
      category: 'telefonia',
      dueDay: 15,
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sample_rec_4',
      type: 'expense',
      name: 'Condominio ordinario',
      amount: 180,
      frequency: 'trimestrale',
      category: 'condominio',
      dueDay: 10,
      active: true,
      note: 'Rata trimestrale',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sample_rec_5',
      type: 'expense',
      name: 'Assicurazione Auto RC',
      amount: 540,
      frequency: 'annuale',
      category: 'assicurazioni',
      active: true,
      note: 'Scadenza annuale',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sample_rec_6',
      type: 'expense',
      name: 'TARI (Rifiuti)',
      amount: 312,
      frequency: 'annuale',
      category: 'rifiuti',
      active: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ]

  const occasional: OccasionalEntry[] = [
    {
      id: 'sample_occ_1',
      type: 'expense',
      name: 'Bolletta Luce bimestrale',
      amount: 138.4,
      date: ymDate(0, 14),
      category: 'luce',
      isUtility: true,
      billingPeriodMonths: 2,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sample_occ_2',
      type: 'expense',
      name: 'Bolletta Gas riscaldamento',
      amount: 194.2,
      date: ymDate(0, 20),
      category: 'gas',
      isUtility: true,
      billingPeriodMonths: 2,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sample_occ_3',
      type: 'expense',
      name: 'Bolletta Acqua',
      amount: 64.5,
      date: ymDate(1, 12),
      category: 'acqua',
      isUtility: true,
      billingPeriodMonths: 3,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sample_occ_4',
      type: 'expense',
      name: 'Bolletta Luce bimestrale',
      amount: 121.8,
      date: ymDate(2, 15),
      category: 'luce',
      isUtility: true,
      billingPeriodMonths: 2,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sample_occ_5',
      type: 'expense',
      name: 'Bolletta Gas',
      amount: 96.3,
      date: ymDate(2, 22),
      category: 'gas',
      isUtility: true,
      billingPeriodMonths: 2,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sample_occ_6',
      type: 'expense',
      name: 'Tagliando auto',
      amount: 245,
      date: ymDate(1, 25),
      category: 'auto',
      isUtility: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sample_occ_7',
      type: 'income',
      name: 'Rimborso 730',
      amount: 420,
      date: ymDate(3, 18),
      category: 'rimborso',
      isUtility: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ]

  return { recurring, occasional }
}
