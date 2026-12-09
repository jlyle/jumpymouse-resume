// POST /functions/v1/calcom-webhook   (called by Cal.com)
// When a client books, reschedules, or cancels their consultation, record it
// on their order. Deploy with --no-verify-jwt: Cal.com's signature is checked here.

import { adminClient } from "../_shared/supabase-admin.ts";
import { handleBooking, validCalSignature, type BookingDb } from "./handler.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const secret = Deno.env.get("CALCOM_WEBHOOK_SECRET");
  if (!secret) return new Response("Not configured", { status: 503 });

  const body = await req.text();
  if (!(await validCalSignature(body, req.headers.get("x-cal-signature-256"), secret)))
    return new Response("Bad signature", { status: 401 });

  let event: { triggerEvent?: string; payload?: unknown };
  try {
    event = JSON.parse(body);
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }

  try {
    const result = await handleBooking(event.triggerEvent ?? "", (event.payload ?? {}) as never, supabaseBookings());
    console.log(event.triggerEvent, result);
    return Response.json({ received: true, ...result });
  } catch (e) {
    console.error("calcom-webhook failed", e);
    return new Response("Processing failed", { status: 500 });
  }
});

function supabaseBookings(): BookingDb {
  const db = adminClient();
  return {
    async getOrder(id) {
      const { data } = await db.from("orders").select("id, status, user_id").eq("id", id).maybeSingle();
      if (!data) return null;
      const { data: p } = await db.from("profiles").select("email").eq("id", data.user_id).single();
      return { id: data.id, status: data.status, ownerEmail: p?.email ?? "" };
    },
    async setConsultation(orderId, v) {
      const { error } = await db
        .from("orders")
        .update({ consultation_at: v.at, consultation_type: v.type, consultation_booking_id: v.bookingId })
        .eq("id", orderId);
      if (error) throw error;
    },
    async moveStatus(orderId, from, to) {
      const { data, error } = await db.from("orders").update({ status: to }).eq("id", orderId).eq("status", from).select("id");
      if (error) {
        console.log(`status ${from} → ${to} not applied:`, error.message);
        return false;
      }
      return !!data?.length;
    },
    async clearConsultation(bookingId) {
      const { data } = await db
        .from("orders")
        .update({ consultation_at: null, consultation_type: null, consultation_booking_id: null })
        .eq("consultation_booking_id", bookingId)
        .select("id, status");
      return data?.[0] ? { orderId: data[0].id, status: data[0].status } : null;
    },
  };
}
