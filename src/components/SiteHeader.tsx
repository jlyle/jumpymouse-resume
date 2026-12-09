"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { useAuth } from "./AuthProvider";
import { supabase } from "@/lib/supabase/client";
import { BASE_PATH } from "@/lib/site";
import { PUBLIC_LINKS } from "@/lib/nav";

const ghost =
  "inline-flex min-h-10 items-center whitespace-nowrap rounded-lg border border-line bg-panel-2 px-3 font-semibold text-text hover:border-gold/60";
const primary =
  "inline-flex min-h-10 items-center whitespace-nowrap rounded-lg bg-gold px-3.5 font-semibold text-gold-ink hover:bg-gold-hover";

export function SiteHeader() {
  const { user, profile } = useAuth();
  const pathname = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);

  // Close the phone menu after navigating.
  useEffect(() => {
    if (menu.current) menu.current.open = false;
  }, [pathname]);

  async function signOut() {
    await supabase().auth.signOut();
    // Full page load (not router.push) so no signed-in screen or cached data lingers.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`${BASE_PATH}/`);
  }

  const isActive = (href: string) => pathname === href || pathname === href.replace(/\/$/, "");

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-bg/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-3 min-[360px]:gap-3 min-[360px]:px-4">
        <Link href="/" className="flex items-baseline gap-2.5">
          <span className="font-display text-[19px] font-bold tracking-wide text-gold min-[360px]:text-[22px]">Jumpymouse</span>
          <span className="hidden text-xs text-muted lg:inline">Resume &amp; LinkedIn · Veteran-owned</span>
        </Link>

        <nav aria-label="Site" className="hidden items-center gap-1 lg:flex">
          {PUBLIC_LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={isActive(l.href) ? "page" : undefined}
              className={`rounded-lg px-3 py-2 text-sm font-semibold ${
                isActive(l.href) ? "text-gold" : "text-muted hover:text-text"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2 text-sm">
          {user ? (
            <>
              {profile?.is_admin && (
                <Link href="/admin/" className={`${ghost} max-sm:hidden`}>
                  Admin
                </Link>
              )}
              <Link href={profile?.is_admin ? "/admin/" : "/dashboard/"} className={primary}>
                {profile?.is_admin ? <span className="sm:hidden">Admin</span> : null}
                <span className={profile?.is_admin ? "hidden sm:inline" : ""}>Dashboard</span>
              </Link>
            </>
          ) : (
            <>
              <Link href="/login/" className={`${ghost} max-sm:hidden`}>
                Log in
              </Link>
              <Link href="/signup/" className={primary}>
                Get started
              </Link>
            </>
          )}

          {/* Menu (all screen sizes): site pages + account actions */}
          <details ref={menu} className="relative">
            <summary
              aria-label="Menu"
              className={`${ghost} cursor-pointer list-none px-3 text-lg leading-none [&::-webkit-details-marker]:hidden`}
            >
              ⋯
            </summary>
            <div className="absolute right-0 top-12 grid min-w-52 gap-0.5 rounded-xl border border-line bg-panel p-1.5 shadow-[0_8px_24px_rgba(0,0,0,.5)]">
              <div className="grid gap-0.5 lg:hidden">
                {PUBLIC_LINKS.map((l) => (
                  <Link key={l.href} href={l.href} className="rounded-md px-3 py-2.5 hover:bg-panel-2">
                    {l.label}
                  </Link>
                ))}
                <hr className="my-1 border-line" />
              </div>
              {user ? (
                <>
                  <Link href="/dashboard/" className="rounded-md px-3 py-2.5 hover:bg-panel-2">
                    My Dashboard
                  </Link>
                  {profile?.is_admin && (
                    <Link href="/admin/" className="rounded-md px-3 py-2.5 hover:bg-panel-2">
                      Admin
                    </Link>
                  )}
                  <Link href="/profile/" className="rounded-md px-3 py-2.5 hover:bg-panel-2">
                    My profile
                  </Link>
                  <button onClick={signOut} className="rounded-md px-3 py-2.5 text-left hover:bg-panel-2">
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <Link href="/login/" className="rounded-md px-3 py-2.5 hover:bg-panel-2">
                    Log in
                  </Link>
                  <Link href="/signup/" className="rounded-md px-3 py-2.5 hover:bg-panel-2">
                    Create an account
                  </Link>
                </>
              )}
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
