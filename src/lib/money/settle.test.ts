import { describe, expect, it } from 'vitest'
import { computeTrip, POOL_ID, type LedgerEntry } from './ledger'
import { settle, settleDirect, type SettlementPayment } from './settle'
import { splitEqual } from './split'

// The Mandarin hi-tea outing (10 Oct 2026), exactly as entered in the app.
const friends = ['tayyab', 'ummer', 'saleha', 'areej', 'ammar', 'meerab', 'shahid', 'younas']
const hiTea: LedgerEntry[] = [
  // Ammar paid the first InDrive, Rs 1,156, for Tayyab, Ammar and Ummer.
  { type: 'expense', amount: 115600, paidBy: 'ammar', shares: splitEqual(115600, ['tayyab', 'ammar', 'ummer']) },
  // Shahid paid the hi-tea bill, Rs 25,910, for all 8.
  { type: 'expense', amount: 2591000, paidBy: 'shahid', shares: splitEqual(2591000, friends) },
  // Tayyab paid the InDrive back, Rs 1,100, for Tayyab, Ummer and Ammar.
  { type: 'expense', amount: 110000, paidBy: 'tayyab', shares: splitEqual(110000, ['tayyab', 'ummer', 'ammar']) },
]

const rs = (p: SettlementPayment[]) => p.map((x) => `${x.from} → ${x.to} ${(x.amount / 100).toFixed(2)}`).sort()

/** Each person's net after the payments: must equal minus their balance. */
function netOf(payments: SettlementPayment[]) {
  const net: Record<string, number> = {}
  for (const p of payments) {
    net[p.from] = (net[p.from] ?? 0) + p.amount
    net[p.to] = (net[p.to] ?? 0) - p.amount
  }
  return net
}

describe('settleDirect: pay back whoever paid for you', () => {
  it('settles the hi-tea outing the way the group does it by hand', () => {
    expect(rs(settleDirect(hiTea))).toEqual(
      [
        'ummer → ammar 385.33', // first cab
        'ummer → tayyab 366.67', // second cab
        'ummer → shahid 3238.75',
        'tayyab → ammar 18.68', // Ammar paid 385.34 for Tayyab, Tayyab paid 366.66 for Ammar
        'tayyab → shahid 3238.75',
        'ammar → shahid 3238.75',
        'saleha → shahid 3238.75',
        'areej → shahid 3238.75',
        'meerab → shahid 3238.75',
        'younas → shahid 3238.75',
      ].sort(),
    )
  })

  it('leaves everyone with the same total as fewest payments', () => {
    const totals = computeTrip({ memberIds: friends, poolEnabled: false, creatorId: 'tayyab', entries: hiTea })
    const balances = Object.fromEntries(Object.entries(totals.members).map(([id, m]) => [id, m.balance]))
    for (const plan of [settleDirect(hiTea), settle(balances)]) {
      const net = netOf(plan)
      for (const id of friends) expect((net[id] ?? 0) + balances[id]).toBe(0)
    }
    expect(settle(balances)).toHaveLength(7)
    expect(settleDirect(hiTea)).toHaveLength(10)
  })

  it('counts confirmed payments, and only what is still owed remains', () => {
    const after = settleDirect(hiTea, [
      { from: 'ummer', to: 'ammar', amount: 38533 },
      { from: 'tayyab', to: 'shahid', amount: 100000 }, // paid part
    ])
    expect(rs(after)).not.toContain('ummer → ammar 385.33')
    expect(rs(after)).toContain('tayyab → shahid 2238.75')
  })

  it('returns leftover pool cash to whoever put in more than they used', () => {
    const entries: LedgerEntry[] = [
      { type: 'deposit', amount: 10000, member: 'a' },
      { type: 'deposit', amount: 10000, member: 'b' },
      { type: 'pool_spend', amount: 12000, shares: splitEqual(12000, ['a', 'b']) },
      { type: 'expense', amount: 3000, paidBy: 'a', shares: splitEqual(3000, ['a', 'b']) },
    ]
    expect(rs(settleDirect(entries))).toEqual(['b → a 15.00', 'pool → a 40.00', 'pool → b 40.00'].sort())
  })

  it('always matches every balance, on 500 random trips with a pool', () => {
    let seed = 7
    const rand = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648
      return seed % n
    }
    const people = ['a', 'b', 'c', 'd', 'e']
    for (let t = 0; t < 500; t++) {
      const entries: LedgerEntry[] = []
      for (let i = 0; i < 1 + rand(12); i++) {
        const who = people.filter(() => rand(2) === 0)
        const split = who.length ? who : ['a']
        const amount = 1 + rand(500000)
        const kind = rand(3)
        if (kind === 0) entries.push({ type: 'expense', amount, paidBy: people[rand(5)], shares: splitEqual(amount, split) })
        if (kind === 1) entries.push({ type: 'deposit', amount, member: people[rand(5)] })
        if (kind === 2) entries.push({ type: 'pool_spend', amount, shares: splitEqual(amount, split) })
      }
      const totals = computeTrip({ memberIds: people, poolEnabled: true, creatorId: 'a', entries })
      const net = netOf(settleDirect(entries))
      for (const id of [...people, POOL_ID]) expect((net[id] ?? 0) + totals.members[id].balance).toBe(0)
    }
  })
})
