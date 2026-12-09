// POST /functions/v1/send-notifications
// Sends queued emails (public.notifications) through Resend. Called by the
// database right after something happens, and every 10 minutes as a backstop.
// It needs no login: all it can do is send emails that are already queued.

import { adminClient } from "../_shared/supabase-admin.ts";
import { SITE_URL } from "../_shared/http.ts";
import { buildEmail, type Kind } from "./templates.ts";

type Note = { id: number; kind: Kind; order_id: string; recipient_id: string; payload: Record<string, string> };

Deno.serve(async () => {
  const apiKey = Deno.env.get("RESEND_API_KEY");
  if (!apiKey) return Response.json({ skipped: "RESEND_API_KEY not set — emails stay queued" });

  const db = adminClient();
  const { data: batch, error } = await db.rpc("claim_notifications", { p_limit: 25 });
  if (error) {
    console.error("claim failed", error);
    return new Response("claim failed", { status: 500 });
  }
  const notes = (batch ?? []) as Note[];
  if (!notes.length) return Response.json({ sent: 0 });

  const from = Deno.env.get("EMAIL_FROM") ?? "Jumpymouse LLC <onboarding@resend.dev>";
  const { data: admins } = await db.from("profiles").select("email").eq("is_admin", true);
  const replyTo = Deno.env.get("EMAIL_REPLY_TO") ?? admins?.[0]?.email;

  let sent = 0;
  for (const n of notes) {
    try {
      const { data: order } = await db
        .from("orders")
        .select("id, user_id, tier, status, amount_cents, discount_cents, veteran_discount_applied, consultation_at, consultation_type")
        .eq("id", n.order_id)
        .single();
      const { data: people } = await db
        .from("profiles")
        .select("id, email, full_name")
        .in("id", [n.recipient_id, order!.user_id]);
      const recipient = people?.find((p) => p.id === n.recipient_id);
      const client = people?.find((p) => p.id === order!.user_id);
      if (!order || !recipient || !client) throw new Error("order or person not found");

      const msg = buildEmail({
        kind: n.kind,
        siteUrl: SITE_URL(),
        orderId: order.id,
        recipientName: recipient.full_name,
        clientName: client.full_name || client.email,
        clientEmail: client.email,
        tier: order.tier,
        amountCents: order.amount_cents,
        discountCents: order.discount_cents,
        veteran: order.veteran_discount_applied,
        status: n.kind === "status_changed" ? (n.payload?.to ?? order.status) : order.status,
        fromStatus: n.payload?.from ?? null,
        consultationAt: order.consultation_at,
        consultationType: order.consultation_type,
      });

      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from,
          to: [recipient.email],
          reply_to: n.kind.startsWith("admin") || n.kind === "message_to_admin" ? client.email : replyTo,
          subject: msg.subject,
          text: msg.text,
          html: msg.html,
        }),
      });
      if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 300)}`);

      await db.from("notifications").update({ sent_at: new Date().toISOString(), last_error: null }).eq("id", n.id);
      sent++;
    } catch (e) {
      console.error(`notification ${n.id} failed`, e);
      // Release the claim so it's retried (up to 5 attempts in total).
      await db.from("notifications").update({ claimed_at: null, last_error: String(e).slice(0, 500) }).eq("id", n.id);
    }
  }
  return Response.json({ sent, attempted: notes.length });
});
