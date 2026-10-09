// The sample-data store: runs entirely in this browser. Used when Supabase
// isn't configured (and by the tests). Changes survive a refresh; open any page
// with ?reset=1 to go back to the sample data.

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { migrateAccount } from '../lib/accounts'
import type { PaymentStatus, SettleMode } from '../lib/money'
import { buildNewTrip } from '../screens/trip/newTrip'
import { STORAGE_KEY, VIEW_AS_KEY } from './devParams'
import * as invites from './invites'
import { useOnline } from './offline/useOnline'
import * as ops from './ops'
import { usePhonePreferences } from './preferences'
import { currentUser, seedData, type AppData } from './seed'
import type { SettleRow } from './settleRows'
import { fail, ok, StoreContext, type JoinPreview, type NewTrip, type Result, type Store, type SyncInfo } from './storeContext'
import type { Entry, PaymentAccount, Profile } from './types'

/** Developer helper: ?as=taha shows the app as Taha (remembered for the tab). A new name becomes a new person. */
function devViewer(profiles: Profile[]): Profile {
  if (!import.meta.env.DEV) return currentUser
  try {
    const key = sessionStorage.getItem(VIEW_AS_KEY)?.toLowerCase()
    if (!key) return currentUser
    return profiles.find((p) => p.id === `user-${key}`) ?? { id: `user-${key}`, displayName: key.charAt(0).toUpperCase() + key.slice(1) }
  } catch {
    return currentUser
  }
}

function loadData(): AppData {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) {
      // Fill in anything added to the data shape since it was saved.
      const data: AppData = { ...seedData(), ...(JSON.parse(saved) as Partial<AppData>) }
      return { ...data, paymentAccounts: data.paymentAccounts.map(migrateAccount) }
    }
  } catch {
    // Storage blocked or corrupted: fall back to the sample data.
  }
  return seedData()
}

// Sample data lives only in this browser, but going offline still behaves like
// the real app: entries added meanwhile show Waiting to sync until signal returns.
const FAKE_UPLOAD_MS = 800

