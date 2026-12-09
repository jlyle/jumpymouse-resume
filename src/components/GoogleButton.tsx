"use client";
import { signInWithGoogle } from "@/lib/auth-actions";
import { SITE } from "@/lib/site";

export function GoogleButton({ next = "/dashboard/" }: { next?: string }) {
  if (!SITE.googleAuthEnabled) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => signInWithGoogle(next)}
        className="w-full rounded-md border border-line bg-panel px-4 py-2.5 font-medium text-text hover:bg-panel-2"
      >
        Continue with Google
      </button>
      <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-wide text-muted">
        <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
      </div>
    </>
  );
}
