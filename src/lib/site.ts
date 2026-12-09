export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const SITE = {
  business: "Jumpymouse LLC",
  owner: "James Lyle",
  tagline: "Military-to-civilian resumes and LinkedIn profiles, from a fellow veteran.",
  googleAuthEnabled: process.env.NEXT_PUBLIC_ENABLE_GOOGLE_AUTH === "true",
} as const;

/** Full URL of a page on this site, e.g. siteUrl("/auth/callback/"). Used in emailed links. */
export function siteUrl(path = "/") {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  const base = configured ?? `${window.location.origin}${BASE_PATH}`;
  return `${base}${path}`;
}

export const STATUS_LABELS: Record<string, string> = {
  pending_payment: "Awaiting Payment",
  awaiting_upload: "Awaiting Upload",
  consultation_scheduled: "Consultation Scheduled",
  in_progress: "In Progress",
  ready_for_review: "Ready for Review",
  complete: "Complete",
  cancelled: "Cancelled",
};
