import { createContext, useContext } from 'react'
import type { AppData } from './seed'
import type { Entry, Member, PaymentAccount, PaymentRecord, Preferences, Profile, Trip } from './types'

export interface Store {
  data: AppData
  me: Profile
  addEntry: (entry: Entry) => void
  updateEntry: (entry: Entry) => void
  deleteEntry: (entryId: string) => void
  createTrip: (trip: Trip, members: Member[]) => void
  upsertPayment: (payment: PaymentRecord) => void
  preferences: Preferences
  setPreferences: (prefs: Partial<Preferences>) => void
  updateDisplayName: (name: string) => void
  addPaymentAccount: (account: PaymentAccount) => void
  deletePaymentAccount: (accountId: string) => void
  /** Invite actions return an error message, or null when they worked. */
  claimName: (tripId: string, memberId: string) => string | null
  joinAsNewMember: (tripId: string, name: string) => string | null
  resetMemberClaim: (memberId: string) => string | null
  resetTripInvite: (tripId: string) => string | null
  setTripInviteRole: (tripId: string, role: 'editor' | 'viewer') => string | null
}

export const StoreContext = createContext<Store | null>(null)

export function useStore(): Store {
  const store = useContext(StoreContext)
  if (!store) throw new Error('useStore must be used inside <StoreProvider>')
  return store
}
