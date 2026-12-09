"use client";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";
import { supabaseConfigured } from "@/lib/supabase/client";
import type { Profile } from "@/lib/supabase/types";

/**
 * Shows its children only to signed-in users (and only to the admin when
 * `admin` is set). This is a convenience for the screen; the real protection
 * is in the database, which returns nothing a user isn't allowed to see.
 */
export function RequireAuth({
  admin = false,
  children,
}: {
  admin?: boolean;
  children: (profile: Profile) => React.ReactNode;
}) {
  const { loading, user, profile, profileError } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (loading) return;
    // Keep the query string (e.g. /checkout/?tier=bundle) so the visitor lands back where they were.
    if (!user) router.replace(`/login/?next=${encodeURIComponent(pathname + window.location.search)}`);
    else if (admin && profile && !profile.is_admin) router.replace("/dashboard/");
  }, [loading, user, profile, admin, router, pathname]);

  if (!supabaseConfigured) return <NotConfigured />;
  if (!loading && user && profileError) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <p role="alert" className="rounded-lg border border-bad bg-bad/10 p-4 text-bad">
          We couldn&apos;t load your account. Please try again in a moment. If it keeps happening,
          contact James and mention: <code className="break-all">{profileError}</code>
        </p>
      </div>
    );
  }
  if (loading || !user || !profile || (admin && !profile.is_admin)) {
    return (
      <p role="status" className="mx-auto max-w-5xl px-4 py-16 text-center text-muted">
        Loading…
      </p>
    );
  }
  return <>{children(profile)}</>;
}

export function NotConfigured() {
  return (
    <div className="mx-auto max-w-xl px-4 py-16">
      <p role="alert" className="rounded-lg border border-gold bg-gold/10 p-4 text-text">
        Accounts aren&apos;t switched on yet. The site owner needs to connect the Supabase project (see
        README → &quot;Connect Supabase&quot;).
      </p>
    </div>
  );
}
