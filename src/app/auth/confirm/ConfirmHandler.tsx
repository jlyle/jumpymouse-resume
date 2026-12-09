"use client";
import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { EmailOtpType } from "@supabase/supabase-js";
import { supabase, supabaseConfigured } from "@/lib/supabase/client";
import { safeNextPath } from "@/lib/safe-redirect";

const ALLOWED: EmailOtpType[] = ["signup", "email", "recovery", "email_change", "invite", "magiclink"];

/**
 * Landing page for email links that carry a token hash. Unlike /auth/callback/,
 * these work even when the link is opened on a different device or browser.
 * See README → "Email templates".
 */
export function ConfirmHandler() {
  const router = useRouter();
  const sp = useSearchParams();

  useEffect(() => {
    if (!supabaseConfigured) return;
    const tokenHash = sp.get("token_hash");
    const type = sp.get("type") as EmailOtpType | null;
    const next = safeNextPath(sp.get("next"), type === "recovery" ? "/reset-password/" : "/dashboard/");
    if (!tokenHash || !type || !ALLOWED.includes(type)) {
      router.replace("/login/?error=link");
      return;
    }
    supabase()
      .auth.verifyOtp({ type, token_hash: tokenHash })
      .then(({ error }) => router.replace(error ? "/login/?error=link" : next));
  }, [router, sp]);

  return (
    <p role="status" className="py-16 text-center text-muted">
      Confirming…
    </p>
  );
}
