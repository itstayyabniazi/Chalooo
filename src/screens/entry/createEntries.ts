// Turns a filled-in New entry form into ledger entries to save.

import type { Entry } from '../../data/types'
import { toDay } from '../../lib/dates'
import { guessCategory } from '../../lib/entryForm'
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
