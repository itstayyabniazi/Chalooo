// App data store. For now it holds local sample data in memory; in Step 6 the
// same functions will read and write Supabase, so screens stay unchanged.

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { currentUser, seedData, type AppData } from './seed'
import { migrateAccount } from '../lib/accounts'
import { STORAGE_KEY, VIEW_AS_KEY } from './devParams'
import * as invites from './invites'
import { StoreContext } from './storeContext'
import { defaultPreferences, type Entry, type Member, type PaymentAccount, type PaymentRecord, type Preferences, type Profile, type Trip } from './types'

/**
 * Developer helper: open any page with ?as=taha to see the app as Taha
 * (remembered for the tab). Only in development; removed once real sign-in exists.
 */
function devViewer(profiles: Profile[]): Profile {
  if (!import.meta.env.DEV) return currentUser
  try {
    const key = sessionStorage.getItem(VIEW_AS_KEY)?.toLowerCase()
    if (!key) return currentUser
    // A name that isn't in the sample data becomes a brand-new person, handy for testing invites.
    return profiles.find((p) => p.id === `user-${key}`) ?? { id: `user-${key}`, displayName: key.charAt(0).toUpperCase() + key.slice(1) }
  } catch {
    return currentUser
  }
}

/**
 * Until Supabase is connected, changes are kept in this browser so they
 * survive a refresh. Open any page with ?reset=1 to go back to the sample data.
 */
