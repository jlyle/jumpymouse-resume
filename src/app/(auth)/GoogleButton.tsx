import { signInWithGoogle } from "./actions";
import { SITE } from "@/lib/site";

export function GoogleButton({ next }: { next?: string }) {
  if (!SITE.googleAuthEnabled) return null;
  return (
    <>
      <form action={signInWithGoogle}>
        <input type="hidden" name="next" value={next ?? "/dashboard"} />
        <button className="w-full rounded-md border border-line bg-paper px-4 py-2.5 font-medium text-ink hover:bg-cream">
          Continue with Google
        </button>
      </form>
      <div className="my-5 flex items-center gap-3 text-xs uppercase tracking-wide text-muted">
        <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
      </div>
    </>
  );
}
