"use client";
import { useSearchParams } from "next/navigation";

export function DeletedNotice() {
  if (useSearchParams().get("account") !== "deleted") return null;
  return (
    <div className="mx-auto max-w-6xl px-4 pt-6">
      <p role="status" className="rounded-lg border border-good/50 bg-good/10 px-4 py-3 text-sm text-good">
        Your account and files have been deleted. Thank you for your service.
      </p>
    </div>
  );
}
