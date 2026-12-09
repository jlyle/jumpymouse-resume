/**
 * Seed data: one admin (James) and two test clients.
 *   npm run seed
 * Uses the service-role key, so run it only against local/dev projects.
 * Safe to re-run: existing users are reused.
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "../src/lib/supabase/types";

config({ path: ".env.local" });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local");
if (!/127\.0\.0\.1|localhost/.test(url) && process.env.SEED_ALLOW_REMOTE !== "true") {
  throw new Error("Refusing to seed a non-local project. Set SEED_ALLOW_REMOTE=true if you really mean it.");
}

const db = createClient<Database>(url, key, { auth: { persistSession: false } });
const PASSWORD = process.env.SEED_PASSWORD ?? "ChangeMe-Seed-2026!";

async function ensureUser(email: string, fullName: string) {
  const { data: list } = await db.auth.admin.listUsers({ perPage: 1000 });
  const existing = list?.users.find((u) => u.email === email);
  if (existing) return existing.id;
  const { data, error } = await db.auth.admin.createUser({
    email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });
  if (error) throw error;
  return data.user.id;
}

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL ?? "james@jumpymouse.com";
  const jamesId = await ensureUser(adminEmail, "James Lyle");
  const alexId = await ensureUser("alex.veteran@example.com", "Alex Rivera");
  const blakeId = await ensureUser("blake.civilian@example.com", "Blake Chen");

  await db.from("profiles").update({ is_admin: true } as never).eq("id", jamesId);
  await db
    .from("profiles")
    .update({ is_veteran: true, veteran_attested_at: new Date().toISOString() } as never)
    .eq("id", alexId);

  await db.from("service_backgrounds").upsert({
    user_id: alexId,
    branch: "navy",
    rank_paygrade: "E-6",
    rating_mos_afsc: "IT1 — Information Systems Technician",
    years_of_service: 12,
    separation_date: "2027-03-31",
    clearance_level: "Secret",
    target_roles: "Systems Administrator, Linux Engineer",
    target_industries: "Defense contracting, Healthcare IT",
    preferred_location: "Tampa Bay, FL",
    willing_to_relocate: true,
  });

  const { count } = await db.from("orders").select("*", { count: "exact", head: true });
  if (!count) {
    const now = new Date().toISOString();
    const { error } = await db.from("orders").insert([
      {
        user_id: alexId, tier: "bundle", list_price_cents: 12500, discount_cents: 1250,
        amount_cents: 11250, veteran_discount_applied: true, no_refund_ack_at: now, paid_at: now,
      },
      {
        user_id: blakeId, tier: "resume", list_price_cents: 9900, discount_cents: 0,
        amount_cents: 9900, veteran_discount_applied: false, no_refund_ack_at: now, paid_at: now,
      },
    ]);
    if (error) throw error;
    await db.from("orders").update({ status: "awaiting_upload" }).not("paid_at", "is", null);
  }

  console.log("Seeded. All seed accounts use password:", PASSWORD);
  console.log(`  Admin:            ${adminEmail}`);
  console.log("  Veteran client:   alex.veteran@example.com");
  console.log("  Civilian client:  blake.civilian@example.com");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
