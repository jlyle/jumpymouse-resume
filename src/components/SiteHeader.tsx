"use client";
import Link from "next/link";
import { useAuth } from "./AuthProvider";
import { supabase } from "@/lib/supabase/client";
import { BASE_PATH } from "@/lib/site";

export function SiteHeader() {
  const { user, profile } = useAuth();

  async function signOut() {
    await supabase().auth.signOut();
    // Full page load (not router.push) so no signed-in screen or cached data lingers.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`${BASE_PATH}/`);
  }

  return (
    <header className="bg-navy-900 text-cream">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-4 sm:px-6">
        <Link href="/" className="whitespace-nowrap text-lg font-semibold tracking-tight">
          Jumpymouse <span className="hidden text-gold-500 min-[420px]:inline">LLC</span>
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1 whitespace-nowrap text-sm sm:gap-4">
          {user ? (
            <>
              {profile?.is_admin && (
                <Link href="/admin/" className="rounded px-2 py-1 hover:text-gold-500">
                  Admin
                </Link>
              )}
              <Link href="/dashboard/" className="rounded px-2 py-1 hover:text-gold-500">
                <span className="sm:hidden">Dashboard</span>
                <span className="hidden sm:inline">My Dashboard</span>
              </Link>
              <button
                onClick={signOut}
                className="rounded border border-cream/30 px-2.5 py-1.5 hover:border-gold-500 hover:text-gold-500"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link href="/login/" className="rounded px-2 py-1 hover:text-gold-500">
                Log in
              </Link>
              <Link
                href="/signup/"
                className="rounded bg-gold-500 px-3 py-1.5 font-medium text-navy-950 hover:bg-gold-100"
              >
                Get started
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
