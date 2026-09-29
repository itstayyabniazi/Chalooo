-- Chalooo database: tables, Row Level Security, and server functions.
--
-- Money is always bigint paisa. Balances are never stored; the app computes
-- them from entries. Every table has Row Level Security: you only see a trip
-- if you have a member row in it with your user id.
--
-- Writes that must be all-or-nothing, or that a non-member needs (joining),
-- go through the functions at the bottom instead of direct inserts.

-- ─── Tables ──────────────────────────────────────────────────────────────

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 60),
  created_at timestamptz not null default now()
);

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  currency text not null default 'PKR',
  pool_enabled boolean not null default true,
  invite_code text not null unique,
  invite_role text not null default 'editor' check (invite_role in ('editor', 'viewer')),
  -- The creator's member row; holds the pool cash until the first handover.
  created_by uuid,
  created_at timestamptz not null default now()
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  -- Null until a friend joins and claims this name.
  user_id uuid references auth.users (id) on delete set null,
  role text not null default 'editor' check (role in ('owner', 'editor', 'viewer')),
  -- The hidden pool member. The app never lists it as a person.
  is_pool boolean not null default false,
  joined_at timestamptz,
  created_at timestamptz not null default now(),
  unique (trip_id, user_id)
);
create unique index members_one_pool_per_trip on public.members (trip_id) where is_pool;
create index members_user on public.members (user_id);

alter table public.trips
  add constraint trips_created_by_fkey foreign key (created_by) references public.members (id)
  on delete set null deferrable initially deferred;

create table public.entries (
  -- Generated on the phone, so entries made offline sync without duplicates.
  id uuid primary key,
  trip_id uuid not null references public.trips (id) on delete cascade,
  type text not null check (type in ('expense', 'deposit', 'pool_spend', 'handover')),
  amount bigint not null check (amount > 0),
  title text not null default '' check (char_length(title) <= 80),
  category text not null default 'other'
    check (category in ('food', 'stay', 'transport', 'petrol', 'shopping', 'snacks', 'other')),
  date date not null,
  paid_by uuid references public.members (id),
  spent_by uuid references public.members (id),
  from_member uuid references public.members (id),
  to_member uuid references public.members (id),
  note text not null default '' check (char_length(note) <= 200),
  -- How the split was chosen (mode and inputs), so editing reopens the same controls.
  split jsonb,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint entries_fields_for_type check (
    (type = 'expense' and paid_by is not null)
    or (type = 'deposit' and paid_by is not null)
    or (type = 'pool_spend')
    or (type = 'handover' and from_member is not null and to_member is not null)
  )
);
create index entries_trip on public.entries (trip_id, date, created_at);

create table public.entry_splits (
  entry_id uuid not null references public.entries (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  share bigint not null check (share >= 0),
  primary key (entry_id, member_id)
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  from_member uuid not null references public.members (id) on delete cascade,
  to_member uuid not null references public.members (id) on delete cascade,
  amount bigint not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending', 'sent', 'received')),
  sent_at timestamptz,
  received_at timestamptz,
  created_at timestamptz not null default now(),
  check (from_member <> to_member)
);
create index payments_trip on public.payments (trip_id);
-- At most one open (not yet received) payment per pair.
create unique index payments_one_open_per_pair on public.payments (trip_id, from_member, to_member)
  where status <> 'received';

create table public.payment_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('easypaisa', 'wallet', 'bank')),
  account_title text not null check (char_length(account_title) between 1 and 60),
  number_or_iban text not null check (char_length(number_or_iban) between 11 and 24),
  -- The bank's name, or the wallet's name for "Other wallet" (JazzCash, SadaPay…).
  bank_name text check (char_length(bank_name) <= 60),
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  check (kind = 'easypaisa' or bank_name is not null)
);
create unique index payment_accounts_one_primary on public.payment_accounts (user_id) where is_primary;

create table public.activity_log (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  entry_id uuid not null references public.entries (id) on delete cascade,
  actor_user_id uuid references auth.users (id) on delete set null,
  action text not null check (action in ('create', 'update', 'delete')),
  before jsonb,
  after jsonb,
  created_at timestamptz not null default now()
);
create index activity_log_entry on public.activity_log (entry_id, created_at);

