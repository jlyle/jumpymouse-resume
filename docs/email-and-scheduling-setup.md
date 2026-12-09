# Turning on emails and consultation scheduling

This is a one-time setup, doable in a phone browser. Do part 1 first. Parts 2 and 3 can be done in either order.

> 🔒 Secret values (`re_…` API keys, webhook secrets) go **only** into Supabase's secret boxes. Never put them in chat, GitHub code, or an email.

## 1. Run the Stage 5 SQL (2 minutes)
Open this link, then select all and copy:
https://raw.githubusercontent.com/jlyle/jumpymouse-resume/main/supabase/migrations/20261209030000_stage5_notifications.sql

Paste it into Supabase → **SQL Editor → New query** and tap **Run**. It should say "Success". From then on, every order update and message queues an email. The emails are sent once part 2 is done; nothing is lost while you wait.

## 2. Emails with Resend (about 10 minutes)
1. Create a free account at **resend.com**.
2. **API Keys → Create API key** (Sending access is enough). Copy the `re_…` key.
3. In Supabase → **Edge Functions → Secrets**, add **`RESEND_API_KEY`** with that value.
4. **Re-run the functions deploy** on github.com: **Actions → Deploy Supabase functions → Run workflow**. This needs the `SUPABASE_ACCESS_TOKEN` from the [PayPal setup](paypal-setup.md).

That's enough to **test**: Resend's test sender delivers only to the email on your Resend account, so try it with your own email first.

**To email real clients**, verify your domain (one time):
1. In Resend, open **Domains → Add domain** and enter `jumpymouse.com`.
2. Resend shows a few DNS records (TXT/MX). Add them wherever jumpymouse.com's DNS is managed, then tap **Verify** in Resend. This can take up to an hour.
3. In Supabase **Edge Functions → Secrets**, add **`EMAIL_FROM`** = `Jumpymouse LLC <notifications@jumpymouse.com>`.

**Recommended: send sign-up and password emails through Resend too.** Supabase's built-in sender only allows a few emails per hour. In Supabase, open **Authentication → Emails → SMTP Settings** and turn on custom SMTP:
- Host `smtp.resend.com`, Port `465`, Username `resend`, Password: your `re_…` key
- Sender email `notifications@jumpymouse.com`, Sender name `Jumpymouse LLC`

### What gets emailed
| When | To | Email |
|---|---|---|
| Payment completes | Client | Order confirmed: receipt, veteran discount, next steps, "All sales are final and non-refundable" |
| Payment completes | James | New order: client, package, amount |
| James changes the status | Client | Consultation scheduled (with the time), In progress, Files ready, Complete, Cancelled |
| James sends a message | Client | "New message from James", with a link to log in. One email per batch of messages. |
| Client sends a message | James | "New message from …", with a link. One email per batch. |

Emails never include message text or documents, only a link to the secure site. Replies to client emails go to James's address.

## 3. Consultation scheduling with Cal.com (about 10 minutes)
1. Create a free account at **cal.com**.
2. **Event Types → New**:
   - Title: "Consultation". Duration: **30 minutes**.
   - URL slug: `consultation`, so the link is `cal.com/<your-username>/consultation`.
   - **Location:** add **two** options so clients can choose: **"Attendee Phone Number"** (you call them) and **"Cal Video"** (or Google Meet/Zoom if you prefer).
   - Set your available hours in **Availability**.
3. **Send me the link** (for example `jumpymouse/consultation`). It isn't secret. I'll switch on the "Schedule your consultation" button.
4. **Settings → Developer → Webhooks → New**:
   - Subscriber URL: `https://zhnmujraepdlkaqiavmn.supabase.co/functions/v1/calcom-webhook`
   - Event triggers: **Booking Created**, **Booking Rescheduled**, **Booking Cancelled**
   - Secret: make up a long random phrase, for example from a password generator. Copy it.
5. In Supabase **Edge Functions → Secrets**, add **`CALCOM_WEBHOOK_SECRET`** with that same phrase.

### What happens when a client books
- They tap **Schedule your consultation** on their order. A Cal.com calendar opens with their name and email already filled in.
- They pick a time and phone or video. Cal.com sends calendar invitations to both of you.
- The site records the time on the order. Both of you see it, and so does the admin list. The order moves to **Consultation Scheduled**, as long as the client has uploaded what's needed. The client gets the "Your consultation is scheduled" email.
- If they cancel through Cal.com, the time is cleared and the order goes back to Awaiting Upload.
- Only a booking made with the order owner's email can attach to that order.
