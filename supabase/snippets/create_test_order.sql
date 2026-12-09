-- Creates a paid test order for an existing account so you can try uploads
-- before Stripe checkout exists (Stage 4). Run in Supabase → SQL Editor.
-- 1) Change the email to the test account's email.
-- 2) Pick a tier: 'resume' ($99), 'linkedin' ($50) or 'bundle' ($125).
--    The veteran 10% discount is applied below; set v_veteran to false for none.

do $$
declare
  v_email   text    := 'jimlyle+test@gmail.com';
  v_tier    public.service_tier := 'bundle';
  v_veteran boolean := true;
  v_user    uuid;
  v_price   integer;
  v_disc    integer;
begin
  select id into v_user from public.profiles where email = v_email;
  if v_user is null then raise exception 'No account with email %', v_email; end if;

  select price_cents into v_price from public.packages where tier = v_tier;
  v_disc := case when v_veteran then round(v_price * 0.10) else 0 end;

  insert into public.orders (user_id, tier, status, list_price_cents, discount_cents, amount_cents,
                             veteran_discount_applied, no_refund_ack_at, paid_at)
  values (v_user, v_tier, 'awaiting_upload', v_price, v_disc, v_price - v_disc,
          v_veteran, now(), now());

  raise notice 'Created % test order for %', v_tier, v_email;
end $$;
