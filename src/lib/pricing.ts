// Display-only copy of the pricing rule. The server (supabase/functions/_shared/pricing.ts)
// decides what is actually charged; this just shows the same numbers on screen.
export const VETERAN_DISCOUNT_PERCENT = 10;
export const discounted = (cents: number, veteran: boolean) =>
  veteran ? cents - Math.round((cents * VETERAN_DISCOUNT_PERCENT) / 100) : cents;
