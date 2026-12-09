"use client";
import Link from "next/link";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { signIn } from "@/lib/auth-actions";
import { useActionRedirect } from "@/lib/use-action-redirect";
import { safeNextPath } from "@/lib/safe-redirect";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { GoogleButton } from "@/components/GoogleButton";
import { RedirectIfSignedIn } from "@/components/RedirectIfSignedIn";
import { NotConfigured } from "@/components/RequireAuth";
import { supabaseConfigured } from "@/lib/supabase/client";

const ERRORS: Record<string, string> = {
  link: "That link is invalid or has expired. Please try again.",
};

export function LoginForm() {
  const sp = useSearchParams();
  const next = safeNextPath(sp.get("next"));
  const linkError = ERRORS[sp.get("error") ?? ""];
  const [state, action] = useActionState(signIn, undefined);
  useActionRedirect(state);

  if (!supabaseConfigured) return <NotConfigured />;

  return (
    <>
      <RedirectIfSignedIn to={next} />
      {linkError && (
        <p role="alert" className="mb-4 rounded-md bg-bad/10 px-3 py-2 text-sm text-bad">
          {linkError}
        </p>
      )}
      <GoogleButton next={next} />
      <form action={action} className="space-y-4">
        <input type="hidden" name="next" value={next} />
        <FormMessage state={state} />
        <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={state?.fields?.email} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required />
        <div className="text-right text-sm">
          <Link href="/forgot-password/" className="text-gold underline-offset-2 hover:underline">
            Forgot password?
          </Link>
        </div>
        <SubmitButton pendingText="Signing in…">Log in</SubmitButton>
      </form>
    </>
  );
}

/** "Create an account" — passes along where the visitor was heading. */
export function SignupLink() {
  const next = useSearchParams().get("next");
  const href = next ? `/signup/?next=${encodeURIComponent(safeNextPath(next))}` : "/signup/";
  return (
    <p className="mt-6 text-center text-sm text-muted">
      New here?{" "}
      <Link href={href} className="font-medium text-gold hover:underline">
        Create an account
      </Link>
    </p>
  );
}
