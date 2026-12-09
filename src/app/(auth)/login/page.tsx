import Link from "next/link";
import type { Metadata } from "next";
import { AuthCard } from "@/components/AuthCard";
import { GoogleButton } from "../GoogleButton";
import { LoginForm } from "./LoginForm";
import { safeNextPath } from "@/lib/safe-redirect";

export const metadata: Metadata = { title: "Log in" };

const ERRORS: Record<string, string> = {
  link: "That link is invalid or has expired. Please try again.",
  oauth: "Google sign-in didn't complete. Please try again.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = safeNextPath(sp.next);
  const err = typeof sp.error === "string" ? ERRORS[sp.error] : undefined;
  const verified = sp.verified === "1";

  return (
    <AuthCard title="Welcome back" subtitle="Log in to your private client space.">
      {err && (
        <p role="alert" className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-danger">
          {err}
        </p>
      )}
      {verified && (
        <p role="status" className="mb-4 rounded-md bg-green-50 px-3 py-2 text-sm text-success">
          Email verified — please log in.
        </p>
      )}
      <GoogleButton next={next} />
      <LoginForm next={next} />
      <p className="mt-6 text-center text-sm text-muted">
        New here?{" "}
        <Link href="/signup" className="font-medium text-navy-700 hover:underline">
          Create an account
        </Link>
      </p>
    </AuthCard>
  );
}
