import { createContext, useContext } from 'react'
import type { PaymentStatus, SettleMode } from '../lib/money'
import type { AppData } from './seed'
import type { SettleRow } from './settleRows'
import type { Entry, PaymentAccount, Preferences, Profile } from './types'

export interface NewTrip {
  name: string
  poolEnabled: boolean
  /** Friends' names, in order. */
  friends: string[]
}

/** What the join page shows for an invite code. */
export interface JoinPreview {
  tripId: string
  name: string
  inviter: string
  /** Set when you're already in the trip. */
  myMemberId: string | null
  members: { id: string; name: string; claimed: boolean }[]
}

/** Offline state, for the Waiting to sync tags and the offline banner. */
export interface SyncInfo {
  online: boolean
  /** Entries with changes saved on this phone but not on the server yet. */
  unsynced: ReadonlySet<string>
  /** When data last came from the server (ISO), or null if never / not synced. */
  syncedAt: string | null
}

export type Result<T = void> = { ok: true; value: T } | { ok: false; error: string }

export interface Store {
  data: AppData
  me: Profile
  /** 'local' runs on sample data in this browser; 'remote' is Supabase. */
  mode: 'local' | 'remote'
  sync: SyncInfo
  /** A problem saving something, shown at the bottom of the screen. */
  notice: string | null
  dismissNotice: () => void

  // Entries and payments update the screen straight away; a failed save shows a notice.
  addEntry: (entry: Entry) => void
  updateEntry: (entry: Entry) => void
  deleteEntry: (entryId: string) => void
  setPaymentStatus: (tripId: string, row: SettleRow, status: PaymentStatus) => void

  createTrip: (trip: NewTrip) => Promise<Result<string>>
  updateDisplayName: (name: string) => Promise<Result>
  addPaymentAccount: (account: Omit<PaymentAccount, 'id' | 'userId'>) => Promise<Result>
  deletePaymentAccount: (accountId: string) => Promise<Result>

  previewJoin: (code: string) => Promise<JoinPreview | null>
  claimName: (code: string, memberId: string) => Promise<Result<string>>
  joinAsNewMember: (code: string, name: string) => Promise<Result<string>>
  resetMemberClaim: (memberId: string) => Promise<Result>
  resetTripInvite: (tripId: string) => Promise<Result>
  setTripInviteRole: (tripId: string, role: 'editor' | 'viewer') => Promise<Result>
  addTripMember: (tripId: string, name: string) => Promise<Result>
  setMemberRole: (memberId: string, role: 'editor' | 'viewer') => Promise<Result>
  deleteTrip: (tripId: string) => Promise<Result>
  setSettleMode: (tripId: string, mode: SettleMode) => Promise<Result>

  // Kept on this phone only.
  preferences: Preferences
  setPreferences: (prefs: Partial<Preferences>) => void
}

export const StoreContext = createContext<Store | null>(null)

export function useStore(): Store {
  const store = useContext(StoreContext)
  if (!store) throw new Error('useStore must be used inside <StoreProvider>')
  return store
}

export const ok = <T,>(value: T): Result<T> => ({ ok: true, value })
export const fail = (e: unknown): { ok: false; error: string } => ({
  ok: false,
  error: e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : 'Something went wrong',
})
