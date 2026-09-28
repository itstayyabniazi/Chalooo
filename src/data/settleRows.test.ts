import { describe, expect, it } from 'vitest'
import { seedData } from './seed'
import { buildSettleRows, nextPaymentRecord, payerActor } from './settleRows'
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

describe('settle rows', () => {
  it('starts with the four planned payments, all pending', () => {
    const { rows } = rowsWith([])
    expect(rows.map((r) => [r.from, r.to, r.amount, r.status])).toEqual([
      ['taha', 'tayyab', 661750, 'pending'],
      ['pool', 'tayyab', 580000, 'pending'],
      ['ahmed', 'tayyab', 213500, 'pending'],
      ['ahmed', 'waiz', 153250, 'pending'],
    ])
  })

  it('keeps a received payment in its place, marked done', () => {
    const { rows } = rowsWith([received('pool', 'tayyab', 580000)])
    expect(rows.map((r) => [r.from, r.to, r.amount, r.status])).toEqual([
      ['taha', 'tayyab', 661750, 'pending'],
      ['pool', 'tayyab', 580000, 'received'],
      ['ahmed', 'tayyab', 213500, 'pending'],
      ['ahmed', 'waiz', 153250, 'pending'],
    ])
  })

  it('shows a sent payment as sent', () => {
    const { rows } = rowsWith([{ ...received('taha', 'tayyab', 661750), status: 'sent', receivedAt: null }])
    expect(rows[0]).toMatchObject({ from: 'taha', status: 'sent' })
  })

  it('has nothing left once everything is received', () => {
    const { rows, view } = rowsWith([
      received('taha', 'tayyab', 661750),
      received('pool', 'tayyab', 580000),
      received('ahmed', 'tayyab', 213500),
      received('ahmed', 'waiz', 153250),
    ])
    expect(rows.every((r) => r.status === 'received')).toBe(true)
    expect(view.settlement).toEqual([])
  })

  it('has the pool holder hand over the leftover cash', () => {
    const { view } = rowsWith([])
    expect(payerActor({ from: 'pool' }, view)).toBe('ahmed')
    expect(payerActor({ from: 'taha' }, view)).toBe('taha')
  })
})

describe('payment status changes', () => {
  const now = new Date('2026-09-28T10:20:00Z')
  const later = new Date('2026-09-28T15:00:00Z')

  it('goes pending → sent → received, keeping the same record', () => {
    const { rows } = rowsWith([])
    const sent = nextPaymentRecord(rows[0], 'swat', 'sent', now)
    expect(sent).toMatchObject({ from: 'taha', to: 'tayyab', amount: 661750, status: 'sent', sentAt: now.toISOString(), receivedAt: null })

    const afterSent = rowsWith([sent]).rows[0]
    const got = nextPaymentRecord(afterSent, 'swat', 'received', later)
    expect(got).toMatchObject({ id: sent.id, status: 'received', sentAt: now.toISOString(), receivedAt: later.toISOString() })
  })

  it('lets the receiver mark received straight from pending', () => {
    const { rows } = rowsWith([])
    const got = nextPaymentRecord(rows[1], 'swat', 'received', later)
    expect(got).toMatchObject({ from: 'pool', status: 'received', sentAt: null })
    const after = rowsWith([got])
    expect(after.view.totals.pool?.left).toBe(0)
    expect(after.rows[1].status).toBe('received')
  })
})
