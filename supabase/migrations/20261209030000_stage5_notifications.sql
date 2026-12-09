-- =============================================================================
-- Stage 5: email notification queue
--
-- Every order status change and every new message adds a row to
-- public.notifications (an "outbox"). The send-notifications Edge Function
-- reads the outbox and sends the emails through Resend. Because the queue is
-- in the database, nothing is lost if email sending is briefly down — the
-- function simply retries.
--
-- Run once in Supabase → SQL Editor. Safe to run more than once.
-- =============================================================================

-- ---------- the outbox ----------
create table if not exists public.notifications (
  id            bigint generated always as identity primary key,
  kind          text not null check (kind in (
                  'order_confirmed',     -- to client: payment received
                  'admin_new_order',     -- to James: a new paid order
                  'status_changed',      -- to client: order moved to a new status
                  'message_to_client',   -- to client: James sent a message
                  'message_to_admin'     -- to James: a client sent a message
                )),
  order_id      uuid not null references public.orders (id) on delete cascade,
  recipient_id  uuid not null references public.profiles (id) on delete cascade,
  payload       jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  claimed_at    timestamptz,
  sent_at       timestamptz,
  attempts      smallint not null default 0,
  last_error    text
);

create index if not exists notifications_pending_idx
  on public.notifications (created_at) where sent_at is null;

-- Only the server (service_role) may touch the outbox. No client access at all.
alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;
grant all on public.notifications to service_role;
grant usage, select on sequence public.notifications_id_seq to service_role;

-- ---------- wake the sender ----------
-- Fires an async HTTP call to the send-notifications function (via pg_net).
-- Never lets an email problem break the change that caused it.
create or replace function public.kick_notifications()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  execute $q$
    select net.http_post(
      url     := 'https://zhnmujraepdlkaqiavmn.supabase.co/functions/v1/send-notifications',
      body    := '{}'::jsonb,
      headers := '{"Content-Type":"application/json"}'::jsonb
    )
  $q$;
exception when others then
  -- pg_net unavailable or the call failed: the cron backstop will pick it up.
  null;
end;
$$;

-- ---------- what goes in the outbox ----------
create or replace function public.enqueue_status_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
  v_admin uuid;
begin
  if new.to_status = 'pending_payment' then
    return new; -- checkout just started; nothing to say yet
  end if;

  select user_id into v_owner from public.orders where id = new.order_id;

  if new.from_status = 'pending_payment' and new.to_status = 'awaiting_upload' then
    insert into public.notifications (kind, order_id, recipient_id)
    values ('order_confirmed', new.order_id, v_owner);
    for v_admin in select id from public.profiles where is_admin loop
      insert into public.notifications (kind, order_id, recipient_id)
      values ('admin_new_order', new.order_id, v_admin);
    end loop;
  elsif new.from_status = 'pending_payment' and new.to_status = 'cancelled' then
    return new; -- an abandoned checkout; no email
  else
    insert into public.notifications (kind, order_id, recipient_id, payload)
    values ('status_changed', new.order_id, v_owner,
            jsonb_build_object('from', new.from_status, 'to', new.to_status));
  end if;

  perform public.kick_notifications();
  return new;
end;
$$;

drop trigger if exists order_status_notify on public.order_status_history;
create trigger order_status_notify
  after insert on public.order_status_history
  for each row execute function public.enqueue_status_notification();

create or replace function public.enqueue_message_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner        uuid;
  v_sender_admin boolean;
  v_admin        uuid;
begin
  select user_id into v_owner from public.orders where id = new.order_id;
  select coalesce(is_admin, false) into v_sender_admin from public.profiles where id = new.sender_id;

  if v_sender_admin then
    -- One email per batch of messages: skip if one is already waiting to go out.
    if not exists (select 1 from public.notifications
                   where order_id = new.order_id and kind = 'message_to_client'
                     and recipient_id = v_owner and sent_at is null) then
      insert into public.notifications (kind, order_id, recipient_id)
      values ('message_to_client', new.order_id, v_owner);
    end if;
  else
    for v_admin in select id from public.profiles where is_admin loop
      if not exists (select 1 from public.notifications
                     where order_id = new.order_id and kind = 'message_to_admin'
                       and recipient_id = v_admin and sent_at is null) then
        insert into public.notifications (kind, order_id, recipient_id)
        values ('message_to_admin', new.order_id, v_admin);
      end if;
    end loop;
  end if;

  perform public.kick_notifications();
  return new;
end;
$$;

drop trigger if exists message_notify on public.messages;
create trigger message_notify
  after insert on public.messages
  for each row execute function public.enqueue_message_notification();

-- ---------- the sender takes work from the outbox ----------
-- Claims up to p_limit unsent notifications so two senders never send the same
-- email. A claim older than 10 minutes is considered abandoned and retried.
create or replace function public.claim_notifications(p_limit integer default 25)
returns setof public.notifications
language sql
security definer
set search_path = public
as $$
  update public.notifications n
     set claimed_at = now(), attempts = n.attempts + 1
   where n.id in (
     select id from public.notifications
      where sent_at is null
        and attempts < 5
        and (claimed_at is null or claimed_at < now() - interval '10 minutes')
      order by created_at
      limit greatest(1, least(p_limit, 100))
      for update skip locked
   )
  returning n.*;
$$;

revoke all on function public.claim_notifications(integer) from public, anon, authenticated;
grant execute on function public.claim_notifications(integer) to service_role;
revoke all on function public.kick_notifications() from public, anon, authenticated;

-- ---------- turn on pg_net, plus a 10-minute backstop with pg_cron ----------
do $$
begin
  execute 'create extension if not exists pg_net';
exception when others then
  raise notice 'pg_net not available here: %', sqlerrm;
end $$;

do $$
begin
  execute 'create extension if not exists pg_cron';
  execute $c$select cron.unschedule(jobid) from cron.job where jobname = 'jumpymouse-send-notifications'$c$;
  execute $c$select cron.schedule('jumpymouse-send-notifications', '*/10 * * * *', 'select public.kick_notifications()')$c$;
exception when others then
  raise notice 'pg_cron not available here: %', sqlerrm;
end $$;
