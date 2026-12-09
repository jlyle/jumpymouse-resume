import { STATUS_LABELS } from "@/lib/site";

const COLORS: Record<string, string> = {
  pending_payment: "bg-slate-100 text-slate-700",
  awaiting_upload: "bg-gold-100 text-gold-600",
  consultation_scheduled: "bg-navy-100 text-navy-800",
  in_progress: "bg-navy-100 text-navy-800",
  ready_for_review: "bg-green-50 text-success",
  complete: "bg-green-50 text-success",
  cancelled: "bg-red-50 text-danger",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${COLORS[status] ?? ""}`}>
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}
