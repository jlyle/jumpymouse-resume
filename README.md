# Jumpymouse LLC — Resume & LinkedIn Services

A private client portal for military-to-civilian resume and LinkedIn services. Clients sign up, buy a package, and upload their documents. James reviews the files and returns the finished versions to each client's private space.

**Live site:** https://jlyle.github.io/jumpymouse-resume

## How it works

```
Browser (static site on GitHub Pages)  ──►  Supabase (accounts, database, private file storage)
```

- The site is plain static files built with Next.js (`output: "export"`). There's no server to run or pay for.
- The browser talks directly to Supabase using the project's **public anon key**.
- **Privacy is enforced in the database**, not in the web page. Row-level security rules decide what each signed-in user can read or change. Someone who edits the page code in their browser still can't reach another client's data.
- Work that needs a secret, like creating Stripe checkouts or receiving payment webhooks (Stage 4), runs in **Supabase Edge Functions**, not on GitHub Pages.

**Stack:** Next.js 16 (static export, TypeScript, Tailwind 4), Supabase (Auth, Postgres, Storage, Edge Functions), GitHub Pages and GitHub Actions. Later stages add Stripe, Resend, and Cal.com.

## Build stages

| Stage | Scope | Status |
|---|---|---|
| 1 | Data model, privacy rules, sign-up/login, protected dashboards, GitHub Pages hosting | ✅ Done |
| 2 | Client uploads, LinkedIn form, service background intake | ✅ Done |
| 3 | Admin client spaces, deliverables, status updates, messages, filters, revenue | ✅ Done |
| 4 | Stripe checkout (Edge Functions), veteran 10% checkbox, no-refund acknowledgment | ✅ Done — needs [Stripe setup](docs/stripe-setup.md) |
| 5 | Cal.com consultation scheduling, email notifications | ✅ Done — needs [email & scheduling setup](docs/email-and-scheduling-setup.md) |
| 6 | Public pages (Home, Pricing, About, Resources, FAQ, Contact, Privacy, Terms), contact form, account deletion | ✅ **Done** |

---

## Go live: one-time setup

### 1. Create the Supabase project
1. Sign in at supabase.com and create a **New project** (the free plan is fine). Pick the region closest to Florida, such as East US.
2. Open **SQL Editor → New query**. Paste and **Run** each file in `supabase/migrations/`, in name order. Each should finish with "Success. No rows returned".
   - `20261209000000_init.sql` creates the tables, privacy rules, and file storage.
   - `20261209010000_api_grants.sql` lets the website reach those tables. Supabase projects created after May 30, 2026 need this, because new tables aren't exposed to the API automatically.
   - `20261209020000_stage2_upload_rules.sql` locks a client's uploads once work on their order starts.
   - `20261209030000_stage5_notifications.sql` adds the email queue.

### 2. Configure sign-in
In **Authentication → URL Configuration**:
- **Site URL:** `https://jlyle.github.io/jumpymouse-resume`
- **Redirect URLs:** add `https://jlyle.github.io/jumpymouse-resume/**`

In **Authentication → Providers → Email**, set the minimum password length to **10**.

**Recommended:** under **Authentication → Email Templates**, change the link in these templates. It makes email links work even when they're opened on a different device.
- *Confirm signup* → `{{ .SiteURL }}/auth/confirm/?token_hash={{ .TokenHash }}&type=email`
- *Reset password* → `{{ .SiteURL }}/auth/confirm/?token_hash={{ .TokenHash }}&type=recovery`

> Supabase's built-in email sender only sends a few messages per hour. That's fine for testing. Before real clients sign up, connect a custom SMTP sender under **Authentication → Emails → SMTP Settings**. Resend is planned for Stage 5.

### 3. Connect the site to Supabase
✅ Done. The live project (`zhnmujraepdlkaqiavmn`) URL and publishable key are set in `.github/workflows/deploy.yml`. Both are public by design. To point at a different project, edit them there, or override them with repo variables under **Settings → Secrets and variables → Actions → Variables**:

| Variable | Value |
|---|---|
| `SUPABASE_URL` | the Project URL |
| `SUPABASE_ANON_KEY` | the anon / publishable key |

⚠️ Never put the **service_role** key in GitHub or in the site. It bypasses every privacy rule.

### 4. Turn on GitHub Pages
- **Settings → Pages → Build and deployment → Source:** choose **GitHub Actions**.
- GitHub Pages for a **private** repo needs a paid GitHub plan. On the free plan, make the repo public under **Settings → General → Danger Zone**. The code contains no secrets.
- Re-run the latest workflow from the **Actions** tab, or push any change. Each push to `main` tests, builds, and publishes the site.

### 5. Make yourself admin
Sign up on the live site and verify your email. Then run this in the Supabase SQL Editor:
```sql
update public.profiles set is_admin = true where email = 'your-email@example.com';
```
Log out and back in. An **Admin** link appears in the header.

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

