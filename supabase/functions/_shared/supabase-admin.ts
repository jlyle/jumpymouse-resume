import { createClient } from "npm:@supabase/supabase-js@2";

/**
 * Server-side Supabase client. Bypasses row-level security, so only use it
 * after checking who the caller is. Works with both the new secret keys
 * (SUPABASE_SECRET_KEYS) and the legacy service_role key.
 */
export function adminClient() {
  const url = Deno.env.get("SUPABASE_URL");
  let key: string | undefined;
  const keys = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (keys) {
    try {
      const parsed = JSON.parse(keys) as Record<string, string>;
      key = parsed["default"] ?? Object.values(parsed)[0];
    } catch {
      /* fall through to legacy key */
    }
  }
  key ??= Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("Supabase server credentials are not available");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
