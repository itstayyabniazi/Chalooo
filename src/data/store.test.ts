import { describe, expect, it } from 'vitest'
import { balancesSum } from '../lib/money'
import { seedData } from './seed'
import { buildTripView } from './tripView'

const data = seedData()

describe('every trip in the app', () => {
  it.each(data.trips.map((t) => [t.name, t.id]))('%s sums to exactly 0', (_, id) => {
    const view = buildTripView(data, id, 'user-tayyab')!
    expect(balancesSum(view.totals)).toBe(0)
  })
})

describe('seeded trips', () => {
  it('Swat Trip matches the design numbers', () => {
    const view = buildTripView(data, 'swat', 'user-tayyab')!
    expect(view.me?.id).toBe('tayyab')
    expect(view.totals.members.tayyab.balance).toBe(1455250)
    expect(view.totals.pool).toMatchObject({ left: 580000, holder: 'ahmed' })
    expect(view.settlement).toHaveLength(4)
    expect(view.mainCategory).toBe('stay')
  })

  it('Café Fridays: you owe Rs 450', () => {
    const view = buildTripView(data, 'cafe', 'user-tayyab')!
    expect(view.totals.members[view.me!.id].balance).toBe(-45000)
    expect(view.totals.pool).toBeNull()
  })

  it('Murree weekend is fully settled', () => {
    const view = buildTripView(data, 'murree', 'user-tayyab')!
    expect(view.settlement).toEqual([])
    for (const m of Object.values(view.totals.members)) expect(m.balance).toBe(0)
  })

  it('uses the biggest spending category as the trip icon, like the design', () => {
    expect(buildTripView(data, 'cafe', 'user-tayyab')!.mainCategory).toBe('food')
    expect(buildTripView(data, 'murree', 'user-tayyab')!.mainCategory).toBe('transport')
  })

  it('ignores deleted entries', () => {
    const copy = seedData()
    copy.entries.find((e) => e.title === 'Snacks')!.deletedAt = '2026-09-28T10:00:00Z'
    const view = buildTripView(copy, 'swat', 'user-tayyab')!
    expect(view.totals.members.waiz.balance).toBe(153250 - 120000 + 30000)
    expect(balancesSum(view.totals)).toBe(0)
  })
})
