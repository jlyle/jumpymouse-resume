// POST /functions/v1/paypal-webhook   (called by PayPal, not by browsers)
// Every event is first checked with PayPal's verify-webhook-signature API.
// Deploy with --no-verify-jwt: PayPal has no Supabase login.

import { PayPal, paypalConfig } from "../_shared/paypal.ts";
import { ordersDb } from "../_shared/orders-db.ts";
import { handlePayPalEvent } from "./handler.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const webhookId = Deno.env.get("PAYPAL_WEBHOOK_ID");
  if (!webhookId) return new Response("Not configured", { status: 503 });

  let event;
  try {
    event = JSON.parse(await req.text());
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }

  const paypal = new PayPal(paypalConfig());
  try {
    if (!(await paypal.verifyWebhook(req.headers, event, webhookId))) {
      console.warn("Rejected unverified PayPal webhook", event?.id);
      return new Response("Bad signature", { status: 400 });
    }
  } catch (e) {
    console.error("PayPal verification call failed", e);
    return new Response("Verification unavailable", { status: 500 }); // PayPal retries
  }

  try {
    const result = await handlePayPalEvent(event, { ...ordersDb(), capture: (id) => paypal.captureOrder(id) });
    console.log(event.event_type, event.id, result);
    return Response.json({ received: true, ...result });
  } catch (e) {
    console.error("PayPal webhook processing failed", e);
    return new Response("Processing failed", { status: 500 }); // PayPal retries
  }
});
