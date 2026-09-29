// The phone's own database (IndexedDB, through Dexie). It keeps two things per
// signed-in person: the outbox of unsynced changes, and a copy of the last data
// loaded from the server, so the app opens with no signal.

import Dexie, { type EntityTable } from 'dexie'
import type { AppData } from '../seed'
import type { OutboxItem, OutboxOp } from './outbox'

interface CachedData {
  userId: string
  data: AppData
  syncedAt: string
}

class PhoneDb extends Dexie {
  outbox!: EntityTable<OutboxItem, 'seq'>
  cache!: EntityTable<CachedData, 'userId'>

  constructor() {
    super('chalooo')
    this.version(1).stores({ outbox: '++seq, userId', cache: 'userId' })
  }
}

let db: PhoneDb | null = null
/** Opened on first use, so tests and the sample-data mode never touch it. */
function phoneDb(): PhoneDb {
  db ??= new PhoneDb()
  return db
}

export async function readOutbox(userId: string): Promise<OutboxItem[]> {
  return phoneDb().outbox.where('userId').equals(userId).sortBy('seq')
}

export async function queue(userId: string, op: OutboxOp): Promise<OutboxItem> {
  const item = { userId, op, queuedAt: new Date().toISOString() } as Omit<OutboxItem, 'seq'>
  const seq = await phoneDb().outbox.add(item as OutboxItem)
  return { ...item, seq } as OutboxItem
}

export async function removeFromOutbox(seq: number): Promise<void> {
  await phoneDb().outbox.delete(seq)
}

export async function readCache(userId: string): Promise<CachedData | undefined> {
  return phoneDb().cache.get(userId)
}

export async function writeCache(userId: string, data: AppData, syncedAt: string): Promise<void> {
  await phoneDb().cache.put({ userId, data, syncedAt })
}
