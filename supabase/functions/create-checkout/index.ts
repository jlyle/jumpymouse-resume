// POST /functions/v1/create-checkout
// Body: { tier: "resume" | "linkedin" | "bundle", veteran: boolean, acceptNoRefund: true }
// Header: Authorization: Bearer <the signed-in user's access token>
//
// 1. Confirms who the caller is (from their login token).
// 2. Looks up the price on the server, applies the 10% veteran discount if they ticked the box.
// 3. Creates an unpaid order recording the no-refund acknowledgment.
// 4. Creates a PayPal order and returns PayPal's approval page URL.
// The order only becomes "paid" after the server captures the payment with
// PayPal (capture-payment on return, or paypal-webhook as a backup).

import { adminClient } from "../_shared/supabase-admin.ts";
import { corsHeaders, json, SITE_URL } from "../_shared/http.ts";
import { isTier, priceFor } from "../_shared/pricing.ts";
import { centsToValue, PayPal, paypalConfig } from "../_shared/paypal.ts";

const MAX_UNPAID_PER_HOUR = 5;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);

  try {
    // ---- who is calling? ----
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (!token) return json(req, { error: "Please log in first." }, 401);
    const db = adminClient();
    const { data: auth, error: authErr } = await db.auth.getUser(token);
    const user = auth?.user;
    if (authErr || !user?.email) return json(req, { error: "Please log in again." }, 401);

    // ---- what do they want? ----
    let body: { tier?: unknown; veteran?: unknown; acceptNoRefund?: unknown };
    try {
      body = await req.json();
    } catch {
      return json(req, { error: "Bad request." }, 400);
    }
    if (!isTier(body.tier)) return json(req, { error: "Please choose a package." }, 400);
    if (body.acceptNoRefund !== true)
      return json(req, { error: "Please confirm you understand all sales are final." }, 400);
    const veteran = body.veteran === true;

    // ---- simple abuse guard ----
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count } = await db
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("status", "pending_payment")
      .gte("created_at", since);
    if ((count ?? 0) >= MAX_UNPAID_PER_HOUR)
      return json(req, { error: "Too many unfinished checkouts. Please wait a bit and try again." }, 429);

    // ---- price, from the database ----
    const { data: pkg } = await db
      .from("packages")
      .select("tier, name, description, price_cents, active")
      .eq("tier", body.tier)
      .single();
    if (!pkg || !pkg.active) return json(req, { error: "That package isn't available." }, 400);
    const price = priceFor(pkg.price_cents, veteran);
    const now = new Date().toISOString();

    // ---- unpaid order, with the no-refund acknowledgment ----
    const { data: order, error: orderErr } = await db
      .from("orders")
      .insert({
        user_id: user.id,
        tier: pkg.tier,
        status: "pending_payment",
        list_price_cents: price.list,
        discount_cents: price.discount,
        amount_cents: price.amount,
        veteran_discount_applied: veteran,
        no_refund_ack_at: now,
      })
      .select("id")
      .single();
    if (orderErr || !order) throw new Error(`Could not create order: ${orderErr?.message}`);

    // Honor system: remember the client said they're a veteran / service member.
    if (veteran) {
      await db.from("profiles").update({ is_veteran: true, veteran_attested_at: now }).eq("id", user.id);
    }

    // ---- PayPal order ----
    try {
      const paypal = new PayPal(paypalConfig());
      const site = SITE_URL();
      const pp = await paypal.createOrder(
        {
          intent: "CAPTURE",
          purchase_units: [
            {
              reference_id: order.id,
              custom_id: order.id,
              description: `Jumpymouse LLC — ${pkg.name}`.slice(0, 127),
              soft_descriptor: "JUMPYMOUSE",
              amount: {
                currency_code: "USD",
                value: centsToValue(price.amount),
                breakdown: {
                  item_total: { currency_code: "USD", value: centsToValue(price.list) },
                  ...(price.discount ? { discount: { currency_code: "USD", value: centsToValue(price.discount) } } : {}),
                },
              },
              items: [
                {
                  name: pkg.name.slice(0, 127),
                  description: (veteran
                    ? "Includes 30-min consultation. 10% veteran discount applied. All sales are final."
                    : "Includes 30-min consultation. All sales are final.").slice(0, 127),
                  quantity: "1",
                  category: "DIGITAL_GOODS",
                  unit_amount: { currency_code: "USD", value: centsToValue(price.list) },
                },
              ],
            },
          ],
          payment_source: {
            paypal: {
              experience_context: {
                brand_name: "Jumpymouse LLC",
                shipping_preference: "NO_SHIPPING",
                user_action: "PAY_NOW",
                payment_method_preference: "IMMEDIATE_PAYMENT_REQUIRED",
                return_url: `${site}/checkout/success/?order=${order.id}`,
                cancel_url: `${site}/checkout/?tier=${pkg.tier}&canceled=1`,
              },
            },
          },
        },
        `jm-${order.id}`,
      );
      const approve = pp.links?.find((l) => l.rel === "payer-action" || l.rel === "approve")?.href;
      if (!approve) throw new Error("PayPal returned no approval link");

      await db.from("orders").update({ payment_order_id: pp.id, payment_provider: "paypal" }).eq("id", order.id);
      return json(req, { url: approve, orderId: order.id });
    } catch (e) {
      // Don't leave a dangling unpaid order if PayPal refused.
      await db.from("orders").update({ status: "cancelled" }).eq("id", order.id);
      throw e;
    }
  } catch (e) {
    console.error("create-checkout failed:", e);
    return json(req, { error: "Checkout couldn't start. Please try again in a moment." }, 500);
  }
});
