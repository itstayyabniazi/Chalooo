// Rows on the Settle up screen: payments already received stay listed as done,
// and whatever is still owed is re-planned (everyone pays back whoever paid).

import { POOL_ID, settleDirect, type Paisa, type PaymentStatus } from '../lib/money'
import { toLedgerEntry, type TripView } from './tripView'
import type { PaymentRecord } from './types'

export interface SettleRow {
  /** "from->to", stable across renders. */
  key: string
  from: string
  to: string
  amount: Paisa
  status: PaymentStatus
  /** The stored payment, once someone has tapped I've sent it or Mark as received. */
  record: PaymentRecord | null
}

export const pairKey = (from: string, to: string) => `${from}->${to}`

export function buildSettleRows(view: TripView): SettleRow[] {
  const received = view.payments.filter((p) => p.status === 'received')
  const open = view.payments.filter((p) => p.status !== 'received')

  const done: SettleRow[] = received.map((p) => ({
    key: `${pairKey(p.from, p.to)}#${p.id}`,
    from: p.from,
    to: p.to,
    amount: p.amount,
    status: 'received',
    record: p,
  }))

  const remaining: SettleRow[] = view.settlement.map((s) => {
    const record = open.find((p) => p.from === s.from && p.to === s.to) ?? null
    return { key: pairKey(s.from, s.to), from: s.from, to: s.to, amount: s.amount, status: record?.status ?? 'pending', record }
  })

  // Keep the order of the original plan (before anyone paid), so rows don't jump around.
  // Payments between friends first, then pool cash.
  const plan = settleDirect(view.entries.map(toLedgerEntry))
  const isPoolRow = (p: { from: string; to: string }) => p.from === POOL_ID || p.to === POOL_ID
  const planOrder = [...plan.filter((p) => !isPoolRow(p)), ...plan.filter(isPoolRow)].map((p) => pairKey(p.from, p.to))
  const rank = (row: SettleRow) => {
    const i = planOrder.indexOf(pairKey(row.from, row.to))
    return i === -1 ? planOrder.length : i
  }
  return [...done, ...remaining].sort((a, b) => rank(a) - rank(b))
}

const poolHolder = (view: TripView) => view.totals.pool?.holder ?? view.trip.createdBy

/** Who acts for the payer: pool cash is handed over by whoever holds it. */
export function payerActor(row: Pick<SettleRow, 'from'>, view: TripView): string {
  return row.from === POOL_ID ? poolHolder(view) : row.from
}

/** Who acts for the receiver: money paid into the pool goes to whoever holds the cash. */
export function receiverActor(row: Pick<SettleRow, 'to'>, view: TripView): string {
  return row.to === POOL_ID ? poolHolder(view) : row.to
}

/**
 * The stored payment after opening Pay now (pending), tapping I've sent it, or
 * Mark as received. The receiver can mark received straight from pending
 * (cash handed over in person).
 */
export function nextPaymentRecord(
  row: SettleRow,
  tripId: string,
  status: PaymentStatus,
  now: Date = new Date(),
): PaymentRecord {
  const at = now.toISOString()
  const base: PaymentRecord = row.record ?? {
    id: crypto.randomUUID(),
    tripId,
    from: row.from,
    to: row.to,
    amount: row.amount,
    status,
    sentAt: null,
    receivedAt: null,
  }
  return {
    ...base,
    amount: row.amount,
    status,
    sentAt: status === 'sent' ? at : base.sentAt,
    receivedAt: status === 'received' ? at : null,
  }
}
