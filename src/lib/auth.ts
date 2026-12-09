import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Returns the signed-in user's profile, or sends them to /login. */
export async function requireUser(nextPath = "/dashboard") {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  if (!profile) redirect("/login?error=link");
  return { supabase, user, profile };
}

/** Like requireUser, but also requires profiles.is_admin = true. */
export async function requireAdmin() {
  const ctx = await requireUser("/admin");
  if (!ctx.profile.is_admin) redirect("/dashboard");
  return ctx;
}
