// Every read and write the app makes to Supabase. Row Level Security on the
// server decides what each person may see and change.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { PaymentStatus, SettleMode } from '../../lib/money'
import type { JoinPreview, NewTrip } from '../storeContext'
import type { Entry, PaymentAccount, Trip } from '../types'
import { entryToRpc, memberToDb, type RemoteRows } from './mapping'

/** Throws the Supabase error, so callers can show its message. */
function check<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(error.message)
  return data
}

/** Everything the signed-in person can see, in one go. */
export async function loadAll(sb: SupabaseClient): Promise<RemoteRows> {
  const [profiles, trips, members, entries, splits, payments, accounts, log] = await Promise.all([
    sb.from('profiles').select('id, display_name'),
    sb.from('trips').select('*'),
    sb.from('members').select('*'),
    sb.from('entries').select('*'),
    sb.from('entry_splits').select('*'),
    sb.from('payments').select('*'),
    sb.from('payment_accounts').select('*'),
    sb.from('activity_log').select('*').order('created_at'),
  ])
  return {
    profiles: check(profiles) ?? [],
    trips: check(trips) ?? [],
    members: check(members) ?? [],
    entries: check(entries) ?? [],
    splits: check(splits) ?? [],
    payments: check(payments) ?? [],
    accounts: check(accounts) ?? [],
    log: check(log) ?? [],
  }
}

export async function saveEntry(sb: SupabaseClient, entry: Entry) {
  check(await sb.rpc('save_entry', entryToRpc(entry)))
}

export async function deleteEntry(sb: SupabaseClient, entryId: string) {
  check(await sb.rpc('delete_entry', { p_id: entryId }))
}

export async function setPaymentStatus(
  sb: SupabaseClient,
  trip: Trip,
  pair: { from: string; to: string; amount: number },
  status: PaymentStatus,
) {
  check(
    await sb.rpc('set_payment_status', {
      p_trip: trip.id,
      p_from: memberToDb(pair.from, trip),
      p_to: memberToDb(pair.to, trip),
      p_amount: pair.amount,
      p_status: status,
    }),
  )
}

export async function createTrip(sb: SupabaseClient, trip: NewTrip, myName: string): Promise<string> {
  return check(
    await sb.rpc('create_trip', { p_name: trip.name, p_pool_enabled: trip.poolEnabled, p_my_name: myName, p_friends: trip.friends }),
  ) as string
}

export async function updateDisplayName(sb: SupabaseClient, userId: string, name: string) {
  check(await sb.from('profiles').update({ display_name: name }).eq('id', userId))
}

export async function addPaymentAccount(sb: SupabaseClient, userId: string, a: Omit<PaymentAccount, 'id' | 'userId'>) {
  // Only one primary account: clear the old one first.
  if (a.isPrimary) check(await sb.from('payment_accounts').update({ is_primary: false }).eq('user_id', userId).eq('is_primary', true))
  check(
    await sb.from('payment_accounts').insert({
      kind: a.kind,
      account_title: a.accountTitle,
      number_or_iban: a.numberOrIban,
      bank_name: a.bankName,
      is_primary: a.isPrimary,
    }),
  )
}

export async function deletePaymentAccount(sb: SupabaseClient, account: PaymentAccount, nextPrimaryId: string | null) {
  check(await sb.from('payment_accounts').delete().eq('id', account.id))
  if (account.isPrimary && nextPrimaryId) check(await sb.from('payment_accounts').update({ is_primary: true }).eq('id', nextPrimaryId))
}

export async function previewJoin(sb: SupabaseClient, code: string): Promise<JoinPreview | null> {
  const data = check(await sb.rpc('join_preview', { p_code: code })) as {
    trip_id: string
    name: string
    inviter: string | null
    my_member_id: string | null
    members: { id: string; name: string; claimed: boolean }[]
  } | null
  if (!data) return null
  return { tripId: data.trip_id, name: data.name, inviter: data.inviter ?? 'A friend', myMemberId: data.my_member_id, members: data.members }
}

export async function claimName(sb: SupabaseClient, code: string, memberId: string): Promise<string> {
  return check(await sb.rpc('claim_member', { p_code: code, p_member: memberId })) as string
}

export async function joinAsNew(sb: SupabaseClient, code: string, name: string): Promise<string> {
  return check(await sb.rpc('join_as_new', { p_code: code, p_name: name })) as string
}

export async function resetClaim(sb: SupabaseClient, memberId: string) {
  check(await sb.rpc('reset_claim', { p_member: memberId }))
}

export async function resetInvite(sb: SupabaseClient, tripId: string) {
  check(await sb.rpc('reset_invite', { p_trip: tripId }))
}

export async function setInviteRole(sb: SupabaseClient, tripId: string, role: 'editor' | 'viewer') {
  check(await sb.rpc('set_invite_role', { p_trip: tripId, p_role: role }))
}

export async function setSettleMode(sb: SupabaseClient, tripId: string, mode: SettleMode) {
  check(await sb.rpc('set_settle_mode', { p_trip: tripId, p_mode: mode }))
}

export async function addMember(sb: SupabaseClient, tripId: string, name: string) {
  check(await sb.rpc('add_member', { p_trip: tripId, p_name: name }))
}

export async function setMemberRole(sb: SupabaseClient, memberId: string, role: 'editor' | 'viewer') {
  check(await sb.rpc('set_member_role', { p_member: memberId, p_role: role }))
}

/** Owner only (Row Level Security checks it). Everything in the trip goes with it. */
export async function deleteTrip(sb: SupabaseClient, tripId: string) {
  const deleted = check(await sb.from('trips').delete().eq('id', tripId).select('id'))
  if (!deleted?.length) throw new Error('Only the trip owner can delete this trip')
}
