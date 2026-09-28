import { describe, expect, it } from 'vitest'
import { seedData } from '../../data/seed'
import { buildTripView } from '../../data/tripView'
import { balancesSum, splitEqual } from '../../lib/money'
import { createEntries, editedEntry, paisaToTyped, type EntryFormValues } from './createEntries'

const people = ['tayyab', 'taha', 'ahmed', 'waiz']
const now = new Date(2026, 8, 28, 12, 0)
const form = (f: Partial<EntryFormValues>): EntryFormValues => ({
  tab: 'expense',
  tripId: 'swat',
  userId: 'user-tayyab',
  amount: 160000,
  title: 'Chairlift, Malam Jabba',
  note: '',
  paidBy: 'tayyab',
  depositor: 'tayyab',
  spentBy: 'ahmed',
  split: { split: { mode: 'equal', members: people }, shares: splitEqual(160000, people) },
  handover: null,
  ...f,
})

function applyTo(entries: ReturnType<typeof createEntries>) {
  const data = seedData()
  data.entries.push(...entries)
  return buildTripView(data, 'swat', 'user-tayyab')!
}

describe('createEntries', () => {
  it('saves a pool spend that the pool numbers pick up', () => {
    const entries = createEntries(form({ tab: 'pool' }), now)
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({ type: 'pool_spend', spentBy: 'ahmed', category: 'transport', date: '2026-09-28' })
    const view = applyTo(entries)
    expect(view.totals.pool?.left).toBe(420000)
    expect(balancesSum(view.totals)).toBe(0)
  })

  it('saves an expense paid by a person', () => {
    const [e] = createEntries(form({ tab: 'expense', title: '  Dinner  ' }), now)
    expect(e).toMatchObject({ type: 'expense', paidBy: 'tayyab', title: 'Dinner', category: 'food' })
    expect(balancesSum(applyTo([e]).totals)).toBe(0)
  })

  it('saves a deposit, and a handover when someone else now holds the cash', () => {
    const plain = createEntries(form({ tab: 'deposit', depositor: 'taha', amount: 1000000 }), now)
    expect(plain).toHaveLength(1)
    expect(applyTo(plain).totals.pool?.left).toBe(1580000)

    const withHandover = createEntries(
      form({ tab: 'deposit', depositor: 'taha', amount: 1000000, handover: { from: 'ahmed', to: 'taha', poolLeft: 580000 } }),
      now,
    )
    expect(withHandover.map((e) => e.type)).toEqual(['deposit', 'handover'])
    expect(withHandover[1]).toMatchObject({ amount: 1580000, fromMember: 'ahmed', toMember: 'taha' })
    const view = applyTo(withHandover)
    expect(view.totals.pool?.holder).toBe('taha')
    expect(balancesSum(view.totals)).toBe(0)
  })

  it('gives every entry its own id', () => {
    const a = createEntries(form({}), now)[0]
    const b = createEntries(form({}), now)[0]
    expect(a.id).not.toBe(b.id)
  })
})

describe('editing', () => {
  it('shows paisa the way the amount field does', () => {
    expect(paisaToTyped(327000)).toBe('3,270')
    expect(paisaToTyped(81750)).toBe('817.50')
    expect(paisaToTyped(5)).toBe('0.05')
  })

  it('keeps the id, category and date, and changes the rest', () => {
    const data = seedData()
    const dinner = data.entries.find((e) => e.title === 'Dinner at Marghazar')!
    const people3 = ['tayyab', 'taha', 'ahmed']
    const edited = editedEntry(
      dinner,
      form({ amount: 330000, title: 'Dinner', split: { split: { mode: 'equal', members: people3 }, shares: splitEqual(330000, people3) } }),
      now,
    )
    expect(edited).toMatchObject({ id: dinner.id, category: 'food', date: dinner.date, amount: 330000, title: 'Dinner', paidBy: 'tayyab' })
    expect(edited.shares).toHaveLength(3)
    expect(edited.updatedAt).toBe(now.toISOString())
  })
})