export function LocalStoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => {
    const loaded = loadData()
    const viewer = devViewer(loaded.profiles)
    return loaded.profiles.some((p) => p.id === viewer.id) ? loaded : { ...loaded, profiles: [...loaded.profiles, viewer] }
  })
  const [viewerId] = useState(() => devViewer(data.profiles).id)
  const me = data.profiles.find((p) => p.id === viewerId) ?? currentUser
  const [preferences, setPreferences] = usePhonePreferences(viewerId)
  const online = useOnline()
  const [unsynced, setUnsynced] = useState<ReadonlySet<string>>(new Set())
  const [syncedAt, setSyncedAt] = useState(() => new Date().toISOString())
  const markUnsynced = useCallback((id: string) => {
    if (!navigator.onLine) setUnsynced((ids) => new Set(ids).add(id))
  }, [])
  // Back online: "upload" after a moment.
  useEffect(() => {
    if (!online) return
    const timer = setTimeout(() => {
      setUnsynced(new Set())
      setSyncedAt(new Date().toISOString())
    }, FAKE_UPLOAD_MS)
    return () => clearTimeout(timer)
  }, [online])
  const sync = useMemo<SyncInfo>(() => ({ online, unsynced, syncedAt }), [online, unsynced, syncedAt])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch {
      // Private mode or storage full: the app still works, changes just won't survive a refresh.
    }
  }, [data])

  // Runs a rule against the current data, keeping the result or reporting its error.
  const attempt = useCallback(
    <T,>(change: (d: AppData) => { data: AppData; value: T }): Result<T> => {
      try {
        const { data: next, value } = change(data)
        setData(next)
        return ok(value)
      } catch (e) {
        return fail(e)
      }
    },
    [data],
  )

  const store = useMemo<Store>(() => {
    const tripIdFor = (code: string) => data.trips.find((t) => t.inviteCode === code)?.id ?? ''
    return {
      data,
      me,
      mode: 'local',
      sync,
      notice: null,
      dismissNotice: () => {},
      preferences,
      setPreferences,

      addEntry: (entry: Entry) => {
        markUnsynced(entry.id)
        setData((d) => ops.addEntry(d, entry))
      },
      updateEntry: (entry: Entry) => {
        markUnsynced(entry.id)
        setData((d) => ops.updateEntry(d, entry, viewerId))
      },
      deleteEntry: (entryId: string) => {
        markUnsynced(entryId)
        setData((d) => ops.deleteEntry(d, entryId, viewerId, new Date().toISOString()))
      },
      setPaymentStatus: (tripId: string, row: SettleRow, status: PaymentStatus) =>
        setData((d) => ops.setPaymentStatus(d, tripId, row, status, new Date())),

      createTrip: async (trip: NewTrip) =>
        attempt((d) => {
          const built = buildNewTrip({ ...trip, me })
          return { data: { ...d, trips: [...d.trips, built.trip], members: [...d.members, ...built.members] }, value: built.trip.id }
        }),
      updateDisplayName: async (name: string) => attempt((d) => ({ data: ops.setDisplayName(d, viewerId, name), value: undefined })),
      addPaymentAccount: async (account: Omit<PaymentAccount, 'id' | 'userId'>) =>
        attempt((d) => ({ data: ops.addPaymentAccount(d, { ...account, id: crypto.randomUUID(), userId: viewerId }), value: undefined })),
      deletePaymentAccount: async (accountId: string) => attempt((d) => ({ data: ops.deletePaymentAccount(d, accountId), value: undefined })),

      previewJoin: async (code: string): Promise<JoinPreview | null> => {
        const state = invites.joinState(data, code, viewerId)
        if (state.status === 'invalid') return null
        const members = data.members.filter((m) => m.tripId === state.trip.id)
        return {
          tripId: state.trip.id,
          name: state.trip.name,
          inviter: members.find((m) => m.id === state.trip.createdBy)?.name ?? 'A friend',
          myMemberId: state.status === 'member' ? state.member.id : null,
          members: members.map((m) => ({ id: m.id, name: m.name, claimed: m.userId !== null })),
        }
      },
      claimName: async (code: string, memberId: string) => {
        const tripId = tripIdFor(code)
        return attempt((d) => ({ data: invites.claimMember(d, tripId, memberId, viewerId), value: tripId }))
      },
      joinAsNewMember: async (code: string, name: string) => {
        const tripId = tripIdFor(code)
        return attempt((d) => ({ data: invites.joinAsNew(d, tripId, name, viewerId), value: tripId }))
      },
      resetMemberClaim: async (memberId: string) => attempt((d) => ({ data: invites.resetClaim(d, memberId, viewerId), value: undefined })),
      resetTripInvite: async (tripId: string) => attempt((d) => ({ data: invites.resetInviteLink(d, tripId, viewerId), value: undefined })),
      setTripInviteRole: async (tripId: string, role: 'editor' | 'viewer') =>
        attempt((d) => ({ data: invites.setInviteRole(d, tripId, role, viewerId), value: undefined })),
      addTripMember: async (tripId: string, name: string) =>
        attempt((d) => ({ data: invites.addMember(d, tripId, name, viewerId), value: undefined })),
      setMemberRole: async (memberId: string, role: 'editor' | 'viewer') =>
        attempt((d) => ({ data: invites.setMemberRole(d, memberId, role, viewerId), value: undefined })),
      deleteTrip: async (tripId: string) => attempt((d) => ({ data: invites.deleteTrip(d, tripId, viewerId), value: undefined })),
      setSettleMode: async (tripId: string, mode: SettleMode) =>
        attempt((d) => ({ data: invites.setSettleMode(d, tripId, mode, viewerId), value: undefined })),
    }
  }, [data, me, viewerId, preferences, setPreferences, attempt, sync, markUnsynced])

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
}
