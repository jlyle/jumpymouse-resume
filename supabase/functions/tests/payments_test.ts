// Run: npx deno test --allow-env tests/
import assert from "node:assert/strict";
import { isTier, priceFor } from "../_shared/pricing.ts";
import { centsToValue, PayPal, PayPalError, valueToCents, type PayPalOrder } from "../_shared/paypal.ts";
import { captureOf, settle, type OurOrder, type SettleDb } from "../_shared/settle.ts";
import { handlePayPalEvent } from "../paypal-webhook/handler.ts";

const assertEquals = (a: unknown, b: unknown) => assert.deepEqual(a, b);

/* ---------------- pricing ---------------- */

Deno.test("prices: list, veteran 10%", () => {
  assertEquals(priceFor(9900, false), { list: 9900, discount: 0, amount: 9900 });
  assertEquals(priceFor(9900, true), { list: 9900, discount: 990, amount: 8910 });
  assertEquals(priceFor(5000, true), { list: 5000, discount: 500, amount: 4500 });
  assertEquals(priceFor(12500, true), { list: 12500, discount: 1250, amount: 11250 });
});

Deno.test("tiers: only the three packages", () => {
  assertEquals(isTier("bundle"), true);
  assertEquals(isTier("free"), false);
});

Deno.test("money: cents ↔ PayPal strings", () => {
  assertEquals(centsToValue(11250), "112.50");
  assertEquals(centsToValue(9900), "99.00");
  assertEquals(valueToCents("112.50"), 11250);
  assertEquals(valueToCents("45"), 4500);
  assertEquals(valueToCents("1e3"), null);
  assertEquals(valueToCents(undefined), null);
});

/* ---------------- settling a payment ---------------- */

function fakeDb(order: OurOrder | null) {
  const calls: string[] = [];
  const db: SettleDb = {
    async getOrder() {
      return order;
    },
    async markPaid(id, v) {
      calls.push(`paid:${id}:${v.payment_capture_id}`);
      if (order) order.status = "awaiting_upload";
    },
  };
  return { db, calls };
}
const OURS = (): OurOrder => ({ id: "o1", status: "pending_payment", list_price_cents: 12500, amount_cents: 11250, payment_order_id: "PP1" });
const CAP = (extra = {}) => ({ id: "CAP1", status: "COMPLETED", amount: { currency_code: "USD", value: "112.50" }, ...extra });

Deno.test("settle: completed capture marks the order paid once", async () => {
  const { db, calls } = fakeDb(OURS());
  assertEquals(await settle(db, { ourOrderId: "o1", paypalOrderId: "PP1", capture: CAP() }), "marked-paid");
  assertEquals(calls, ["paid:o1:CAP1"]);
  assertEquals(await settle(db, { ourOrderId: "o1", paypalOrderId: "PP1", capture: CAP() }), "already-paid");
  assertEquals(calls.length, 1);
});

Deno.test("settle: refuses mismatched, pending, wrong-currency, or any amount other than the exact price", async () => {
  assertEquals(await settle(fakeDb(OURS()).db, { ourOrderId: "o1", paypalOrderId: "OTHER", capture: CAP() }), "order-mismatch");
  assertEquals(await settle(fakeDb(OURS()).db, { ourOrderId: "o1", paypalOrderId: "PP1", capture: CAP({ status: "PENDING" }) }), "not-completed");
  assertEquals(await settle(fakeDb(OURS()).db, { ourOrderId: "o1", paypalOrderId: "PP1", capture: CAP({ amount: { currency_code: "EUR", value: "112.50" } }) }), "bad-amount");
  assertEquals(await settle(fakeDb(OURS()).db, { ourOrderId: "o1", paypalOrderId: "PP1", capture: CAP({ amount: { currency_code: "USD", value: "0.01" } }) }), "bad-amount");
  assertEquals(await settle(fakeDb(OURS()).db, { ourOrderId: "o1", paypalOrderId: "PP1", capture: CAP({ amount: { currency_code: "USD", value: "125.00" } }) }), "bad-amount"); // full price on a discounted order
  assertEquals(await settle(fakeDb(OURS()).db, { ourOrderId: "o1", paypalOrderId: "PP1", capture: CAP({ amount: { currency_code: "USD", value: "500.00" } }) }), "bad-amount");
  assertEquals(await settle(fakeDb(null).db, { ourOrderId: "o1", paypalOrderId: "PP1", capture: CAP() }), "unknown-order");
});

Deno.test("captureOf: finds our order id and the capture in a PayPal order", () => {
  const o: PayPalOrder = { id: "PP1", status: "COMPLETED", purchase_units: [{ custom_id: "o1", payments: { captures: [CAP()] } }] };
  assertEquals(captureOf(o).ourOrderId, "o1");
  assertEquals(captureOf(o).capture?.id, "CAP1");
});

/* ---------------- webhook events ---------------- */

Deno.test("webhook: CHECKOUT.ORDER.APPROVED captures and marks paid (client closed the tab)", async () => {
  const { db, calls } = fakeDb(OURS());
  let captured = "";
  const r = await handlePayPalEvent(
    { event_type: "CHECKOUT.ORDER.APPROVED", resource: { id: "PP1", purchase_units: [{ custom_id: "o1" }] } },
    { ...db, capture: async (id) => ((captured = id), { id, status: "COMPLETED", purchase_units: [{ custom_id: "o1", payments: { captures: [CAP()] } }] }) },
  );
  assertEquals([r.action, captured, calls.length], ["marked-paid", "PP1", 1]);
});

