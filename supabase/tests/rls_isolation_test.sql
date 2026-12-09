-- =============================================================================
-- Privacy / isolation tests for the Stage 1 schema.
-- Runs inside a transaction and rolls back — safe to run against a local DB.
--
--   Local Supabase:  psql "$(supabase status -o env | grep DB_URL | cut -d= -f2- | tr -d '"')" -f supabase/tests/rls_isolation_test.sql
--   Plain Postgres:  see supabase/tests/local_stub/run.sh
--
-- Any failure raises an exception and stops the script (ON_ERROR_STOP).
-- =============================================================================
\set ON_ERROR_STOP on
\set QUIET on
\o /dev/null
begin;

-- ---------- test helpers (invoker rights → respect current role) ----------
create function pg_temp.expect_error(q text, label text) returns void
language plpgsql as $$
begin
  begin
    execute q;
  exception when others then
    raise notice 'PASS  %  (blocked: %)', label, sqlerrm;
    return;
  end;
  raise exception 'FAIL  %  — statement was allowed: %', label, q;
end $$;

create function pg_temp.expect_ok(q text, label text) returns void
language plpgsql as $$
begin
  execute q;
  raise notice 'PASS  %', label;
exception when others then
  raise exception 'FAIL  %  — %', label, sqlerrm;
end $$;

create function pg_temp.expect_count(q text, expected bigint, label text) returns void
language plpgsql as $$
declare n bigint;
begin
  execute 'select count(*) from (' || q || ') t' into n;
  if n <> expected then
    raise exception 'FAIL  %  — expected %, got %', label, expected, n;
  end if;
  raise notice 'PASS  %  (% rows)', label, n;
end $$;

create function pg_temp.expect_rows(q text, expected bigint, label text) returns void
language plpgsql as $$
declare n bigint;
begin
  execute q;
  get diagnostics n = row_count;
  if n <> expected then
    raise exception 'FAIL  %  — expected % rows affected, got %', label, expected, n;
  end if;
  raise notice 'PASS  %  (% rows affected)', label, n;
end $$;

create function pg_temp.act_as(uid uuid) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

-- ---------- fixtures (as superuser) ----------
-- A = Alex (veteran client), B = Blake (civilian client), J = James (admin)
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'alex@example.com',  '{"full_name":"Alex Rivera"}'),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'blake@example.com', '{"full_name":"Blake Chen"}'),
  ('99999999-0000-0000-0000-000000000009', 'james@example.com', '{"full_name":"James Lyle"}');

update public.profiles set is_admin = true where id = '99999999-0000-0000-0000-000000000009';

insert into public.orders (id, user_id, tier, status, list_price_cents, discount_cents, amount_cents,
                           veteran_discount_applied, no_refund_ack_at, paid_at) values
  ('a0000000-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-000000000001', 'bundle', 'pending_payment',
   12500, 1250, 11250, true, now(), now()),
  ('b0000000-0000-0000-0000-00000000000b', 'bbbbbbbb-0000-0000-0000-000000000002', 'resume', 'pending_payment',
   9900, 0, 9900, false, now(), now()),
  ('c0000000-0000-0000-0000-00000000000c', 'aaaaaaaa-0000-0000-0000-000000000001', 'linkedin', 'pending_payment',
   5000, 500, 4500, true, now(), null);   -- unpaid

update public.orders set status = 'awaiting_upload' where paid_at is not null;

insert into public.order_files (order_id, user_id, kind, storage_path, original_filename, mime_type, size_bytes, uploaded_by)
values ('b0000000-0000-0000-0000-00000000000b', 'bbbbbbbb-0000-0000-0000-000000000002', 'resume',
        'bbbbbbbb-0000-0000-0000-000000000002/b0000000-0000-0000-0000-00000000000b/resume/blake.pdf',
        'blake.pdf', 'application/pdf', 52000, 'bbbbbbbb-0000-0000-0000-000000000002');
