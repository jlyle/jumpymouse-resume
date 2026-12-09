// Turning a PayPal payment into a paid Jumpymouse order. Pure, for testing.
import { valueToCents, type PayPalCapture, type PayPalOrder } from "./paypal.ts";

export type OurOrder = {
  id: string;
  status: string;
  list_price_cents: number;
  amount_cents: number; // what we asked PayPal to charge
  payment_order_id: string | null;
};

export interface SettleDb {
  getOrder(id: string): Promise<OurOrder | null>;
  markPaid(id: string, v: { paid_at: string; payment_capture_id: string }): Promise<void>;
}

export type SettleResult =
  | "marked-paid"
  | "already-paid"
  | "unknown-order"
  | "order-mismatch"
  | "not-completed"
  | "bad-amount";

/** The first capture in a PayPal order, and which of our orders it's for. */
export function captureOf(o: PayPalOrder): { ourOrderId: string | null; capture: PayPalCapture | null } {
  const pu = o.purchase_units?.[0];
  const capture = pu?.payments?.captures?.[0] ?? null;
  return { ourOrderId: pu?.custom_id ?? pu?.reference_id ?? capture?.custom_id ?? null, capture };
}

export async function settle(
  db: SettleDb,
  p: { ourOrderId: string | null; paypalOrderId: string | null; capture: PayPalCapture | null },
): Promise<SettleResult> {
  if (!p.ourOrderId) return "unknown-order";
  const order = await db.getOrder(p.ourOrderId);
  if (!order) return "unknown-order";
  if (order.status !== "pending_payment") return "already-paid"; // retries and duplicate events are safe
  if (p.paypalOrderId && order.payment_order_id && order.payment_order_id !== p.paypalOrderId) return "order-mismatch";
  if (!p.capture || p.capture.status !== "COMPLETED") return "not-completed";
  if (p.capture.amount?.currency_code !== "USD") return "bad-amount";

  // The charge must be exactly what the server asked for when it created the order.
  if (valueToCents(p.capture.amount?.value) !== order.amount_cents) return "bad-amount";

  await db.markPaid(order.id, { paid_at: new Date().toISOString(), payment_capture_id: p.capture.id });
  return "marked-paid";
}
