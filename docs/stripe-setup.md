# Turning on payments (Stripe)

Do this once. Start in Stripe **test mode**, where no real money moves. Switch to live mode when you're ready for real clients. Everything below works from a phone browser.

> 🔒 **Never paste a secret key (`sk_…`, `whsec_…`, `sbp_…`) into chat, GitHub code, or an email.** It only goes into the Supabase or GitHub secret boxes described below.

## 1. Stripe account and secret key
1. Create a free account at **stripe.com**, then turn on **Test mode** (the toggle at the top).
2. Open **Developers → API keys** and reveal the **Secret key** (`sk_test_…`). Copy it.

## 2. Give the key to Supabase
1. In Supabase, open your project → **Edge Functions → Secrets** (sometimes listed under Project Settings → Edge Functions).
2. Add a secret named **`STRIPE_SECRET_KEY`** and paste the `sk_test_…` value. Save.

## 3. Let GitHub deploy the payment functions
1. In Supabase, open your **account** menu (your avatar) → **Access Tokens** → **Generate new token**. Name it `github-deploy` and copy the `sbp_…` value.
2. On github.com, open the repo → **Settings → Secrets and variables → Actions → Secrets** tab → **New repository secret**.
3. Name it **`SUPABASE_ACCESS_TOKEN`**, paste the token, and save.
4. Open **Actions → Deploy Supabase functions → Run workflow**. When it turns green, `create-checkout` and `stripe-webhook` are live.

## 4. Tell Stripe where to send payment confirmations
1. In Stripe, open **Developers → Webhooks**. In newer dashboards this is **Workbench → Webhooks**. Tap **Add endpoint** (or **Add destination**).
2. Endpoint URL: `https://zhnmujraepdlkaqiavmn.supabase.co/functions/v1/stripe-webhook`
3. Select these events:
   - `checkout.session.completed`
   - `checkout.session.expired`
   - `checkout.session.async_payment_succeeded`
   - `checkout.session.async_payment_failed`
4. Save. Then open the endpoint and reveal its **Signing secret** (`whsec_…`).
5. Back in Supabase **Edge Functions → Secrets**, add **`STRIPE_WEBHOOK_SECRET`** with that value.

## 5. Try a test purchase
- Sign in as a test client → **Choose a package** → tick the boxes → **Continue to payment**.
- On Stripe's page, use card **4242 4242 4242 4242**, any future expiry date, any CVC, and any ZIP.
- You should land on "Payment received". The order shows as **Awaiting Upload**, and it appears on the admin dashboard and in Revenue.

## Going live later
Repeat steps 1, 2, and 4 with Test mode **off**. That means the live `sk_live_…` key, a live webhook endpoint, and its own `whsec_…` secret. Replace the two Supabase secrets with the live values. Nothing in the code changes.
