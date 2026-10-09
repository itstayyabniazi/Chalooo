// The Swat Trip from design/sample-trip.json is used in every design screen.
// The app's numbers must match its expected results exactly.

import { describe, expect, it } from 'vitest'
import { sampleExpected, sampleTripInput as input } from '../../data/sampleTrip'
import { balancesSum, computeTrip, POOL_ID } from './ledger'
import { settleDirect } from './settle'

const expected = sampleExpected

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

  // The design file lists the old fewest-payments plan (4 payments). The app now
  // has everyone pay back whoever paid, which gives everyone the same totals.
  it('has everyone pay back whoever paid, and the pool return what each person did not use', () => {
    const plan = settleDirect(input.entries).map((p) => `${p.from} → ${p.to} ${p.amount}`)
    expect(plan.sort()).toEqual(
      [
        'pool → tayyab 45000', // everyone used Rs 9,550 of their Rs 10,000 deposit
        'pool → taha 45000',
        'pool → ahmed 45000',
        'pool → waiz 445000', // Waiz put in Rs 14,000
        'taha → tayyab 676750',
        'ahmed → tayyab 381750',
        'waiz → tayyab 351750',
        'taha → waiz 30000',
        'ahmed → waiz 30000',
      ].sort(),
    )
  })

  it('leaves everyone at 0 and the pool empty once every payment is received', () => {
    const payments = settleDirect(input.entries).map((p) => ({ ...p, status: 'received' as const }))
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
