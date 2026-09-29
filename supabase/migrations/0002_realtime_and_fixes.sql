-- 1. Live updates: send changes on these tables to signed-in members over
--    Supabase Realtime. Row Level Security still decides who receives what.
alter publication supabase_realtime add table
  public.trips,
  public.members,
  public.entries,
  public.entry_splits,
  public.payments,
  public.payment_accounts,
  public.activity_log;

-- 2. Members keep the order they were added in. A new trip's friends are spaced
--    a millisecond apart (the app reads times to the millisecond); people who
--    join later get clock_timestamp(), which moves on even within a transaction.
alter table public.members alter column created_at set default clock_timestamp();

-- Creates a trip with you as owner, your friends as unclaimed names, and the
-- hidden pool member if the pool is on. Returns the new trip's id.
create or replace function public.create_trip(p_name text, p_pool_enabled boolean, p_my_name text, p_friends text[])
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_trip uuid := gen_random_uuid();
  v_me uuid := gen_random_uuid();
  v_friend text;
  v_order int := 0;
begin
  if auth.uid() is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  insert into trips (id, name, pool_enabled, invite_code, created_by)
    values (v_trip, btrim(p_name), p_pool_enabled, new_invite_code(), v_me);
  -- Members are spaced a millisecond apart so they always read back in the order added.
  insert into members (id, trip_id, name, user_id, role, joined_at, created_at)
    values (v_me, v_trip, btrim(p_my_name), auth.uid(), 'owner', now(), now());
  foreach v_friend in array coalesce(p_friends, '{}') loop
    if btrim(v_friend) <> '' then
      v_order := v_order + 1;
      insert into members (trip_id, name, role, created_at)
        values (v_trip, btrim(v_friend), 'editor', now() + v_order * interval '1 millisecond');
    end if;
  end loop;
  if p_pool_enabled then
    insert into members (trip_id, name, role, is_pool, created_at)
      values (v_trip, 'Pool', 'editor', true, now() + (v_order + 1) * interval '1 millisecond');
  end if;
  return v_trip;
end;
$$;

-- 3. Entries keep the time they were added on the phone, even if they reach the
--    server later (offline). Same function as before, except created_at.
create or replace function public.save_entry(p_entry jsonb, p_shares jsonb) returns void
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

  insert into entries (id, trip_id, type, amount, title, category, date, paid_by, spent_by, from_member, to_member, note, split, created_by, created_at)
  values (
    v_id, v_trip, v_type, v_amount,
    coalesce(p_entry ->> 'title', ''), coalesce(p_entry ->> 'category', 'other'), (p_entry ->> 'date')::date,
    (p_entry ->> 'paid_by')::uuid, (p_entry ->> 'spent_by')::uuid, (p_entry ->> 'from_member')::uuid, (p_entry ->> 'to_member')::uuid,
    coalesce(p_entry ->> 'note', ''), p_entry -> 'split', auth.uid(),
    -- When it was added on the phone (it may have been offline), never in the future.
    least(coalesce((p_entry ->> 'created_at')::timestamptz, now()), now())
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
