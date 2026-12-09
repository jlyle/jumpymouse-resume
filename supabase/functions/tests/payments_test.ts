// Run: npx deno test --allow-env supabase/functions/tests/
import assert from "node:assert/strict";
const assertEquals = (a: unknown, b: unknown) => assert.deepEqual(a, b);
const assertRejects = (fn: () => Promise<unknown>) => assert.rejects(fn);
import { priceFor, reconcilePaid, isTier } from "../_shared/pricing.ts";
import { handleEvent, type OrderRow, type OrdersDb } from "../stripe-webhook/handler.ts";
import Stripe from "npm:stripe@17";

Deno.test("prices: list, veteran 10%", () => {
  assertEquals(priceFor(9900, false), { list: 9900, discount: 0, amount: 9900 });
  assertEquals(priceFor(9900, true), { list: 9900, discount: 990, amount: 8910 });
  assertEquals(priceFor(5000, true), { list: 5000, discount: 500, amount: 4500 });
  assertEquals(priceFor(12500, true), { list: 12500, discount: 1250, amount: 11250 });
});

Deno.test("tiers: only the three packages", () => {
  assertEquals(isTier("bundle"), true);
  assertEquals(isTier("free"), false);
  assertEquals(isTier(undefined), false);
});

Deno.test("reconcile: rejects zero, negative, over-list, non-integer", () => {
  assertEquals(reconcilePaid(12500, 11250), { amount: 11250, discount: 1250 });
  assertEquals(reconcilePaid(12500, 0), null);
  assertEquals(reconcilePaid(12500, 13000), null);
  assertEquals(reconcilePaid(12500, null), null);
  assertEquals(reconcilePaid(12500, 99.5), null);
});

function fakeDb(order: OrderRow | null) {
  const calls: string[] = [];
  const db: OrdersDb & { order: OrderRow | null } = {
    order,
    async getOrder() {
      return this.order;
    },
    async markPaid(id, v) {
      calls.push(`paid:${id}:${v.amount_cents}:${v.discount_cents}:${v.stripe_payment_intent_id}`);
      if (this.order) this.order.status = "awaiting_upload";
    },
    async cancelUnpaid(id) {
      calls.push(`cancel:${id}`);
    },
  };
  return { db, calls };
}

const ORDER = () => ({ id: "o1", status: "pending_payment", list_price_cents: 12500, stripe_checkout_session_id: "cs_1" });
const completed = (extra: Record<string, unknown> = {}) => ({
  type: "checkout.session.completed",
  data: { object: { id: "cs_1", payment_status: "paid", amount_total: 11250, metadata: { order_id: "o1" }, payment_intent: "pi_1", ...extra } },
});

Deno.test("webhook: paid checkout marks the order paid once", async () => {
  const { db, calls } = fakeDb(ORDER());
  assertEquals((await handleEvent(completed(), db)).action, "marked-paid");
  assertEquals(calls, ["paid:o1:11250:1250:pi_1"]);
  // Stripe retries the same event → no double processing
  assertEquals((await handleEvent(completed(), db)).action, "already-processed");
  assertEquals(calls.length, 1);
});

Deno.test("webhook: unpaid / unknown / mismatched sessions are ignored", async () => {
  assertEquals((await handleEvent(completed({ payment_status: "unpaid" }), fakeDb(ORDER()).db)).action, "ignored-not-paid");
  assertEquals((await handleEvent(completed(), fakeDb(null).db)).action, "ignored-unknown-order");
  assertEquals((await handleEvent(completed({ id: "cs_OTHER" }), fakeDb(ORDER()).db)).action, "ignored-session-mismatch");
  assertEquals((await handleEvent({ type: "invoice.paid", data: { object: {} } }, fakeDb(ORDER()).db)).action, "ignored-event");
});

Deno.test("webhook: a nonsense amount is refused (Stripe will retry, admin sees the error)", async () => {
  await assertRejects(() => handleEvent(completed({ amount_total: 0 }), fakeDb(ORDER()).db));
});

Deno.test("webhook: expired checkout cancels the unpaid order", async () => {
  const { db, calls } = fakeDb(ORDER());
  const r = await handleEvent({ type: "checkout.session.expired", data: { object: { id: "cs_1", metadata: { order_id: "o1" } } } }, db);
  assertEquals(r.action, "cancelled-unpaid");
  assertEquals(calls, ["cancel:o1"]);
});

Deno.test("signature: genuine Stripe signature verifies, forged one fails", async () => {
  const stripe = new Stripe("sk_test_dummy", { httpClient: Stripe.createFetchHttpClient() });
  const crypto = Stripe.createSubtleCryptoProvider();
  const secret = "whsec_test_secret";
  const payload = JSON.stringify(completed());
  const header = await stripe.webhooks.generateTestHeaderStringAsync({ payload, secret, cryptoProvider: crypto });
  const ev = await stripe.webhooks.constructEventAsync(payload, header, secret, undefined, crypto);
  assertEquals(ev.type, "checkout.session.completed");
  const forged = await stripe.webhooks.generateTestHeaderStringAsync({ payload, secret: "whsec_wrong", cryptoProvider: crypto });
  await assertRejects(() => stripe.webhooks.constructEventAsync(payload, forged, secret, undefined, crypto));
  await assertRejects(() => stripe.webhooks.constructEventAsync(payload.replace("11250", "1"), header, secret, undefined, crypto));
});
