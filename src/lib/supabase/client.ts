"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** False until the Supabase URL and public anon key are set at build time. */
export const supabaseConfigured = !!url && !!anonKey;

let client: SupabaseClient<Database> | null = null;

/**
 * The one Supabase client for the whole site. It runs in the visitor's
 * browser with the public "anon" key, which is safe to publish: every query
 * is filtered by the database's row-level security rules.
 * NEVER put the service_role key in this site.
 */
export function supabase(): SupabaseClient<Database> {
  if (!supabaseConfigured) throw new Error("Supabase is not configured for this build.");
  if (!client) {
    client = createClient<Database>(url!, anonKey!, {
      auth: {
        flowType: "pkce",
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return client;
}