insert into storage.objects (bucket_id, name)
values ('client-files', 'bbbbbbbb-0000-0000-0000-000000000002/b0000000-0000-0000-0000-00000000000b/resume/blake.pdf');

insert into public.messages (order_id, sender_id, body)
values ('b0000000-0000-0000-0000-00000000000b', 'bbbbbbbb-0000-0000-0000-000000000002', 'Hi James, private note from Blake');

\echo
\echo '=== Sanity: fixtures and math ==='
select pg_temp.expect_count($$select 1 from public.profiles$$, 3, 'profiles auto-created for every sign-up');
select pg_temp.expect_count($$select 1 from public.packages where price_cents in (9900,5000,12500)$$, 3, 'three tiers at $99 / $50 / $125');
select pg_temp.expect_error($$insert into public.orders (user_id, tier, list_price_cents, discount_cents, amount_cents, no_refund_ack_at)
  values ('aaaaaaaa-0000-0000-0000-000000000001','resume',9900,990,9000,now())$$, 'amount must equal price minus discount');
select pg_temp.expect_error($$insert into public.orders (user_id, tier, list_price_cents, amount_cents)
  values ('aaaaaaaa-0000-0000-0000-000000000001','resume',9900,9900)$$, 'no-refund acknowledgment is mandatory');
select pg_temp.expect_error($$update public.orders set status = 'awaiting_upload' where id = 'c0000000-0000-0000-0000-00000000000c'$$,
  'unpaid order cannot be unlocked');

-- =============================================================================
\echo
\echo '=== Client A (Alex) cannot see or touch client B (Blake) ==='
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-0000-0000-000000000001');

select pg_temp.expect_count($$select 1 from public.profiles$$, 1, 'A sees only own profile');
select pg_temp.expect_count($$select 1 from public.orders where user_id = 'bbbbbbbb-0000-0000-0000-000000000002'$$, 0, 'A sees none of B''s orders');
select pg_temp.expect_count($$select 1 from public.orders$$, 2, 'A sees own 2 orders');
select pg_temp.expect_count($$select 1 from public.order_files$$, 0, 'A sees none of B''s file records');
select pg_temp.expect_count($$select 1 from storage.objects$$, 0, 'A cannot list B''s stored files');
select pg_temp.expect_count($$select 1 from public.messages$$, 0, 'A cannot read B''s messages');
select pg_temp.expect_count($$select 1 from public.order_status_history where order_id = 'b0000000-0000-0000-0000-00000000000b'$$, 0, 'A cannot read B''s order history');
select pg_temp.expect_rows($$update public.profiles set full_name = 'hacked' where id = 'bbbbbbbb-0000-0000-0000-000000000002'$$,
  0, 'A cannot edit B''s profile');
select pg_temp.expect_rows($$update public.orders set linkedin_url = 'https://www.linkedin.com/in/hacked' where id = 'b0000000-0000-0000-0000-00000000000b'$$,
  0, 'A cannot edit B''s order');
select pg_temp.expect_rows($$delete from public.order_files$$, 0, 'A cannot delete B''s files');
select pg_temp.expect_error($$insert into public.order_files (order_id, user_id, kind, storage_path, original_filename, mime_type, size_bytes, uploaded_by)
  values ('b0000000-0000-0000-0000-00000000000b','aaaaaaaa-0000-0000-0000-000000000001','resume',
  'aaaaaaaa-0000-0000-0000-000000000001/b0000000-0000-0000-0000-00000000000b/resume/x.pdf','x.pdf','application/pdf',100,'aaaaaaaa-0000-0000-0000-000000000001')$$,
  'A cannot attach a file to B''s order');
select pg_temp.expect_error($$insert into storage.objects (bucket_id, name)
  values ('client-files','bbbbbbbb-0000-0000-0000-000000000002/b0000000-0000-0000-0000-00000000000b/resume/evil.pdf')$$,
  'A cannot upload into B''s storage folder');
