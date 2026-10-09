// Computes balances from ledger entries. Balances are never stored.
// The pool is an internal member with id 'pool'; the math treats it like anyone else.

import { assertPaisa, type Paisa } from './paisa'
import type { MemberId, Share } from './split'

export const POOL_ID = 'pool'

export type LedgerEntry =
  /** A person paid with their own money. */
  | { type: 'expense'; amount: Paisa; paidBy: MemberId; shares: Share[] }
  /** A person put money into the pool. */
  | { type: 'deposit'; amount: Paisa; member: MemberId }
  /** Money spent from the pool. spentBy is who physically paid, display only. */
  | { type: 'pool_spend'; amount: Paisa; spentBy?: MemberId; shares: Share[] }
  /** Pool cash moved between people. No effect on balances. */
  | { type: 'handover'; amount: Paisa; from: MemberId; to: MemberId }

export type PaymentStatus = 'pending' | 'sent' | 'received'

/** A settlement payment. Only 'received' payments affect balances. */
export interface Payment {
  from: MemberId
  to: MemberId
  amount: Paisa
  status: PaymentStatus
}

export interface MemberTotals {
  /** Deposits plus expenses they paid personally. */
  paid: Paisa
  /** Their shares across all expenses and pool spends. */
  share: Paisa
  /** paid − share + confirmed payments sent − confirmed payments received. */
  balance: Paisa
}

export interface PoolTotals {
  collected: Paisa
  spent: Paisa
  /** Pool cash already handed back through confirmed settlement payments. */
  paidOut: Paisa
  /** Money paid into the pool cash through confirmed settlement payments. */
  paidIn: Paisa
  /** Cash still in the pool. Never negative; see shortBy. */
  left: Paisa
  /** How much pool spending exceeds deposits. 0 when the pool is fine. */
  shortBy: Paisa
  /** Who is holding the pool cash: `to` of the latest handover, or the trip creator. */
  holder: MemberId
}

export interface TripTotals {
  /** Every member, plus 'pool' when the pool is enabled. */
  members: Record<MemberId, MemberTotals>
  pool: PoolTotals | null
  /** Sum of all shares: what the trip cost in total. */
  totalShares: Paisa
}

export interface TripInput {
  /** Member ids in display order. Do not include the pool. */
  memberIds: MemberId[]
  poolEnabled: boolean
  /** Member who created the trip; holds the pool cash until the first handover. */
  creatorId: MemberId
  /** Entries in the order they happened. */
  entries: LedgerEntry[]
  payments?: Payment[]
}

function checkShares(amount: Paisa, shares: Share[], what: string): void {
  let sum = 0
  for (const s of shares) {
    assertPaisa(s.share, `Share in ${what}`)
    sum += s.share
  }
  if (sum !== amount) {
    throw new Error(`${what}: shares add up to ${sum} paisa but the amount is ${amount}`)
  }
}

export function computeTrip(input: TripInput): TripTotals {
  const { memberIds, poolEnabled, creatorId, entries, payments = [] } = input

  if (memberIds.includes(POOL_ID)) throw new Error(`'${POOL_ID}' is reserved for the pool`)

  const members: Record<MemberId, MemberTotals> = {}
  for (const id of memberIds) members[id] = { paid: 0, share: 0, balance: 0 }
  if (poolEnabled) members[POOL_ID] = { paid: 0, share: 0, balance: 0 }

  const get = (id: MemberId): MemberTotals => {
    const m = members[id]
    if (!m) throw new Error(`Unknown member '${id}'`)
    return m
  }

  let collected = 0
  let spent = 0
  let paidOut = 0
  let paidIn = 0
  let totalShares = 0
  let holder = creatorId

  for (const entry of entries) {
    assertPaisa(entry.amount, `${entry.type} amount`)
    if (entry.amount <= 0) throw new Error(`${entry.type} amount must be above 0`)

    switch (entry.type) {
      case 'expense': {
        checkShares(entry.amount, entry.shares, 'Expense')
        const payer = get(entry.paidBy)
        payer.paid += entry.amount
        payer.balance += entry.amount
        for (const s of entry.shares) {
          const m = get(s.memberId)
          m.share += s.share
          m.balance -= s.share
        }
        totalShares += entry.amount
        break
      }
      case 'deposit': {
        const pool = get(POOL_ID)
        const depositor = get(entry.member)
        depositor.paid += entry.amount
        depositor.balance += entry.amount
        pool.balance -= entry.amount
        collected += entry.amount
        break
      }
      case 'pool_spend': {
        checkShares(entry.amount, entry.shares, 'Pool spend')
        const pool = get(POOL_ID)
        pool.balance += entry.amount
        for (const s of entry.shares) {
          const m = get(s.memberId)
          m.share += s.share
          m.balance -= s.share
        }
        spent += entry.amount
        totalShares += entry.amount
        break
      }
      case 'handover': {
        get(entry.from)
        get(entry.to)
        holder = entry.to
        break
      }
    }
  }

  for (const p of payments) {
    assertPaisa(p.amount, 'Payment amount')
    if (p.status !== 'received') continue
    get(p.from).balance += p.amount
    get(p.to).balance -= p.amount
    if (p.from === POOL_ID) paidOut += p.amount
    if (p.to === POOL_ID) paidIn += p.amount
  }

  const cash = collected - spent - paidOut + paidIn
  const pool: PoolTotals | null = poolEnabled
    ? { collected, spent, paidOut, paidIn, left: Math.max(0, cash), shortBy: Math.max(0, -cash), holder }
    : null

  return { members, pool, totalShares }
}

/** Sum of every balance including the pool. Must always be exactly 0. */
export function balancesSum(totals: TripTotals): Paisa {
  return Object.values(totals.members).reduce((sum, m) => sum + m.balance, 0)
}
