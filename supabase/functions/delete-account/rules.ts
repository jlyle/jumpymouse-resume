// When may a client delete their own account? Pure, so it can be tested.
export const ACTIVE_STATUSES = ["awaiting_upload", "consultation_scheduled", "in_progress", "ready_for_review"];

export function deletionBlocked(opts: { isAdmin: boolean; orderStatuses: string[] }): string | null {
  if (opts.isAdmin) return "Admin accounts can't be deleted from the website.";
  if (opts.orderStatuses.some((s) => ACTIVE_STATUSES.includes(s)))
    return "You have an order in progress. Please message James to finish or cancel it first, then you can delete your account.";
  return null;
}
