import { describe, expect, it } from 'vitest'
import { balancesSum, computeTrip, POOL_ID, type LedgerEntry, type Payment } from './ledger'
import { settle } from './settle'
import { splitByShares, splitEqual, type Share } from './split'

const people = ['tayyab', 'taha', 'ahmed', 'waiz']
const base = { memberIds: people, poolEnabled: true, creatorId: 'tayyab' }

const balancesOf = (members: Record<string, { balance: number }>) =>
  Object.fromEntries(Object.entries(members).map(([id, m]) => [id, m.balance]))

describe('entry types', () => {
  it('expense: payer gets the amount back, everyone in the split owes their share', () => {
    const t = computeTrip({
      ...base,
      entries: [{ type: 'expense', amount: 1200, paidBy: 'taha', shares: splitEqual(1200, people) }],
    })
    expect(t.members.taha).toEqual({ paid: 1200, share: 300, balance: 900 })
    expect(t.members.waiz).toEqual({ paid: 0, share: 300, balance: -300 })
    expect(t.members[POOL_ID].balance).toBe(0)
  })

  it('deposit: depositor is up, pool is down', () => {
    const t = computeTrip({ ...base, entries: [{ type: 'deposit', amount: 5000, member: 'ahmed' }] })
    expect(t.members.ahmed).toEqual({ paid: 5000, share: 0, balance: 5000 })
    expect(t.members[POOL_ID].balance).toBe(-5000)
    expect(t.pool).toMatchObject({ collected: 5000, spent: 0, left: 5000 })
  })

  it('pool spend: pool is up, everyone in the split owes their share; spentBy changes nothing', () => {
    const shares = splitEqual(400, people)
    const a = computeTrip({ ...base, entries: [{ type: 'pool_spend', amount: 400, spentBy: 'waiz', shares }] })
    const b = computeTrip({ ...base, entries: [{ type: 'pool_spend', amount: 400, spentBy: 'taha', shares }] })
    expect(a.members[POOL_ID].balance).toBe(400)
    expect(a.members.tayyab).toEqual({ paid: 0, share: 100, balance: -100 })
    expect(a.members).toEqual(b.members)
  })

  it('handover: changes only who holds the cash', () => {
    const deposit: LedgerEntry = { type: 'deposit', amount: 5000, member: 'taha' }
    const before = computeTrip({ ...base, entries: [deposit] })
    const after = computeTrip({
      ...base,
      entries: [deposit, { type: 'handover', amount: 5000, from: 'tayyab', to: 'waiz' }],
    })
    expect(after.members).toEqual(before.members)
    expect(before.pool?.holder).toBe('tayyab')
    expect(after.pool?.holder).toBe('waiz')
  })

  it('pool holder is the latest handover', () => {
    const t = computeTrip({
      ...base,
      entries: [
        { type: 'handover', amount: 100, from: 'tayyab', to: 'ahmed' },
        { type: 'handover', amount: 100, from: 'ahmed', to: 'taha' },
      ],
    })
    expect(t.pool?.holder).toBe('taha')
  })
})

describe('payments', () => {
  const entries: LedgerEntry[] = [
    { type: 'expense', amount: 1000, paidBy: 'tayyab', shares: splitEqual(1000, ['tayyab', 'taha']) },
  ]

  it('only received payments move balances', () => {
    for (const status of ['pending', 'sent'] as const) {
      const t = computeTrip({ ...base, entries, payments: [{ from: 'taha', to: 'tayyab', amount: 500, status }] })
      expect(t.members.taha.balance).toBe(-500)
    }
    const t = computeTrip({
      ...base,
      entries,
      payments: [{ from: 'taha', to: 'tayyab', amount: 500, status: 'received' }],
    })
    expect(t.members.taha.balance).toBe(0)
    expect(t.members.tayyab.balance).toBe(0)
  })

  it('received payments do not change paid or share', () => {
    const t = computeTrip({
      ...base,
      entries,
      payments: [{ from: 'taha', to: 'tayyab', amount: 500, status: 'received' }],
    })
    expect(t.members.taha).toMatchObject({ paid: 0, share: 500 })
  })
})