-- ─── Membership checks (used by the policies below) ─────────────────────
-- security definer so policies on members can use them without recursion.

create function public.is_member(p_trip uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where trip_id = p_trip and user_id = auth.uid());
$$;

create function public.can_edit(p_trip uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where trip_id = p_trip and user_id = auth.uid() and role in ('owner', 'editor'));
$$;

create function public.is_owner(p_trip uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where trip_id = p_trip and user_id = auth.uid() and role = 'owner');
$$;

-- ─── Helpers ─────────────────────────────────────────────────────────────

-- A long random invite code: 22 URL-safe characters from 122 random bits.
create function public.new_invite_code() returns text
language sql volatile as $$
  select rtrim(translate(encode(decode(replace(gen_random_uuid()::text, '-', ''), 'hex'), 'base64'), '+/', '-_'), '=');
$$;

-- Who holds the pool cash: the latest handover's receiver, or the creator.
create function public.pool_holder(p_trip uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select to_member from entries
      where trip_id = p_trip and type = 'handover' and deleted_at is null
      order by date desc, created_at desc limit 1),
    (select created_by from trips where id = p_trip)
  );
$$;

-- ─── Row Level Security ─────────────────────────────────────────────────

alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.members enable row level security;
alter table public.entries enable row level security;
alter table public.entry_splits enable row level security;
alter table public.payments enable row level security;
alter table public.payment_accounts enable row level security;
alter table public.activity_log enable row level security;

-- Profiles: your own, and those of people you share a trip with.
create policy "profiles: read self and tripmates" on public.profiles for select to authenticated using (
  id = auth.uid()
  or exists (
    select 1 from public.members me join public.members them on them.trip_id = me.trip_id
    where me.user_id = auth.uid() and them.user_id = profiles.id
  )
);
create policy "profiles: update self" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Trips: members read; the owner renames, changes the join role, resets the link, deletes.
-- New trips are created with create_trip().
create policy "trips: members read" on public.trips for select to authenticated using (public.is_member(id));
create policy "trips: owner updates" on public.trips for update to authenticated
  using (public.is_owner(id)) with check (public.is_owner(id));
create policy "trips: owner deletes" on public.trips for delete to authenticated using (public.is_owner(id));

-- Members: members read; only the owner changes names. Joining uses claim_member() / join_as_new().
create policy "members: members read" on public.members for select to authenticated using (public.is_member(trip_id));
create policy "members: owner adds" on public.members for insert to authenticated
  with check (public.is_owner(trip_id) and not is_pool);
create policy "members: owner edits" on public.members for update to authenticated
  using (public.is_owner(trip_id)) with check (public.is_owner(trip_id));

-- Entries, splits, payments, history: members read. Writes go through save_entry(),
-- delete_entry() and set_payment_status(), which check the role and keep things consistent.
create policy "entries: members read" on public.entries for select to authenticated using (public.is_member(trip_id));
create policy "entry_splits: members read" on public.entry_splits for select to authenticated using (
  exists (select 1 from public.entries e where e.id = entry_id and public.is_member(e.trip_id))
);
create policy "payments: members read" on public.payments for select to authenticated using (public.is_member(trip_id));
create policy "activity_log: members read" on public.activity_log for select to authenticated using (public.is_member(trip_id));

-- Payment accounts: your own, fully. Someone else's only while you have an open
-- (pending or sent) payment to them, i.e. after tapping Pay now.
create policy "payment_accounts: owner manages" on public.payment_accounts for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "payment_accounts: payer reads" on public.payment_accounts for select to authenticated using (
  exists (
    select 1
    from public.payments p
    join public.members receiver on receiver.id = p.to_member
    join public.members payer on payer.id = p.from_member
    where receiver.user_id = payment_accounts.user_id
      and p.status in ('pending', 'sent')
      and (
        payer.user_id = auth.uid()
        -- Leftover pool cash is handed over by whoever holds it.
        or (payer.is_pool and public.pool_holder(p.trip_id) in (select id from public.members where user_id = auth.uid()))
      )
  )
);

