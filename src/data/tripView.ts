// Everything a screen needs about one trip, computed from the stored rows.

import { useMemo } from 'react'
import { categories, type Category } from '../lib/categories'
import { computeTrip, POOL_ID, settle, settleDirect, type LedgerEntry, type SettlementPayment, type TripTotals } from '../lib/money'
import type { AppData } from './seed'
import { useStore } from './storeContext'
import type { Entry, Member, PaymentRecord, Trip } from './types'

/** Oldest first, the order the ledger needs. */
function byWhenItHappened(a: Entry, b: Entry): number {
  return a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)
}

export function toLedgerEntry(e: Entry): LedgerEntry {
  switch (e.type) {
    case 'expense':
      return { type: 'expense', amount: e.amount, paidBy: e.paidBy!, shares: e.shares }
    case 'deposit':
      return { type: 'deposit', amount: e.amount, member: e.paidBy! }
    case 'pool_spend':
      return { type: 'pool_spend', amount: e.amount, spentBy: e.spentBy ?? undefined, shares: e.shares }
    case 'handover':
      return { type: 'handover', amount: e.amount, from: e.fromMember!, to: e.toMember! }
  }
}

export interface TripView {
  trip: Trip
  members: Member[]
  /** Oldest first. */
  entries: Entry[]
  payments: PaymentRecord[]
  totals: TripTotals
  /** The signed-in person's member row in this trip, if they have one. */
  me: Member | null
  nameOf: (memberId: string) => string
  /** Payments still needed (by the trip's settle mode), counting only payments already received. */
  settlement: SettlementPayment[]
  /** Category with the most money spent, used as the trip's icon. */
  mainCategory: Category
  lastEntryDay: string | null
}

export function buildTripView(data: AppData, tripId: string, userId: string): TripView | null {
  const trip = data.trips.find((t) => t.id === tripId)
  if (!trip) return null

  const members = data.members.filter((m) => m.tripId === tripId)
  const entries = data.entries.filter((e) => e.tripId === tripId && !e.deletedAt).sort(byWhenItHappened)
  const payments = data.payments.filter((p) => p.tripId === tripId)

  const ledger = entries.map(toLedgerEntry)
  const totals = computeTrip({
    memberIds: members.map((m) => m.id),
    poolEnabled: trip.poolEnabled,
    creatorId: trip.createdBy,
    entries: ledger,
    payments,
  })

  const names = new Map(members.map((m) => [m.id, m.name]))
  const nameOf = (id: string) => (id === POOL_ID ? 'Pool' : (names.get(id) ?? 'Someone'))

  const balances = Object.fromEntries(Object.entries(totals.members).map(([id, m]) => [id, m.balance]))

  const spentByCategory = new Map<Category, number>()
  for (const e of entries) {
    if (e.type === 'expense' || e.type === 'pool_spend') {
      spentByCategory.set(e.category, (spentByCategory.get(e.category) ?? 0) + e.amount)
    }
  }
  const mainCategory = [...spentByCategory.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'other'

  return {
    trip,
    members,
    entries,
    payments,
    totals,
    me: members.find((m) => m.userId === userId) ?? null,
    nameOf,
    settlement:
      trip.settleMode === 'fewest'
        ? settle(balances)
        : settleDirect(
            ledger,
            payments.filter((p) => p.status === 'received'),
          ),
    mainCategory: mainCategory in categories ? mainCategory : 'other',
    lastEntryDay: entries.at(-1)?.date ?? null,
  }
}

export function useTripView(tripId: string | undefined): TripView | null {
  const { data, me } = useStore()
  return useMemo(() => (tripId ? buildTripView(data, tripId, me.id) : null), [data, tripId, me.id])
}

export function useAllTripViews(): TripView[] {
  const { data, me } = useStore()
  return useMemo(
    () =>
      data.trips
        .map((t) => buildTripView(data, t.id, me.id))
        .filter((v): v is TripView => v !== null && v.me !== null),
    [data, me.id],
  )
}