Deno.test("webhook: PAYMENT.CAPTURE.COMPLETED marks paid; repeat is harmless", async () => {
  const { db, calls } = fakeDb(OURS());
  const ev = { event_type: "PAYMENT.CAPTURE.COMPLETED", resource: { ...CAP(), custom_id: "o1", supplementary_data: { related_ids: { order_id: "PP1" } } } };
  const deps = { ...db, capture: async () => ({ id: "x", status: "x" }) };
  assertEquals((await handlePayPalEvent(ev, deps)).action, "marked-paid");
  assertEquals((await handlePayPalEvent(ev, deps)).action, "already-paid");
  assertEquals(calls.length, 1);
});

Deno.test("webhook: reversals are logged, unknown events ignored", async () => {
  const deps = { ...fakeDb(OURS()).db, capture: async () => ({ id: "x", status: "x" }) };
  assertEquals((await handlePayPalEvent({ event_type: "PAYMENT.CAPTURE.REVERSED", resource: { custom_id: "o1" } }, deps)).action, "logged-for-review");
  assertEquals((await handlePayPalEvent({ event_type: "BILLING.PLAN.CREATED" }, deps)).action, "ignored-event");
});

/* ---------------- PayPal client (simulated PayPal server) ---------------- */

function fakePayPal(routes: Record<string, (req: Request) => Response | Promise<Response>>) {
  const seen: { method: string; path: string; headers: Headers; body: string }[] = [];
  const http = (async (input: string | URL | Request, init?: RequestInit) => {
    const req = new Request(input, init);
    const path = new URL(req.url).pathname;
    seen.push({ method: req.method, path, headers: req.headers, body: init?.body ? String(init.body) : "" });
    const handler = routes[`${req.method} ${path}`] ?? Object.entries(routes).find(([k]) => new RegExp(`^${k}$`).test(`${req.method} ${path}`))?.[1];
    return handler ? handler(req) : new Response("{}", { status: 404 });
  }) as typeof fetch;
  return { http, seen };
}
const tokenRoute = { "POST /v1/oauth2/token": () => Response.json({ access_token: "T", expires_in: 3600 }) };

Deno.test("paypal client: sandbox by default, token reused, safe retries", async () => {
  const { http, seen } = fakePayPal({
    ...tokenRoute,
    "POST /v2/checkout/orders": () => Response.json({ id: "PP1", status: "PAYER_ACTION_REQUIRED", links: [{ rel: "payer-action", href: "https://www.sandbox.paypal.com/checkoutnow?token=PP1" }] }),
  });
  const pp = new PayPal({ clientId: "id", secret: "s", env: "sandbox" }, http);
  const a = await pp.createOrder({ intent: "CAPTURE" }, "jm-o1");
  await pp.createOrder({ intent: "CAPTURE" }, "jm-o2");
  assertEquals(a.links?.[0].rel, "payer-action");
  assertEquals(seen.filter((s) => s.path === "/v1/oauth2/token").length, 1);
  assertEquals(seen[1].headers.get("PayPal-Request-Id"), "jm-o1");
  assertEquals(seen[1].headers.get("Authorization"), "Bearer T");
});

Deno.test("paypal client: 'already captured' error is recognisable", async () => {
  const { http } = fakePayPal({
    ...tokenRoute,
    "POST /v2/checkout/orders/PP1/capture": () =>
      Response.json({ name: "UNPROCESSABLE_ENTITY", details: [{ issue: "ORDER_ALREADY_CAPTURED" }] }, { status: 422 }),
  });
  const pp = new PayPal({ clientId: "id", secret: "s", env: "sandbox" }, http);
  await assert.rejects(pp.captureOrder("PP1"), (e) => e instanceof PayPalError && e.hasIssue("ORDER_ALREADY_CAPTURED"));
});

Deno.test("paypal client: webhook verification passes headers through and needs SUCCESS", async () => {
  let sent: Record<string, unknown> = {};
  let answer = "SUCCESS";
  const { http } = fakePayPal({
    ...tokenRoute,
    "POST /v1/notifications/verify-webhook-signature": async (req) => {
      sent = await req.json();
      return Response.json({ verification_status: answer });
    },
  });
  const pp = new PayPal({ clientId: "id", secret: "s", env: "sandbox" }, http);
  const h = new Headers({
    "paypal-transmission-sig": "SIG", "paypal-transmission-id": "TID", "paypal-transmission-time": "2026-12-09T18:00:00Z",
    "paypal-cert-url": "https://api.sandbox.paypal.com/v1/notifications/certs/CERT", "paypal-auth-algo": "SHA256withRSA",
  });
  assertEquals(await pp.verifyWebhook(h, { id: "WH-1" }, "WEBHOOK123"), true);
  assertEquals([sent.webhook_id, sent.transmission_sig, (sent.webhook_event as { id: string }).id], ["WEBHOOK123", "SIG", "WH-1"]);
  answer = "FAILURE";
  assertEquals(await pp.verifyWebhook(h, { id: "WH-1" }, "WEBHOOK123"), false);
  assertEquals(await pp.verifyWebhook(new Headers(), { id: "WH-1" }, "WEBHOOK123"), false); // no signature at all
});
