// Run: npx deno test --allow-env tests/
import assert from "node:assert/strict";
import { buildEmail, type EmailContext } from "../send-notifications/templates.ts";
import { consultationType, handleBooking, validCalSignature, type BookingDb } from "../calcom-webhook/handler.ts";
import { easternTime } from "../_shared/format.ts";

const base: EmailContext = {
  kind: "order_confirmed",
  siteUrl: "https://jlyle.github.io/jumpymouse-resume",
  orderId: "a0000000-0000-0000-0000-00000000000a",
  recipientName: "Alex Rivera",
  clientName: "Alex Rivera",
  clientEmail: "alex@example.com",
  tier: "bundle",
  amountCents: 11250,
  discountCents: 1250,
  veteran: true,
  status: "awaiting_upload",
  consultationAt: null,
  consultationType: null,
};

Deno.test("email: order confirmation has receipt, next steps, and no-refund policy", () => {
  const e = buildEmail(base);
  assert.match(e.subject, /Order confirmed — Resume \+ LinkedIn Bundle/);
  assert.match(e.text, /Hi Alex,/);
  assert.match(e.text, /Total paid: \$112\.50/);
  assert.match(e.text, /discount: −\$12\.50/);
  assert.match(e.text, /LinkedIn profile URL/);
  assert.match(e.text, /All sales are final and non-refundable\./);
  assert.match(e.html, /href="https:\/\/jlyle\.github\.io\/jumpymouse-resume\/order\/\?id=a0000000/);
});

Deno.test("email: resume-only order doesn't ask for LinkedIn; civilian has no discount line", () => {
  const e = buildEmail({ ...base, tier: "resume", veteran: false, discountCents: 0, amountCents: 9900 });
  assert.doesNotMatch(e.text, /LinkedIn/);
  assert.doesNotMatch(e.text, /discount/);
});

Deno.test("email: status emails for each step", () => {
  const s = (status: string, extra: Partial<EmailContext> = {}) =>
    buildEmail({ ...base, kind: "status_changed", status, ...extra });
  assert.equal(s("ready_for_review").subject, "Your finished files are ready");
  assert.equal(s("complete").subject, "Your order is complete");
  assert.equal(s("in_progress").subject, "James is working on your documents");
  const c = s("consultation_scheduled", { consultationAt: "2026-12-15T19:30:00Z", consultationType: "phone" });
  assert.match(c.text, /phone call with James is set for Tuesday, December 15 at 2:30 PM ET/);
  assert.equal(s("awaiting_upload", { fromStatus: "consultation_scheduled" }).subject, "Your consultation was cancelled");
  assert.equal(s("awaiting_upload").subject, "Action needed: your documents");
});

Deno.test("email: message notices never include message text; names are HTML-escaped", () => {
  const e = buildEmail({ ...base, kind: "message_to_admin", clientName: "<script>x</script>" });
  assert.doesNotMatch(e.html, /<script>/);
  assert.match(e.html, /&lt;script&gt;/);
  assert.match(buildEmail({ ...base, kind: "message_to_client" }).text, /Log in to read and reply/);
});

Deno.test("time: shown in Eastern time", () => {
  assert.equal(easternTime("2026-07-04T16:00:00Z"), "Saturday, July 4 at 12:00 PM ET");
});

Deno.test("cal: phone vs video from the booking location", () => {
  assert.equal(consultationType("integrations:phone"), "phone");
  assert.equal(consultationType("+1 813-555-0100"), "phone");
  assert.equal(consultationType("integrations:daily"), "video");
  assert.equal(consultationType("https://zoom.us/j/123"), "video");
  assert.equal(consultationType(null), "video");
});

function fakeDb(status = "awaiting_upload", inputsComplete = true) {
  const log: string[] = [];
  const order = { id: "a0000000-0000-0000-0000-00000000000a", status, ownerEmail: "Alex@Example.com" };
  const db: BookingDb = {
    async getOrder(id) {
      return id === order.id ? { ...order } : null;
    },
    async setConsultation(id, v) {
      log.push(`set:${v.type}:${v.at}:${v.bookingId}`);
    },
    async moveStatus(id, from, to) {
      if (to === "consultation_scheduled" && !inputsComplete) return false;
      log.push(`move:${from}->${to}`);
      order.status = to;
      return true;
    },
    async clearConsultation(uid) {
      log.push(`clear:${uid}`);
      return uid === "bk_1" ? { orderId: order.id, status: order.status } : null;
    },
  };
  return { db, log };
}

const booking = (extra = {}) => ({
  uid: "bk_1",
  startTime: "2026-12-15T19:30:00.000Z",
  location: "integrations:daily",
  attendees: [{ email: "alex@example.com", name: "Alex" }],
  metadata: { orderId: "a0000000-0000-0000-0000-00000000000a" },
  ...extra,
});

Deno.test("cal: booking records the date and moves to Consultation Scheduled", async () => {
  const { db, log } = fakeDb();
  const r = await handleBooking("BOOKING_CREATED", booking(), db);
  assert.equal(r.action, "scheduled-and-status-updated");
  assert.deepEqual(log, ["set:video:2026-12-15T19:30:00.000Z:bk_1", "move:awaiting_upload->consultation_scheduled"]);
});

Deno.test("cal: booking before documents are in saves the date but keeps the status", async () => {
  const { db, log } = fakeDb("awaiting_upload", false);
  assert.equal((await handleBooking("BOOKING_CREATED", booking(), db)).action, "scheduled");
  assert.equal(log.length, 1);
});

Deno.test("cal: someone else can't attach a booking to this order", async () => {
  const { db, log } = fakeDb();
  const r = await handleBooking("BOOKING_CREATED", booking({ attendees: [{ email: "intruder@example.com" }] }), db);
  assert.equal(r.action, "ignored-email-mismatch");
  assert.equal(log.length, 0);
  assert.equal((await handleBooking("BOOKING_CREATED", booking({ metadata: {} }), db)).action, "ignored-no-order");
  assert.equal((await handleBooking("BOOKING_CREATED", booking(), fakeDb("complete").db)).action, "ignored-order-closed");
});

Deno.test("cal: cancel clears the date and moves back to Awaiting Upload", async () => {
  const { db, log } = fakeDb("consultation_scheduled");
  assert.equal((await handleBooking("BOOKING_CANCELLED", { uid: "bk_1" }, db)).action, "cancelled");
  assert.deepEqual(log, ["clear:bk_1", "move:consultation_scheduled->awaiting_upload"]);
  assert.equal((await handleBooking("PING", {}, db)).action, "pong");
});

Deno.test("cal: signature check", async () => {
  const body = JSON.stringify({ triggerEvent: "PING" });
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode("s3cret"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = [...new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)))]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  assert.equal(await validCalSignature(body, sig, "s3cret"), true);
  assert.equal(await validCalSignature(body, sig, "wrong"), false);
  assert.equal(await validCalSignature(body + " ", sig, "s3cret"), false);
  assert.equal(await validCalSignature(body, null, "s3cret"), false);
});
