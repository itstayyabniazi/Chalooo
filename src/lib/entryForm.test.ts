import { describe, expect, it } from 'vitest'
import { buildSplit, eachLabel, expenseSummary, guessCategory, poolSpendSummary, type SplitDraft } from './entryForm'

const order = ['tayyab', 'taha', 'ahmed', 'waiz']
const names: Record<string, string> = { tayyab: 'Tayyab', taha: 'Taha', ahmed: 'Ahmed', waiz: 'Waiz' }
const nameOf = (id: string) => names[id]
const draft = (d: Partial<SplitDraft>): SplitDraft => ({ mode: 'equal', selected: order, exact: {}, weights: {}, ...d })

describe('buildSplit', () => {
  it('asks for an amount first', () => {
    expect(buildSplit(null, draft({}), order, nameOf)).toEqual({ ok: false, reason: 'Enter an amount' })
  })

  it('splits equally in trip order, whatever order people were tapped', () => {
    const r = buildSplit(100000, draft({ selected: ['waiz', 'tayyab', 'taha'] }), order, nameOf)
    expect(r.ok && r.shares).toEqual([
      { memberId: 'tayyab', share: 33334 },
      { memberId: 'taha', share: 33333 },
      { memberId: 'waiz', share: 33333 },
    ])
  })

  it('needs at least one person in an equal split', () => {
    expect(buildSplit(1000, draft({ selected: [] }), order, nameOf)).toMatchObject({ ok: false, reason: 'Pick who to split with' })
  })

  it('explains the difference for exact amounts', () => {
    const under = buildSplit(260000, draft({ mode: 'exact', exact: { tayyab: '1300', taha: '1100' } }), order, nameOf)
    expect(under).toEqual({ ok: false, reason: 'Rs 200 left to assign' })
    const over = buildSplit(260000, draft({ mode: 'exact', exact: { tayyab: '1300', taha: '1350.50' } }), order, nameOf)
    expect(over).toEqual({ ok: false, reason: 'Rs 50.50 more than the total' })
  })

  it('accepts exact amounts that add up, skipping empty ones', () => {
    const r = buildSplit(260000, draft({ mode: 'exact', exact: { tayyab: '1300', taha: '1,300', ahmed: '', waiz: '0' } }), order, nameOf)
    expect(r).toMatchObject({ ok: true, shares: [{ memberId: 'tayyab', share: 130000 }, { memberId: 'taha', share: 130000 }] })
  })

  it('names the person whose exact amount is invalid', () => {
    expect(buildSplit(1000, draft({ mode: 'exact', exact: { ahmed: '12.345' } }), order, nameOf)).toEqual({
      ok: false,
      reason: 'Check the amount for Ahmed',
    })
  })

  it('weights shares and skips people with 0', () => {
    const r = buildSplit(100000, draft({ mode: 'shares', weights: { tayyab: 2, taha: 1, ahmed: 1, waiz: 0 } }), order, nameOf)
    expect(r.ok && r.shares.map((s) => s.share)).toEqual([50000, 25000, 25000])
  })
})

describe('summaries', () => {
  it('matches the expense sheet design', () => {
    const r = buildSplit(327000, draft({}), order, nameOf)
    expect(r.ok && expenseSummary(327000, r.shares, 'tayyab', 'tayyab', nameOf)).toBe('Rs 817.50 each. You lent Rs 2,452.50')
  })

  it('tells you what you owe when someone else paid', () => {
    const r = buildSplit(120000, draft({}), order, nameOf)
    expect(r.ok && expenseSummary(120000, r.shares, 'waiz', 'tayyab', nameOf)).toBe('Rs 300 each. You owe Waiz Rs 300')
  })

  it('shows a range when paisa do not divide evenly', () => {
    expect(eachLabel([{ memberId: 'a', share: 33334 }, { memberId: 'b', share: 33333 }])).toBe('Rs 333.33 to Rs 333.34 each')
  })

  it('matches the pool spend design', () => {
    const r = buildSplit(160000, draft({}), order, nameOf)
    expect(r.ok && poolSpendSummary(160000, r.shares, 580000)).toBe('Rs 400 each. Pool left after this: Rs 4,200')
  })

  it('warns when a pool spend is more than what is left', () => {
    const r = buildSplit(700000, draft({}), order, nameOf)
    expect(r.ok && poolSpendSummary(700000, r.shares, 580000)).toBe('Rs 1,750 each. Pool will be short by Rs 1,200')
  })
})

describe('guessCategory', () => {
  it.each([
    ['Dinner at Marghazar', 'food'],
    ['Chai at Madyan', 'food'],
    ['Hotel, Kalam', 'stay'],
    ['Guest house, Malam Jabba', 'stay'],
    ['Petrol, Mingora', 'petrol'],
    ['Jeep to Mahodand', 'transport'],
    ['Chairlift, Malam Jabba', 'transport'],
    ['Peaches', 'snacks'],
    ['Shawl from the bazaar', 'shopping'],
    ['Misc', 'other'],
  ])('%s → %s', (title, category) => {
    expect(guessCategory(title)).toBe(category)
  })
})
