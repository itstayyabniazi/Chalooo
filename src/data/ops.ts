// Pure changes to the app data. The local store applies them for real; the
// Supabase store applies them straight away (so the screen updates instantly)
// and then saves to the server.

import type { PaymentStatus } from '../lib/money'
import type { AppData } from './seed'
import { nextPaymentRecord, type SettleRow } from './settleRows'
import type { Entry, PaymentAccount } from './types'

export function addEntry(d: AppData, entry: Entry): AppData {
  return { ...d, entries: [...d.entries.filter((e) => e.id !== entry.id), entry] }
}

export function updateEntry(d: AppData, entry: Entry, actorUserId: string): AppData {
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
            actorUserId,
            action: 'update',
            before,
            after: entry,
            createdAt: entry.updatedAt,
          },
        ]
      : d.activityLog,
  }
}

export function deleteEntry(d: AppData, entryId: string, actorUserId: string, now: string): AppData {
  const before = d.entries.find((e) => e.id === entryId)
  if (!before) return d
  return {
    ...d,
    entries: d.entries.map((e) => (e.id === entryId ? { ...e, deletedAt: now, updatedAt: now } : e)),
    activityLog: [
      ...d.activityLog,
      { id: crypto.randomUUID(), tripId: before.tripId, entryId, actorUserId, action: 'delete', before, after: null, createdAt: now },
    ],
  }
}

export function setPaymentStatus(d: AppData, tripId: string, row: SettleRow, status: PaymentStatus, now: Date): AppData {
  const next = nextPaymentRecord(row, tripId, status, now)
  const exists = d.payments.some((p) => p.id === next.id)
  return { ...d, payments: exists ? d.payments.map((p) => (p.id === next.id ? next : p)) : [...d.payments, next] }
}

export function addPaymentAccount(d: AppData, account: PaymentAccount): AppData {
  const others = d.paymentAccounts.map((a) => (a.userId === account.userId && account.isPrimary ? { ...a, isPrimary: false } : a))
  return { ...d, paymentAccounts: [...others, account] }
}

export function deletePaymentAccount(d: AppData, accountId: string): AppData {
  const gone = d.paymentAccounts.find((a) => a.id === accountId)
  let rest = d.paymentAccounts.filter((a) => a.id !== accountId)
  // Someone always has a primary account if they have any.
  if (gone?.isPrimary) {
    const next = rest.find((a) => a.userId === gone.userId)
    if (next) rest = rest.map((a) => (a.id === next.id ? { ...a, isPrimary: true } : a))
  }
  return { ...d, paymentAccounts: rest }
}

export function setDisplayName(d: AppData, userId: string, name: string): AppData {
  return { ...d, profiles: d.profiles.map((p) => (p.id === userId ? { ...p, displayName: name } : p)) }
}
