// Pricing rules — the single source of truth for what a client is charged.
// The browser never sends a price; the server looks it up and applies these.

export const TIERS = ["resume", "linkedin", "bundle"] as const;
export type Tier = (typeof TIERS)[number];

export const VETERAN_DISCOUNT_PERCENT = 10;
/** Stripe coupon id used for the veteran / transitioning service member discount. */
export const VETERAN_COUPON_ID = "JUMPYMOUSE_VETERAN_10";

export const isTier = (v: unknown): v is Tier => typeof v === "string" && (TIERS as readonly string[]).includes(v);

export function priceFor(listCents: number, veteran: boolean) {
  if (!Number.isInteger(listCents) || listCents <= 0) throw new Error("Invalid list price");
  const discount = veteran ? Math.round((listCents * VETERAN_DISCOUNT_PERCENT) / 100) : 0;
  return { list: listCents, discount, amount: listCents - discount };
}

/**
 * What Stripe actually charged decides the recorded amount. Returns the
 * discount to record, or null if the charge makes no sense for this order.
 */
export function reconcilePaid(listCents: number, amountTotal: number | null | undefined) {
  if (typeof amountTotal !== "number" || !Number.isInteger(amountTotal)) return null;
  if (amountTotal <= 0 || amountTotal > listCents) return null;
  return { amount: amountTotal, discount: listCents - amountTotal };
}
