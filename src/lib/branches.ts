import type { MilitaryBranch } from "./supabase/types";

export const BRANCH_LABELS: Record<MilitaryBranch, string> = {
  army: "Army",
  navy: "Navy",
  air_force: "Air Force",
  marine_corps: "Marine Corps",
  coast_guard: "Coast Guard",
  space_force: "Space Force",
  national_guard: "National Guard",
  reserve: "Reserve",
  other: "Other",
};
