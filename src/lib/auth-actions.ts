"use client";
import { supabase } from "@/lib/supabase/client";
import { siteUrl } from "@/lib/site";
import { safeNextPath } from "@/lib/safe-redirect";
import type { FormState } from "@/components/form";

export const MIN_PASSWORD = 10;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const str = (form: FormData, key: string) => {
  const v = form.get(key);
  return typeof v === "string" ? v.trim() : "";
};

/** Result of an action: a message to show, or a page to go to. */
export type ActionResult = FormState;

export async function signUp(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const fullName = str(form, "full_name");
  const email = str(form, "email").toLowerCase();
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm_password") ?? "");

  const fields = { full_name: fullName, email };
  if (!fullName) return { error: "Please enter your name.", fields };
  if (!EMAIL_RE.test(email)) return { error: "Please enter a valid email address.", fields };
  if (password.length < MIN_PASSWORD)
    return { error: `Password must be at least ${MIN_PASSWORD} characters.`, fields };
  if (password !== confirm) return { error: "Passwords do not match.", fields };

  const { data, error } = await supabase().auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName },
      emailRedirectTo: siteUrl(`/auth/callback/?next=${encodeURIComponent(safeNextPath(form.get("next")))}`),
    },
  });
  if (error) return { error: error.message, fields };
  if (data.session) return { goto: safeNextPath(form.get("next")) }; // email confirmation turned off
  return { success: "Check your email for a link to verify your account. You can close this tab." };
}

export async function signIn(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const email = str(form, "email").toLowerCase();
  const password = String(form.get("password") ?? "");
  const fields = { email };
  if (!email || !password) return { error: "Enter your email and password.", fields };

  const { data, error } = await supabase().auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === "email_not_confirmed")
      return { error: "Please verify your email first — check your inbox for the link.", fields };
    return { error: "Email or password is incorrect.", fields }; // don't reveal whether the email exists
  }
  const next = String(form.get("next") ?? "/dashboard/");
  // Send the admin to the admin dashboard unless they were heading somewhere specific.
  if (next === "/dashboard/" && data.user) {
    const { data: p } = await supabase().from("profiles").select("is_admin").eq("id", data.user.id).maybeSingle();
    if (p?.is_admin) return { goto: "/admin/" };
  }
  return { goto: next };
}

export async function signInWithGoogle(next: string) {
  await supabase().auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: siteUrl(`/auth/callback/?next=${encodeURIComponent(next)}`) },
  });
}

export async function requestPasswordReset(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const email = str(form, "email").toLowerCase();
  if (!EMAIL_RE.test(email)) return { error: "Please enter a valid email address.", fields: { email } };
  await supabase().auth.resetPasswordForEmail(email, {
    redirectTo: siteUrl("/auth/callback/?next=/reset-password/"),
  });
  return { success: "If an account exists for that email, a reset link is on its way." };
}

export async function updatePassword(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm_password") ?? "");
  if (password.length < MIN_PASSWORD) return { error: `Password must be at least ${MIN_PASSWORD} characters.` };
  if (password !== confirm) return { error: "Passwords do not match." };

  const { data } = await supabase().auth.getUser();
  if (!data.user) return { error: "Your reset link has expired. Please request a new one." };
  const { error } = await supabase().auth.updateUser({ password });
  if (error) return { error: error.message };
  return { goto: "/dashboard/?password=updated" };
}
