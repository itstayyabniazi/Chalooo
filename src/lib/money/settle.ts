// How a trip settles: everyone pays back whoever paid for them.
//
// For each expense, everyone in the split owes the payer their share. Each
// pair of people is then netted, so two people who covered each other only
// swap the difference. The pool counts as one more "person": whoever put in
// more than they used gets the difference back from the pool cash, and whoever
// used more than they put in pays it into the pool cash. The person holding
// the pool cash hands it over or collects it.
//
// Money never goes round in a circle: if A would pay B, B pay C and C pay A,
// the loop is cancelled. That happens after people settle up in a different
// order than planned, and it never changes anyone's total.

import { POOL_ID, type LedgerEntry } from './ledger'
import type { Paisa } from './paisa'
import type { MemberId } from './split'

export interface SettlementPayment {
  from: MemberId
  to: MemberId
  amount: Paisa
}

/**
 * The payments that settle a trip. `received` are settlement payments already
 * confirmed; they count as paid, so only what is still owed comes back.
 *
 * Example (the Mandarin hi-tea outing): Ammar paid Rs 385.34 of cab fare for
 * Tayyab and Tayyab paid Rs 366.66 for Ammar, so Tayyab pays Ammar Rs 18.68.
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

  for (const e of entries) {
    switch (e.type) {
      case 'expense':
        seen(e.paidBy)
        for (const s of e.shares) add(s.memberId, e.paidBy, s.share)
        break
      case 'deposit':
        add(POOL_ID, e.member, e.amount)
        break
      case 'pool_spend':
        for (const s of e.shares) add(s.memberId, POOL_ID, s.share)
        break
      case 'handover':
        break
    }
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
  return cancelLoops(payments)
}

/** Removes money going round in circles, keeping everyone's totals the same. */
function cancelLoops(payments: SettlementPayment[]): SettlementPayment[] {
  const live = payments.map((p) => ({ ...p }))
  for (;;) {
    const loop = findLoop(live.filter((p) => p.amount > 0))
    if (!loop) return live.filter((p) => p.amount > 0)
    const smallest = Math.min(...loop.map((p) => p.amount))
    for (const p of loop) p.amount -= smallest
  }
}

/** A chain of payments that leads back to where it started, if there is one. */
function findLoop(payments: SettlementPayment[]): SettlementPayment[] | null {
  const out = new Map<MemberId, SettlementPayment[]>()
  for (const p of payments) out.set(p.from, [...(out.get(p.from) ?? []), p])
  const done = new Set<MemberId>()

  const walk = (id: MemberId, path: SettlementPayment[], onPath: MemberId[]): SettlementPayment[] | null => {
    for (const p of out.get(id) ?? []) {
      const at = onPath.indexOf(p.to)
      if (at !== -1) return [...path.slice(at), p]
      if (done.has(p.to)) continue
      const found = walk(p.to, [...path, p], [...onPath, p.to])
      if (found) return found
    }
    done.add(id)
    return null
  }

  for (const p of payments) {
    if (done.has(p.from)) continue
    const found = walk(p.from, [], [p.from])
    if (found) return found
  }
  return null
}