### Privacy rules (enforced in the database)
- Clients see only their own profile, orders, files, messages, and history. The admin sees everything.
- Clients can edit only their name, phone, and the LinkedIn fields on their own order. They can't change prices, status, payment, the admin flag, or the veteran flag.
- Clients can't create orders. Only the payment Edge Function creates them, after Stripe confirms payment (Stage 4).
- Clients can upload only resume or supporting files, only to their own paid, active order. Only the admin can upload deliverables.
- **Required-inputs gate:** an order can't move past *Awaiting Upload* until it has a resume, plus a LinkedIn URL for Tiers 2 and 3. This applies even to the admin.
- An unpaid order can't be unlocked.

### Site
- Sign up (with email verification), log in, forgot/reset password, and sign out. Optional Google sign-in.
- The private dashboard and the admin page send signed-out visitors to login. Non-admins are sent away from `/admin/`.
- Redirects after login only go to pages on this site.
- Client dashboard and admin overview shells, which later stages fill in.

## What Stage 2 adds

- **Order page** (`/order/?id=…`), opened from the dashboard:
  - A checklist of what James needs. The resume is required for every tier, and the LinkedIn URL for Tiers 2 and 3.
  - Resume upload with automatic version numbers, plus optional supporting documents (job postings, evaluations/FITREPs, award write-ups).
  - PDF or Word (.docx) only, 10 MB max. Word files from phones that arrive with no file type are handled.
  - A reminder to remove Social Security numbers before uploading.
  - Downloads use private links that expire after 60 seconds.
  - Clients can remove their own uploads only while the order is *Awaiting Upload*. After that, files are locked (enforced in the database), and clients can still add newer versions.
  - A LinkedIn form (Tiers 2 and 3) that accepts any pasted LinkedIn link and cleans it to `https://www.linkedin.com/in/name/`.
  - A "Your finished files" area, which James fills in Stage 3.
- **Profile page** (`/profile/`): name and phone, plus the optional service background (branch, rank, rating/MOS/AFSC, years, separation date, clearance, deployments, target roles and industries, location, relocation).
- **Dashboard:** each package links to its order page and shows what's still needed.
- **Admin page:** a "Client inputs" column (Complete / Missing …). Tap a client to open their order page with their files and LinkedIn details.

**Trying it before checkout exists:** sign up a test account, then run `supabase/snippets/create_test_order.sql` in the SQL Editor (change the email first) to give it a paid order.

## What Stage 3 adds

- **Admin dashboard** (`/admin/`):
  - Counts for clients, orders, active orders, and unread messages.
  - **Orders:** search by name or email, plus "More filters" for status, package, veteran, branch, and order dates. Each card shows unread messages, veteran/branch, the consultation date, and whether the client's inputs are complete.
  - **Clients:** every client, with veteran flag, branch, order count, and join date. Tap one to open their client space.
  - **Revenue:** totals, veteran discounts given, average order, and breakdowns by package and by month.
- **Client space** (`/admin/client/?id=…`): contact details (tap to email or call), service background, and all of the client's orders.
- **Order page, as James:**
  - Client panel with contact details and service background.
  - Status control, blocked by the database until required inputs are in. Every change is logged in the Progress history.
  - Upload finished files (versioned) or remove them.
  - A message thread with the client.
  - Read-only view of the client's uploads and LinkedIn details, with a link to open their profile.
- **Order page, as the client:** a "Ready for Review" or "Complete" banner, finished files shown first, a message thread with James that refreshes every 30 seconds and shows "Seen", and a Progress timeline.
- **Client dashboard:** "New message from James" and "Your finished files are ready" notes on each package.
- The admin lands on `/admin/` after logging in. "My Dashboard" shows only the admin's own packages.

Email notifications for status changes and messages come in Stage 5.

## What Stage 4 adds

- **Checkout** (`/checkout/`):
  - Pick a package, with "Best Value – Save $24" on the bundle.
  - Tick "I am a US veteran or transitioning service member" to see 10% off right away.
  - The "I understand all sales are final and non-refundable" box must be ticked before paying.
  - Payment happens on Stripe's secure page.
- **`create-checkout` Edge Function:**
  1. Checks the caller's login.
  2. Looks up the price in the database, so the browser can't change it.
  3. Applies the veteran discount as a Stripe coupon, so receipts show it.
  4. Creates an unpaid order with the no-refund timestamp.
  5. Records the honor-system veteran flag.
  6. Opens Stripe Checkout, which expires after 1 hour.
- **`stripe-webhook` Edge Function:**
  - Verifies Stripe's signature, then marks the order paid and moves it to *Awaiting Upload*. Retries are safe.
  - Records the amount Stripe actually charged.
  - Cancels checkouts that expired without payment.
- **Payment confirmation page** (`/checkout/success/`): waits a few seconds for Stripe's confirmation, then sends the client to upload their resume.
- **Dashboard:** "Choose a package" and "Buy another package" buttons. An unfinished checkout shows "Payment not completed — tap to finish", and abandoned checkouts are hidden.
- **Admin:** stats and the order list count paid orders only. A "More filters" checkbox shows unfinished checkouts.
- **Deploys:** `.github/workflows/deploy-functions.yml` type-checks, runs the 8 payment tests, and deploys both functions whenever they change.

