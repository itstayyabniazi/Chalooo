-- Chalooo: Step 7, invites and roles.
--
-- Until now the trip owner could write the members and trips tables directly,
-- which let a tampered app set any column (attach a stranger's account to a
-- name, make a second owner, move the pool). Those direct writes are replaced
-- by small functions that each do one thing and check it.
--
-- Run this in the Supabase SQL Editor after 0001 and 0002.

drop policy if exists "members: owner adds" on public.members;
drop policy if exists "members: owner edits" on public.members;
drop policy if exists "trips: owner updates" on public.trips;
-- "trips: owner deletes" stays: deleting a trip removes everything in it.

-- Owner only: adds a friend who hasn't joined yet. They can claim the name later.
create function public.add_member(p_trip uuid, p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_name text := regexp_replace(btrim(p_name), '\s+', ' ', 'g');
  v_id uuid;
begin
  if not is_owner(p_trip) then raise exception 'Only the trip owner can do this' using errcode = '42501'; end if;
  if v_name = '' then raise exception 'Enter a name'; end if;
  if length(v_name) > 40 then raise exception 'Keep the name under 40 characters'; end if;
  if exists (select 1 from members where trip_id = p_trip and lower(name) = lower(v_name) and not is_pool) then
    raise exception '% is already in this trip', v_name;
  end if;
  insert into members (trip_id, name, role) values (p_trip, v_name, 'editor') returning id into v_id;
  return v_id;
end;
$$;

-- Owner only: makes someone an editor or a viewer. The owner's own role never changes.
create function public.set_member_role(p_member uuid, p_role text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_member members;
begin
  select * into v_member from members where id = p_member;
  if not found or not is_owner(v_member.trip_id) then raise exception 'Only the trip owner can do this' using errcode = '42501'; end if;
  if p_role not in ('editor', 'viewer') then raise exception 'A member can be an editor or a viewer'; end if;
  if v_member.role = 'owner' then raise exception 'The owner''s role can''t be changed'; end if;
  if v_member.is_pool then raise exception 'The pool has no role'; end if;
  update members set role = p_role where id = p_member;
end;
$$;

-- Owner only: whether people who join from now on are editors or viewers.
create function public.set_invite_role(p_trip uuid, p_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_owner(p_trip) then raise exception 'Only the trip owner can do this' using errcode = '42501'; end if;
  if p_role not in ('editor', 'viewer') then raise exception 'New people join as editors or viewers'; end if;
  update trips set invite_role = p_role where id = p_trip;
end;
$$;

-- Supabase lets anonymous visitors run new functions by default; only signed-in users may.
revoke execute on function
  public.add_member(uuid, text), public.set_member_role(uuid, text), public.set_invite_role(uuid, text)
from public, anon;
grant execute on function
  public.add_member(uuid, text), public.set_member_role(uuid, text), public.set_invite_role(uuid, text)
to authenticated;
