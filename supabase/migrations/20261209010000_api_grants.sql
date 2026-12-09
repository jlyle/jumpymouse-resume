-- =============================================================================
-- Explicit Data API grants
-- Supabase projects created after May 30, 2026 no longer auto-grant new public
-- tables to the API roles. Without these grants the website can't read
-- anything. Row-level security still decides WHICH rows each user sees;
-- these grants only open the door for the roles to be checked.
-- Safe to run more than once.
-- =============================================================================

grant usage on schema public to anon, authenticated, service_role;

-- Public catalog (pricing) — readable by visitors
grant select on public.packages to anon, authenticated;

-- Signed-in clients and the admin (RLS limits rows; triggers limit columns)
grant select, update                 on public.profiles             to authenticated;
grant select, insert, update, delete on public.service_backgrounds  to authenticated;
grant select, update                 on public.orders               to authenticated;
grant select, insert, delete         on public.order_files          to authenticated;
grant select                         on public.order_status_history to authenticated;
grant select, insert                 on public.messages             to authenticated;
grant update (read_at)               on public.messages             to authenticated;

-- Helper functions used inside the privacy rules
grant execute on function public.is_admin()                        to anon, authenticated, service_role;
grant execute on function public.is_privileged()                   to anon, authenticated, service_role;
grant execute on function public.owns_order(uuid)                  to authenticated, service_role;
grant execute on function public.order_has_required_inputs(uuid)   to authenticated, service_role;

-- Server-side code (Stripe webhooks etc.) uses service_role, which bypasses RLS
grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;