describe('pool numbers', () => {
  it('reports a short pool instead of a negative balance', () => {
    const t = computeTrip({
      ...base,
      entries: [
        { type: 'deposit', amount: 1000, member: 'taha' },
        { type: 'pool_spend', amount: 1400, shares: splitEqual(1400, people) },
      ],
    })
    expect(t.pool).toMatchObject({ collected: 1000, spent: 1400, left: 0, shortBy: 400 })
    expect(balancesSum(t)).toBe(0)
  })

  it('has no pool member or pool numbers when the pool is off', () => {
    const t = computeTrip({
      ...base,
      poolEnabled: false,
      entries: [{ type: 'expense', amount: 1000, paidBy: 'taha', shares: splitEqual(1000, people) }],
    })
    expect(t.pool).toBeNull()
    expect(t.members[POOL_ID]).toBeUndefined()
    expect(() =>
      computeTrip({ ...base, poolEnabled: false, entries: [{ type: 'deposit', amount: 1, member: 'taha' }] }),
    ).toThrow()
  })
})

describe('bad data is refused rather than silently breaking the math', () => {
  const bad: [string, LedgerEntry][] = [
    ['shares that do not add up', { type: 'expense', amount: 1000, paidBy: 'taha', shares: [{ memberId: 'taha', share: 999 }] }],
    ['a fractional amount', { type: 'deposit', amount: 10.5, member: 'taha' }],
    ['a zero amount', { type: 'deposit', amount: 0, member: 'taha' }],
    ['an unknown member', { type: 'deposit', amount: 100, member: 'stranger' }],
  ]
  it.each(bad)('rejects %s', (_, entry) => {
    expect(() => computeTrip({ ...base, entries: [entry] })).toThrow()
  })

  it('does not allow a real member called pool', () => {
    expect(() => computeTrip({ ...base, memberIds: ['pool', 'taha'], entries: [] })).toThrow()
  })
})

describe('settle', () => {
  it('matches the largest debtor with the largest creditor', () => {
    expect(settle({ a: 700, b: 300, c: -600, d: -400 })).toEqual([
      { from: 'c', to: 'a', amount: 600 },
      { from: 'd', to: 'a', amount: 100 },
      { from: 'd', to: 'b', amount: 300 },
    ])
  })

  it('breaks ties by member id so the order is stable', () => {
    expect(settle({ z: 100, y: 100, b: -100, a: -100 })).toEqual([
      { from: 'a', to: 'y', amount: 100 },
      { from: 'b', to: 'z', amount: 100 },
    ])
  })

  it('returns nothing when everyone is settled', () => {
    expect(settle({ a: 0, b: 0 })).toEqual([])
  })

  it('refuses balances that do not sum to 0', () => {
    expect(() => settle({ a: 100, b: -99 })).toThrow()
  })
})

// Seeded random generator so a failure can be reproduced exactly.
function random(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
}

describe('every trip sums to exactly 0', () => {
  it('holds for 500 random trips, before and after settling', () => {
    const rand = random(42)
    const int = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1))
    const pick = <T,>(list: T[]) => list[int(0, list.length - 1)]
    const subset = () => {
      const s = people.filter(() => rand() < 0.6)
      return s.length ? s : [pick(people)]
    }
    const randomShares = (amount: number): Share[] =>
      rand() < 0.5
        ? splitEqual(amount, subset())
        : splitByShares(amount, subset().map((memberId) => ({ memberId, weight: int(1, 4) })))

    for (let trip = 0; trip < 500; trip++) {
      const entries: LedgerEntry[] = []
      for (let i = int(1, 30); i > 0; i--) {
        const amount = int(1, 5_000_000)
        const kind = int(0, 3)
        if (kind === 0) entries.push({ type: 'expense', amount, paidBy: pick(people), shares: randomShares(amount) })
        if (kind === 1) entries.push({ type: 'deposit', amount, member: pick(people) })
        if (kind === 2) entries.push({ type: 'pool_spend', amount, spentBy: pick(people), shares: randomShares(amount) })
        if (kind === 3) entries.push({ type: 'handover', amount, from: pick(people), to: pick(people) })
      }

      const totals = computeTrip({ ...base, entries })
      expect(balancesSum(totals)).toBe(0)

      // Settling must need at most (people with a balance − 1) payments and clear everything.
      const payments: Payment[] = settle(balancesOf(totals.members)).map((p) => ({ ...p, status: 'received' }))
      const nonZero = Object.values(totals.members).filter((m) => m.balance !== 0).length
      expect(payments.length).toBeLessThanOrEqual(Math.max(0, nonZero - 1))

      const after = computeTrip({ ...base, entries, payments })
      expect(balancesSum(after)).toBe(0)
      for (const m of Object.values(after.members)) expect(m.balance).toBe(0)
    }
  })
})
