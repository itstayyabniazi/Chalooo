// Runs the real migration in PGlite (Postgres in-process) with a small stand-in
// for Supabase's auth schema, then checks the security rules as different people.

import { beforeAll, describe, expect, it } from 'vitest'
import { createTestDb, type TestDb } from './testDb'

const users = {
  tayyab: '11111111-1111-4111-8111-111111111111',
  taha: '22222222-2222-4222-8222-222222222222',
  hamza: '33333333-3333-4333-8333-333333333333',
  stranger: '44444444-4444-4444-8444-444444444444',
}
type Who = keyof typeof users

let t: TestDb

/** Runs a query as a signed-in user (or anonymous when who is null). */
const as = <T = Record<string, unknown>>(who: Who | null, sql: string, params: unknown[] = []) =>
  t.as<T>(who ? users[who] : null, sql, params)

const one = async <T = Record<string, unknown>>(who: Who | null, sql: string, params: unknown[] = []) => (await as<T>(who, sql, params))[0]

let tripId: string
let code: string
let ids: Record<string, string> = {}

const entry = (over: Record<string, unknown> = {}) => ({
  id: crypto.randomUUID(),
  trip_id: tripId,
  type: 'expense',
  amount: 327000,
  title: 'Dinner at Marghazar',
  category: 'food',
  date: '2026-09-25',
  paid_by: ids.Tayyab,
  split: { mode: 'equal' },
  ...over,
})

beforeAll(async () => {
  t = await createTestDb()
  for (const [name, id] of Object.entries(users)) {
    await t.addUser(id, `${name}@example.com`, name === 'tayyab' ? 'Tayyab Niazi' : undefined)
  }
}, 30_000)

