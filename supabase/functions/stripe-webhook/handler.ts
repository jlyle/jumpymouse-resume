// Pure event handling, separated from the HTTP layer so it can be tested.
import { reconcilePaid } from "../_shared/pricing.ts";

export type OrderRow = {
  id: string;
  status: string;
  list_price_cents: number;
  stripe_checkout_session_id: string | null;
};

/** The few database operations the webhook needs. */
export interface OrdersDb {
  getOrder(id: string): Promise<OrderRow | null>;
  markPaid(
    id: string,
    v: { paid_at: string; stripe_payment_intent_id: string | null; amount_cents: number; discount_cents: number; stripe_checkout_session_id: string },
  ): Promise<void>;
  cancelUnpaid(id: string): Promise<void>;
}

type Session = {
  id: string;
  payment_status?: string;
  amount_total?: number | null;
  client_reference_id?: string | null;
  metadata?: Record<string, string> | null;
  payment_intent?: string | { id: string } | null;
};

export type Result = { action: string; orderId?: string };

export async function handleEvent(event: { type: string; data: { object: unknown } }, db: OrdersDb): Promise<Result> {
  const session = event.data.object as Session;
  const orderId = session.metadata?.order_id ?? session.client_reference_id ?? null;

  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      if (session.payment_status !== "paid") return { action: "ignored-not-paid", orderId: orderId ?? undefined };
      if (!orderId) return { action: "ignored-no-order" };
      const order = await db.getOrder(orderId);
      if (!order) return { action: "ignored-unknown-order", orderId };
      if (order.status !== "pending_payment") return { action: "already-processed", orderId }; // Stripe retries are safe
      if (order.stripe_checkout_session_id && order.stripe_checkout_session_id !== session.id)
        return { action: "ignored-session-mismatch", orderId };

      const money = reconcilePaid(order.list_price_cents, session.amount_total);
      if (!money) throw new Error(`Unexpected amount ${session.amount_total} for order ${orderId}`);

      const pi = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id ?? null;
      await db.markPaid(orderId, {
        paid_at: new Date().toISOString(),
        stripe_payment_intent_id: pi,
        amount_cents: money.amount,
        discount_cents: money.discount,
        stripe_checkout_session_id: session.id,
      });
      return { action: "marked-paid", orderId };
    }
    case "checkout.session.expired":
    case "checkout.session.async_payment_failed": {
      if (!orderId) return { action: "ignored-no-order" };
      await db.cancelUnpaid(orderId);
      return { action: "cancelled-unpaid", orderId };
    }
    default:
      return { action: "ignored-event" };
  }
}