select pg_temp.expect_error($$insert into public.messages (order_id, sender_id, body)
  values ('b0000000-0000-0000-0000-00000000000b','aaaaaaaa-0000-0000-0000-000000000001','hi')$$,
  'A cannot post on B''s message thread');

\echo
\echo '=== Client A cannot escalate privileges or change money/status ==='
select pg_temp.expect_error($$update public.profiles set is_admin = true where id = 'aaaaaaaa-0000-0000-0000-000000000001'$$, 'A cannot make self admin');
select pg_temp.expect_error($$update public.profiles set is_veteran = true where id = 'aaaaaaaa-0000-0000-0000-000000000001'$$, 'A cannot flip veteran flag outside checkout');
select pg_temp.expect_error($$update public.orders set amount_cents = 1, list_price_cents = 1 where id = 'a0000000-0000-0000-0000-00000000000a'$$, 'A cannot change the price');
select pg_temp.expect_error($$update public.orders set status = 'complete' where id = 'a0000000-0000-0000-0000-00000000000a'$$, 'A cannot change order status');
select pg_temp.expect_error($$update public.orders set paid_at = now() where id = 'c0000000-0000-0000-0000-00000000000c'$$, 'A cannot mark an order paid');
select pg_temp.expect_error($$insert into public.orders (user_id, tier, list_price_cents, amount_cents, no_refund_ack_at, paid_at, status)
  values ('aaaaaaaa-0000-0000-0000-000000000001','bundle',12500,12500,now(),now(),'awaiting_upload')$$, 'A cannot create a free order');
select pg_temp.expect_error($$insert into public.order_files (order_id, user_id, kind, storage_path, original_filename, mime_type, size_bytes, uploaded_by)
  values ('a0000000-0000-0000-0000-00000000000a','aaaaaaaa-0000-0000-0000-000000000001','deliverable',
  'aaaaaaaa-0000-0000-0000-000000000001/a0000000-0000-0000-0000-00000000000a/deliverable/fake.pdf','fake.pdf','application/pdf',100,'aaaaaaaa-0000-0000-0000-000000000001')$$,
  'A cannot upload a "deliverable"');
select pg_temp.expect_error($$insert into public.order_files (order_id, user_id, kind, storage_path, original_filename, mime_type, size_bytes, uploaded_by)
  values ('c0000000-0000-0000-0000-00000000000c','aaaaaaaa-0000-0000-0000-000000000001','resume',
  'aaaaaaaa-0000-0000-0000-000000000001/c0000000-0000-0000-0000-00000000000c/resume/r.pdf','r.pdf','application/pdf',100,'aaaaaaaa-0000-0000-0000-000000000001')$$,
  'A cannot upload to an unpaid order');
select pg_temp.expect_error($$insert into public.order_files (order_id, user_id, kind, storage_path, original_filename, mime_type, size_bytes, uploaded_by)
  values ('a0000000-0000-0000-0000-00000000000a','aaaaaaaa-0000-0000-0000-000000000001','resume',
  'aaaaaaaa-0000-0000-0000-000000000001/a0000000-0000-0000-0000-00000000000a/resume/big.pdf','big.pdf','application/pdf',20000000,'aaaaaaaa-0000-0000-0000-000000000001')$$,
  'files over 10 MB are rejected');
select pg_temp.expect_error($$insert into public.order_files (order_id, user_id, kind, storage_path, original_filename, mime_type, size_bytes, uploaded_by)
  values ('a0000000-0000-0000-0000-00000000000a','aaaaaaaa-0000-0000-0000-000000000001','resume',
  'aaaaaaaa-0000-0000-0000-000000000001/a0000000-0000-0000-0000-00000000000a/resume/r.exe','r.exe','application/x-msdownload',100,'aaaaaaaa-0000-0000-0000-000000000001')$$,
  'only PDF and DOCX are accepted');
