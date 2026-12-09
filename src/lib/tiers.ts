import type { ServiceTier } from "@/lib/supabase/types";

export const TIER_NAMES: Record<ServiceTier, string> = {
  resume: "Create/Update Resume",
  linkedin: "Create/Update LinkedIn Profile",
  bundle: "Resume + LinkedIn Bundle",
};

/** What each tier needs from the client before work can start (mirrors the packages table). */
export const TIER_NEEDS: Record<ServiceTier, { resume: boolean; linkedin: boolean }> = {
  resume: { resume: true, linkedin: false },
  linkedin: { resume: true, linkedin: true },
  bundle: { resume: true, linkedin: true },
};

/** Statuses during which a client may upload files and edit LinkedIn details. */
export const OPEN_FOR_INPUT = ["awaiting_upload", "consultation_scheduled", "in_progress"] as const;
export const isOpenForInput = (status: string) => (OPEN_FOR_INPUT as readonly string[]).includes(status);
