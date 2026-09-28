// App data store. For now it holds local sample data in memory; in Step 6 the
// same functions will read and write Supabase, so screens stay unchanged.

import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { currentUser, seedData, type AppData } from './seed'
import { StoreContext } from './storeContext'
import type { Entry, Member, PaymentRecord, Trip } from './types'

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(seedData)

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
                actorUserId: currentUser.id,
                action: 'update',
                before,
                after: entry,
                createdAt: entry.updatedAt,
              },
            ]
          : d.activityLog,
      }
    })
  }, [])

  const deleteEntry = useCallback((entryId: string) => {
    const now = new Date().toISOString()
    setData((d) => ({
      ...d,
      entries: d.entries.map((e) => (e.id === entryId ? { ...e, deletedAt: now, updatedAt: now } : e)),
    }))
  }, [])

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
    () => ({ data, me: currentUser, addEntry, updateEntry, deleteEntry, createTrip, upsertPayment }),
    [data, addEntry, updateEntry, deleteEntry, createTrip, upsertPayment],
  )
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}
