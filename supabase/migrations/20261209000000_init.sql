-- =============================================================================
-- Jumpymouse LLC — Resume & LinkedIn Services
-- Stage 1: data model, row-level security, storage policies
-- =============================================================================
-- Privacy model:
--   * Every client sees ONLY their own rows and files.
--   * The admin (profiles.is_admin = true) sees everything.
--   * Money/status columns are written only by the server (service_role)
--     or the admin — never directly by a client.
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Enums
-- -----------------------------------------------------------------------------
create type public.service_tier as enum ('resume', 'linkedin', 'bundle');

create type public.order_status as enum (
  'pending_payment',        -- checkout started, not paid yet
  'awaiting_upload',        -- paid; waiting on client's required inputs
  'consultation_scheduled',
  'in_progress',
  'ready_for_review',
  'complete',
  'cancelled'
);

create type public.file_kind as enum ('resume', 'supporting', 'deliverable');
create type public.consultation_type as enum ('phone', 'video');
create type public.military_branch as enum (
  'army', 'navy', 'air_force', 'marine_corps', 'coast_guard', 'space_force',
  'national_guard', 'reserve', 'other'
);

-- -----------------------------------------------------------------------------
-- Generic updated_at trigger
-- -----------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- =============================================================================
-- profiles — one row per auth user
-- =============================================================================
create table public.profiles (
  id                   uuid primary key references auth.users (id) on delete cascade,
  email                text not null,
  full_name            text check (char_length(full_name) <= 120),
  phone                text check (char_length(phone) <= 30),
  is_admin             boolean not null default false,
  -- Honor-system veteran / transitioning service member flag.
  -- Set by the server at checkout when the client ticks the box.
  is_veteran           boolean not null default false,
  veteran_attested_at  timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Helper: who is calling?
-- -----------------------------------------------------------------------------
-- Admin check. SECURITY DEFINER so it can read profiles without recursing
-- through profiles' own RLS policies.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select p.is_admin from public.profiles p where p.id = auth.uid()),
    false
  );
$$;

-- True for the server (service_role key, or a direct database connection
-- such as migrations) or the admin. Uses the request's JWT role claim rather
-- than current_user, because current_user is the function owner inside the
-- SECURITY DEFINER triggers that call this.
create or replace function public.is_privileged()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
           nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role',
           'postgres'
         ) not in ('authenticated', 'anon')
      or public.is_admin();
$$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Clients may edit their name/phone only. Block self-promotion to admin,
-- email spoofing, and veteran-flag edits outside checkout.
create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_privileged() then
    return new;
  end if;
  if new.is_admin            is distinct from old.is_admin
  or new.email               is distinct from old.email
  or new.is_veteran          is distinct from old.is_veteran
  or new.veteran_attested_at is distinct from old.veteran_attested_at
  or new.id                  is distinct from old.id
  or new.created_at          is distinct from old.created_at then
    raise exception 'You may only update your name and phone number'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger profiles_protect before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- Create a profile automatically for every new sign-up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep profile email in sync if the user changes it through Supabase Auth.
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = new.email where id = new.id;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.handle_user_email_change();

