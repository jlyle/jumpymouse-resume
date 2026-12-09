// What to do with each (already verified) PayPal webhook event. Pure, for testing.
import type { PayPalCapture, PayPalOrder } from "../_shared/paypal.ts";
import { captureOf, settle, type SettleDb } from "../_shared/settle.ts";

export type WebhookDeps = SettleDb & { capture(paypalOrderId: string): Promise<PayPalOrder> };

type Event = { event_type?: string; resource?: Record<string, unknown> };

export async function handlePayPalEvent(ev: Event, deps: WebhookDeps): Promise<{ action: string; orderId?: string }> {
  switch (ev.event_type) {
    // The client approved but may have closed the tab before returning: capture here.
    case "CHECKOUT.ORDER.APPROVED": {
      const o = ev.resource as PayPalOrder;
      const ours = o?.purchase_units?.[0]?.custom_id ?? null;
      if (!ours) return { action: "ignored-no-order" };
      const existing = await deps.getOrder(ours);
      if (!existing) return { action: "unknown-order" };
      if (existing.status !== "pending_payment") return { action: "already-paid", orderId: ours };
      const captured = await deps.capture(o.id);
      const { capture } = captureOf(captured);
      return { action: await settle(deps, { ourOrderId: ours, paypalOrderId: o.id, capture }), orderId: ours };
    }
    // The money arrived (also covers delayed payments that clear later).
    case "PAYMENT.CAPTURE.COMPLETED": {
      const c = ev.resource as PayPalCapture & { supplementary_data?: { related_ids?: { order_id?: string } } };
      const ours = c?.custom_id ?? null;
      const paypalOrderId = c?.supplementary_data?.related_ids?.order_id ?? null;
      return { action: await settle(deps, { ourOrderId: ours, paypalOrderId, capture: c }), orderId: ours ?? undefined };
    }
    // Reversals and refunds aren't automated (all sales are final) — logged for James to review in PayPal.
    case "PAYMENT.CAPTURE.DENIED":
    case "PAYMENT.CAPTURE.REVERSED":
    case "PAYMENT.CAPTURE.REFUNDED":
      return { action: "logged-for-review", orderId: (ev.resource?.custom_id as string) ?? undefined };
    default:
      return { action: "ignored-event" };
  }
}
