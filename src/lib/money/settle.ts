// Minimum payments to settle a trip.

import type { Paisa } from './paisa'
import type { MemberId } from './split'

export interface SettlementPayment {
  from: MemberId
  to: MemberId
  amount: Paisa
}

type Side = { id: MemberId; amount: Paisa }

/** Largest amount first; ties broken by member id so the result is stable. */
function byAmountThenId(a: Side, b: Side): number {
  return b.amount - a.amount || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
}

/**
 * Matches the largest debtor with the largest creditor, pays the smaller of
 * the two, and moves on from whichever reaches zero. Balances must include
 * the pool and sum to exactly 0. A payment from 'pool' means the pool holder
 * hands over leftover pool cash.
 */
export function settle(balances: Record<MemberId, Paisa>): SettlementPayment[] {
  const creditors: Side[] = []
  const debtors: Side[] = []
  let sum = 0
  for (const [id, balance] of Object.entries(balances)) {
    sum += balance
    if (balance > 0) creditors.push({ id, amount: balance })
    if (balance < 0) debtors.push({ id, amount: -balance })
  }
  if (sum !== 0) throw new Error(`Balances must sum to 0, got ${sum}`)

  creditors.sort(byAmountThenId)
  debtors.sort(byAmountThenId)

  const payments: SettlementPayment[] = []
  let c = 0
  let d = 0
  while (c < creditors.length && d < debtors.length) {
    const amount = Math.min(creditors[c].amount, debtors[d].amount)
    payments.push({ from: debtors[d].id, to: creditors[c].id, amount })
    creditors[c].amount -= amount
    debtors[d].amount -= amount
    if (creditors[c].amount === 0) c++
    if (debtors[d].amount === 0) d++
  }
  return payments
}