-- =============================================================================
-- service_backgrounds — optional military transition intake
-- =============================================================================
create table public.service_backgrounds (
  user_id               uuid primary key references public.profiles (id) on delete cascade,
  branch                public.military_branch,
  rank_paygrade         text check (char_length(rank_paygrade) <= 60),
  rating_mos_afsc       text check (char_length(rating_mos_afsc) <= 120),
  years_of_service      numeric(4,1) check (years_of_service between 0 and 60),
  separation_date       date,
  clearance_level       text check (char_length(clearance_level) <= 60),
  deployments_commands  text check (char_length(deployments_commands) <= 4000),
  target_roles          text check (char_length(target_roles) <= 2000),
  target_industries     text check (char_length(target_industries) <= 2000),
  preferred_location    text check (char_length(preferred_location) <= 200),
  willing_to_relocate   boolean,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create trigger service_backgrounds_touch before update on public.service_backgrounds
  for each row execute function public.touch_updated_at();

-- =============================================================================
-- packages — the three service tiers (public catalog)
-- =============================================================================
create table public.packages (
  tier               public.service_tier primary key,
  name               text not null,
  description        text not null,
  price_cents        integer not null check (price_cents > 0),
  includes_resume    boolean not null,
  includes_linkedin  boolean not null,
  requires_resume    boolean not null,
  requires_linkedin  boolean not null,
  sort_order         smallint not null,
  active             boolean not null default true
);

insert into public.packages
  (tier, name, description, price_cents,
   includes_resume, includes_linkedin, requires_resume, requires_linkedin, sort_order)
values
  ('resume',   'Create/Update Resume',
   'A civilian-ready resume that translates your experience for employers. Includes a 30-minute phone/video consultation.',
   9900,  true,  false, true, false, 1),
  ('linkedin', 'Create/Update LinkedIn Profile',
   'A LinkedIn profile that gets found by recruiters. Includes a 30-minute phone/video consultation.',
   5000,  false, true,  true, true,  2),
  ('bundle',   'Resume + LinkedIn Bundle',
   'Both services together — Best Value, save $24. Includes a 30-minute phone/video consultation.',
   12500, true,  true,  true, true,  3);

-- =============================================================================
-- orders
-- =============================================================================
create table public.orders (
  id                          uuid primary key default gen_random_uuid(),
  user_id                     uuid not null references public.profiles (id) on delete cascade,
  tier                        public.service_tier not null references public.packages (tier),
  status                      public.order_status not null default 'pending_payment',

  -- Money (all in cents, computed server-side)
  list_price_cents            integer not null check (list_price_cents > 0),
  discount_cents              integer not null default 0 check (discount_cents >= 0),
  amount_cents                integer not null check (amount_cents >= 0),
  veteran_discount_applied    boolean not null default false,
  constraint amount_math check (amount_cents = list_price_cents - discount_cents),

  -- No-refund acknowledgment (required before payment)
  no_refund_ack_at            timestamptz not null,

  -- Stripe
  stripe_checkout_session_id  text unique,
  stripe_payment_intent_id    text unique,
  paid_at                     timestamptz,

  -- LinkedIn inputs (Tier 2 & 3) — the only columns a client may edit
  linkedin_url                text check (
    linkedin_url is null
    or linkedin_url ~* '^https://([a-z]{2,3}\.)?linkedin\.com/in/[A-Za-z0-9\-_%]{3,100}/?$'
  ),
  linkedin_target_roles       text check (char_length(linkedin_target_roles) <= 2000),
  linkedin_industries         text check (char_length(linkedin_industries) <= 2000),
  linkedin_accomplishments    text check (char_length(linkedin_accomplishments) <= 6000),

  -- Consultation (filled by Cal.com webhook in a later stage)
  consultation_at             timestamptz,
  consultation_type           public.consultation_type,
  consultation_booking_id     text unique,

  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now()
);

create index orders_user_id_idx on public.orders (user_id);
create index orders_status_idx  on public.orders (status);

create trigger orders_touch before update on public.orders
  for each row execute function public.touch_updated_at();

-- =============================================================================
-- order_files — client uploads and admin deliverables (metadata only;
-- bytes live in the private "client-files" storage bucket)
-- =============================================================================
create table public.order_files (
  id                 uuid primary key default gen_random_uuid(),
  order_id           uuid not null references public.orders (id) on delete cascade,
  user_id            uuid not null references public.profiles (id) on delete cascade, -- the client who owns the order
  kind               public.file_kind not null,
  storage_path       text not null unique,
  original_filename  text not null check (char_length(original_filename) between 1 and 255),
  mime_type          text not null check (mime_type in (
                       'application/pdf',
                       'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
                     )),
  size_bytes         integer not null check (size_bytes > 0 and size_bytes <= 10485760), -- 10 MB
  version            integer not null default 1,
  uploaded_by        uuid not null references public.profiles (id),
  created_at         timestamptz not null default now()
);

create index order_files_order_idx on public.order_files (order_id);
create index order_files_user_idx  on public.order_files (user_id);

-- Keep file rows consistent with their order and storage path; number versions.
create or replace function public.order_files_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
begin
  select user_id into v_owner from public.orders where id = new.order_id;
  if v_owner is null then
    raise exception 'Order not found' using errcode = '23503';
  end if;
  if new.user_id <> v_owner then
    raise exception 'File owner must match the order owner' using errcode = '42501';
  end if;
  -- Path convention: {client_user_id}/{order_id}/{kind}/{filename}
  if split_part(new.storage_path, '/', 1) <> new.user_id::text
  or split_part(new.storage_path, '/', 2) <> new.order_id::text
  or split_part(new.storage_path, '/', 3) <> new.kind::text then
    raise exception 'storage_path must be {user_id}/{order_id}/{kind}/{file}'
      using errcode = '22023';
  end if;

  select coalesce(max(version), 0) + 1 into new.version
  from public.order_files
  where order_id = new.order_id and kind = new.kind;

  return new;
end;
$$;

create trigger order_files_before_insert before insert on public.order_files
  for each row execute function public.order_files_before_insert();

-- =============================================================================
-- Order rules: who may change what, and the "required inputs" gate
-- =============================================================================
create or replace function public.order_has_required_inputs(p_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    (not pk.requires_resume or exists (
       select 1 from public.order_files f
       where f.order_id = o.id and f.kind = 'resume'))
    and
    (not pk.requires_linkedin or o.linkedin_url is not null)
  from public.orders o
  join public.packages pk on pk.tier = o.tier
  where o.id = p_order_id;
$$;

create or replace function public.enforce_order_rules()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  client_editable constant text[] := array[
    'linkedin_url', 'linkedin_target_roles', 'linkedin_industries',
    'linkedin_accomplishments', 'updated_at'
  ];
begin
  -- 1. Clients may only edit their LinkedIn inputs, and only before work is done.
  if not public.is_privileged() then
    if (to_jsonb(new) - client_editable) is distinct from (to_jsonb(old) - client_editable) then
      raise exception 'You may only update your LinkedIn details on an order'
        using errcode = '42501';
    end if;
    if old.status not in ('awaiting_upload', 'consultation_scheduled', 'in_progress') then
      raise exception 'This order can no longer be edited' using errcode = '42501';
    end if;
  end if;

  -- 2. Status gates (apply to everyone, including admin).
  if new.status is distinct from old.status then
    if new.status <> 'cancelled' and new.status <> 'pending_payment'
       and new.paid_at is null then
      raise exception 'Order has not been paid' using errcode = '23514';
    end if;

    if new.status in ('consultation_scheduled', 'in_progress',
                      'ready_for_review', 'complete')
       and not public.order_has_required_inputs(new.id) then
      raise exception 'Required inputs are missing (resume and/or LinkedIn URL)'
        using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

create trigger orders_enforce_rules before update on public.orders
  for each row execute function public.enforce_order_rules();

-- =============================================================================
-- order_status_history — audit trail (also drives email notifications later)
-- =============================================================================
create table public.order_status_history (
  id           bigint generated always as identity primary key,
  order_id     uuid not null references public.orders (id) on delete cascade,
  from_status  public.order_status,
  to_status    public.order_status not null,
  changed_by   uuid references public.profiles (id) on delete set null,
  changed_at   timestamptz not null default now()
);

create index order_status_history_order_idx on public.order_status_history (order_id);

create or replace function public.log_order_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.order_status_history (order_id, from_status, to_status, changed_by)
    values (
      new.id,
      case when tg_op = 'UPDATE' then old.status end,
      new.status,
      auth.uid()
    );
  end if;
  return new;
end;
$$;

create trigger orders_log_status after insert or update of status on public.orders
  for each row execute function public.log_order_status();

-- =============================================================================
-- messages — per-order thread between client and James
-- =============================================================================
create table public.messages (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.orders (id) on delete cascade,
  sender_id   uuid not null references public.profiles (id) on delete cascade,
  body        text not null check (char_length(body) between 1 and 5000),
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);

create index messages_order_idx on public.messages (order_id, created_at);

-- =============================================================================
-- Row-level security
-- =============================================================================
alter table public.profiles             enable row level security;
alter table public.service_backgrounds  enable row level security;
alter table public.packages             enable row level security;
alter table public.orders               enable row level security;
alter table public.order_files          enable row level security;
alter table public.order_status_history enable row level security;
alter table public.messages             enable row level security;

-- Helper: does the current user own this order?
create or replace function public.owns_order(p_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.orders o
    where o.id = p_order_id and o.user_id = auth.uid()
  );
$$;

-- profiles
create policy "profiles: read own or admin" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy "profiles: update own or admin" on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());
-- No insert/delete for clients: rows are created by trigger, removed by cascade.

-- service_backgrounds
create policy "service_bg: read own or admin" on public.service_backgrounds
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "service_bg: insert own" on public.service_backgrounds
  for insert to authenticated
  with check (user_id = auth.uid());
create policy "service_bg: update own" on public.service_backgrounds
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
create policy "service_bg: delete own" on public.service_backgrounds
  for delete to authenticated
  using (user_id = auth.uid());

-- packages: public catalog, read-only
create policy "packages: anyone reads active" on public.packages
  for select to anon, authenticated
  using (active or public.is_admin());

-- orders: created only by the server at checkout (service_role bypasses RLS)
create policy "orders: read own or admin" on public.orders
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "orders: update own (linkedin fields) or admin" on public.orders
  for update to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- order_files
create policy "files: read own or admin" on public.order_files
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy "files: client uploads resume/supporting to own active order" on public.order_files
  for insert to authenticated
  with check (
    (
      user_id = auth.uid()
      and uploaded_by = auth.uid()
      and kind in ('resume', 'supporting')
      and exists (
        select 1 from public.orders o
        where o.id = order_id
          and o.user_id = auth.uid()
          and o.status in ('awaiting_upload', 'consultation_scheduled', 'in_progress')
      )
    )
    or (public.is_admin() and uploaded_by = auth.uid())
  );
create policy "files: delete own pending uploads or admin" on public.order_files
  for delete to authenticated
  using (
    public.is_admin()
    or (
      user_id = auth.uid()
      and kind in ('resume', 'supporting')
      and exists (
        select 1 from public.orders o
        where o.id = order_id and o.status = 'awaiting_upload'
      )
    )
  );

-- order_status_history: read-only for owner/admin; written by trigger only
create policy "history: read own or admin" on public.order_status_history
  for select to authenticated
  using (public.owns_order(order_id) or public.is_admin());

-- messages
create policy "messages: read own order or admin" on public.messages
  for select to authenticated
  using (public.owns_order(order_id) or public.is_admin());
create policy "messages: send on own order or admin" on public.messages
  for insert to authenticated
  with check (
    sender_id = auth.uid()
    and (public.owns_order(order_id) or public.is_admin())
  );
create policy "messages: admin marks read" on public.messages
  for update to authenticated
  using (public.is_admin() or public.owns_order(order_id))
  with check (public.is_admin() or public.owns_order(order_id));

-- Column-level guard: on messages, non-admins may only set read_at.
revoke update on public.messages from authenticated;
grant update (read_at) on public.messages to authenticated;

-- Anonymous visitors get nothing except the package catalog.
revoke all on public.profiles, public.service_backgrounds, public.orders,
              public.order_files, public.order_status_history, public.messages
  from anon;

-- =============================================================================
-- Storage: private bucket "client-files"
-- Path: {client_user_id}/{order_id}/{kind}/{filename}
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'client-files', 'client-files', false, 10485760,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do nothing;

create policy "storage: read own folder or admin" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'client-files'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

create policy "storage: client uploads into own active order" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'client-files'
    and (
      public.is_admin()
      or (
        (storage.foldername(name))[1] = auth.uid()::text
        and (storage.foldername(name))[3] in ('resume', 'supporting')
        and exists (
          select 1 from public.orders o
          where o.id::text = (storage.foldername(name))[2]
            and o.user_id = auth.uid()
            and o.status in ('awaiting_upload', 'consultation_scheduled', 'in_progress')
        )
      )
    )
  );

create policy "storage: client deletes own uploads; admin any" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'client-files'
    and (
      public.is_admin()
      or (
        (storage.foldername(name))[1] = auth.uid()::text
        and (storage.foldername(name))[3] in ('resume', 'supporting')
      )
    )
  );
-- No update policy: files are immutable; a new upload is a new version.
