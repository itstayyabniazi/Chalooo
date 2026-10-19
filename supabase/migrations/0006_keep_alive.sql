-- Chalooo: a heartbeat the daily GitHub Actions job writes to (2026-10-19).
--
-- Supabase warned that the project looked inactive even though the job had
-- been reading from it every 3 days. A read that Row Level Security filters
-- to nothing apparently doesn't count, so the job now makes a real write.
--
-- keep_alive() is the only thing an anonymous caller can run. It touches one
-- row in its own table and nothing else; the table itself can't be read or
-- written directly by anyone.
--
-- Run this in the Supabase SQL Editor after 0001–0005.

create table public.keep_alive (
  id smallint primary key default 1 check (id = 1),
  pinged_at timestamptz not null default now(),
  pings bigint not null default 0
);
alter table public.keep_alive enable row level security;
-- No policies: nobody reads or writes the table directly.

create function public.keep_alive() returns timestamptz
language sql volatile security definer set search_path = public as $$
  insert into keep_alive (id, pinged_at, pings) values (1, now(), 1)
  on conflict (id) do update set pinged_at = now(), pings = keep_alive.pings + 1
  returning pinged_at;
$$;

revoke execute on function public.keep_alive() from public;
grant execute on function public.keep_alive() to anon, authenticated;
