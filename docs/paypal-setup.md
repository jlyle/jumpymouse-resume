# Turning on payments (PayPal)

This is a one-time setup, doable in a phone browser. Start in PayPal's **sandbox**, its test mode with fake money and fake buyer accounts. Switch to live when you're ready for real clients.

> 🔒 Never paste the PayPal **Secret** or the Supabase access token (`sbp_…`) into chat, GitHub code, or an email. They go only into the Supabase or GitHub secret settings below. The PayPal **Client ID** and **Webhook ID** aren't secret.

## 1. Run the PayPal SQL (1 minute)
Open this link, then select all and copy:
https://raw.githubusercontent.com/jlyle/jumpymouse-resume/main/supabase/migrations/20261209040000_paypal.sql

Paste it into Supabase → **SQL Editor → New query** and tap **Run**. It should say "Success".

## 2. Create a PayPal app (sandbox)
1. Go to **developer.paypal.com** and log in with your **PayPal business account**.
2. Open **Apps & Credentials**, make sure the **Sandbox** toggle is selected, and tap **Create App**.
3. Name it `Jumpymouse`. Choose type **Merchant**, then **Create App**.
4. You'll see a **Client ID** and a **Secret**. Keep this page open.

## 3. Give the keys to Supabase
In Supabase → **Edge Functions → Secrets**, add:

| Name | Value |
|---|---|
| `PAYPAL_CLIENT_ID` | the Client ID |
| `PAYPAL_CLIENT_SECRET` | the Secret |
| `PAYPAL_ENV` | `sandbox` |

## 4. Let GitHub deploy the payment functions
1. In Supabase, open your **account** menu (your avatar) → **Access Tokens** → **Generate new token**. Name it `github-deploy` and copy the `sbp_…` value.
2. On github.com, open the repo → **Settings → Secrets and variables → Actions → Secrets** → **New repository secret**. Name it **`SUPABASE_ACCESS_TOKEN`**, paste, and save.
3. Open **Actions → Deploy Supabase functions → Run workflow**. When it turns green and the log doesn't say "skipping deploy", the functions are live.

## 5. Tell PayPal where to send payment confirmations
1. Back in your PayPal app (developer.paypal.com → Apps & Credentials → **Jumpymouse**), scroll to **Sandbox Webhooks** → **Add Webhook**.
2. Webhook URL: `https://zhnmujraepdlkaqiavmn.supabase.co/functions/v1/paypal-webhook`
3. Tick these event types:
   - **Checkout order approved**
   - **Payment capture completed**
   - **Payment capture denied**
   - **Payment capture reversed**
   - **Payment capture refunded**
4. Save. PayPal shows a **Webhook ID** for it. Copy that.
5. In Supabase **Edge Functions → Secrets**, add **`PAYPAL_WEBHOOK_ID`** with that ID.

## 6. Try a test purchase
1. On developer.paypal.com, open **Testing Tools → Sandbox Accounts**. There's a ready-made **Personal** (buyer) account. Tap **⋯ → View/Edit account** to see its email and password.
2. On the site, sign in as your test client → **Choose a package** → tick the boxes → **Continue to PayPal**.
3. On PayPal's page, log in with the **sandbox buyer** email and password, then **Pay**. No real money moves.
4. You should land on "Payment received". The order shows as **Awaiting Upload**, and it appears on the admin dashboard and in Revenue.
5. In your **sandbox** business account (sandbox.paypal.com, using the sandbox Business account from the same list), the payment is there.

## Going live
1. On developer.paypal.com, switch the toggle to **Live** and create a **Live** app the same way. Your business account must be verified with PayPal.
2. Replace `PAYPAL_CLIENT_ID` and `PAYPAL_CLIENT_SECRET` in Supabase with the **live** values, and set `PAYPAL_ENV` to `live`.
3. Add a **Live** webhook with the same URL and events. Put its Webhook ID in `PAYPAL_WEBHOOK_ID`.

Nothing in the code changes. Payments then go to your real PayPal business account.

## How the payment flow works
1. The client taps **Continue to PayPal**. The server looks up the price, applies the veteran discount, records "all sales are final", and creates a PayPal order.
2. PayPal shows its review page. The client pays with their PayPal account, or by card where PayPal offers it.
3. PayPal sends them back to **Payment received**. The server collects the payment and checks it's the exact amount expected, then marks the order paid.
4. As a backup, PayPal also notifies the server directly. That covers a client who closes the tab early, and every notification is checked with PayPal first.
5. Checkouts that are never finished are cancelled automatically after 6 hours.
