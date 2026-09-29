// Test helper: a fresh Postgres (PGlite) with a small stand-in for Supabase's
// auth schema and every migration applied, plus a way to run SQL as a user.

import { PGlite } from '@electric-sql/pglite'
import { readdirSync, readFileSync } from 'node:fs'

const migrationsDir = new URL('./migrations/', import.meta.url)

const supabaseStandIn = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb not null default '{}');
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant usage on schema public, auth to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
  -- Supabase's realtime publication, which migrations add tables to.
  create publication supabase_realtime;
`
const supabaseGrants = `grant select, insert, update, delete on all tables in schema public to anon, authenticated;`

export interface TestDb {
  db: PGlite
  /** Runs SQL as a signed-in user id, or anonymously when userId is null. */
  as: <T = Record<string, unknown>>(userId: string | null, sql: string, params?: unknown[]) => Promise<T[]>
  addUser: (id: string, email: string, fullName?: string) => Promise<void>
}

export async function createTestDb(): Promise<TestDb> {
  const db = new PGlite()
  await db.exec(supabaseStandIn)
  for (const file of readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort()) {
    await db.exec(readFileSync(new URL(file, migrationsDir), 'utf8'))
  }
  await db.exec(supabaseGrants)

  async function as<T>(userId: string | null, sql: string, params: unknown[] = []): Promise<T[]> {
    await db.exec(`reset role; set request.jwt.claim.sub = '${userId ?? ''}'; set role ${userId ? 'authenticated' : 'anon'};`)
    try {
      return (await db.query<T>(sql, params)).rows
    } finally {
      await db.exec('reset role;')
    }
  }

  async function addUser(id: string, email: string, fullName?: string) {
    await db.query('insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)', [
      id,
      email,
      JSON.stringify(fullName ? { full_name: fullName } : {}),
    ])
  }

  return { db, as, addUser }
}
