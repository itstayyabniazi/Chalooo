// Invite links: /join/<code>. Joining claims an unclaimed name (keeping all
// its entries) or adds a new person. Only the owner resets claims or the link.
// With Supabase the same rules run on the server (supabase/migrations); these
// copies drive the sample-data mode.

import { newInviteCode } from '../lib/inviteCode'
import type { SettleMode } from '../lib/money'
import type { AppData } from './seed'
import type { Member, Role, Trip } from './types'

export type JoinState =
  | { status: 'invalid' }
  | { status: 'member'; trip: Trip; member: Member }
  | { status: 'choose'; trip: Trip; inviter: string; members: Member[] }

export function joinState(data: AppData, code: string, userId: string): JoinState {
  const trip = data.trips.find((t) => t.inviteCode === code)
  if (!trip) return { status: 'invalid' }
  const members = data.members.filter((m) => m.tripId === trip.id)
  const mine = members.find((m) => m.userId === userId)
  if (mine) return { status: 'member', trip, member: mine }
  const inviter = members.find((m) => m.id === trip.createdBy)?.name ?? 'A friend'
  return { status: 'choose', trip, inviter, members }
}

/** Claims an unclaimed name. Throws if the name is taken or the user is already in the trip. */
export function claimMember(data: AppData, tripId: string, memberId: string, userId: string, now: Date = new Date()): AppData {
  const trip = data.trips.find((t) => t.id === tripId)
  const member = data.members.find((m) => m.id === memberId && m.tripId === tripId)
  if (!trip || !member) throw new Error('That trip or name no longer exists')
  if (member.userId) throw new Error(`${member.name} has already been claimed`)
  if (data.members.some((m) => m.tripId === tripId && m.userId === userId)) throw new Error("You're already in this trip")
  return {
    ...data,
    members: data.members.map((m) =>
      m.id === memberId ? { ...m, userId, role: trip.inviteRole, joinedAt: now.toISOString() } : m,
    ),
  }
}

/** "I'm not on this list": adds the person as a new member. */
export function joinAsNew(data: AppData, tripId: string, name: string, userId: string, now: Date = new Date()): AppData {
  const trip = data.trips.find((t) => t.id === tripId)
  if (!trip) throw new Error('That trip no longer exists')
  const cleaned = name.trim().replace(/\s+/g, ' ')
  if (!cleaned) throw new Error('Enter your name')
  const members = data.members.filter((m) => m.tripId === tripId)
  if (members.some((m) => m.userId === userId)) throw new Error("You're already in this trip")
  if (members.some((m) => m.name.toLowerCase() === cleaned.toLowerCase())) {
    throw new Error(`${cleaned} is already on the list. Pick that name above, or use a different one.`)
  }
  const member: Member = {
    id: crypto.randomUUID(),
    tripId,
    name: cleaned,
    userId,
    role: trip.inviteRole,
    joinedAt: now.toISOString(),
  }
  return { ...data, members: [...data.members, member] }
}

function assertOwner(data: AppData, tripId: string, userId: string) {
  const me = data.members.find((m) => m.tripId === tripId && m.userId === userId)
  if (me?.role !== 'owner') throw new Error('Only the trip owner can do this')
}

/** Owner only: frees a wrongly claimed name so the right person can claim it. */
export function resetClaim(data: AppData, memberId: string, ownerUserId: string): AppData {
  const member = data.members.find((m) => m.id === memberId)
  if (!member) throw new Error('That name no longer exists')
  assertOwner(data, member.tripId, ownerUserId)
  if (member.role === 'owner') throw new Error("The owner's name can't be reset")
  return {
    ...data,
    members: data.members.map((m) => (m.id === memberId ? { ...m, userId: null, role: 'editor', joinedAt: null } : m)),
  }
}

/** Owner only: a new code, so the old link stops working immediately. */
export function resetInviteLink(data: AppData, tripId: string, ownerUserId: string): AppData {
  assertOwner(data, tripId, ownerUserId)
  return { ...data, trips: data.trips.map((t) => (t.id === tripId ? { ...t, inviteCode: newInviteCode() } : t)) }
}

/** Owner only: whether new people join as editors or viewers. */
export function setInviteRole(data: AppData, tripId: string, role: Extract<Role, 'editor' | 'viewer'>, ownerUserId: string): AppData {
  assertOwner(data, tripId, ownerUserId)
  return { ...data, trips: data.trips.map((t) => (t.id === tripId ? { ...t, inviteRole: role } : t)) }
}

/** Owner only: adds a friend who hasn't joined yet. */
export function addMember(data: AppData, tripId: string, name: string, ownerUserId: string): AppData {
  assertOwner(data, tripId, ownerUserId)
  const cleaned = name.trim().replace(/\s+/g, ' ')
  if (!cleaned) throw new Error('Enter a name')
  if (cleaned.length > 40) throw new Error('Keep the name under 40 characters')
  if (data.members.some((m) => m.tripId === tripId && m.name.toLowerCase() === cleaned.toLowerCase())) {
    throw new Error(`${cleaned} is already in this trip`)
  }
  const member: Member = { id: crypto.randomUUID(), tripId, name: cleaned, userId: null, role: 'editor', joinedAt: null }
  return { ...data, members: [...data.members, member] }
}

/** Owner only: makes someone an editor or a viewer. */
export function setMemberRole(data: AppData, memberId: string, role: Extract<Role, 'editor' | 'viewer'>, ownerUserId: string): AppData {
  const member = data.members.find((m) => m.id === memberId)
  if (!member) throw new Error('That name no longer exists')
  assertOwner(data, member.tripId, ownerUserId)
  if (member.role === 'owner') throw new Error("The owner's role can't be changed")
  return { ...data, members: data.members.map((m) => (m.id === memberId ? { ...m, role } : m)) }
}

/** Owner only: how Settle up plans payments. Locked once anyone has paid. */
export function setSettleMode(data: AppData, tripId: string, mode: SettleMode, ownerUserId: string): AppData {
  assertOwner(data, tripId, ownerUserId)
  if (data.payments.some((p) => p.tripId === tripId && p.status !== 'pending')) {
    throw new Error("Someone has already paid, so the plan can't change now")
  }
  return { ...data, trips: data.trips.map((t) => (t.id === tripId ? { ...t, settleMode: mode } : t)) }
}

/** Owner only: removes the trip and everything recorded in it. */
export function deleteTrip(data: AppData, tripId: string, ownerUserId: string): AppData {
  assertOwner(data, tripId, ownerUserId)
  const entryIds = new Set(data.entries.filter((e) => e.tripId === tripId).map((e) => e.id))
  return {
    ...data,
    trips: data.trips.filter((t) => t.id !== tripId),
    members: data.members.filter((m) => m.tripId !== tripId),
    entries: data.entries.filter((e) => !entryIds.has(e.id)),
    payments: data.payments.filter((p) => p.tripId !== tripId),
    activityLog: data.activityLog.filter((a) => a.tripId !== tripId),
  }
}

/** The shareable link, e.g. https://chalooo.app/join/k7Fq9xLm2Rt8 */
export function inviteUrl(code: string, origin: string = window.location.origin): string {
  return `${origin}/join/${code}`
}
