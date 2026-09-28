// The Swat Trip from design/sample-trip.json is used in every design screen.
// The app's numbers must match its expected results exactly.

import { describe, expect, it } from 'vitest'
import sample from '../../../design/sample-trip.json'
import { balancesSum, computeTrip, POOL_ID, type LedgerEntry, type TripInput } from './ledger'
import { settle } from './settle'
import { resolveSplit, type Split } from './split'

type SampleSplit =
  | { mode: 'equal'; members: string[] }
  | { mode: 'exact'; amounts: Record<string, number> }

function toSplit(split: SampleSplit): Split {
  if (split.mode === 'equal') return split
  return {
    mode: 'exact',
    amounts: Object.entries(split.amounts).map(([memberId, amount]) => ({ memberId, amount })),
  }
}

function toEntry(e: (typeof sample.entries)[number]): LedgerEntry {
  const split = 'split' in e ? toSplit(e.split as SampleSplit) : null
  switch (e.type) {
    case 'expense':
      return { type: 'expense', amount: e.amount, paidBy: e.paid_by!, shares: resolveSplit(e.amount, split!) }
    case 'deposit':
      return { type: 'deposit', amount: e.amount, member: e.member! }
    case 'pool_spend':
      return { type: 'pool_spend', amount: e.amount, spentBy: e.spent_by, shares: resolveSplit(e.amount, split!) }
    case 'handover':
      return { type: 'handover', amount: e.amount, from: e.from!, to: e.to! }
    default:
      throw new Error(`Unknown entry type ${e.type}`)
  }
}

const input: TripInput = {
  memberIds: sample.trip.members.map((m) => m.id),
  poolEnabled: sample.trip.pool_enabled,
  creatorId: sample.trip.members[0].id,
  entries: sample.entries.map(toEntry),
}

const expected = sample.expected

describe('Swat Trip sample', () => {
  const totals = computeTrip(input)

  it('matches the expected pool numbers', () => {
    expect(totals.pool).toMatchObject({
      collected: expected.pool.collected,
      spent: expected.pool.spent,
      left: expected.pool.left,
      holder: expected.pool.holder,
      shortBy: 0,
    })
  })

  it('matches the expected trip total', () => {
    expect(totals.totalShares).toBe(expected.trip_total_shares)
  })

  it.each(['tayyab', 'taha', 'ahmed', 'waiz'] as const)('matches paid, share and balance for %s', (id) => {
    expect(totals.members[id]).toEqual(expected.members[id])
  })

  it('gives the pool the expected balance', () => {
    expect(totals.members[POOL_ID].balance).toBe(expected.members.pool.balance)
  })

  it('has balances that sum to exactly 0', () => {
    expect(balancesSum(totals)).toBe(expected.balances_sum)
  })

  it('produces the expected settlement payments, in order', () => {
    const balances = Object.fromEntries(Object.entries(totals.members).map(([id, m]) => [id, m.balance]))
    const payments = settle(balances)
    expect(payments).toEqual(expected.settlement_payments.map(({ from, to, amount }) => ({ from, to, amount })))
  })

  it('leaves everyone at 0 and the pool empty once every payment is received', () => {
    const balances = Object.fromEntries(Object.entries(totals.members).map(([id, m]) => [id, m.balance]))
    const payments = settle(balances).map((p) => ({ ...p, status: 'received' as const }))
    const after = computeTrip({ ...input, payments })
    for (const m of Object.values(after.members)) expect(m.balance).toBe(0)
    expect(after.pool?.left).toBe(0)
    expect(after.pool?.paidOut).toBe(expected.pool.left)
  })

  it('ignores payments that are only pending or sent', () => {
    const after = computeTrip({
      ...input,
      payments: [
        { from: 'taha', to: 'tayyab', amount: 661750, status: 'pending' },
        { from: 'ahmed', to: 'waiz', amount: 153250, status: 'sent' },
      ],
    })
    expect(after.members).toEqual(totals.members)
  })
})
