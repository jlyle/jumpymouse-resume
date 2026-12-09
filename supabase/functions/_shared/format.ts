export const TIER_NAMES: Record<string, string> = {
  resume: "Create/Update Resume",
  linkedin: "Create/Update LinkedIn Profile",
  bundle: "Resume + LinkedIn Bundle",
};

export const STATUS_LABELS: Record<string, string> = {
  pending_payment: "Awaiting Payment",
  awaiting_upload: "Awaiting Upload",
  consultation_scheduled: "Consultation Scheduled",
  in_progress: "In Progress",
  ready_for_review: "Ready for Review",
  complete: "Complete",
  cancelled: "Cancelled",
};

export const usd = (cents: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);

/** e.g. "Tuesday, December 15 at 2:30 PM ET" — James is in Florida. */
export const easternTime = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    timeZone: "America/New_York",
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).replace(/, (\d{1,2}:\d{2})/, " at $1") + " ET";

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
