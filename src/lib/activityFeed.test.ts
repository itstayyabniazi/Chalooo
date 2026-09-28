import { describe, expect, it } from 'vitest'
import { seedData } from '../data/seed'
import type { PaymentRecord } from '../data/types'
import { buildFeed, depositBreakdown } from './activityFeed'

const data = seedData()
const entries = data.entries.filter((e) => e.tripId === 'swat')
const names: Record<string, string> = { tayyab: 'Tayyab', taha: 'Taha', ahmed: 'Ahmed', waiz: 'Waiz' }
const nameOf = (id: string) => names[id]

describe('activity feed', () => {
  const days = buildFeed(entries, [], 'all')

  it('groups by day, newest first, like the activity screen', () => {
    expect(days.map((d) => d.day)).toEqual(['2026-09-27', '2026-09-26', '2026-09-25', '2026-09-23'])
    const titles = days.map((d) => d.items.map((i) => (i.kind === 'entry' ? i.entry.title : i.kind)))
    expect(titles).toEqual([
      ['Snacks', 'Meals, day 2 and 3'],
      ['Peaches', 'Jeep to Mahodand'],
      ['Dinner at Marghazar', 'Petrol', 'Guest house, Malam Jabba', 'Cash handover'],
      ['Hotel, Kalam', 'Petrol, Mingora', 'deposits'],
    ])
  })

  it('folds same-day deposits into one row', () => {
    const group = days[3].items[2]
    expect(group.kind === 'deposits' && [group.entries.length, group.total]).toEqual([4, 4400000])
  })

  it('filters', () => {
    const count = (f: Parameters<typeof buildFeed>[2]) => buildFeed(entries, [], f).flatMap((d) => d.items).length
    expect(count('expenses')).toBe(5)
    expect(count('pool')).toBe(6) // 4 pool spends, 1 handover, 1 deposit group
    expect(count('payments')).toBe(0)
  })

  it('includes received payments under All and Payments only', () => {
    const paid: PaymentRecord = {
      id: 'p1', tripId: 'swat', from: 'taha', to: 'tayyab', amount: 661750, status: 'received',
      sentAt: null, receivedAt: '2026-09-28T12:00:00+05:00',
    }
    const pending = { ...paid, id: 'p2', status: 'sent' as const, receivedAt: null }
    expect(buildFeed(entries, [paid, pending], 'payments').flatMap((d) => d.items)).toHaveLength(1)
    expect(buildFeed(entries, [paid], 'all')[0].items[0].kind).toBe('payment')
  })

  it('searches', () => {
    const found = buildFeed(entries, [], 'all', (e) => e.title.toLowerCase().includes('petrol'))
    expect(found.flatMap((d) => d.items)).toHaveLength(2)
  })
})

describe('depositBreakdown', () => {
  const deposits = entries.filter((e) => e.type === 'deposit')

  it('matches the activity screen', () => {
    expect(depositBreakdown(deposits, nameOf)).toBe('Waiz 14,000, others 10,000 each')
  })

  it('handles equal and all-different amounts', () => {
    expect(depositBreakdown(deposits.slice(0, 3), nameOf)).toBe('10,000 each')
    const mixed = [deposits[0], { ...deposits[3] }, { ...deposits[1], amount: 500000 }]
    expect(depositBreakdown(mixed, nameOf)).toBe('Tayyab 10,000, Waiz 14,000, Taha 5,000')
  })
})
