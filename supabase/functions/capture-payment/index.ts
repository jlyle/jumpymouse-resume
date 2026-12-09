// POST /functions/v1/capture-payment  { orderId }
// Header: Authorization: Bearer <the signed-in user's access token>
// Called by the "Payment received" page after PayPal sends the client back.
// Collects (captures) the approved PayPal payment and marks the order paid.
// Safe to call more than once.

import { adminClient } from "../_shared/supabase-admin.ts";
import { corsHeaders, json } from "../_shared/http.ts";
import { PayPal, PayPalError, paypalConfig } from "../_shared/paypal.ts";
import { captureOf, settle } from "../_shared/settle.ts";
import { ordersDb } from "../_shared/orders-db.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);

  try {
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    const admin = adminClient();
    const { data: auth } = await admin.auth.getUser(token);
    const user = auth?.user;
    if (!user) return json(req, { error: "Please log in again." }, 401);

    const { orderId } = await req.json().catch(() => ({}));
    const { data: order } = await admin
      .from("orders")
      .select("id, user_id, status, payment_order_id")
      .eq("id", String(orderId ?? ""))
      .maybeSingle();
    if (!order || order.user_id !== user.id) return json(req, { error: "Order not found." }, 404);
    if (order.status !== "pending_payment") return json(req, { status: "paid" });
    if (!order.payment_order_id) return json(req, { error: "This checkout wasn't started." }, 409);

    const paypal = new PayPal(paypalConfig());
    let pp;
    try {
      pp = await paypal.captureOrder(order.payment_order_id);
    } catch (e) {
      if (e instanceof PayPalError && e.hasIssue("ORDER_ALREADY_CAPTURED")) pp = await paypal.getOrder(order.payment_order_id);
      else if (e instanceof PayPalError && e.hasIssue("INSTRUMENT_DECLINED"))
        return json(req, { status: "declined", error: "PayPal declined that payment method. Please try again with another." });
      else if (e instanceof PayPalError && e.hasIssue("ORDER_NOT_APPROVED"))
        return json(req, { status: "not-approved" });
      else throw e;
    }

    const { ourOrderId, capture } = captureOf(pp);
    const result = await settle(ordersDb(), { ourOrderId: ourOrderId ?? order.id, paypalOrderId: pp.id, capture });
    console.log("capture-payment", order.id, result);
    if (result === "marked-paid" || result === "already-paid") return json(req, { status: "paid" });
    if (result === "not-completed") return json(req, { status: "pending" }); // e.g. eCheck still clearing
    return json(req, { error: "We couldn't confirm that payment. Please contact James." }, 409);
  } catch (e) {
    console.error("capture-payment failed", e);
    return json(req, { error: "We couldn't confirm your payment yet. Please refresh in a moment." }, 500);
  }
});
