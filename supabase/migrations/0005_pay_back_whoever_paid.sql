-- Chalooo: every trip settles one way, "pay back whoever paid" (Tayyab, 2026-10-10).
--
-- 1. The per-trip choice from 0004 goes away.
-- 2. Pool money settles with the pool itself: whoever used more pool money than
--    they put in pays the difference INTO the pool cash. Until now a payment
--    could only come out of the pool. The person holding the pool cash collects
--    it, so they are the one who marks it as received, and the payer can see
--    their payment accounts.
--
-- Run this in the Supabase SQL Editor after 0001–0004.

drop function if exists public.set_settle_mode(uuid, text);
alter table public.trips drop column if exists settle_mode;

-- Moves a payment between pending → sent → received.
--   pending: the payer opened Pay now (this also lets them see the receiver's accounts).
--   sent: only the payer (for pool cash going out, the pool holder).
--   received: only the receiver (for money going into the pool, the pool holder).
create or replace function public.set_payment_status(p_trip uuid, p_from uuid, p_to uuid, p_amount bigint, p_status text)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_payer_actor uuid;
  v_receiver_actor uuid;
  v_me uuid := (select id from members where trip_id = p_trip and user_id = auth.uid());
  v_payment payments;
begin
  if v_me is null then raise exception 'You''re not in this trip' using errcode = '42501'; end if;
  if p_status not in ('pending', 'sent', 'received') then raise exception 'Unknown status %', p_status; end if;
  if p_from = p_to
     or not exists (select 1 from members where id = p_from and trip_id = p_trip)
     or not exists (select 1 from members where id = p_to and trip_id = p_trip) then
    raise exception 'Those people aren''t in this trip';
  end if;

  v_payer_actor := case when (select is_pool from members where id = p_from) then pool_holder(p_trip) else p_from end;
  v_receiver_actor := case when (select is_pool from members where id = p_to) then pool_holder(p_trip) else p_to end;
  if p_status in ('pending', 'sent') and v_me <> v_payer_actor then
    raise exception 'Only the person paying can do this' using errcode = '42501';
  end if;
  if p_status = 'received' and v_me <> v_receiver_actor then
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

-- Payment accounts: someone else's only while you have an open payment to them.
-- Money for the pool goes to whoever holds the pool cash, so it's their accounts.
drop policy if exists "payment_accounts: payer reads" on public.payment_accounts;
create policy "payment_accounts: payer reads" on public.payment_accounts for select to authenticated using (
  exists (
    select 1
    from public.payments p
    join public.members receiver on receiver.id = p.to_member
    join public.members payer on payer.id = p.from_member
    where p.status in ('pending', 'sent')
      and (
        receiver.user_id = payment_accounts.user_id
        or (receiver.is_pool and payment_accounts.user_id = (select user_id from public.members where id = public.pool_holder(p.trip_id)))
      )
      and (
        payer.user_id = auth.uid()
        or (payer.is_pool and public.pool_holder(p.trip_id) in (select id from public.members where user_id = auth.uid()))
      )
  )
);
