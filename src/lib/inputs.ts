import { TIER_NEEDS } from "./tiers";
import type { ServiceTier } from "./supabase/types";

/** Which required inputs are still missing for an order (for badges and lists). */
export function missingInputs(
  o: { id: string; tier: ServiceTier; linkedin_url: string | null },
  ordersWithResume: Set<string>,
): string[] {
  const needs = TIER_NEEDS[o.tier];
  const missing: string[] = [];
  if (needs.resume && !ordersWithResume.has(o.id)) missing.push("resume");
  if (needs.linkedin && !o.linkedin_url) missing.push("LinkedIn URL");
  return missing;
}
