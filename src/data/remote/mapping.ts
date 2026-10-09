// Translates between Supabase rows (snake_case, the pool as a real member row)
// and the app's shapes (camelCase, the pool as 'pool').

import type { Category } from '../../lib/categories'
import { POOL_ID, type Share, type Split } from '../../lib/money'
import type { AppData } from '../seed'
import type { ActivityLogRow, Entry, Member, PaymentAccount, PaymentRecord, Profile, Trip } from '../types'

export interface TripRow {
  id: string
  name: string
  currency: string
  pool_enabled: boolean
  invite_code: string
  invite_role: 'editor' | 'viewer'
  /** Missing before migration 0004. */
  settle_mode?: 'direct' | 'fewest'
  created_by: string | null
  created_at: string
}
export interface MemberRow {
  id: string
  trip_id: string
  name: string
  user_id: string | null
  role: 'owner' | 'editor' | 'viewer'
  is_pool: boolean
  joined_at: string | null
  created_at: string
}
export interface EntryRow {
  id: string
  trip_id: string
  type: Entry['type']
  amount: number
  title: string
  category: string
  date: string
  paid_by: string | null
  spent_by: string | null
  from_member: string | null
  to_member: string | null
  note: string
  split: Split | null
  created_by: string
  created_at: string
  updated_at: string
  deleted_at: string | null
}
export interface SplitRow {
  entry_id: string
  member_id: string
  share: number
}
export interface PaymentRow {
  id: string
  trip_id: string
  from_member: string
  to_member: string
  amount: number
  status: PaymentRecord['status']
  sent_at: string | null
  received_at: string | null
}
export interface AccountRow {
  id: string
  user_id: string
  kind: PaymentAccount['kind']
  account_title: string
  number_or_iban: string
  bank_name: string | null
  is_primary: boolean
}
export interface LogRow {
  id: string
  trip_id: string
  entry_id: string
  actor_user_id: string | null
  action: ActivityLogRow['action']
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  created_at: string
}
export interface ProfileRow {
  id: string
  display_name: string
}

export interface RemoteRows {
  profiles: ProfileRow[]
  trips: TripRow[]
  members: MemberRow[]
  entries: EntryRow[]
  splits: SplitRow[]
  payments: PaymentRow[]
  accounts: AccountRow[]
  log: LogRow[]
}

const CATEGORIES = new Set(['food', 'stay', 'transport', 'petrol', 'shopping', 'snacks', 'other'])
const asCategory = (c: unknown): Category => (typeof c === 'string' && CATEGORIES.has(c) ? (c as Category) : 'other')

/** Timestamps may arrive as ISO text or Date objects; normalise to ISO text. */
const iso = (t: string | Date) => new Date(t).toISOString()
const time = (t: string | Date) => new Date(t).getTime()
const isoOrNull = (t: string | null | undefined) => (t ? iso(t) : null)

/** An entry-shaped row from the history (jsonb snapshot), as far as the history screen needs it. */
function snapshotToEntry(row: Record<string, unknown> | null): Partial<Entry> | null {
  if (!row) return null
  const shares = Array.isArray(row.shares)
    ? (row.shares as { member_id: string; share: number }[]).map((s) => ({ memberId: s.member_id, share: Number(s.share) }))
    : undefined
  return {
    amount: row.amount === undefined ? undefined : Number(row.amount),
    title: row.title as string | undefined,
    category: row.category === undefined ? undefined : asCategory(row.category),
    paidBy: (row.paid_by as string | null | undefined) ?? (row.paid_by === null ? null : undefined),
    spentBy: (row.spent_by as string | null | undefined) ?? (row.spent_by === null ? null : undefined),
    note: row.note as string | undefined,
    shares,
  }
}

