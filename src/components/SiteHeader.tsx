import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { SITE } from "@/lib/site";

export async function SiteHeader() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let isAdmin = false;
  if (user) {
    const { data } = await supabase.from("profiles").select("is_admin").eq("id", user.id).single();
    isAdmin = !!data?.is_admin;
  }

  return (
    <header className="bg-navy-900 text-cream">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          Jumpymouse <span className="text-gold-500">LLC</span>
        </Link>
        <nav aria-label="Main" className="flex items-center gap-2 text-sm sm:gap-4">
          {user ? (
            <>
              {isAdmin && (
                <Link href="/admin" className="rounded px-2 py-1 hover:text-gold-500">
                  Admin
                </Link>
              )}
              <Link href="/dashboard" className="rounded px-2 py-1 hover:text-gold-500">
                My Dashboard
              </Link>
              <form action="/auth/signout" method="post">
                <button className="rounded border border-cream/30 px-3 py-1.5 hover:border-gold-500 hover:text-gold-500">
                  Sign out
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="rounded px-2 py-1 hover:text-gold-500">
                Log in
              </Link>
              <Link
                href="/signup"
                className="rounded bg-gold-500 px-3 py-1.5 font-medium text-navy-950 hover:bg-gold-100"
              >
                Get started
              </Link>
            </>
          )}
        </nav>
      </div>
      <p className="sr-only">{SITE.tagline}</p>
    </header>
  );
}
