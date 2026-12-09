"use client";
import Link from "next/link";
import { useAuth } from "./AuthProvider";
import { supabase } from "@/lib/supabase/client";
import { BASE_PATH } from "@/lib/site";

const ghost =
  "inline-flex min-h-10 items-center rounded-lg border border-line bg-panel-2 px-3 font-semibold text-text hover:border-gold/60";
const primary =
  "inline-flex min-h-10 items-center rounded-lg bg-gold px-3.5 font-semibold text-gold-ink hover:bg-gold-hover";

export function SiteHeader() {
  const { user, profile } = useAuth();

  async function signOut() {
    await supabase().auth.signOut();
    // Full page load (not router.push) so no signed-in screen or cached data lingers.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`${BASE_PATH}/`);
  }

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-bg/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <Link href="/" className="flex items-baseline gap-2.5">
          <span className="font-display text-[22px] font-bold tracking-wide text-gold">Jumpymouse</span>
          <span className="hidden text-xs text-muted min-[420px]:inline">Resume &amp; LinkedIn · Veteran-owned</span>
        </Link>
        <nav aria-label="Main" className="flex items-center gap-2 text-sm">
          {user ? (
            <>
              {profile?.is_admin && (
                <Link href="/admin/" className={ghost}>
                  Admin
                </Link>
              )}
              <Link href="/dashboard/" className={ghost}>
                <span className="sm:hidden">Dashboard</span>
                <span className="hidden sm:inline">My Dashboard</span>
              </Link>
              <button onClick={signOut} className={ghost}>
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link href="/login/" className={ghost}>
                Log in
              </Link>
              <Link href="/signup/" className={primary}>
                Get started
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
