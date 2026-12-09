import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthCard } from "@/components/AuthCard";
import { LoginForm, SignupLink } from "./LoginForm";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <AuthCard title="Welcome back" subtitle="Log in to your private client space.">
      <Suspense>
        <LoginForm />
      </Suspense>
      <Suspense>
        <SignupLink />
      </Suspense>
    </AuthCard>
  );
}
