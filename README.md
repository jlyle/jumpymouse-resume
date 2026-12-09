# Jumpymouse LLC — Resume & LinkedIn Services

A private client portal for military-to-civilian resume and LinkedIn services. Clients sign up, buy a package, and upload their documents. James reviews the files and returns the finished versions to each client's private space.

**Stack:** Next.js 16 (App Router, TypeScript, Tailwind 4), Supabase (Auth, Postgres, Storage, row-level security). Later stages add Stripe, Resend, and Cal.com.

## Build stages

| Stage | Scope | Status |
|---|---|---|
| 1 | Data model, privacy rules, sign-up/login, protected dashboards | ✅ **This delivery** |
| 2 | Client uploads, LinkedIn form, service background intake | Next |
| 3 | Admin client spaces, deliverables, status updates, messages | |
| 4 | Stripe checkout, veteran 10% checkbox, no-refund acknowledgment | |
| 5 | Cal.com consultation scheduling, email notifications | |
| 6 | Marketing pages (Home, Pricing, About, Resources, FAQ, Privacy, Terms) | |

---

## What Stage 1 includes

### Database (`supabase/migrations/20261209000000_init.sql`)
| Table | Purpose |
|---|---|
| `profiles` | One per user. `is_admin` and the honor-system `is_veteran` flag. |
| `service_backgrounds` | Optional intake: branch, rank, rating/MOS/AFSC, clearance, target roles. |
| `packages` | The 3 tiers: Resume $99, LinkedIn $50, Bundle $125. Required inputs are set per tier. |
| `orders` | Tier, status, price/discount/amount (amount = price − discount, enforced), no-refund timestamp (required), Stripe IDs, LinkedIn inputs, consultation details. |
| `order_files` | Uploads and deliverables. Versions are numbered automatically. PDF/DOCX only, 10 MB max. |
| `order_status_history` | Audit log of every status change. |
| `messages` | Per-order thread between the client and James. |
| Storage bucket `client-files` | Private. Path pattern is `{client_id}/{order_id}/{resume|supporting|deliverable}/file`. |

### Privacy rules (enforced in the database, not just the UI)
- Clients see only their own profile, orders, files, messages, and history. The admin sees everything.
- Clients can edit only their name, phone, and the LinkedIn fields on their own order. They can't change prices, status, payment, the admin flag, or the veteran flag.
- Clients can't create orders. Only the server creates them, after Stripe payment (Stage 4).
- Clients can upload only resume or supporting files, only to their own paid, active order. Only the admin can upload deliverables.
- **Required-inputs gate:** an order can't move past *Awaiting Upload* until it has a resume, plus a LinkedIn URL for Tiers 2 and 3. This applies even to the admin.
- An unpaid order can't be unlocked.

### App
- Sign up (with email verification), log in, forgot/reset password, sign out (POST only). Optional Google sign-in.
- `src/proxy.ts` refreshes sessions and redirects signed-out visitors away from `/dashboard` and `/admin`.
- `/admin/*` is limited to admins on the server.
- Redirects after login only go to pages on this site.
- Security headers: HSTS, no framing, nosniff, and a referrer policy.
- Client dashboard and admin overview shells, which later stages fill in.

---

## Setup

Prerequisites: Node 20+, Docker, and the Supabase CLI (`npx supabase`).

```bash
npm install
npx supabase init            # creates supabase/config.toml; keep the existing migrations/
npx supabase start           # starts local Supabase in Docker and applies migrations
npx supabase status          # copy the API URL, anon key, and service_role key
cp .env.example .env.local   # paste those values in
npm run seed                 # creates James (admin), Alex (veteran), Blake (civilian)
npm run dev                  # http://localhost:3000
```

Local email (verification and reset links) appears in Mailpit at http://127.0.0.1:54324.

### Supabase Auth settings
In **Authentication → URL Configuration**:
- **Site URL:** `http://localhost:3000` (your real domain in production)
- **Redirect URLs:** `http://localhost:3000/auth/callback` and `http://localhost:3000/auth/confirm`, plus the same paths on your production domain

**Recommended email templates.** These make links work even when they're opened on a different device. Under **Authentication → Email Templates**, change the link in:
- *Confirm signup* → `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email`
- *Reset password* → `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`

Also set the minimum password length to 10 under **Authentication → Providers → Email** to match the app.

### Making yourself admin in production
Sign up normally, then run this in the Supabase SQL editor:
```sql
update public.profiles set is_admin = true where email = 'you@yourdomain.com';
```

---

## Tests

| Command | What it does |
|---|---|
| `npm run test:db` | Runs the migration on a throwaway PostgreSQL and runs **47 privacy checks** (client A vs. client B, privilege escalation, price tampering, upload rules, the required-inputs gate, admin access, anonymous access). Needs `initdb`/`pg_ctl`/`psql`, but not Docker. |
| `psql "<local DB URL>" -f supabase/tests/rls_isolation_test.sql` | Runs the same checks against your local Supabase database (changes are rolled back). |
| `npm run seed && npm run test:isolation` | Live checks through the real Supabase API, signed in as each test client, including storage uploads, listing, and signed download links. |
| `npm run typecheck` / `npm run lint` / `npm run build` | Code checks. |

### Stage 1 review checklist
- [ ] Sign up a new account → verification email arrives in Mailpit → link logs you in to `/dashboard`
- [ ] Log out → open `/dashboard` → sent to login → after login you land back on `/dashboard`
- [ ] Forgot password → email → choose a new password → logged in
- [ ] Log in as Alex → dashboard shows only Alex's bundle with "Veteran 10% off"
- [ ] Log in as Alex → open `/admin` → sent to `/dashboard`
- [ ] Log in as James → `/admin` shows both clients and orders
- [ ] `npm run test:isolation` → all checks pass

## Deployment
- **Vercel:** import the repo, add the variables from `.env.example`, and point Supabase's Site URL and Redirect URLs at the production domain.
- **Self-hosted:** `npm run build && npm start` behind a TLS reverse proxy. A Dockerfile is added in a later stage.

Never commit `.env.local`, and never expose `SUPABASE_SERVICE_ROLE_KEY` to the browser.
