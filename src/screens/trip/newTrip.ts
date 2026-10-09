import type { AppData } from '../../data/seed'
import type { Member, Profile, Trip } from '../../data/types'
import { newInviteCode } from '../../lib/inviteCode'

/** Friends from your most recent trip, as a starting list for a new one. */
export function suggestedFriends(data: AppData, userId: string): string[] {
  const myTrips = data.trips
    .filter((t) => data.members.some((m) => m.tripId === t.id && m.userId === userId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const latest = myTrips[0]
  if (!latest) return []
  return data.members.filter((m) => m.tripId === latest.id && m.userId !== userId).map((m) => m.name)
}

/** The new trip and its members: you as owner, friends as unclaimed editors. */
export function buildNewTrip(
  input: { name: string; poolEnabled: boolean; me: Profile; friends: string[] },
  now: Date = new Date(),
): { trip: Trip; members: Member[] } {
  const tripId = crypto.randomUUID()
  const at = now.toISOString()
  const mine: Member = {
    id: crypto.randomUUID(),
    tripId,
    name: input.me.displayName.split(' ')[0],
    userId: input.me.id,
    role: 'owner',
    joinedAt: at,
  }
  const others: Member[] = input.friends.map((name) => ({ id: crypto.randomUUID(), tripId, name, userId: null, role: 'editor', joinedAt: null }))
  return {
    trip: {
      id: tripId,
      name: input.name.trim().replace(/\s+/g, ' '),
      poolEnabled: input.poolEnabled,
      inviteCode: newInviteCode(),
      inviteRole: 'editor',
      settleMode: 'direct',
      createdBy: mine.id,
      createdAt: at,
    },
    members: [mine, ...others],
  }
}
