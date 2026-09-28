import { describe, expect, it } from 'vitest'
import { seedData } from '../data/seed'
import { entrySubtitle, entryTitle, viewerEffect } from './describe'

const data = seedData()
const names = Object.fromEntries(data.members.map((m) => [m.id, m.name]))
const ctx = { viewerId: 'tayyab', nameOf: (id: string) => names[id] ?? id }
const byTitle = (title: string) => data.entries.find((e) => e.tripId === 'swat' && e.title === title)!

// Expected wording comes from design/screens/07-activity.html.
describe('entry descriptions match the activity screen', () => {
  it.each([
    ['Snacks', 'Waiz paid, 4 ways', { kind: 'owe', amount: 30000 }],
    ['Meals, day 2 and 3', 'Pool, spent by Ahmed', { kind: 'pool' }],
    ['Peaches', 'You paid, you and Taha', { kind: 'lent', amount: 130000 }],
    ['Jeep to Mahodand', 'Pool, spent by Ahmed', { kind: 'pool' }],
    ['Dinner at Marghazar', 'You paid, 4 ways', { kind: 'lent', amount: 245250 }],
    ['Petrol', 'You paid, you and Taha', { kind: 'lent', amount: 165000 }],
    ['Guest house, Malam Jabba', 'You paid, 4 ways', { kind: 'lent', amount: 900000 }],
    ['Hotel, Kalam', 'Pool, spent by you', { kind: 'pool' }],
  ])('%s', (title, subtitle, effect) => {
    const e = byTitle(title)
    expect(entrySubtitle(e, ctx)).toBe(subtitle)
    expect(viewerEffect(e, ctx.viewerId)).toEqual(effect)
  })

  it('names handovers after where the cash went', () => {
    const handover = data.entries.find((e) => e.type === 'handover')!
    expect(entryTitle(handover, ctx)).toBe('Cash handed to Ahmed')
    expect(entrySubtitle(handover, ctx)).toBe('Pool cash, from you')
  })

  it('puts the viewer first in two-person splits', () => {
    const peaches = byTitle('Peaches')
    const reversed = { ...peaches, shares: [...peaches.shares].reverse() }
    expect(entrySubtitle(reversed, ctx)).toBe('You paid, you and Taha')
    expect(entrySubtitle(peaches, { ...ctx, viewerId: 'waiz' })).toBe('Tayyab paid, Tayyab and Taha')
  })

  it('shows nothing owed when the viewer is not in the split', () => {
    expect(viewerEffect(byTitle('Peaches'), 'waiz')).toEqual({ kind: 'none' })
  })
})
