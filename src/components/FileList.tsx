"use client";
import { useState } from "react";
import { downloadOrderFile, deleteOrderFile, humanSize, type OrderFile } from "@/lib/files";
import { shortDate } from "@/lib/format";

export function FileList({
  files,
  canRemove,
  onChanged,
  emptyText,
  showVersion = true,
}: {
  files: OrderFile[];
  showVersion?: boolean;
  canRemove: boolean;
  onChanged: () => void;
  emptyText: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!files.length) return <p className="text-sm text-muted">{emptyText}</p>;

  async function run(id: string, fn: () => Promise<{ error?: string }>) {
    setError(null);
    setBusyId(id);
    const r = await fn();
    setBusyId(null);
    if (r.error) setError(r.error);
    else onChanged();
  }

  return (
    <>
      {error && (
        <p role="alert" className="mb-2 rounded-md bg-red-50 px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}
      <ul className="divide-y divide-line rounded-lg border border-line">
        {files.map((f) => (
          <li key={f.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium" title={f.original_filename}>
                {f.original_filename}
              </p>
              <p className="text-xs text-muted">
                {showVersion && `Version ${f.version} · `}
                {humanSize(f.size_bytes)} · {shortDate(f.created_at)}
              </p>
            </div>
            <div className="flex gap-2 text-sm">
              <button
                onClick={() => run(f.id, () => downloadOrderFile(f))}
                disabled={busyId === f.id}
                className="rounded border border-line px-2.5 py-1 hover:bg-cream disabled:opacity-50"
              >
                Download
              </button>
              {canRemove && (
                <button
                  onClick={() => {
                    if (confirm(`Remove "${f.original_filename}"?`)) run(f.id, () => deleteOrderFile(f));
                  }}
                  disabled={busyId === f.id}
                  className="rounded border border-line px-2.5 py-1 text-danger hover:bg-red-50 disabled:opacity-50"
                >
                  Remove
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
