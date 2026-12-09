"use client";
import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase, supabaseConfigured } from "@/lib/supabase/client";
import { safeNextPath } from "@/lib/safe-redirect";

/**
 * Landing page for email links (verify email, reset password) and Google
 * sign-in. The Supabase client finishes the sign-in from the ?code= in the
 * address automatically; then we send the user on to their page.
 */
export function CallbackHandler() {
  const router = useRouter();
  const sp = useSearchParams();

  useEffect(() => {
    if (!supabaseConfigured) return;
    const next = safeNextPath(sp.get("next"));
    if (sp.get("error") || sp.get("error_description")) {
      router.replace("/login/?error=link");
      return;
    }
    supabase()
      .auth.getSession()
      .then(({ data }) => router.replace(data.session ? next : "/login/?error=link"));
  }, [router, sp]);

  return (
    <p role="status" className="py-16 text-center text-muted">
      Signing you in…
    </p>
  );
}