function loadData(): AppData {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    // Fill in anything added to the data since it was saved.
    if (saved) {
      const data: AppData = { ...seedData(), ...(JSON.parse(saved) as Partial<AppData>) }
      return { ...data, paymentAccounts: data.paymentAccounts.map(migrateAccount) }
    }
  } catch {
    // Storage blocked or corrupted: fall back to the sample data.
  }
  return seedData()
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => {
    const loaded = loadData()
    const viewer = devViewer(loaded.profiles)
    return loaded.profiles.some((p) => p.id === viewer.id) ? loaded : { ...loaded, profiles: [...loaded.profiles, viewer] }
  })

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch {
      // Private mode or storage full: the app still works, changes just won't survive a refresh.
    }
  }, [data])
  const [viewerId] = useState(() => devViewer(data.profiles).id)
  const me = data.profiles.find((p) => p.id === viewerId) ?? currentUser

  const addEntry = useCallback((entry: Entry) => {
    setData((d) => ({ ...d, entries: [...d.entries, entry] }))
  }, [])

  const updateEntry = useCallback((entry: Entry) => {
    setData((d) => {
      const before = d.entries.find((e) => e.id === entry.id)
      return {
        ...d,
        entries: d.entries.map((e) => (e.id === entry.id ? entry : e)),
        activityLog: before
          ? [
              ...d.activityLog,
              {
                id: crypto.randomUUID(),
                tripId: entry.tripId,
                entryId: entry.id,
                actorUserId: me.id,
                action: 'update',
                before,
                after: entry,
                createdAt: entry.updatedAt,
              },
            ]
          : d.activityLog,
      }
    })
  }, [me.id])

  const deleteEntry = useCallback(
    (entryId: string) => {
      const now = new Date().toISOString()
      setData((d) => {
        const before = d.entries.find((e) => e.id === entryId)
        if (!before) return d
        return {
          ...d,
          entries: d.entries.map((e) => (e.id === entryId ? { ...e, deletedAt: now, updatedAt: now } : e)),
          activityLog: [
            ...d.activityLog,
            { id: crypto.randomUUID(), tripId: before.tripId, entryId, actorUserId: me.id, action: 'delete', before, after: null, createdAt: now },
          ],
        }
      })
    },
    [me.id],
  )

  const createTrip = useCallback((trip: Trip, members: Member[]) => {
    setData((d) => ({ ...d, trips: [...d.trips, trip], members: [...d.members, ...members] }))
  }, [])

  const upsertPayment = useCallback((payment: PaymentRecord) => {
    setData((d) => {
      const exists = d.payments.some((p) => p.id === payment.id)
      return {
        ...d,
        payments: exists ? d.payments.map((p) => (p.id === payment.id ? payment : p)) : [...d.payments, payment],
      }
    })
  }, [])

  const setPreferences = useCallback(
    (prefs: Partial<Preferences>) =>
      setData((d) => ({
        ...d,
        preferences: { ...d.preferences, [viewerId]: { ...defaultPreferences, ...d.preferences[viewerId], ...prefs } },
      })),
    [viewerId],
  )

  const updateDisplayName = useCallback(
    (name: string) =>
      setData((d) => ({ ...d, profiles: d.profiles.map((p) => (p.id === viewerId ? { ...p, displayName: name } : p)) })),
    [viewerId],
  )

  const addPaymentAccount = useCallback((account: PaymentAccount) => {
    setData((d) => {
      const others = d.paymentAccounts.map((a) =>
        a.userId === account.userId && account.isPrimary ? { ...a, isPrimary: false } : a,
      )
      return { ...d, paymentAccounts: [...others, account] }
    })
  }, [])

  const deletePaymentAccount = useCallback((accountId: string) => {
    setData((d) => {
      const gone = d.paymentAccounts.find((a) => a.id === accountId)
      let rest = d.paymentAccounts.filter((a) => a.id !== accountId)
      // Someone always has a primary account if they have any.
      if (gone?.isPrimary) {
        const next = rest.find((a) => a.userId === gone.userId)
        if (next) rest = rest.map((a) => (a.id === next.id ? { ...a, isPrimary: true } : a))
      }
      return { ...d, paymentAccounts: rest }
    })
  }, [])

  // Runs an invite rule against the current data; returns its error message, if any.
  const tryUpdate = useCallback(
    (change: (d: AppData) => AppData): string | null => {
      try {
        const next = change(data)
        setData(next)
        return null
      } catch (e) {
        return e instanceof Error ? e.message : 'Something went wrong'
      }
    },
    [data],
  )
  const claimName = useCallback((tripId: string, memberId: string) => tryUpdate((d) => invites.claimMember(d, tripId, memberId, viewerId)), [tryUpdate, viewerId])
  const joinAsNewMember = useCallback((tripId: string, name: string) => tryUpdate((d) => invites.joinAsNew(d, tripId, name, viewerId)), [tryUpdate, viewerId])
  const resetMemberClaim = useCallback((memberId: string) => tryUpdate((d) => invites.resetClaim(d, memberId, viewerId)), [tryUpdate, viewerId])
  const resetTripInvite = useCallback((tripId: string) => tryUpdate((d) => invites.resetInviteLink(d, tripId, viewerId)), [tryUpdate, viewerId])
  const setTripInviteRole = useCallback(
    (tripId: string, role: 'editor' | 'viewer') => tryUpdate((d) => invites.setInviteRole(d, tripId, role, viewerId)),
    [tryUpdate, viewerId],
  )

  const preferences = useMemo(() => ({ ...defaultPreferences, ...data.preferences[viewerId] }), [data.preferences, viewerId])

  const value = useMemo(
    () => ({
      data,
      me,
      addEntry,
      updateEntry,
      deleteEntry,
      createTrip,
      upsertPayment,
      preferences,
      setPreferences,
      updateDisplayName,
      addPaymentAccount,
      deletePaymentAccount,
      claimName,
      joinAsNewMember,
      resetMemberClaim,
      resetTripInvite,
      setTripInviteRole,
    }),
    [
      data, me, addEntry, updateEntry, deleteEntry, createTrip, upsertPayment, preferences, setPreferences, updateDisplayName,
      addPaymentAccount, deletePaymentAccount, claimName, joinAsNewMember, resetMemberClaim, resetTripInvite, setTripInviteRole,
    ],
  )
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}