**One-time setup: see [docs/stripe-setup.md](docs/stripe-setup.md).**

## What Stage 5 adds

- **Email notifications:**
  - Database triggers queue an email in `public.notifications` for each event: payment confirmed (to the client and to James), every status change, and new messages (one email per batch).
  - The `send-notifications` Edge Function sends them through Resend, with retries. A 10-minute pg_cron job acts as a backstop.
  - Emails contain a link, never message text or documents.
- **Consultation scheduling:**
  - A "Schedule your consultation" button opens Cal.com's calendar, with the client's name, email, and order already filled in. The client chooses phone or video.
  - The `calcom-webhook` Edge Function checks Cal.com's signature and that the booking email matches the order owner. It then records the time and moves the order to *Consultation Scheduled*, or back again if the client cancels.
  - The time shows on the client's order and dashboard, and on James's order page and admin list.
- **One-time setup: see [docs/email-and-scheduling-setup.md](docs/email-and-scheduling-setup.md).**

## What Stage 6 adds

- **Public pages**, all in the Perfect Roll style:
  - **Home:** veteran banner, hero, how it works, packages, a client-stories placeholder (real stories only, with permission), common questions, and a call to action.
  - **Pricing:** the three packages with veteran prices, what happens next, and the no-refund note.
  - **About:** James's Navy and IT background.
  - **Transition Resources:** official DoD TAP, SkillBridge, COOL, O*NET crosswalk, and VA links.
  - **FAQ:** 11 questions.
  - **Contact:** a form, described below.
  - **Privacy Policy and Terms of Service:** these cover the no-refund policy, the honor-system veteran discount, and the service providers used.
- **Navigation:**
  - A ⋯ menu on every screen size. Page links sit inline in the header from laptop width up.
  - A footer with every page.
  - Checked for overflow from 320px phones to desktop.
- **Contact form:** the `contact` Edge Function emails James, with replies going to the visitor. James's address is never shown on the site. A hidden field and a speed check quietly drop bots.
- **Delete my account** (on My profile):
  - Type DELETE to confirm. The `delete-account` Edge Function removes all of the client's files and then the account.
  - It's blocked while an order is in progress, and for the admin.
- **Signing in keeps your place:** a visitor who picks a package and then logs in or signs up lands back on checkout with that package selected.
- **Sitemap:** `public/sitemap.xml`. Private pages are marked `noindex`.

> The Privacy Policy and Terms are a solid starting draft written for this site. They are not legal advice, so have them reviewed before launch.

### Static hosting notes for later stages
- There are no server routes. Pages that need an ID use a query string (`/admin/client/?id=…`), not `/admin/client/[id]`.
- GitHub Pages can't set security headers such as no-framing. Sensitive actions should require a fresh confirmation in the page.

---

## Local development

Prerequisites: Node 20+, Docker, and the Supabase CLI (`npx supabase`).

```bash
npm install
npx supabase init            # creates supabase/config.toml; keep the existing migrations/
npx supabase start           # local Supabase in Docker; applies migrations
cp .env.example .env.local   # fill in the URL and keys from `npx supabase status`
npm run seed                 # James (admin), Alex (veteran), Blake (civilian)
npm run dev                  # http://localhost:3000/jumpymouse-resume
```
For local sign-in, add `http://localhost:3000/jumpymouse-resume/**` to the local Supabase redirect URLs. Local emails appear in Mailpit at http://127.0.0.1:54324.

## Tests

| Command | What it does |
|---|---|
| `npm run test:db` | Runs the migration on a throwaway PostgreSQL and runs **71 privacy checks** (client A vs. client B, privilege escalation, price tampering, upload rules, the required-inputs gate, admin and anonymous access). GitHub Actions runs it before every publish. |
| `npm run seed && npm run test:isolation` | Live checks through the real Supabase API, signed in as each test client, including storage uploads, listing, and signed download links. |
| `npm run typecheck` / `npm run lint` / `npm run build` | Code checks and the static build (output goes to `out/`). |
| `npm run preview` | Serves `out/` locally. |
| `cd supabase/functions && deno test --allow-env tests/` | 24 server tests: prices, the veteran discount, Stripe webhook retries/expiry/signatures, email wording, Cal.com booking rules/signatures, contact-form checks, and account-deletion rules. |
| `tests/browser/run.sh` | Browser tests of the auth flow, uploads, admin tools, and messaging against a simulated Supabase (needs Python Playwright). |

**Manual test checklist:** https://jlyle.github.io/jumpymouse-resume/testing.html. It has 75 checks with tick boxes saved on your device. The source is `public/testing.html`.

### Stage 1 review checklist (on the live site)
- [ ] Sign up → the verification email arrives → the link logs you in to the dashboard
- [ ] Log out → open `/dashboard/` → sent to login → after login you're back on the dashboard
- [ ] Forgot password → email → choose a new password → you land on the dashboard
- [ ] Make yourself admin (step 5) → **Admin** appears in the header → the admin page lists clients
- [ ] Sign up a second test account → it sees only its own dashboard, and `/admin/` sends it back
