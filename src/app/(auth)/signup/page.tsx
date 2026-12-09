import Link from "next/link";
import type { Metadata } from "next";
import { AuthCard } from "@/components/AuthCard";
import { GoogleButton } from "../GoogleButton";
import { SignupForm } from "./SignupForm";

export const metadata: Metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <AuthCard
      title="Create your account"
      subtitle="Your own private space to upload documents and receive your finished resume and LinkedIn profile."
    >
      <GoogleButton />
      <SignupForm />
      <p className="mt-6 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-navy-700 hover:underline">
          Log in
        </Link>
      </p>
    </AuthCard>
  );
}
