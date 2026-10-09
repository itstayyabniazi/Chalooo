// End to end: build the Swat Trip in the real database through the same server
// functions the app calls, read it back through the app's row mapping, and check
// the numbers match design/sample-trip.json exactly.

import { beforeAll, describe, expect, it } from 'vitest'
import { seedData } from '../src/data/seed'
import { buildSettleRows } from '../src/data/settleRows'
import { buildTripView } from '../src/data/tripView'
import { entryToRpc, rowsToAppData, type RemoteRows } from '../src/data/remote/mapping'
import { balancesSum, POOL_ID } from '../src/lib/money'
import sample from '../design/sample-trip.json'
import { createTestDb, type TestDb } from './testDb'

const tayyab = '11111111-1111-4111-8111-111111111111'
const taha = '22222222-2222-4222-8222-222222222222'

let t: TestDb
let tripId: string
const dbId: Record<string, string> = {} // sample member id → database member id

/** The same reads the app makes (dates as text, like the Supabase API returns them). */
async function loadAs(userId: string): Promise<RemoteRows> {
  const q = <T>(sql: string) => t.as<T>(userId, sql)
  return {
    profiles: await q('select id, display_name from profiles'),
    trips: await q('select * from trips'),
    members: await q('select * from members'),
    entries: await q('select id, trip_id, type, amount, title, category, date::text as date, paid_by, spent_by, from_member, to_member, note, split, created_by, created_at, updated_at, deleted_at from entries'),
    splits: await q('select * from entry_splits'),
    payments: await q('select * from payments'),
    accounts: await q('select * from payment_accounts'),
    log: await q('select * from activity_log'),
  }
}

beforeAll(async () => {
  t = await createTestDb()
  await t.addUser(tayyab, 'tayyab@example.com', 'Tayyab Niazi')
  await t.addUser(taha, 'taha@example.com')

  const [{ id }] = await t.as<{ id: string }>(tayyab, `select public.create_trip('Swat Trip', true, 'Tayyab', array['Taha', 'Ahmed', 'Waiz']) as id`)
  tripId = id
  const members = await t.as<{ id: string; name: string }>(tayyab, 'select id, name from members where trip_id = $1 and not is_pool', [tripId])
  for (const m of members) dbId[m.name.toLowerCase()] = m.id

  // Taha joins with the invite link.
  const [{ invite_code }] = await t.as<{ invite_code: string }>(tayyab, 'select invite_code from trips where id = $1', [tripId])
  await t.as(taha, 'select public.claim_member($1, $2)', [invite_code, dbId.taha])

  // Every sample entry, in order, through save_entry() as the app sends it.
  const map = (id: string | null) => (id ? dbId[id] : null)
  const swat = seedData().entries.filter((e) => e.tripId === 'swat')
  for (const e of swat) {
    const entry = {
      ...e,
      id: crypto.randomUUID(),
      tripId,
      paidBy: map(e.paidBy),
      spentBy: map(e.spentBy),
      fromMember: map(e.fromMember),
      toMember: map(e.toMember),
      shares: e.shares.map((s) => ({ memberId: dbId[s.memberId], share: s.share })),
    }
    const { p_entry, p_shares } = entryToRpc(entry)
    await t.as(tayyab, 'select public.save_entry($1, $2)', [p_entry, JSON.stringify(p_shares)])
  }
}, 30_000)

describe('Swat Trip through the real database', () => {
  it('reads back with the design numbers', async () => {
    const data = rowsToAppData(await loadAs(tayyab))
    const view = buildTripView(data, tripId, tayyab)!
    const byName = (name: string) => view.totals.members[dbId[name]]

    expect(view.members.map((m) => m.name)).toEqual(['Tayyab', 'Taha', 'Ahmed', 'Waiz'])
    for (const name of ['tayyab', 'taha', 'ahmed', 'waiz'] as const) {
      expect(byName(name), name).toEqual(sample.expected.members[name])
    }
    expect(view.totals.members[POOL_ID].balance).toBe(sample.expected.members.pool.balance)
    expect(view.totals.pool).toMatchObject({
      collected: sample.expected.pool.collected,
      spent: sample.expected.pool.spent,
      left: sample.expected.pool.left,
      holder: dbId.ahmed,
    })
    expect(view.totals.totalShares).toBe(sample.expected.trip_total_shares)
    expect(balancesSum(view.totals)).toBe(0)
    expect(view.me?.name).toBe('Tayyab')
  })

  it('plans the same payments as with sample data', async () => {
    const view = buildTripView(rowsToAppData(await loadAs(tayyab)), tripId, tayyab)!
    const nameOf = (id: string) => (id === POOL_ID ? 'pool' : Object.keys(dbId).find((k) => dbId[k] === id))
    const local = buildTripView(seedData(), 'swat', 'user-tayyab')!
    expect(view.settlement.map((p) => `${nameOf(p.from)} → ${nameOf(p.to)} ${p.amount}`).sort()).toEqual(
      local.settlement.map((p) => `${p.from} → ${p.to} ${p.amount}`).sort(),
    )
    expect(view.settlement).toHaveLength(9)
  })

  it("maps the pool's payment back to 'pool' and counts it once received", async () => {
    // Ahmed holds the pool but hasn't joined, so nobody can hand it over yet; Tayyab (the receiver) can mark it received.
    const [{ id: poolId }] = await t.as<{ id: string }>(tayyab, 'select id from members where trip_id = $1 and is_pool', [tripId])
    await t.as(tayyab, 'select public.set_payment_status($1, $2, $3, $4, $5)', [tripId, poolId, dbId.tayyab, 45000, 'received'])
    const view = buildTripView(rowsToAppData(await loadAs(tayyab)), tripId, tayyab)!
    expect(view.payments).toEqual([expect.objectContaining({ from: POOL_ID, to: dbId.tayyab, amount: 45000, status: 'received' })])
    expect(view.totals.pool?.left).toBe(580000 - 45000)
    const rows = buildSettleRows(view)
    expect(rows.filter((r) => r.status === 'received').map((r) => [r.from, r.to])).toEqual([[POOL_ID, dbId.tayyab]])
    expect(rows).toHaveLength(9)
  })

  it('shows the same trip to Taha after joining, with Taha as "me"', async () => {
    const view = buildTripView(rowsToAppData(await loadAs(taha)), tripId, taha)!
    expect(view.me?.name).toBe('Taha')
    expect(view.totals.members[dbId.taha].balance).toBe(sample.expected.members.taha.balance)
  })

  it('keeps the edit history readable', async () => {
    const data = rowsToAppData(await loadAs(tayyab))
    const dinner = data.entries.find((e) => e.title === 'Dinner at Marghazar')!
    const log = data.activityLog.filter((l) => l.entryId === dinner.id)
    expect(log).toEqual([expect.objectContaining({ action: 'create', actorUserId: tayyab, before: null })])
    expect(log[0].after).toMatchObject({ amount: 327000, category: 'food', paidBy: dbId.tayyab })
  })
})
