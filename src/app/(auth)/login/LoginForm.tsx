"use client";
import Link from "next/link";
import { useActionState } from "react";
import { signIn } from "../actions";
import { Field, FormMessage, SubmitButton } from "@/components/form";

export function LoginForm({ next }: { next: string }) {
  const [state, action] = useActionState(signIn, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <FormMessage state={state} />
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <Field label="Password" name="password" type="password" autoComplete="current-password" required />
      <div className="text-right text-sm">
        <Link href="/forgot-password" className="text-navy-700 underline-offset-2 hover:underline">
          Forgot password?
        </Link>
      </div>
      <SubmitButton pendingText="Signing in…">Log in</SubmitButton>
    </form>
  );
}
