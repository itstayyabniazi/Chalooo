// The Activity list: entries and received payments, newest first, grouped by
// day, with same-day deposits folded into one row ("4 deposits to the pool").

import type { Entry, PaymentRecord } from '../data/types'
import { toDay } from './dates'
import { formatNumber, type Paisa } from './money'

export type ActivityFilter = 'all' | 'expenses' | 'pool' | 'payments'

export type FeedItem =
  | { kind: 'entry'; entry: Entry; at: string }
  | { kind: 'deposits'; entries: Entry[]; total: Paisa; at: string }
  | { kind: 'payment'; payment: PaymentRecord; at: string }

export interface FeedDay {
  day: string
  items: FeedItem[]
}

const inFilter = (filter: ActivityFilter, e: Entry) =>
  filter === 'all' ||
  (filter === 'expenses' && e.type === 'expense') ||
  (filter === 'pool' && (e.type === 'deposit' || e.type === 'pool_spend' || e.type === 'handover'))

export function buildFeed(
  entries: Entry[],
  payments: PaymentRecord[],
  filter: ActivityFilter,
  matches: (e: Entry) => boolean = () => true,
): FeedDay[] {
  const items: FeedItem[] = []

  if (filter !== 'payments') {
    const kept = entries.filter((e) => inFilter(filter, e) && matches(e))
    const depositsByDay = new Map<string, Entry[]>()
    for (const e of kept) {
      if (e.type === 'deposit') {
        depositsByDay.set(e.date, [...(depositsByDay.get(e.date) ?? []), e])
      } else {
        items.push({ kind: 'entry', entry: e, at: e.createdAt })
      }
    }
    for (const group of depositsByDay.values()) {
      const latest = group.reduce((a, b) => (a.createdAt > b.createdAt ? a : b))
      items.push(
        group.length === 1
          ? { kind: 'entry', entry: group[0], at: group[0].createdAt }
          : { kind: 'deposits', entries: group, total: group.reduce((s, e) => s + e.amount, 0), at: latest.createdAt },
      )
    }
  }

  if (filter === 'all' || filter === 'payments') {
    for (const p of payments) {
      if (p.status === 'received' && p.receivedAt) items.push({ kind: 'payment', payment: p, at: p.receivedAt })
    }
  }

  items.sort((a, b) => b.at.localeCompare(a.at))

  const days: FeedDay[] = []
  for (const item of items) {
    const day = item.kind === 'entry' ? item.entry.date : item.kind === 'deposits' ? item.entries[0].date : toDay(new Date(item.at))
    const last = days.at(-1)
    if (last?.day === day) last.items.push(item)
    else days.push({ day, items: [item] })
  }
  return days
}

/** "10,000 each", "Waiz 14,000, others 10,000 each", or "Taha 5,000, Waiz 3,000". */
export function depositBreakdown(entries: Entry[], nameOf: (id: string) => string): string {
  const amounts = entries.map((e) => e.amount)
  if (amounts.every((a) => a === amounts[0])) return `${formatNumber(amounts[0])} each`

  const counts = new Map<Paisa, number>()
  for (const a of amounts) counts.set(a, (counts.get(a) ?? 0) + 1)
  const [common, commonCount] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]
  if (commonCount >= 2) {
    const odd = entries.filter((e) => e.amount !== common)
    const oddText = odd.map((e) => `${nameOf(e.paidBy!)} ${formatNumber(e.amount)}`).join(', ')
    return `${oddText}, others ${formatNumber(common)} each`
  }
  return entries.map((e) => `${nameOf(e.paidBy!)} ${formatNumber(e.amount)}`).join(', ')
}
