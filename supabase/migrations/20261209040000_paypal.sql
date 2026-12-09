-- =============================================================================
-- Switch payments from Stripe to PayPal
--  * Payment columns get provider-neutral names (they now hold PayPal IDs).
--  * Unpaid checkouts are cancelled automatically after 6 hours (PayPal
--    doesn't send an "expired" event like Stripe did).
-- Run once in Supabase → SQL Editor. Safe to run more than once.
-- =============================================================================

do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'orders' and column_name = 'stripe_checkout_session_id') then
    alter table public.orders rename column stripe_checkout_session_id to payment_order_id;
  end if;
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'orders' and column_name = 'stripe_payment_intent_id') then
    alter table public.orders rename column stripe_payment_intent_id to payment_capture_id;
  end if;
end $$;

alter table public.orders add column if not exists payment_provider text not null default 'paypal'
  check (payment_provider in ('paypal', 'stripe', 'manual'));

-- Cancels checkouts nobody finished. No email is sent for these.
create or replace function public.cancel_stale_checkouts()
returns integer
language sql
security definer
set search_path = public
as $$
  with c as (
    update public.orders
       set status = 'cancelled'
     where status = 'pending_payment'
       and paid_at is null
       and created_at < now() - interval '6 hours'
    returning 1
  )
  select count(*)::int from c;
$$;

revoke all on function public.cancel_stale_checkouts() from public, anon, authenticated;

do $$
begin
  execute $c$select cron.unschedule(jobid) from cron.job where jobname = 'jumpymouse-cancel-stale-checkouts'$c$;
  execute $c$select cron.schedule('jumpymouse-cancel-stale-checkouts', '17 * * * *', 'select public.cancel_stale_checkouts()')$c$;
exception when others then
  raise notice 'pg_cron not available here: %', sqlerrm;
end $$;
