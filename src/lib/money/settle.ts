// Two ways to settle a trip:
// - 'direct' (the default): everyone pays back the people who paid for them.
//   Two people who covered each other only swap the difference.
// - 'fewest': the fewest payments overall, routed through whoever is owed most.
// Both leave everyone with exactly the same total paid and received.

import { POOL_ID, type LedgerEntry } from './ledger'
import type { Paisa } from './paisa'
import type { MemberId } from './split'

export type SettleMode = 'direct' | 'fewest'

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

/**
 * Pay back whoever paid for you. For each expense, everyone in the split owes
 * the payer their share; then each pair of people is netted, so if Ammar paid
 * Rs 385.34 for Tayyab and Tayyab paid Rs 366.66 for Ammar, Tayyab pays Ammar
 * the Rs 18.68 difference.
 *
 * Pool money can't be traced to one payer (everyone's deposits are mixed), so
 * the pool part is settled with fewest payments: leftover pool cash goes back
 * to whoever put in more than they used.
 *
 * `received` are settlement payments already confirmed; they count as paid.
 */
export function settleDirect(entries: LedgerEntry[], received: SettlementPayment[] = []): SettlementPayment[] {
  // owed.get(a).get(b) = how much a owes b, before netting the pair.
  const owed = new Map<MemberId, Map<MemberId, Paisa>>()
  const order: MemberId[] = []
  const seen = (id: MemberId) => {
    if (!order.includes(id)) order.push(id)
  }
  const add = (from: MemberId, to: MemberId, amount: Paisa) => {
    if (from === to || amount === 0) return
    seen(from)
    seen(to)
    const row = owed.get(from) ?? new Map<MemberId, Paisa>()
    row.set(to, (row.get(to) ?? 0) + amount)
    owed.set(from, row)
  }

  const poolNet: Record<MemberId, Paisa> = {}
  const addPool = (id: MemberId, amount: Paisa) => {
    poolNet[id] = (poolNet[id] ?? 0) + amount
  }

  for (const e of entries) {
    switch (e.type) {
      case 'expense':
        seen(e.paidBy)
        for (const s of e.shares) add(s.memberId, e.paidBy, s.share)
        break
      case 'deposit':
        addPool(e.member, e.amount)
        addPool(POOL_ID, -e.amount)
        break
      case 'pool_spend':
        addPool(POOL_ID, e.amount)
        for (const s of e.shares) addPool(s.memberId, -s.share)
        break
      case 'handover':
        break
    }
  }
  if (Object.values(poolNet).some((v) => v !== 0)) {
    for (const p of settle(poolNet)) add(p.from, p.to, p.amount)
  }
  // A confirmed payment from a to b cancels that much of what a owed b.
  for (const p of received) add(p.to, p.from, p.amount)

  const payments: SettlementPayment[] = []
  for (let i = 0; i < order.length; i++) {
    for (let j = i + 1; j < order.length; j++) {
      const a = order[i]
      const b = order[j]
      const net = (owed.get(a)?.get(b) ?? 0) - (owed.get(b)?.get(a) ?? 0)
      if (net > 0) payments.push({ from: a, to: b, amount: net })
      if (net < 0) payments.push({ from: b, to: a, amount: -net })
    }
  }
  return payments
}
