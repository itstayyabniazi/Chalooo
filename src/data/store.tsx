// App data store. For now it holds local sample data in memory; in Step 6 the
// same functions will read and write Supabase, so screens stay unchanged.

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { currentUser, seedData, type AppData } from './seed'
import { STORAGE_KEY, VIEW_AS_KEY } from './devParams'
import { StoreContext } from './storeContext'
import type { Entry, Member, PaymentRecord, Profile, Trip } from './types'

/**
 * Developer helper: open any page with ?as=taha to see the app as Taha
 * (remembered for the tab). Only in development; removed once real sign-in exists.
 */
function devViewer(profiles: Profile[]): Profile {
  if (!import.meta.env.DEV) return currentUser
  try {
    const key = sessionStorage.getItem(VIEW_AS_KEY)
    return profiles.find((p) => p.id === `user-${key}`) ?? currentUser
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
    if (saved) return JSON.parse(saved) as AppData
  } catch {
    // Storage blocked or corrupted: fall back to the sample data.
  }
  return seedData()
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(loadData)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch {
      // Private mode or storage full: the app still works, changes just won't survive a refresh.
    }
  }, [data])
  const [me] = useState(() => devViewer(data.profiles))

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

  const value = useMemo(
    () => ({ data, me, addEntry, updateEntry, deleteEntry, createTrip, upsertPayment }),
    [data, me, addEntry, updateEntry, deleteEntry, createTrip, upsertPayment],
  )
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}
