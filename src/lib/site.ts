export const SITE = {
  business: "Jumpymouse LLC",
  owner: "James Lyle",
  tagline: "Military-to-civilian resumes and LinkedIn profiles, from a fellow veteran.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  googleAuthEnabled: process.env.NEXT_PUBLIC_ENABLE_GOOGLE_AUTH === "true",
} as const;

export const STATUS_LABELS: Record<string, string> = {
  pending_payment: "Awaiting Payment",
  awaiting_upload: "Awaiting Upload",
  consultation_scheduled: "Consultation Scheduled",
  in_progress: "In Progress",
  ready_for_review: "Ready for Review",
  complete: "Complete",
  cancelled: "Cancelled",
};
