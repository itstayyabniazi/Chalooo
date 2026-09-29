import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { seedData } from '../seed'
import { buildSettleRows } from '../settleRows'
import { buildTripView } from '../tripView'
import type { Entry } from '../types'
import { balancesSum } from '../../lib/money'
import { queue, readCache, readOutbox, removeFromOutbox, writeCache } from './db'
import { applyOutbox, classifyError, unsyncedEntryIds, type OutboxItem, type OutboxOp } from './outbox'

const me = 'user-tayyab'
const data = seedData()
const chai: Entry = {
  ...data.entries.find((e) => e.tripId === 'swat' && e.type === 'expense')!,
  id: 'offline-chai',
  title: 'Chai at Madyan',
  amount: 48000,
}
chai.shares = chai.shares.map((s, i) => ({ ...s, share: i === 0 ? 48000 - 12000 * (chai.shares.length - 1) : 12000 }))

let seq = 0
const item = (op: OutboxOp): OutboxItem => ({ seq: ++seq, userId: me, op, queuedAt: '2026-09-30T09:00:00Z' })

describe('outbox', () => {
  it('shows an unsynced entry straight away, and balances still sum to 0', () => {
    const shown = applyOutbox(data, [item({ kind: 'save', entry: chai, isNew: true })], me)
    const view = buildTripView(shown, 'swat', me)!
    expect(view.entries.some((e) => e.id === 'offline-chai')).toBe(true)
    expect(balancesSum(view.totals)).toBe(0)
    const before = buildTripView(data, 'swat', me)!
    expect(view.totals.members[chai.paidBy!].paid - before.totals.members[chai.paidBy!].paid).toBe(48000)
  })

  it('replays edits and deletes in order', () => {
    const edited = { ...chai, amount: 48000, title: 'Chai and pakoras' }
    const shown = applyOutbox(
      data,
      [item({ kind: 'save', entry: chai, isNew: true }), item({ kind: 'save', entry: edited, isNew: false })],
      me,
    )
    expect(shown.entries.filter((e) => e.id === chai.id)).toHaveLength(1)
    expect(shown.entries.find((e) => e.id === chai.id)?.title).toBe('Chai and pakoras')

    const gone = applyOutbox(shown, [item({ kind: 'delete', entryId: chai.id, at: '2026-09-30T10:00:00Z' })], me)
    expect(gone.entries.find((e) => e.id === chai.id)?.deletedAt).toBe('2026-09-30T10:00:00Z')
  })

  it('replays a payment tap', () => {
    const row = buildSettleRows(buildTripView(data, 'swat', me)!).find((r) => r.status === 'pending')!
    const shown = applyOutbox(data, [item({ kind: 'payment', tripId: 'swat', row, status: 'sent', at: '2026-09-30T10:00:00Z' })], me)
    expect(shown.payments.some((p) => p.from === row.from && p.to === row.to && p.status === 'sent')).toBe(true)
  })

  it('lists entries waiting to sync', () => {
    const ids = unsyncedEntryIds([item({ kind: 'save', entry: chai, isNew: true }), item({ kind: 'delete', entryId: 'x', at: '' })])
    expect([...ids]).toEqual(['offline-chai', 'x'])
  })

  it('retries when there is no signal, gives up when the server says no', () => {
    expect(classifyError(new Error('anything'), false)).toBe('retry')
    expect(classifyError(new Error('TypeError: Failed to fetch'), true)).toBe('retry')
    expect(classifyError(new Error('Load failed'), true)).toBe('retry')
    expect(classifyError(new Error("You can't add entries to this trip"), true)).toBe('rejected')
  })
})

describe('phone storage', () => {
  it('keeps the outbox in order, per person', async () => {
    const a = await queue(me, { kind: 'save', entry: chai, isNew: true })
    const b = await queue(me, { kind: 'delete', entryId: chai.id, at: '' })
    await queue('someone-else', { kind: 'delete', entryId: 'y', at: '' })
    expect((await readOutbox(me)).map((i) => i.op.kind)).toEqual(['save', 'delete'])
    expect(b.seq).toBeGreaterThan(a.seq)
    await removeFromOutbox(a.seq)
    expect((await readOutbox(me)).map((i) => i.seq)).toEqual([b.seq])
  })

  it('keeps the last server data so the app opens offline', async () => {
    await writeCache(me, data, '2026-09-30T09:14:00Z')
    const cached = await readCache(me)
    expect(cached?.syncedAt).toBe('2026-09-30T09:14:00Z')
    expect(cached?.data.trips.map((t) => t.id)).toEqual(data.trips.map((t) => t.id))
    expect(await readCache('nobody')).toBeUndefined()
  })
})
