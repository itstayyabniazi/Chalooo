import { describe, expect, it } from 'vitest'
import { addMember, claimMember, deleteTrip, joinAsNew, joinState, resetClaim, resetInviteLink, setInviteRole, setMemberRole } from './invites'
import { seedData } from './seed'

const now = new Date('2026-09-29T10:00:00Z')

describe('invites', () => {
  it('rejects unknown codes', () => {
    expect(joinState(seedData(), 'nope', 'user-hamza')).toEqual({ status: 'invalid' })
  })

  it('recognises people already in the trip', () => {
    expect(joinState(seedData(), 'k7Fq9xLm2Rt8', 'user-tayyab')).toMatchObject({ status: 'member', member: { id: 'tayyab' } })
  })

  it('lets a new person claim an unclaimed name, keeping its entries', () => {
    const data = seedData()
    const state = joinState(data, 'Qm3zP8vT1xYw', 'user-hamza')
    expect(state).toMatchObject({ status: 'choose', inviter: 'Taha' })
    const after = claimMember(data, 'cafe', 'cafe-hamza', 'user-hamza', now)
    expect(after.members.find((m) => m.id === 'cafe-hamza')).toMatchObject({ userId: 'user-hamza', role: 'editor', joinedAt: now.toISOString() })
    expect(joinState(after, 'Qm3zP8vT1xYw', 'user-hamza')).toMatchObject({ status: 'member' })
  })

  it('locks a claimed name', () => {
    const after = claimMember(seedData(), 'cafe', 'cafe-hamza', 'user-hamza', now)
    expect(() => claimMember(after, 'cafe', 'cafe-hamza', 'user-bilal', now)).toThrow('already been claimed')
    expect(() => claimMember(seedData(), 'swat', 'taha', 'user-bilal', now)).toThrow('already been claimed')
  })

  it('does not let one person hold two names', () => {
    const data = seedData()
    data.members.find((m) => m.id === 'waiz')!.userId = null
    expect(() => claimMember(data, 'swat', 'waiz', 'user-taha', now)).toThrow("already in this trip")
  })

  it('adds someone who is not on the list, with the invite role', () => {
    let data = seedData()
    data = setInviteRole(data, 'swat', 'viewer', 'user-tayyab')
    data = joinAsNew(data, 'swat', '  Bilal ', 'user-bilal', now)
    expect(data.members.find((m) => m.userId === 'user-bilal')).toMatchObject({ tripId: 'swat', name: 'Bilal', role: 'viewer' })
    expect(() => joinAsNew(seedData(), 'swat', 'taha', 'user-bilal', now)).toThrow('already on the list')
  })

  it('lets only the owner reset a claim or the link', () => {
    const data = seedData()
    const reset = resetClaim(data, 'taha', 'user-tayyab')
    expect(reset.members.find((m) => m.id === 'taha')).toMatchObject({ userId: null, joinedAt: null })
    expect(() => resetClaim(data, 'waiz', 'user-taha')).toThrow('Only the trip owner')
    expect(() => resetClaim(data, 'tayyab', 'user-tayyab')).toThrow("owner's name")

    const newLink = resetInviteLink(data, 'swat', 'user-tayyab')
    const code = newLink.trips.find((t) => t.id === 'swat')!.inviteCode
    expect(code).not.toBe('k7Fq9xLm2Rt8')
    expect(joinState(newLink, 'k7Fq9xLm2Rt8', 'user-hamza')).toEqual({ status: 'invalid' })
    expect(() => resetInviteLink(data, 'swat', 'user-waiz')).toThrow('Only the trip owner')
  })

  it('lets only the owner add friends, change roles and delete the trip', () => {
    const data = seedData()
    expect(() => addMember(data, 'swat', 'Zain', 'user-taha')).toThrow('Only the trip owner')
    const added = addMember(data, 'swat', '  Zain ', 'user-tayyab')
    expect(added.members.find((m) => m.name === 'Zain')).toMatchObject({ tripId: 'swat', userId: null, role: 'editor' })
    expect(() => addMember(added, 'swat', 'zain', 'user-tayyab')).toThrow('already in this trip')

    expect(setMemberRole(data, 'taha', 'viewer', 'user-tayyab').members.find((m) => m.id === 'taha')?.role).toBe('viewer')
    expect(() => setMemberRole(data, 'taha', 'viewer', 'user-taha')).toThrow('Only the trip owner')
    expect(() => setMemberRole(data, 'tayyab', 'viewer', 'user-tayyab')).toThrow("owner's role")

    expect(() => deleteTrip(data, 'swat', 'user-taha')).toThrow('Only the trip owner')
    const gone = deleteTrip(data, 'swat', 'user-tayyab')
    expect(gone.trips.some((t) => t.id === 'swat')).toBe(false)
    expect(gone.members.some((m) => m.tripId === 'swat')).toBe(false)
    expect(gone.entries.some((e) => e.tripId === 'swat')).toBe(false)
    expect(gone.trips).toHaveLength(data.trips.length - 1)
  })
})