export function rowsToAppData(rows: RemoteRows): AppData {
  const poolByTrip = new Map(rows.members.filter((m) => m.is_pool).map((m) => [m.trip_id, m.id]))
  const poolIds = new Set(poolByTrip.values())
  const toApp = (memberId: string) => (poolIds.has(memberId) ? POOL_ID : memberId)

  const sharesByEntry = new Map<string, Share[]>()
  for (const s of rows.splits) {
    const list = sharesByEntry.get(s.entry_id) ?? []
    list.push({ memberId: s.member_id, share: Number(s.share) })
    sharesByEntry.set(s.entry_id, list)
  }

  // Keep splits in the trip's member order, so leftover-paisa order and lists match the split.
  const memberOrder = new Map(
    [...rows.members].sort((a, b) => time(a.created_at) - time(b.created_at)).map((m, i) => [m.id, i]),
  )

  const trips: Trip[] = rows.trips.map((t) => ({
    id: t.id,
    name: t.name,
    poolEnabled: t.pool_enabled,
    inviteCode: t.invite_code,
    inviteRole: t.invite_role,
    settleMode: t.settle_mode ?? 'direct',
    createdBy: t.created_by ?? '',
    createdAt: iso(t.created_at),
    poolMemberId: poolByTrip.get(t.id) ?? null,
  }))

  const members: Member[] = rows.members
    .filter((m) => !m.is_pool)
    .sort((a, b) => time(a.created_at) - time(b.created_at))
    .map((m) => ({ id: m.id, tripId: m.trip_id, name: m.name, userId: m.user_id, role: m.role, joinedAt: isoOrNull(m.joined_at) }))

  const entries: Entry[] = rows.entries.map((e) => ({
    id: e.id,
    tripId: e.trip_id,
    type: e.type,
    amount: Number(e.amount),
    title: e.title,
    category: asCategory(e.category),
    date: e.date,
    paidBy: e.paid_by,
    spentBy: e.spent_by,
    fromMember: e.from_member,
    toMember: e.to_member,
    note: e.note,
    split: e.split,
    shares: (sharesByEntry.get(e.id) ?? []).sort((a, b) => (memberOrder.get(a.memberId) ?? 0) - (memberOrder.get(b.memberId) ?? 0)),
    createdBy: e.created_by,
    createdAt: iso(e.created_at),
    updatedAt: iso(e.updated_at),
    deletedAt: isoOrNull(e.deleted_at),
  }))

  const payments: PaymentRecord[] = rows.payments.map((p) => ({
    id: p.id,
    tripId: p.trip_id,
    from: toApp(p.from_member),
    to: toApp(p.to_member),
    amount: Number(p.amount),
    status: p.status,
    sentAt: isoOrNull(p.sent_at),
    receivedAt: isoOrNull(p.received_at),
  }))

  const paymentAccounts: PaymentAccount[] = rows.accounts.map((a) => ({
    id: a.id,
    userId: a.user_id,
    kind: a.kind,
    accountTitle: a.account_title,
    numberOrIban: a.number_or_iban,
    bankName: a.bank_name,
    isPrimary: a.is_primary,
  }))

  const activityLog: ActivityLogRow[] = rows.log.map((l) => ({
    id: l.id,
    tripId: l.trip_id,
    entryId: l.entry_id,
    actorUserId: l.actor_user_id ?? '',
    action: l.action,
    before: snapshotToEntry(l.before),
    after: snapshotToEntry(l.after),
    createdAt: iso(l.created_at),
  }))

  const profiles: Profile[] = rows.profiles.map((p) => ({ id: p.id, displayName: p.display_name }))

  return { profiles, trips, members, entries, payments, paymentAccounts, activityLog }
}

/** An app entry as save_entry() expects it: (entry json, shares json). */
export function entryToRpc(e: Entry): { p_entry: Record<string, unknown>; p_shares: { member_id: string; share: number }[] } {
  return {
    p_entry: {
      id: e.id,
      trip_id: e.tripId,
      type: e.type,
      amount: e.amount,
      title: e.title,
      category: e.category,
      date: e.date,
      paid_by: e.paidBy,
      spent_by: e.spentBy,
      from_member: e.fromMember,
      to_member: e.toMember,
      note: e.note,
      split: e.split,
      created_at: e.createdAt,
    },
    p_shares: e.shares.map((s) => ({ member_id: s.memberId, share: s.share })),
  }
}

/** The database id for a member the app may call 'pool'. */
export function memberToDb(memberId: string, trip: Pick<Trip, 'poolMemberId'>): string {
  if (memberId !== POOL_ID) return memberId
  if (!trip.poolMemberId) throw new Error('This trip has no pool')
  return trip.poolMemberId
}