select pg_temp.expect_error($$update public.orders set linkedin_url = 'https://evil.example.com/in/alex' where id = 'a0000000-0000-0000-0000-00000000000a'$$,
  'LinkedIn URL must be a linkedin.com/in/ profile');

reset role;
\echo
\echo '=== Required-inputs gate (even the admin cannot skip it) ==='
set local role authenticated;
select pg_temp.act_as('99999999-0000-0000-0000-000000000009');
select pg_temp.expect_error($$update public.orders set status = 'consultation_scheduled' where id = 'a0000000-0000-0000-0000-00000000000a'$$,
  'bundle order blocked until resume + LinkedIn URL are in');
reset role;

\echo
\echo '=== Client A can do the things a client should do ==='
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.expect_ok($$update public.profiles set full_name = 'Alex R.', phone = '813-555-0100' where id = 'aaaaaaaa-0000-0000-0000-000000000001'$$, 'A edits own name/phone');
select pg_temp.expect_ok($$insert into public.service_backgrounds (user_id, branch, rank_paygrade, rating_mos_afsc, years_of_service)
  values ('aaaaaaaa-0000-0000-0000-000000000001','navy','E-6','IT1 — Information Systems Technician',12)$$, 'A saves service background');
select pg_temp.expect_ok($$insert into storage.objects (bucket_id, name)
  values ('client-files','aaaaaaaa-0000-0000-0000-000000000001/a0000000-0000-0000-0000-00000000000a/resume/alex.pdf')$$, 'A uploads into own storage folder');
select pg_temp.expect_ok($$insert into public.order_files (order_id, user_id, kind, storage_path, original_filename, mime_type, size_bytes, uploaded_by)
  values ('a0000000-0000-0000-0000-00000000000a','aaaaaaaa-0000-0000-0000-000000000001','resume',
  'aaaaaaaa-0000-0000-0000-000000000001/a0000000-0000-0000-0000-00000000000a/resume/alex.pdf','alex.pdf','application/pdf',48000,'aaaaaaaa-0000-0000-0000-000000000001')$$,
  'A records resume on own order');
select pg_temp.expect_ok($$update public.orders set linkedin_url = 'https://www.linkedin.com/in/alex-rivera', linkedin_target_roles = 'Systems Administrator'
  where id = 'a0000000-0000-0000-0000-00000000000a'$$, 'A adds LinkedIn URL to own order');
select pg_temp.expect_ok($$insert into public.messages (order_id, sender_id, body)
  values ('a0000000-0000-0000-0000-00000000000a','aaaaaaaa-0000-0000-0000-000000000001','Looking forward to the call')$$, 'A messages James on own order');
select pg_temp.expect_count($$select 1 from storage.objects$$, 1, 'A sees only own stored file');
select pg_temp.expect_rows($$delete from storage.objects where name like 'bbbbbbbb-0000-0000-0000-000000000002/%'$$, 0, 'A cannot delete B''s stored file');
select pg_temp.expect_ok($$insert into storage.objects (bucket_id, name)
  values ('client-files','aaaaaaaa-0000-0000-0000-000000000001/a0000000-0000-0000-0000-00000000000a/supporting/oops.pdf')$$, 'A uploads a supporting file');
select pg_temp.expect_rows($$delete from storage.objects where name = 'aaaaaaaa-0000-0000-0000-000000000001/a0000000-0000-0000-0000-00000000000a/supporting/oops.pdf'$$,
  1, 'A can remove own upload while order is Awaiting Upload');
reset role;

\echo
\echo '=== Admin (James) sees everyone and can move work forward ==='
set local role authenticated;
select pg_temp.act_as('99999999-0000-0000-0000-000000000009');
select pg_temp.expect_count($$select 1 from public.orders$$, 3, 'admin sees all orders');
select pg_temp.expect_count($$select 1 from public.order_files$$, 2, 'admin sees all file records');
select pg_temp.expect_count($$select 1 from storage.objects$$, 2, 'admin sees all stored files');
select pg_temp.expect_count($$select 1 from public.messages$$, 2, 'admin sees all messages');
select pg_temp.expect_ok($$update public.orders set status = 'consultation_scheduled' where id = 'a0000000-0000-0000-0000-00000000000a'$$,
  'admin advances A''s order once inputs are complete');
