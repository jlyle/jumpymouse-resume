"use client";
import { useId, useRef, useState } from "react";
import { ACCEPT } from "@/lib/files";

/** Big, thumb-friendly file button. Calls onFiles with the chosen files. */
export function FilePicker({
  label,
  multiple = false,
  disabled = false,
  onFiles,
}: {
  label: string;
  multiple?: boolean;
  disabled?: boolean;
  onFiles: (files: File[]) => Promise<void>;
}) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function handle(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setBusy(true);
    try {
      await onFiles(files);
    } finally {
      setBusy(false);
      if (ref.current) ref.current.value = "";
    }
  }

  const off = disabled || busy;
  return (
    <div>
      <input
        ref={ref}
        id={id}
        type="file"
        accept={ACCEPT}
        multiple={multiple}
        disabled={off}
        onChange={handle}
        className="peer sr-only"
      />
      <label
        htmlFor={id}
        aria-disabled={off}
        className={`flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-5 text-center font-medium transition peer-focus-visible:outline peer-focus-visible:outline-3 peer-focus-visible:outline-gold-500 ${
          off
            ? "cursor-not-allowed border-line text-muted"
            : "border-navy-700/40 text-navy-800 hover:border-navy-700 hover:bg-navy-100/40"
        }`}
      >
        {busy ? "Uploading…" : label}
      </label>
      <p className="mt-1 text-xs text-muted">PDF or Word (.docx), up to 10 MB{multiple ? " each" : ""}.</p>
    </div>
  );
}