-- New sign-ups get a profile named after their Google account.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, display_name)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1), ''), 60)
  );
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─── Trips and invites ──────────────────────────────────────────────────

-- Creates a trip with you as owner, your friends as unclaimed names, and the
-- hidden pool member if the pool is on. Returns the new trip's id.
create function public.create_trip(p_name text, p_pool_enabled boolean, p_my_name text, p_friends text[])
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_trip uuid := gen_random_uuid();
  v_me uuid := gen_random_uuid();
  v_friend text;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  insert into trips (id, name, pool_enabled, invite_code, created_by)
    values (v_trip, btrim(p_name), p_pool_enabled, new_invite_code(), v_me);
  insert into members (id, trip_id, name, user_id, role, joined_at)
    values (v_me, v_trip, btrim(p_my_name), auth.uid(), 'owner', now());
  foreach v_friend in array coalesce(p_friends, '{}') loop
    if btrim(v_friend) <> '' then
      insert into members (trip_id, name, role) values (v_trip, btrim(v_friend), 'editor');
    end if;
  end loop;
  if p_pool_enabled then
    insert into members (trip_id, name, role, is_pool) values (v_trip, 'Pool', 'editor', true);
  end if;
  return v_trip;
end;
$$;

-- What the join page shows. Works for people who aren't members yet.
-- Returns null for an unknown (or reset) code.
create function public.join_preview(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'trip_id', t.id,
    'name', t.name,
    'inviter', (select name from members where id = t.created_by),
    'my_member_id', (select id from members where trip_id = t.id and user_id = auth.uid()),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.name, 'claimed', m.user_id is not null) order by m.created_at)
      from members m where m.trip_id = t.id and not m.is_pool
    ), '[]'::jsonb)
  )
  from trips t where t.invite_code = p_code;
$$;