describe('schema', () => {
  it('creates a profile for each new Google sign-up', async () => {
    const me = await one<{ display_name: string }>('tayyab', 'select display_name from profiles where id = auth.uid()')
    expect(me.display_name).toBe('Tayyab Niazi')
    const hamza = await one<{ display_name: string }>('hamza', 'select display_name from profiles where id = auth.uid()')
    expect(hamza.display_name).toBe('hamza')
  })

  it('creates a trip with owner, unclaimed friends and the hidden pool', async () => {
    const row = await one<{ id: string }>('tayyab', `select public.create_trip('Swat Trip', true, 'Tayyab', array['Taha', 'Ahmed', 'Waiz', 'Hamza']) as id`)
    tripId = row.id
    const members = await as<{ id: string; name: string; role: string; user_id: string | null; is_pool: boolean }>(
      'tayyab',
      'select id, name, role, user_id, is_pool from members where trip_id = $1 order by created_at',
      [tripId],
    )
    ids = Object.fromEntries(members.map((m) => [m.name, m.id]))
    expect(members.map((m) => [m.name, m.role, m.user_id !== null, m.is_pool])).toEqual([
      ['Tayyab', 'owner', true, false],
      ['Taha', 'editor', false, false],
      ['Ahmed', 'editor', false, false],
      ['Waiz', 'editor', false, false],
      ['Hamza', 'editor', false, false],
      ['Pool', 'editor', false, true],
    ])
    const trip = await one<{ invite_code: string; created_by: string }>('tayyab', 'select invite_code, created_by from trips where id = $1', [tripId])
    expect(trip.invite_code).toMatch(/^[A-Za-z0-9_-]{22}$/)
    expect(trip.created_by).toBe(ids.Tayyab)
    code = trip.invite_code
  })

  it('hides the trip from people who are not in it', async () => {
    expect(await as('stranger', 'select * from trips')).toEqual([])
    expect(await as('stranger', 'select * from members')).toEqual([])
    expect(await as(null, 'select * from trips')).toEqual([])
  })

  it('does not let anyone create trips or members by writing tables directly', async () => {
    await expect(as('stranger', `insert into trips (name, invite_code) values ('Mine', 'x')`)).rejects.toThrow(/row-level security/)
    await expect(as('stranger', `insert into members (trip_id, name) values ($1, 'Me')`, [tripId])).rejects.toThrow(/row-level security/)
  })

  it('lets anonymous visitors call nothing but the keep-alive heartbeat', async () => {
    await expect(as(null, `select public.join_preview($1)`, [code])).rejects.toThrow(/permission denied/)

    // The daily GitHub Actions job: a real write, so Supabase sees activity.
    await as(null, 'select public.keep_alive()')
    await as(null, 'select public.keep_alive()')
    const beat = await t.db.query<{ pings: number }>('select pings::int from keep_alive')
    expect(beat.rows).toEqual([{ pings: 2 }])
    // The table itself stays closed to everyone.
    expect(await as(null, 'select * from keep_alive')).toEqual([])
    expect(await as('tayyab', 'select * from keep_alive')).toEqual([])
    await expect(as(null, 'insert into keep_alive (id) values (1)')).rejects.toThrow(/row-level security|duplicate/)
  })

  it('shows the join page to a non-member, and lets them claim a free name', async () => {
    const preview = await one<{ p: { name: string; inviter: string; my_member_id: string | null; members: { name: string; claimed: boolean }[] } }>(
      'taha',
      'select public.join_preview($1) as p',
      [code],
    )
    expect(preview.p).toMatchObject({ name: 'Swat Trip', inviter: 'Tayyab', my_member_id: null })
    expect(preview.p.members.map((m) => [m.name, m.claimed])).toEqual([
      ['Tayyab', true],
      ['Taha', false],
      ['Ahmed', false],
      ['Waiz', false],
      ['Hamza', false],
    ])

    await as('taha', 'select public.claim_member($1, $2)', [code, ids.Taha])
    expect(await as('taha', 'select id from trips')).toHaveLength(1)
    await expect(as('hamza', 'select public.claim_member($1, $2)', [code, ids.Taha])).rejects.toThrow(/already been claimed/)
    await expect(as('taha', 'select public.claim_member($1, $2)', [code, ids.Ahmed])).rejects.toThrow(/already in this trip/)
    await expect(as('hamza', 'select public.claim_member($1, $2)', [code, ids.Pool])).rejects.toThrow(/already been claimed/)
  })

  it('only lets the owner reset a claim', async () => {
    await expect(as('taha', 'select public.reset_claim($1)', [ids.Taha])).rejects.toThrow(/Only the trip owner/)
    await as('tayyab', 'select public.reset_claim($1)', [ids.Taha])
    expect(await as('taha', 'select id from trips')).toEqual([])
    await as('taha', 'select public.claim_member($1, $2)', [code, ids.Taha])
  })

  it('saves an entry with its splits and history, and ignores a repeated save', async () => {
    const e = entry()
    const shares = [ids.Tayyab, ids.Taha, ids.Ahmed, ids.Waiz].map((member_id) => ({ member_id, share: 81750 }))
    await as('taha', 'select public.save_entry($1, $2)', [e, JSON.stringify(shares)])
    await as('taha', 'select public.save_entry($1, $2)', [e, JSON.stringify(shares)])
    const splits = await as<{ share: string }>('tayyab', 'select share from entry_splits where entry_id = $1', [e.id])
    expect(splits.map((s) => Number(s.share))).toEqual([81750, 81750, 81750, 81750])
    const log = await as<{ action: string }>('tayyab', 'select action from activity_log where entry_id = $1', [e.id])
    expect(log.map((l) => l.action)).toEqual(['create'])

    await as('tayyab', 'select public.save_entry($1, $2)', [{ ...e, amount: 330000 }, JSON.stringify(shares.map((s) => ({ ...s, share: 82500 })))])
    const log2 = await as<{ action: string; before: { amount: number }; after: { amount: number } }>(
      'tayyab',
      'select action, before, after from activity_log where entry_id = $1 order by created_at, action',
      [e.id],
    )
    expect(log2.at(-1)).toMatchObject({ action: 'update', before: { amount: 327000 }, after: { amount: 330000 } })
  })

  it('refuses shares that do not add up, and people from other trips', async () => {
    const bad = [{ member_id: ids.Tayyab, share: 100 }]
    await expect(as('tayyab', 'select public.save_entry($1, $2)', [entry({ amount: 200 }), JSON.stringify(bad)])).rejects.toThrow(/add up/)
    await expect(
      as('tayyab', 'select public.save_entry($1, $2)', [entry({ amount: 100 }), JSON.stringify([{ member_id: crypto.randomUUID(), share: 100 }])]),
    ).rejects.toThrow(/isn't in the trip/)
    await expect(
      as('tayyab', 'select public.save_entry($1, $2)', [entry({ amount: 100, paid_by: ids.Pool }), JSON.stringify([{ member_id: ids.Tayyab, share: 100 }])]),
    ).rejects.toThrow(/isn't in the trip/)
  })

  it('keeps strangers and viewers from writing', async () => {
    const shares = JSON.stringify([{ member_id: ids.Tayyab, share: 100 }])
    await expect(as('stranger', 'select public.save_entry($1, $2)', [entry({ amount: 100 }), shares])).rejects.toThrow(/can't add entries/)

    await as('tayyab', `select public.set_invite_role($1, 'viewer')`, [tripId])
    await as('hamza', 'select public.join_as_new($1, $2)', [code, 'Bilal'])
    const bilal = await one<{ role: string }>('hamza', 'select role from members where user_id = auth.uid()')
    expect(bilal.role).toBe('viewer')
    await expect(as('hamza', 'select public.save_entry($1, $2)', [entry({ amount: 100 }), shares])).rejects.toThrow(/can't add entries/)
    await expect(as('taha', `select public.set_invite_role($1, 'editor')`, [tripId])).rejects.toThrow(/Only the trip owner/)
  })

  it('lets only the owner add friends and change roles, and nobody edit members or trips directly', async () => {
    await expect(as('taha', `select public.add_member($1, 'Zain')`, [tripId])).rejects.toThrow(/Only the trip owner/)
    const zain = await one<{ id: string }>('tayyab', `select public.add_member($1, '  Zain ') as id`, [tripId])
    const row = await one<{ name: string; role: string; user_id: string | null }>('tayyab', 'select name, role, user_id from members where id = $1', [zain.id])
    expect(row).toEqual({ name: 'Zain', role: 'editor', user_id: null })
    await expect(as('tayyab', `select public.add_member($1, 'zain')`, [tripId])).rejects.toThrow(/already in this trip/)

    await as('tayyab', `select public.set_member_role($1, 'viewer')`, [ids.Taha])
    await expect(as('taha', 'select public.save_entry($1, $2)', [entry({ amount: 100 }), JSON.stringify([{ member_id: ids.Taha, share: 100 }])])).rejects.toThrow(/can't add entries/)
    await as('tayyab', `select public.set_member_role($1, 'editor')`, [ids.Taha])
    await expect(as('taha', `select public.set_member_role($1, 'editor')`, [ids.Ahmed])).rejects.toThrow(/Only the trip owner/)
    await expect(as('tayyab', `select public.set_member_role($1, 'owner')`, [ids.Taha])).rejects.toThrow(/editor or a viewer/)
    await expect(as('tayyab', `select public.set_member_role($1, 'viewer')`, [ids.Tayyab])).rejects.toThrow(/owner's role/)
    await expect(as('tayyab', `select public.set_member_role($1, 'viewer')`, [ids.Pool])).rejects.toThrow(/pool has no role/)

    // Direct writes are gone, even for the owner.
    await expect(as('tayyab', `insert into members (trip_id, name) values ($1, 'Sneaky')`, [tripId])).rejects.toThrow(/row-level security/)
    expect(await as('tayyab', `update members set user_id = $2 where id = $1 returning id`, [ids.Ahmed, users.stranger])).toEqual([])
    expect(await as('tayyab', `update trips set invite_code = 'short' where id = $1 returning id`, [tripId])).toEqual([])
    await expect(as(null, `select public.add_member($1, 'Anon')`, [tripId])).rejects.toThrow(/permission denied/)
  })

  it('soft-deletes entries and records it', async () => {
    const e = entry({ amount: 100 })
    await as('tayyab', 'select public.save_entry($1, $2)', [e, JSON.stringify([{ member_id: ids.Tayyab, share: 100 }])])
    await as('taha', 'select public.delete_entry($1)', [e.id])
    const row = await one<{ deleted_at: string | null }>('tayyab', 'select deleted_at from entries where id = $1', [e.id])
    expect(row.deleted_at).not.toBeNull()
    await expect(as('hamza', 'select public.delete_entry($1)', [e.id])).rejects.toThrow(/can't delete/)
  })

  it('moves payments through pending, sent and received, each by the right person', async () => {
    const pay = (who: Who, status: string) =>
      as(who, 'select public.set_payment_status($1, $2, $3, $4, $5)', [tripId, ids.Taha, ids.Tayyab, 661750, status])

    await expect(pay('tayyab', 'sent')).rejects.toThrow(/Only the person paying/)
    await pay('taha', 'pending')
    await pay('taha', 'sent')
    await expect(pay('taha', 'received')).rejects.toThrow(/Only the person receiving/)
    await pay('tayyab', 'received')
    const rows = await as<{ status: string; sent_at: string | null; received_at: string | null }>(
      'taha',
      'select status, sent_at, received_at from payments where trip_id = $1',
      [tripId],
    )
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ status: 'received' })
    expect(rows[0].sent_at).not.toBeNull()
  })

  it('lets the pool holder hand over leftover pool cash', async () => {
    await expect(
      as('taha', 'select public.set_payment_status($1, $2, $3, $4, $5)', [tripId, ids.Pool, ids.Taha, 580000, 'sent']),
    ).rejects.toThrow(/Only the person paying/)
    // Tayyab created the trip, so he holds the pool until a handover.
    await as('tayyab', 'select public.set_payment_status($1, $2, $3, $4, $5)', [tripId, ids.Pool, ids.Taha, 580000, 'sent'])
  })

  it('shows payment accounts only to someone with an open payment to the owner', async () => {
    await as('tayyab', `insert into payment_accounts (kind, account_title, number_or_iban, is_primary) values ('easypaisa', 'Tayyab Niazi', '03457654321', true)`)
    await as('taha', `insert into payment_accounts (kind, account_title, number_or_iban, bank_name) values ('wallet', 'Taha', '03326743474', 'JazzCash')`)
    await expect(
      as('taha', `insert into payment_accounts (user_id, kind, account_title, number_or_iban) values ($1, 'easypaisa', 'Fake', '03000000000')`, [users.tayyab]),
    ).rejects.toThrow(/row-level security/)

    // Taha's earlier payment to Tayyab is received, so nothing is open: Tayyab's accounts are hidden.
    expect(await as('taha', 'select * from payment_accounts where user_id = $1', [users.tayyab])).toEqual([])
    // Tayyab (holding the pool) has sent leftover cash to Taha, so he can see Taha's accounts.
    expect(await as('tayyab', 'select bank_name from payment_accounts where user_id = $1', [users.taha])).toEqual([{ bank_name: 'JazzCash' }])
    // Opening Pay now again makes Tayyab's accounts visible to Taha.
    await as('taha', 'select public.set_payment_status($1, $2, $3, $4, $5)', [tripId, ids.Taha, ids.Tayyab, 1000, 'pending'])
    expect(await as('taha', 'select account_title from payment_accounts where user_id = $1', [users.tayyab])).toEqual([{ account_title: 'Tayyab Niazi' }])
    // A stranger never sees anyone's accounts.
    expect(await as('stranger', 'select * from payment_accounts')).toEqual([])
  })

  it('resets the invite link so the old one stops working', async () => {
    await expect(as('taha', 'select public.reset_invite($1)', [tripId])).rejects.toThrow(/Only the trip owner/)
    const row = await one<{ code: string }>('tayyab', 'select public.reset_invite($1) as code', [tripId])
    expect(row.code).not.toBe(code)
    expect(await one('stranger', 'select public.join_preview($1) as p', [code])).toEqual({ p: null })
    await expect(as('stranger', 'select public.claim_member($1, $2)', [code, ids.Ahmed])).rejects.toThrow(/doesn't work/)
  })

  it('lets someone pay into the pool cash, confirmed by whoever holds it', async () => {
    const intoPool = (who: Who, status: string) =>
      as(who, 'select public.set_payment_status($1, $2, $3, $4, $5)', [tripId, ids.Taha, ids.Pool, 120000, status])
    // Clear Taha's open payment to Tayyab from the test above.
    await as('tayyab', 'select public.set_payment_status($1, $2, $3, $4, $5)', [tripId, ids.Taha, ids.Tayyab, 1000, 'received'])
    expect(await as('taha', 'select * from payment_accounts where user_id = $1', [users.tayyab])).toEqual([])

    await expect(intoPool('tayyab', 'pending')).rejects.toThrow(/Only the person paying/)
    await intoPool('taha', 'pending')
    // Tayyab holds the pool cash, so Taha sees where to send it.
    expect(await as('taha', 'select account_title from payment_accounts where user_id = $1', [users.tayyab])).toEqual([{ account_title: 'Tayyab Niazi' }])
    await intoPool('taha', 'sent')
    await expect(intoPool('taha', 'received')).rejects.toThrow(/Only the person receiving/)
    await intoPool('tayyab', 'received')
    const row = await one<{ status: string }>('taha', 'select status from payments where to_member = $1', [ids.Pool])
    expect(row.status).toBe('received')
    await expect(
      as('taha', 'select public.set_payment_status($1, $2, $3, $4, $5)', [tripId, ids.Taha, ids.Taha, 100, 'pending']),
    ).rejects.toThrow(/aren't in this trip/)
  })

  it('has no per-trip settle setting any more', async () => {
    const cols = await t.db.query<{ n: number }>(
      `select count(*)::int as n from information_schema.columns where table_name = 'trips' and column_name = 'settle_mode'`,
    )
    expect(cols.rows[0].n).toBe(0)
  })

  it('lets only the owner delete a trip, and everything goes with it', async () => {
    await expect(as('taha', 'delete from trips where id = $1 returning id', [tripId])).resolves.toEqual([])
    await as('tayyab', 'delete from trips where id = $1', [tripId])
    const left = await t.db.query<{ n: number }>('select count(*)::int as n from members where trip_id = $1', [tripId])
    expect(left.rows[0].n).toBe(0)
  })
})
