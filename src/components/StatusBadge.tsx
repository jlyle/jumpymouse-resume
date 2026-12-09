import { STATUS_LABELS } from "@/lib/site";

// Outlined pills, like the badges on the Perfect Roll site.
const COLORS: Record<string, string> = {
  pending_payment: "text-muted border-line",
  awaiting_upload: "text-warn border-warn/70",
  consultation_scheduled: "text-info border-info/70",
  in_progress: "text-info border-info/70",
  ready_for_review: "text-good border-good/70",
  complete: "text-good border-good/70",
  cancelled: "text-bad border-bad/70",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${COLORS[status] ?? "text-muted border-line"}`}
    >
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}