-- Claims an unclaimed name. The joiner gets the trip's invite role.
create function public.claim_member(p_code text, p_member uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_trip trips;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  select * into v_trip from trips where invite_code = p_code;
  if not found then raise exception 'This invite link doesn''t work any more'; end if;
  if exists (select 1 from members where trip_id = v_trip.id and user_id = auth.uid()) then
    raise exception 'You''re already in this trip';
  end if;
  update members set user_id = auth.uid(), role = v_trip.invite_role, joined_at = now()
    where id = p_member and trip_id = v_trip.id and user_id is null and not is_pool;
  if not found then raise exception 'That name has already been claimed'; end if;
  return v_trip.id;
end;
$$;

-- "I'm not on this list": joins as a new name.
create function public.join_as_new(p_code text, p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_trip trips;
  v_name text := regexp_replace(btrim(p_name), '\s+', ' ', 'g');
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  select * into v_trip from trips where invite_code = p_code;
  if not found then raise exception 'This invite link doesn''t work any more'; end if;
  if v_name = '' then raise exception 'Enter your name'; end if;
  if exists (select 1 from members where trip_id = v_trip.id and user_id = auth.uid()) then
    raise exception 'You''re already in this trip';
  end if;
  if exists (select 1 from members where trip_id = v_trip.id and lower(name) = lower(v_name) and not is_pool) then
    raise exception '% is already on the list. Pick that name, or use a different one.', v_name;
  end if;
  insert into members (trip_id, name, user_id, role, joined_at) values (v_trip.id, v_name, auth.uid(), v_trip.invite_role, now());
  return v_trip.id;
end;
$$;

-- Owner only: frees a wrongly claimed name.
create function public.reset_claim(p_member uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_member members;
begin
  select * into v_member from members where id = p_member;
  if not found or not is_owner(v_member.trip_id) then raise exception 'Only the trip owner can do this' using errcode = '42501'; end if;
  if v_member.role = 'owner' then raise exception 'The owner''s name can''t be reset'; end if;
  update members set user_id = null, role = 'editor', joined_at = null where id = p_member;
end;
$$;

-- Owner only: a new code; the old link stops working immediately.
create function public.reset_invite(p_trip uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_code text := new_invite_code();
begin
  if not is_owner(p_trip) then raise exception 'Only the trip owner can do this' using errcode = '42501'; end if;
  update trips set invite_code = v_code where id = p_trip;
  return v_code;
end;
$$;

-- ─── Entries ─────────────────────────────────────────────────────────────

-- Adds or updates an entry and its splits in one go, checks the shares add up
-- to the amount, and writes the edit history. Safe to call twice with the same
-- entry (offline sync retries).
create function public.save_entry(p_entry jsonb, p_shares jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid := (p_entry ->> 'id')::uuid;
  v_trip uuid := (p_entry ->> 'trip_id')::uuid;
  v_type text := p_entry ->> 'type';
  v_amount bigint := (p_entry ->> 'amount')::bigint;
  v_shares jsonb := coalesce(p_shares, '[]'::jsonb);
  v_old entries;
  v_before jsonb;
  v_after jsonb;
  v_sum bigint;
begin
  if not can_edit(v_trip) then raise exception 'You can''t add entries to this trip' using errcode = '42501'; end if;

  select * into v_old from entries where id = v_id;
  if found and v_old.trip_id <> v_trip then raise exception 'That entry belongs to another trip'; end if;
  if found and v_old.deleted_at is not null then raise exception 'That entry was deleted'; end if;

  -- Everyone referenced must be a person in this trip (the pool is never referenced directly).
  if exists (
    select 1 from (
      select (p_entry ->> k)::uuid as member_id from unnest(array['paid_by', 'spent_by', 'from_member', 'to_member']) k
      union all
      select (s ->> 'member_id')::uuid from jsonb_array_elements(v_shares) s
    ) refs
    where member_id is not null
      and not exists (select 1 from members m where m.id = refs.member_id and m.trip_id = v_trip and not m.is_pool)
  ) then
    raise exception 'Someone in this entry isn''t in the trip';
  end if;

  if v_type in ('expense', 'pool_spend') then
    if jsonb_array_length(v_shares) = 0 then raise exception 'An expense needs at least one person in the split'; end if;
    select sum((s ->> 'share')::bigint) into v_sum from jsonb_array_elements(v_shares) s;
    if v_sum <> v_amount then raise exception 'Shares add up to % paisa but the amount is %', v_sum, v_amount; end if;
  elsif jsonb_array_length(v_shares) > 0 then
    raise exception 'Deposits and handovers have no split';
  end if;

  if v_old.id is not null then
    v_before := to_jsonb(v_old) || jsonb_build_object('shares',
      (select coalesce(jsonb_agg(jsonb_build_object('member_id', member_id, 'share', share) order by member_id), '[]') from entry_splits where entry_id = v_id));
  end if;

  insert into entries (id, trip_id, type, amount, title, category, date, paid_by, spent_by, from_member, to_member, note, split, created_by)
  values (
    v_id, v_trip, v_type, v_amount,
    coalesce(p_entry ->> 'title', ''), coalesce(p_entry ->> 'category', 'other'), (p_entry ->> 'date')::date,
    (p_entry ->> 'paid_by')::uuid, (p_entry ->> 'spent_by')::uuid, (p_entry ->> 'from_member')::uuid, (p_entry ->> 'to_member')::uuid,
    coalesce(p_entry ->> 'note', ''), p_entry -> 'split', auth.uid()
  )
  on conflict (id) do update set
    type = excluded.type, amount = excluded.amount, title = excluded.title, category = excluded.category,
    date = excluded.date, paid_by = excluded.paid_by, spent_by = excluded.spent_by,
    from_member = excluded.from_member, to_member = excluded.to_member, note = excluded.note,
    split = excluded.split, updated_at = now();

  delete from entry_splits where entry_id = v_id;
  insert into entry_splits (entry_id, member_id, share)
    select v_id, (s ->> 'member_id')::uuid, (s ->> 'share')::bigint from jsonb_array_elements(v_shares) s;

  select to_jsonb(e) || jsonb_build_object('shares',
      (select coalesce(jsonb_agg(jsonb_build_object('member_id', member_id, 'share', share) order by member_id), '[]') from entry_splits where entry_id = v_id))
    into v_after from entries e where e.id = v_id;

  -- A retry that changes nothing leaves no history line.
  if v_before is null or (v_before - 'updated_at') <> (v_after - 'updated_at') then
    insert into activity_log (trip_id, entry_id, actor_user_id, action, before, after)
      values (v_trip, v_id, auth.uid(), case when v_before is null then 'create' else 'update' end, v_before, v_after);
  end if;
end;
$$;

-- Soft delete: the entry leaves everyone's balances, the history keeps it.
create function public.delete_entry(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_old entries;
begin
  select * into v_old from entries where id = p_id;
  if not found or not can_edit(v_old.trip_id) then raise exception 'You can''t delete this entry' using errcode = '42501'; end if;
  if v_old.deleted_at is not null then return; end if;
  update entries set deleted_at = now(), updated_at = now() where id = p_id;
  insert into activity_log (trip_id, entry_id, actor_user_id, action, before, after)
    values (v_old.trip_id, p_id, auth.uid(), 'delete', to_jsonb(v_old), null);
end;
$$;

-- ─── Settle-up payments ─────────────────────────────────────────────────

-- Moves a payment between pending → sent → received.
--   pending: the payer opened Pay now (this also lets them see the receiver's accounts).
--   sent: only the payer (or, for leftover pool cash, the pool holder).
--   received: only the receiver, straight from pending or sent.
create function public.set_payment_status(p_trip uuid, p_from uuid, p_to uuid, p_amount bigint, p_status text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_payer_actor uuid;
  v_me uuid := (select id from members where trip_id = p_trip and user_id = auth.uid());
  v_payment payments;
begin
  if v_me is null then raise exception 'You''re not in this trip' using errcode = '42501'; end if;
  if p_status not in ('pending', 'sent', 'received') then raise exception 'Unknown status %', p_status; end if;
  if not exists (select 1 from members where id = p_from and trip_id = p_trip)
     or not exists (select 1 from members where id = p_to and trip_id = p_trip and not is_pool) then
    raise exception 'Those people aren''t in this trip';
  end if;

  v_payer_actor := case when (select is_pool from members where id = p_from) then pool_holder(p_trip) else p_from end;
  if p_status in ('pending', 'sent') and v_me <> v_payer_actor then
    raise exception 'Only the person paying can do this' using errcode = '42501';
  end if;
  if p_status = 'received' and v_me <> p_to then
    raise exception 'Only the person receiving the money can mark it as received' using errcode = '42501';
  end if;

  select * into v_payment from payments
    where trip_id = p_trip and from_member = p_from and to_member = p_to and status <> 'received';

  if v_payment.id is null then
    insert into payments (trip_id, from_member, to_member, amount, status, sent_at, received_at)
      values (p_trip, p_from, p_to, p_amount, p_status,
              case when p_status = 'sent' then now() end,
              case when p_status = 'received' then now() end)
      returning * into v_payment;
  else
    update payments set
      amount = p_amount,
      status = p_status,
      sent_at = case when p_status = 'sent' then now() else sent_at end,
      received_at = case when p_status = 'received' then now() end
    where id = v_payment.id
    returning * into v_payment;
  end if;
  return v_payment.id;
end;
$$;

-- ─── Function permissions ───────────────────────────────────────────────
-- Only signed-in users can call these; nobody anonymous.

revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.is_member(uuid), public.can_edit(uuid), public.is_owner(uuid), public.pool_holder(uuid),
  public.create_trip(text, boolean, text, text[]), public.join_preview(text), public.claim_member(text, uuid),
  public.join_as_new(text, text), public.reset_claim(uuid), public.reset_invite(uuid),
  public.save_entry(jsonb, jsonb), public.delete_entry(uuid),
  public.set_payment_status(uuid, uuid, uuid, bigint, text)
to authenticated;
