// POST /functions/v1/stripe-webhook   (called by Stripe, not by browsers)
// Verifies Stripe's signature, then marks orders paid (status → Awaiting Upload)
// or cancels checkouts that expired. Deploy with --no-verify-jwt: Stripe has no
// Supabase login; the Stripe signature is what proves the request is genuine.

import { adminClient } from "../_shared/supabase-admin.ts";
import { Stripe, stripeClient } from "../_shared/stripe.ts";
import { handleEvent, type OrdersDb } from "./handler.ts";

const cryptoProvider = Stripe.createSubtleCryptoProvider();

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
  const signature = req.headers.get("stripe-signature");
  if (!secret || !signature) return new Response("Missing signature", { status: 400 });

  const body = await req.text();
  let event;
  try {
    event = await stripeClient().webhooks.constructEventAsync(body, signature, secret, undefined, cryptoProvider);
  } catch (e) {
    console.warn("Bad Stripe signature:", (e as Error).message);
    return new Response("Bad signature", { status: 400 });
  }

  try {
    const result = await handleEvent(event, supabaseOrders());
    console.log(event.type, result);
    return Response.json({ received: true, ...result });
  } catch (e) {
    console.error("Webhook processing failed:", e);
    return new Response("Processing failed", { status: 500 }); // Stripe will retry
  }
});

function supabaseOrders(): OrdersDb {
  const db = adminClient();
  return {
    async getOrder(id) {
      const { data, error } = await db
        .from("orders")
        .select("id, status, list_price_cents, stripe_checkout_session_id")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    async markPaid(id, v) {
      const { error } = await db
        .from("orders")
        .update({ ...v, status: "awaiting_upload" })
        .eq("id", id)
        .eq("status", "pending_payment");
      if (error) throw error;
    },
    async cancelUnpaid(id) {
      const { error } = await db.from("orders").update({ status: "cancelled" }).eq("id", id).eq("status", "pending_payment");
      if (error) throw error;
    },
  };
}
