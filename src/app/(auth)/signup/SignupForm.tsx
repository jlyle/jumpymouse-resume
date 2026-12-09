"use client";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { safeNextPath } from "@/lib/safe-redirect";
import { signUp, MIN_PASSWORD } from "@/lib/auth-actions";
import { useActionRedirect } from "@/lib/use-action-redirect";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { GoogleButton } from "@/components/GoogleButton";
import { RedirectIfSignedIn } from "@/components/RedirectIfSignedIn";
import { NotConfigured } from "@/components/RequireAuth";
import { supabaseConfigured } from "@/lib/supabase/client";

export function SignupForm() {
  const next = safeNextPath(useSearchParams().get("next"));
  const [state, action] = useActionState(signUp, undefined);
  useActionRedirect(state);
  if (!supabaseConfigured) return <NotConfigured />;
  if (state?.success) return <FormMessage state={state} />;
  return (
    <>
      <RedirectIfSignedIn to={next} />
      <GoogleButton next={next} />
      <form action={action} className="space-y-4">
        <input type="hidden" name="next" value={next} />
        <FormMessage state={state} />
        <Field label="Full name" name="full_name" autoComplete="name" required defaultValue={state?.fields?.full_name} />
        <Field label="Email" name="email" type="email" autoComplete="email" required defaultValue={state?.fields?.email} />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD}
          hint={`At least ${MIN_PASSWORD} characters.`}
        />
        <Field
          label="Confirm password"
          name="confirm_password"
          type="password"
          autoComplete="new-password"
          required
          minLength={MIN_PASSWORD}
        />
        <SubmitButton pendingText="Creating account…">Create account</SubmitButton>
      </form>
    </>
  );
}
