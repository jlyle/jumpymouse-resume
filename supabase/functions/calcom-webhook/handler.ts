// Links Cal.com bookings to orders. Pure logic, separated for testing.

export type BookingPayload = {
  uid?: string;
  startTime?: string;
  location?: string | null;
  attendees?: { email?: string; name?: string; phoneNumber?: string }[];
  metadata?: Record<string, unknown> | null;
  responses?: Record<string, { value?: unknown } | unknown> | null;
};

export type OrderInfo = { id: string; status: string; ownerEmail: string };

export interface BookingDb {
  getOrder(id: string): Promise<OrderInfo | null>;
  setConsultation(orderId: string, v: { at: string; type: "phone" | "video"; bookingId: string }): Promise<void>;
  /** Moves the status only if the order is currently `from`. May fail if the client's inputs aren't complete yet. */
  moveStatus(orderId: string, from: string, to: string): Promise<boolean>;
  clearConsultation(bookingId: string): Promise<{ orderId: string; status: string } | null>;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OPEN = ["awaiting_upload", "consultation_scheduled", "in_progress"];

/** Phone if the meeting location looks like a phone call; otherwise a video call. */
export function consultationType(location: string | null | undefined): "phone" | "video" {
  const l = (location ?? "").trim().toLowerCase();
  if (!l) return "video";
  if (/phone|tel:|call me|attendee.?phone|^\+?[\d\s().-]{7,}$/.test(l)) return "phone";
  return "video";
}

export async function handleBooking(
  trigger: string,
  p: BookingPayload,
  db: BookingDb,
): Promise<{ action: string; orderId?: string }> {
  switch (trigger) {
    case "PING":
      return { action: "pong" };

    case "BOOKING_CREATED":
    case "BOOKING_RESCHEDULED": {
      const orderId = String(p.metadata?.orderId ?? "");
      if (!UUID_RE.test(orderId)) return { action: "ignored-no-order" };
      if (!p.uid || !p.startTime || Number.isNaN(Date.parse(p.startTime))) return { action: "ignored-bad-booking", orderId };

      const order = await db.getOrder(orderId);
      if (!order) return { action: "ignored-unknown-order", orderId };
      // The person booking must be the client who owns the order.
      const emails = (p.attendees ?? []).map((a) => (a.email ?? "").toLowerCase());
      if (!emails.includes(order.ownerEmail.toLowerCase())) return { action: "ignored-email-mismatch", orderId };
      if (!OPEN.includes(order.status)) return { action: "ignored-order-closed", orderId };

      await db.setConsultation(orderId, {
        at: new Date(p.startTime).toISOString(),
        type: consultationType(p.location),
        bookingId: p.uid,
      });
      // "Consultation Scheduled" — the database refuses this until the client's
      // required documents are in; the date is saved either way.
      const moved = order.status === "awaiting_upload" ? await db.moveStatus(orderId, "awaiting_upload", "consultation_scheduled") : false;
      return { action: moved ? "scheduled-and-status-updated" : "scheduled", orderId };
    }

    case "BOOKING_CANCELLED": {
      if (!p.uid) return { action: "ignored-no-booking" };
      const r = await db.clearConsultation(p.uid);
      if (!r) return { action: "ignored-unknown-booking" };
      if (r.status === "consultation_scheduled") await db.moveStatus(r.orderId, "consultation_scheduled", "awaiting_upload");
      return { action: "cancelled", orderId: r.orderId };
    }

    default:
      return { action: "ignored-event" };
  }
}

/** Cal.com signs the raw body with HMAC-SHA256 (hex) in the X-Cal-Signature-256 header. */
export async function validCalSignature(body: string, signature: string | null, secret: string): Promise<boolean> {
  if (!signature) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body)));
  const expected = [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  const got = signature.trim().toLowerCase().replace(/^sha256=/, "");
  if (got.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}
