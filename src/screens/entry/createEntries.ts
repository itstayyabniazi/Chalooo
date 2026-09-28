// Turns a filled-in New entry form into ledger entries to save.

import type { Entry } from '../../data/types'
import { toDay } from '../../lib/dates'
import { formatTypedAmount, guessCategory } from '../../lib/entryForm'
import type { Paisa, Share, Split } from '../../lib/money'

export type EntryTab = 'expense' | 'deposit' | 'pool'

export interface EntryFormValues {
  tab: EntryTab
  tripId: string
  userId: string
  amount: Paisa
  title: string
  note: string
  paidBy: string
  depositor: string
  spentBy: string
  split: { split: Split; shares: Share[] } | null
  /** Deposit only: the cash landed with someone other than the current holder. */
  handover: { from: string; to: string; poolLeft: Paisa } | null
}

export function createEntries(form: EntryFormValues, now: Date = new Date()): Entry[] {
  const at = now.toISOString()
  const base: Entry = {
    id: crypto.randomUUID(),
    tripId: form.tripId,
    type: 'expense',
    amount: form.amount,
    title: form.title.trim(),
    category: guessCategory(form.title),
    date: toDay(now),
    paidBy: null,
    spentBy: null,
    fromMember: null,
    toMember: null,
    note: form.note.trim(),
    split: null,
    shares: [],
    createdBy: form.userId,
    createdAt: at,
    updatedAt: at,
    deletedAt: null,
  }

  if (form.tab === 'deposit') {
    const deposit: Entry = { ...base, type: 'deposit', title: 'Deposit', category: 'other', paidBy: form.depositor }
    if (!form.handover) return [deposit]
    // One millisecond later, so the handover sorts after the deposit.
    const later = new Date(now.getTime() + 1).toISOString()
    const handover: Entry = {
      ...base,
      id: crypto.randomUUID(),
      type: 'handover',
      amount: form.handover.poolLeft + form.amount,
      title: 'Cash handover',
      category: 'other',
      note: '',
      fromMember: form.handover.from,
      toMember: form.handover.to,
      createdAt: later,
      updatedAt: later,
    }
    return [deposit, handover]
  }

  if (!form.split) throw new Error('An expense needs a split')
  const { split, shares } = form.split
  return form.tab === 'expense'
    ? [{ ...base, type: 'expense', paidBy: form.paidBy, split, shares }]
    : [{ ...base, type: 'pool_spend', spentBy: form.spentBy, split, shares }]
}

/** The entry after editing. Keeps its id, category, date and who added it. */
export function editedEntry(entry: Entry, form: EntryFormValues, now: Date = new Date()): Entry {
  const edited: Entry = { ...entry, amount: form.amount, note: form.note.trim(), updatedAt: now.toISOString() }
  switch (entry.type) {
    case 'deposit':
      return { ...edited, paidBy: form.depositor }
    case 'handover':
      return edited
    case 'expense':
    case 'pool_spend': {
      if (!form.split) throw new Error('An expense needs a split')
      const who = entry.type === 'expense' ? { paidBy: form.paidBy } : { spentBy: form.spentBy }
      return { ...edited, ...who, title: form.title.trim(), split: form.split.split, shares: form.split.shares }
    }
  }
}

/** Paisa back to what the amount field shows: 327000 → "3,270", 81750 → "817.50". */
export function paisaToTyped(amount: Paisa): string {
  const rupees = Math.floor(amount / 100)
  const paisa = amount % 100
  return formatTypedAmount(paisa ? `${rupees}.${String(paisa).padStart(2, '0')}` : String(rupees))
}

/** A pool cash handover: changes who holds the cash, never the balances. */
export function createHandover(
  h: { tripId: string; userId: string; from: string; to: string; amount: Paisa; note: string },
  now: Date = new Date(),
): Entry {
  const at = now.toISOString()
  return {
    id: crypto.randomUUID(),
    tripId: h.tripId,
    type: 'handover',
    amount: h.amount,
    title: 'Cash handover',
    category: 'other',
    date: toDay(now),
    paidBy: null,
    spentBy: null,
    fromMember: h.from,
    toMember: h.to,
    note: h.note.trim(),
    split: null,
    shares: [],
    createdBy: h.userId,
    createdAt: at,
    updatedAt: at,
    deletedAt: null,
  }
}
