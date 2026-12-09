"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./AuthProvider";

/** On login/sign-up pages: send an already signed-in user on (the admin to /admin/). */
export function RedirectIfSignedIn({ to = "/dashboard/" }: { to?: string }) {
  const { loading, user, profile, profileError } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (loading || !user) return;
    if (!profile && !profileError) return; // wait for the profile to know if this is the admin
    router.replace(to === "/dashboard/" && profile?.is_admin ? "/admin/" : to);
  }, [loading, user, profile, profileError, router, to]);
  return null;
}