select pg_temp.expect_ok($$insert into public.order_files (order_id, user_id, kind, storage_path, original_filename, mime_type, size_bytes, uploaded_by)
  values ('b0000000-0000-0000-0000-00000000000b','bbbbbbbb-0000-0000-0000-000000000002','deliverable',
  'bbbbbbbb-0000-0000-0000-000000000002/b0000000-0000-0000-0000-00000000000b/deliverable/Blake_Chen_Resume_v1.docx','Blake_Chen_Resume_v1.docx',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',61000,'99999999-0000-0000-0000-000000000009')$$,
  'admin delivers a finished file to B');
select pg_temp.expect_ok($$insert into public.messages (order_id, sender_id, body)
  values ('a0000000-0000-0000-0000-00000000000a','99999999-0000-0000-0000-000000000009','Hi Alex, got your resume. Talk soon.')$$, 'admin messages A on A''s order');
select pg_temp.expect_rows($$delete from public.order_files where kind = 'deliverable' and order_id = 'b0000000-0000-0000-0000-00000000000b'$$, 1, 'admin can remove a deliverable');
reset role;

\echo
\echo '=== Once work starts, the client''s files are locked ==='
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.expect_rows($$delete from storage.objects where name like 'aaaaaaaa-0000-0000-0000-000000000001/%'$$, 0, 'A cannot delete stored resume after consultation is scheduled');
select pg_temp.expect_rows($$delete from public.order_files where user_id = 'aaaaaaaa-0000-0000-0000-000000000001'$$, 0, 'A cannot delete resume record after consultation is scheduled');

\echo
\echo '=== Messages ==='
select pg_temp.expect_rows($$update public.messages set read_at = now()
  where order_id = 'a0000000-0000-0000-0000-00000000000a' and sender_id <> 'aaaaaaaa-0000-0000-0000-000000000001' and read_at is null$$,
  1, 'A marks James''s message as read');
select pg_temp.expect_error($$update public.messages set body = 'rewritten' where order_id = 'a0000000-0000-0000-0000-00000000000a'$$, 'A cannot rewrite a message');
select pg_temp.expect_error($$delete from public.messages where order_id = 'a0000000-0000-0000-0000-00000000000a'$$, 'A cannot delete messages');
select pg_temp.expect_rows($$update public.messages set read_at = now() where order_id = 'b0000000-0000-0000-0000-00000000000b'$$, 0, 'A cannot touch B''s messages');
select pg_temp.expect_error($$insert into public.messages (order_id, sender_id, body)
  values ('a0000000-0000-0000-0000-00000000000a','99999999-0000-0000-0000-000000000009','pretending to be James')$$, 'A cannot send a message as James');
reset role;

\echo
\echo '=== Email queue (Stage 5) ==='
select pg_temp.expect_count($$select 1 from public.notifications where kind = 'order_confirmed'
  and recipient_id = 'aaaaaaaa-0000-0000-0000-000000000001'$$, 1, 'payment queues an "order confirmed" email to the client');
select pg_temp.expect_count($$select 1 from public.notifications where kind = 'admin_new_order'
  and recipient_id = '99999999-0000-0000-0000-000000000009'$$, 2, 'each paid order queues a "new order" email to James');
select pg_temp.expect_count($$select 1 from public.notifications where kind = 'status_changed'
  and order_id = 'a0000000-0000-0000-0000-00000000000a' and payload->>'to' = 'consultation_scheduled'$$, 1, 'status change queues an email to the client');
select pg_temp.expect_count($$select 1 from public.notifications where kind = 'message_to_admin'
  and order_id = 'a0000000-0000-0000-0000-00000000000a'$$, 1, 'client message queues one email to James');
select pg_temp.expect_count($$select 1 from public.notifications where kind = 'message_to_client'
  and order_id = 'a0000000-0000-0000-0000-00000000000a'$$, 1, 'James''s message queues one email to the client');
insert into public.messages (order_id, sender_id, body)
values ('a0000000-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-000000000001', 'one more thing');
select pg_temp.expect_count($$select 1 from public.notifications where kind = 'message_to_admin'
  and order_id = 'a0000000-0000-0000-0000-00000000000a'$$, 1, 'a second unread message doesn''t send a second email');
select pg_temp.expect_count($$select 1 from public.notifications where kind = 'status_changed'
  and order_id = 'c0000000-0000-0000-0000-00000000000c'$$, 0, 'unpaid checkout sends no email');
select pg_temp.expect_count($$select * from public.claim_notifications(100)$$, 8, 'sender claims all 8 queued emails (2 confirmations, 2 new-order, 1 status, 3 message)');
select pg_temp.expect_count($$select * from public.claim_notifications(100)$$, 0, 'claimed emails aren''t handed out twice');

set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.expect_error($$select 1 from public.notifications$$, 'clients cannot read the email queue');
select pg_temp.expect_error($$select * from public.claim_notifications(5)$$, 'clients cannot take emails from the queue');
reset role;
set local role authenticated;
select pg_temp.act_as('99999999-0000-0000-0000-000000000009');
select pg_temp.expect_error($$select 1 from public.notifications$$, 'even the admin''s browser cannot read the queue (server only)');
reset role;

\echo
\echo '=== PayPal switch ==='
select pg_temp.expect_count($$select 1 from information_schema.columns where table_name = 'orders'
  and column_name in ('payment_order_id', 'payment_capture_id', 'payment_provider')$$, 3, 'orders have provider-neutral payment columns');
insert into public.orders (id, user_id, tier, status, list_price_cents, amount_cents, no_refund_ack_at, created_at)
values ('d0000000-0000-0000-0000-00000000000d', 'bbbbbbbb-0000-0000-0000-000000000002', 'resume', 'pending_payment', 9900, 9900, now(), now() - interval '7 hours');
select pg_temp.expect_count($$select public.cancel_stale_checkouts() where public.cancel_stale_checkouts() >= 0$$, 1, 'stale-checkout cleanup runs');
select pg_temp.expect_count($$select 1 from public.orders where id = 'd0000000-0000-0000-0000-00000000000d' and status = 'cancelled'$$, 1, 'a 7-hour-old unpaid checkout is cancelled');
select pg_temp.expect_count($$select 1 from public.orders where id = 'c0000000-0000-0000-0000-00000000000c' and status = 'pending_payment'$$, 1, 'a fresh unpaid checkout is left alone');
select pg_temp.expect_count($$select 1 from public.notifications where order_id = 'd0000000-0000-0000-0000-00000000000d'$$, 0, 'no email for a cancelled abandoned checkout');
set local role authenticated;
select pg_temp.act_as('aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.expect_error($$select public.cancel_stale_checkouts()$$, 'clients cannot run the cleanup');
reset role;

\echo
\echo '=== Audit trail ==='
select pg_temp.expect_count($$select 1 from public.order_status_history where order_id = 'a0000000-0000-0000-0000-00000000000a'$$,
  3, 'status changes are logged (created → awaiting_upload → consultation_scheduled)');

\echo
\echo '=== Anonymous visitors ==='
set local role anon;
select pg_temp.expect_count($$select 1 from public.packages$$, 3, 'anon can view pricing');
select pg_temp.expect_error($$select 1 from public.orders$$, 'anon cannot read orders');
select pg_temp.expect_error($$select 1 from public.profiles$$, 'anon cannot read profiles');
reset role;

rollback;
\o
\echo
\echo 'ALL ISOLATION TESTS PASSED'
