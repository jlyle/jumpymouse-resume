# Running test checklist

Collected stage by stage. At the end of the build this becomes `testing.html`,
a step-by-step page with checkboxes. Accounts used below:
- **James**: jimlyle@gmail.com (admin)
- **Test client**: e.g. jimlyle+test@gmail.com, given a paid order with `supabase/snippets/create_test_order.sql`

## Stage 1 — Accounts & privacy
- [ ] Sign up a new account → verification email arrives → link logs you in
- [ ] Wrong password shows "Email or password is incorrect" and keeps the email typed
- [ ] Forgot password → email → set new password → lands on dashboard with "password updated"
- [ ] Signed out, opening /dashboard/ or /admin/ goes to the login page, then back after login
- [ ] James logs in → lands on the admin dashboard
- [ ] Test client opening /admin/ is sent back to their dashboard
- [ ] Sign out returns to the home page

## Stage 2 — Client uploads & intake
- [ ] Test client's dashboard shows the package with "Needed from you: resume and LinkedIn URL"
- [ ] Order page: uploading a .txt file is refused; a file over 10 MB is refused
- [ ] Upload a PDF resume → listed as Version 1; upload again → Version 2
- [ ] Upload a .docx from a phone → accepted
- [ ] Download a file → it opens/downloads
- [ ] Remove a supporting document while "Awaiting Upload" → it disappears
- [ ] LinkedIn: "facebook.com/x" is refused; "linkedin.com/in/name?utm=…" is saved as https://www.linkedin.com/in/name/
- [ ] Checklist turns green and shows "You're all set"
- [ ] Profile page: save name/phone and service background; years of service 99 is refused
- [ ] Dashboard card shows "your service background is on file"

## Stage 3 — Delivery, status & messages
- [ ] Admin dashboard: counts for clients, orders, active orders, unread messages
- [ ] Search by name/email; More filters → status, package, veteran, branch, dates; Clear filters
- [ ] Clients tab lists clients; tapping one opens their client space (contact, background, orders)
- [ ] Revenue tab: totals by package and month; veteran discounts total
- [ ] Order page as James: client panel with background; moving past "Awaiting Upload" is blocked until resume (+ LinkedIn) are in
- [ ] Change status → appears in Progress history
- [ ] Upload finished files → client sees them under "Your finished files" (no Remove button for the client)
- [ ] Set "Ready for Review" → client sees the green "Your finished files are ready" banner and a dashboard note
- [ ] Message the client → client's dashboard shows "New message from James"; opening the order marks it Seen
- [ ] Client replies → James's admin list shows "1 new" on that order
- [ ] James's own "My Dashboard" shows only his own packages (with a link to admin)

## Stage 4 — Payments (Stripe test mode, card 4242 4242 4242 4242)
- [ ] Dashboard with no orders shows "Choose a package"
- [ ] Checkout: bundle shows "Best Value – Save $24"; ticking the veteran box shows the 10% price with the old price crossed out
- [ ] "Continue to payment" stays disabled until "all sales are final" is ticked
- [ ] Stripe page shows the package, the veteran discount line (if ticked), and "All sales are final. No refunds."
- [ ] Cancel on Stripe's page → back on checkout with "you weren't charged"; dashboard shows "Payment not completed"
- [ ] Pay with the test card → "Payment received" → "Upload my resume" opens the order (status Awaiting Upload)
- [ ] Stripe emails a receipt (test mode: check Stripe → Payments)
- [ ] Admin: order appears with the correct amount; Revenue totals and veteran discounts update
- [ ] Veteran purchase marks the client as veteran (★ on admin lists)
- [ ] An abandoned checkout is cancelled about an hour later and disappears from the client's dashboard

## Stage 5 — Emails & scheduling (after docs/email-and-scheduling-setup.md)
- [ ] Test purchase → client gets "Order confirmed" (receipt, discount, next steps, "All sales are final"); James gets "New order"
- [ ] Order page shows "Schedule your consultation"; the Cal.com calendar opens with name/email filled in; you can choose phone or video
- [ ] After booking: time appears on the order page and dashboard; James sees it on the order and admin list
- [ ] Status moves to Consultation Scheduled (if resume + LinkedIn are in); client gets "Your consultation is scheduled" with the time in ET
- [ ] Booking before uploading documents still records the time; status stays Awaiting Upload
- [ ] Cancel in Cal.com → time cleared, status back to Awaiting Upload, client gets "Your consultation was cancelled"
- [ ] James sets In Progress / Ready for Review / Complete → client gets each email
- [ ] James sends 2 messages quickly → client gets 1 "New message from James" email (no message text in it)
- [ ] Client replies → James gets "New message from …"
- [ ] Replying to a client email goes to James's address
- [ ] (Custom SMTP) Sign-up and password-reset emails come from notifications@jumpymouse.com
