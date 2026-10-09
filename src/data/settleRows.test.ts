import { describe, expect, it } from 'vitest'
import { seedData } from './seed'
import { buildSettleRows, nextPaymentRecord, payerActor, receiverActor } from './settleRows'
import { buildTripView } from './tripView'
import type { PaymentRecord } from './types'

const received = (from: string, to: string, amount: number): PaymentRecord => ({
  id: `p-${from}-${to}`,
  tripId: 'swat',
  from,
  to,
  amount,
  status: 'received',
  sentAt: null,
  receivedAt: '2026-09-28T12:00:00+05:00',
})

function rowsWith(payments: PaymentRecord[]) {
  const data = seedData()
  data.payments.push(...payments)
  const view = buildTripView(data, 'swat', 'user-tayyab')!
  return { view, rows: buildSettleRows(view) }
}

// The Swat Trip, with everyone paying back whoever paid for them.
// Payments between friends come first, then pool cash.
const plan = [
  ['taha', 'tayyab', 676750],
  ['ahmed', 'tayyab', 381750],
  ['waiz', 'tayyab', 351750],
  ['taha', 'waiz', 30000],
  ['ahmed', 'waiz', 30000],
  ['pool', 'tayyab', 45000],
  ['pool', 'taha', 45000],
  ['pool', 'ahmed', 45000],
  ['pool', 'waiz', 445000],
] as const

describe('settle rows', () => {
  it('starts with the planned payments, all pending', () => {
    const { rows } = rowsWith([])
    expect(rows.map((r) => [r.from, r.to, r.amount, r.status])).toEqual(plan.map((p) => [...p, 'pending']))
  })

  it('keeps a received payment in its place, marked done', () => {
    const { rows } = rowsWith([received('taha', 'tayyab', 676750)])
    expect(rows.map((r) => [r.from, r.to, r.status])).toEqual(
      plan.map(([from, to]) => [from, to, from === 'taha' && to === 'tayyab' ? 'received' : 'pending']),
    )
  })

  it('shows a sent payment as sent', () => {
    const { rows } = rowsWith([{ ...received('taha', 'tayyab', 676750), status: 'sent', receivedAt: null }])
    expect(rows[0]).toMatchObject({ from: 'taha', status: 'sent' })
  })

  it('has nothing left once everything is received', () => {
    const { rows, view } = rowsWith(plan.map(([from, to, amount]) => received(from, to, amount)))
    expect(rows.every((r) => r.status === 'received')).toBe(true)
    expect(view.settlement).toEqual([])
    expect(view.totals.pool?.left).toBe(0)
  })

  it('has the pool holder hand over pool cash and collect money paid into it', () => {
    const { view } = rowsWith([])
    expect(payerActor({ from: 'pool' }, view)).toBe('ahmed')
    expect(payerActor({ from: 'taha' }, view)).toBe('taha')
    expect(receiverActor({ to: 'pool' }, view)).toBe('ahmed')
    expect(receiverActor({ to: 'waiz' }, view)).toBe('waiz')
  })
})

describe('payment status changes', () => {
  const now = new Date('2026-09-28T10:20:00Z')
  const later = new Date('2026-09-28T15:00:00Z')

  it('goes pending → sent → received, keeping the same record', () => {
    const { rows } = rowsWith([])
    const sent = nextPaymentRecord(rows[0], 'swat', 'sent', now)
    expect(sent).toMatchObject({ from: 'taha', to: 'tayyab', amount: 676750, status: 'sent', sentAt: now.toISOString(), receivedAt: null })

    const afterSent = rowsWith([sent]).rows[0]
    const got = nextPaymentRecord(afterSent, 'swat', 'received', later)
    expect(got).toMatchObject({ id: sent.id, status: 'received', sentAt: now.toISOString(), receivedAt: later.toISOString() })
  })

  it('lets the receiver mark received straight from pending', () => {
    const { rows } = rowsWith([])
    const got = nextPaymentRecord(rows[8], 'swat', 'received', later)
    expect(got).toMatchObject({ from: 'pool', to: 'waiz', status: 'received', sentAt: null })
    const after = rowsWith([got])
    expect(after.view.totals.pool?.left).toBe(580000 - 445000)
    expect(after.rows[8].status).toBe('received')
  })
})
