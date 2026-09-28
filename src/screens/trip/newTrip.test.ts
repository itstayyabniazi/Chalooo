import { describe, expect, it } from 'vitest'
import { seedData } from '../../data/seed'
import { buildTripView } from '../../data/tripView'
import { buildNewTrip, suggestedFriends } from './newTrip'

describe('new trip', () => {
  it('suggests the friends from your latest trip', () => {
    expect(suggestedFriends(seedData(), 'user-tayyab')).toEqual(['Taha', 'Ahmed', 'Waiz'])
    expect(suggestedFriends(seedData(), 'user-nobody')).toEqual([])
  })

  it('makes you the owner, friends unclaimed editors, and you the pool holder', () => {
    const me = { id: 'user-tayyab', displayName: 'Tayyab Niazi' }
    const { trip, members } = buildNewTrip({ name: '  Naran   Trip ', poolEnabled: true, me, friends: ['Taha', 'Ahmed'] })
    expect(trip.name).toBe('Naran Trip')
    expect(trip.inviteCode).toHaveLength(22)
    expect(members.map((m) => [m.name, m.role, m.userId])).toEqual([
      ['Tayyab', 'owner', 'user-tayyab'],
      ['Taha', 'editor', null],
      ['Ahmed', 'editor', null],
    ])
    expect(trip.createdBy).toBe(members[0].id)

    const data = seedData()
    data.trips.push(trip)
    data.members.push(...members)
    const view = buildTripView(data, trip.id, 'user-tayyab')!
    expect(view.entries).toEqual([])
    expect(view.totals.pool).toMatchObject({ left: 0, holder: members[0].id })
  })
})
