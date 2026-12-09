// Email wording. Pure functions so they can be tested without sending anything.
// Emails never include message text or document contents — only a link to log in.
import { easternTime, escapeHtml, STATUS_LABELS, TIER_NAMES, usd } from "../_shared/format.ts";

export type Kind = "order_confirmed" | "admin_new_order" | "status_changed" | "message_to_client" | "message_to_admin";

export type EmailContext = {
  kind: Kind;
  siteUrl: string;
  orderId: string;
  recipientName: string | null;
  clientName: string;
  clientEmail: string;
  tier: string;
  amountCents: number;
  discountCents: number;
  veteran: boolean;
  status: string; // current status, or the "to" status for status_changed
  fromStatus?: string | null; // previous status, for status_changed
  consultationAt: string | null;
  consultationType: string | null;
};

export type Email = { subject: string; text: string; html: string };

const firstName = (n: string | null) => (n?.trim().split(/\s+/)[0]) || "there";

export function buildEmail(c: EmailContext): Email {
  const tier = TIER_NAMES[c.tier] ?? c.tier;
  const orderUrl = `${c.siteUrl}/order/?id=${c.orderId}`;
  const hi = `Hi ${firstName(c.recipientName)},`;
  const needsLinkedIn = c.tier === "linkedin" || c.tier === "bundle";

  switch (c.kind) {
    case "order_confirmed": {
      const lines = [
        `Thank you for your order — payment received.`,
        ``,
        `Package: ${tier}`,
        c.veteran ? `Veteran / service member discount: −${usd(c.discountCents)}` : null,
        `Total paid: ${usd(c.amountCents)}`,
        ``,
        `Next steps:`,
        `1. Upload your current resume${needsLinkedIn ? " and add your LinkedIn profile URL" : ""}.`,
        `2. Schedule your 30-minute phone or video consultation.`,
        ``,
        `All sales are final and non-refundable.`,
      ].filter((l): l is string => l !== null);
      return email(`Order confirmed — ${tier}`, hi, lines, "Open my order", orderUrl);
    }
    case "admin_new_order":
      return email(
        `New order: ${c.clientName} — ${tier} (${usd(c.amountCents)})`,
        "James,",
        [
          `${c.clientName} (${c.clientEmail}) just paid for ${tier}.`,
          `Amount: ${usd(c.amountCents)}${c.veteran ? ` (veteran discount −${usd(c.discountCents)})` : ""}`,
        ],
        "Open the order",
        orderUrl,
      );
    case "status_changed": {
      const [subject, body] = statusWording(c, tier);
      return email(subject, hi, body, "Open my order", orderUrl);
    }
    case "message_to_client":
      return email(
        "New message from James",
        hi,
        [`James sent you a message about your ${tier} order.`, `Log in to read and reply.`],
        "Read the message",
        `${orderUrl}#messages-h`,
      );
    case "message_to_admin":
      return email(
        `New message from ${c.clientName}`,
        "James,",
        [`${c.clientName} sent a message about their ${tier} order.`],
        "Read the message",
        `${orderUrl}#messages-h`,
      );
  }
}

function statusWording(c: EmailContext, tier: string): [string, string[]] {
  switch (c.status) {
    case "consultation_scheduled": {
      const when = c.consultationAt ? easternTime(c.consultationAt) : null;
      const how = c.consultationType === "phone" ? "phone call" : c.consultationType === "video" ? "video call" : "call";
      return [
        "Your consultation is scheduled",
        [
          when ? `Your 30-minute ${how} with James is set for ${when}.` : `Your 30-minute consultation with James is scheduled.`,
          `Your calendar invitation has the details and a link to reschedule if you need to.`,
        ],
      ];
    }
    case "in_progress":
      return ["James is working on your documents", [`Good news — work on your ${tier} has started.`, `You'll get another email when your files are ready to review.`]];
    case "ready_for_review":
      return [
        "Your finished files are ready",
        [`Your ${tier} files are ready to review.`, `Download them, and send James a message with any changes you'd like.`],
      ];
    case "complete":
      return [
        "Your order is complete",
        [`Your ${tier} order is complete. Your finished files stay available in your account.`, `Thank you for your service, and best of luck in your next mission.`],
      ];
    case "cancelled":
      return ["Your order was cancelled", [`Your ${tier} order was cancelled. Reply to this email or message James with any questions.`]];
    case "awaiting_upload":
      if (c.fromStatus === "consultation_scheduled")
        return [
          "Your consultation was cancelled",
          [`Your consultation for your ${tier} order was cancelled.`, `Please pick a new time from your order page.`],
        ];
      return ["Action needed: your documents", [`James is waiting on your documents for your ${tier} order. Please upload them when you can.`]];
    default:
      return [`Order update: ${STATUS_LABELS[c.status] ?? c.status}`, [`Your ${tier} order is now: ${STATUS_LABELS[c.status] ?? c.status}.`]];
  }
}

function email(subject: string, greeting: string, lines: string[], cta: string, url: string): Email {
  const text = [greeting, "", ...lines, "", `${cta}: ${url}`, "", "— James Lyle, Jumpymouse LLC", "Proud veteran-owned business"].join("\n");
  const paras = lines
    .join("\n")
    .split(/\n{2,}/)
    .map((block) => `<p style="margin:0 0 14px">${escapeHtml(block).replace(/\n/g, "<br>")}</p>`)
    .join("");
  // Same look as the website: near-black header with the gold "Jumpymouse" wordmark,
  // gold button. The body stays light so it reads well in every email app.
  const html = `<!doctype html><html><body style="margin:0;background:#0f0d0b;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1e1a14">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#faf7f0;border:1px solid #3a322a;border-radius:10px">
<tr><td style="background:#1a1714;padding:16px 24px;border-radius:10px 10px 0 0;border-bottom:1px solid #3a322a;font-family:Cinzel,Georgia,'Times New Roman',serif;font-size:22px;font-weight:700;letter-spacing:.03em;color:#c8a252">Jumpymouse</td></tr>
<tr><td style="padding:24px;font-size:15px;line-height:1.55">
<p style="margin:0 0 14px">${escapeHtml(greeting)}</p>${paras}
<p style="margin:22px 0"><a href="${escapeHtml(url)}" style="background:#c8a252;color:#1a1408;text-decoration:none;padding:12px 20px;border-radius:8px;display:inline-block;font-weight:700">${escapeHtml(cta)}</a></p>
<p style="margin:0;color:#5c5346;font-size:13px">— James Lyle, Jumpymouse LLC<br>Proud veteran-owned business</p>
</td></tr></table></td></tr></table></body></html>`;
  return { subject, text, html };
}
