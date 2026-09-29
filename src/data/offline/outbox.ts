// The outbox: changes made on this phone that the server hasn't confirmed yet.
// Every entry save, delete and payment tap goes in here first, then uploads in
// order. What the screen shows is the last data from the server with these
// changes replayed on top, so balances include unsynced entries.

import type { PaymentStatus } from '../../lib/money'
import * as ops from '../ops'
import type { AppData } from '../seed'
import type { SettleRow } from '../settleRows'
import type { Entry } from '../types'

export type OutboxOp =
  | { kind: 'save'; entry: Entry; isNew: boolean }
  | { kind: 'delete'; entryId: string; at: string }
  | { kind: 'payment'; tripId: string; row: SettleRow; status: PaymentStatus; at: string }

export interface OutboxItem {
  /** Upload order. Given by IndexedDB. */
  seq: number
  userId: string
  op: OutboxOp
  queuedAt: string
}

/** The server's data with every waiting change applied, oldest first. */
export function applyOutbox(data: AppData, items: OutboxItem[], userId: string): AppData {
  return items.reduce((d, { op }) => {
    switch (op.kind) {
      case 'save':
        return d.entries.some((e) => e.id === op.entry.id) ? ops.updateEntry(d, op.entry, userId) : ops.addEntry(d, op.entry)
      case 'delete':
        return ops.deleteEntry(d, op.entryId, userId, op.at)
      case 'payment':
        return ops.setPaymentStatus(d, op.tripId, op.row, op.status, new Date(op.at))
    }
  }, data)
}

/** Entries with a change still waiting, for the Waiting to sync tag. */
export function unsyncedEntryIds(items: OutboxItem[]): Set<string> {
  const ids = new Set<string>()
  for (const { op } of items) {
    if (op.kind === 'save') ids.add(op.entry.id)
    if (op.kind === 'delete') ids.add(op.entryId)
  }
  return ids
}

/** How many entries in a trip are waiting ("Includes 2 unsynced entries"). */
export function unsyncedCount(items: OutboxItem[], tripId: string): number {
  const ids = new Set<string>()
  for (const { op } of items) {
    if (op.kind === 'save' && op.entry.tripId === tripId) ids.add(op.entry.id)
  }
  return ids.size
}

/**
 * Whether a failed upload should wait for signal and try again ('retry'), or
 * the server said no and retrying won't help ('rejected', e.g. a viewer
 * adding an entry, or shares that don't add up).
 */
export function classifyError(e: unknown, online: boolean): 'retry' | 'rejected' {
  if (!online) return 'retry'
  const message = e instanceof Error ? e.message : String((e as { message?: unknown })?.message ?? e)
  return /failed to fetch|fetch failed|network|load failed|timed? ?out|offline|502|503|504/i.test(message) ? 'retry' : 'rejected'
}
