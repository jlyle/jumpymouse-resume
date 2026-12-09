// POST /functions/v1/contact  { name, email, message, website (honeypot), elapsedMs }
// Emails James a note from the public Contact page. James's address is never
// shown on the site; replies go straight back to the visitor.

import { adminClient } from "../_shared/supabase-admin.ts";
import { corsHeaders, json } from "../_shared/http.ts";
import { escapeHtml } from "../_shared/format.ts";
import { checkContact } from "./validate.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json(req, { error: "Bad request." }, 400);
  }
  const c = checkContact(body);
  if (!c.ok) return json(req, { error: c.error }, 400);
  if (c.spam) return json(req, { ok: true });

  const apiKey = Deno.env.get("RESEND_API_KEY");
  if (!apiKey) return json(req, { error: "The contact form isn't set up yet. Please try again later." }, 503);

  try {
    const { data: admins } = await adminClient().from("profiles").select("email").eq("is_admin", true);
    const to = (admins ?? []).map((a) => a.email).filter(Boolean);
    if (!to.length) throw new Error("No admin email on file");

    const { name, email, message } = c.data;
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: Deno.env.get("EMAIL_FROM") ?? "Jumpymouse LLC <onboarding@resend.dev>",
        to,
        reply_to: email,
        subject: `Website contact: ${name}`,
        text: `From: ${name} <${email}>\n\n${message}\n\n— Sent from the Jumpymouse contact page. Reply to answer.`,
        html: `<p><strong>From:</strong> ${escapeHtml(name)} &lt;${escapeHtml(email)}&gt;</p><p style="white-space:pre-wrap">${escapeHtml(message)}</p><p style="color:#5c5346;font-size:13px">Sent from the Jumpymouse contact page. Reply to answer.</p>`,
      }),
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return json(req, { ok: true });
  } catch (e) {
    console.error("contact failed", e);
    return json(req, { error: "Your message didn't send. Please try again in a moment." }, 500);
  }
});
