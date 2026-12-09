"use client";
import { useActionState } from "react";
import { updatePassword, MIN_PASSWORD } from "@/lib/auth-actions";
import { useActionRedirect } from "@/lib/use-action-redirect";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import { RequireAuth } from "@/components/RequireAuth";

export function ResetForm() {
  const [state, action] = useActionState(updatePassword, undefined);
  useActionRedirect(state);
  // The emailed link signs the user in (via /auth/callback/) before landing here.
  return (
    <RequireAuth>
      {() => (
        <form action={action} className="space-y-4">
          <FormMessage state={state} />
          <Field
            label="New password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={MIN_PASSWORD}
            hint={`At least ${MIN_PASSWORD} characters.`}
          />
          <Field
            label="Confirm new password"
            name="confirm_password"
            type="password"
            autoComplete="new-password"
            required
            minLength={MIN_PASSWORD}
          />
          <SubmitButton pendingText="Saving…">Save new password</SubmitButton>
        </form>
      )}
    </RequireAuth>
  );
}
