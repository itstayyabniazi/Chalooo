-- Chalooo: how Settle up plans payments, per trip (requested by Tayyab, 2026-10-10).
--
--   'direct' (default): everyone pays back whoever paid for them; two people
--                       who covered each other only swap the difference.
--   'fewest':           the fewest payments overall.
--
-- Both settle exactly the same totals. Existing trips switch to 'direct'.
-- Run this in the Supabase SQL Editor after 0001–0003.

alter table public.trips
  add column settle_mode text not null default 'direct' check (settle_mode in ('direct', 'fewest'));

-- Owner only. Locked once anyone has said they sent a payment, so nobody's
-- payment disappears from the plan halfway through.
create function public.set_settle_mode(p_trip uuid, p_mode text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_owner(p_trip) then raise exception 'Only the trip owner can do this' using errcode = '42501'; end if;
  if p_mode not in ('direct', 'fewest') then raise exception 'Unknown way to settle: %', p_mode; end if;
  if exists (select 1 from payments where trip_id = p_trip and status in ('sent', 'received')) then
    raise exception 'Someone has already paid, so the plan can''t change now';
  end if;
  update trips set settle_mode = p_mode where id = p_trip;
end;
$$;

revoke execute on function public.set_settle_mode(uuid, text) from public, anon;
grant execute on function public.set_settle_mode(uuid, text) to authenticated;
