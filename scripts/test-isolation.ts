/**
 * Live privacy check against a running Supabase project (local or staging).
 * Signs in as each seeded client through the public API — exactly like a
 * browser would — and confirms they can't reach each other's data or files.
 *   npm run seed && npm run test:isolation
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

config({ path: ".env.local" });
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const PASSWORD = process.env.SEED_PASSWORD ?? "ChangeMe-Seed-2026!";

let failures = 0;
const pass = (m: string) => console.log(`PASS  ${m}`);
const fail = (m: string) => {
  failures++;
  console.log(`FAIL  ${m}`);
};
const check = (ok: boolean, m: string) => (ok ? pass(m) : fail(m));

async function signIn(email: string) {
  const c = createClient(url, anon, { auth: { persistSession: false } });
  const { data, error } = await c.auth.signInWithPassword({ email, password: PASSWORD });
  if (error) throw new Error(`Sign-in failed for ${email}: ${error.message}`);
  return { c, id: data.user.id };
}

async function main() {
  const alex = await signIn("alex.veteran@example.com");
  const blake = await signIn("blake.civilian@example.com");

  const { data: blakeOrders } = await blake.c.from("orders").select("id");
  const blakeOrderId = blakeOrders?.[0]?.id;
  check(!!blakeOrderId, "Blake can see his own order");

  const { data: aProfiles } = await alex.c.from("profiles").select("id");
  check(aProfiles?.length === 1 && aProfiles[0].id === alex.id, "Alex sees only his own profile");

  const { data: aSeesB } = await alex.c.from("orders").select("id").eq("user_id", blake.id);
  check((aSeesB ?? []).length === 0, "Alex cannot see Blake's orders");

  const { data: aBg } = await alex.c.from("service_backgrounds").select("user_id").eq("user_id", blake.id);
  check((aBg ?? []).length === 0, "Alex cannot see Blake's service background");

  const { error: adminErr } = await alex.c.from("profiles").update({ is_admin: true }).eq("id", alex.id);
  check(!!adminErr, "Alex cannot make himself admin");

  const { error: priceErr } = await alex.c.from("orders").update({ amount_cents: 1 }).eq("user_id", alex.id);
  check(!!priceErr, "Alex cannot change his order price");

  const { error: orderErr } = await alex.c.from("orders").insert({
    user_id: alex.id, tier: "bundle", list_price_cents: 12500, amount_cents: 0,
    discount_cents: 12500, no_refund_ack_at: new Date().toISOString(),
  });
  check(!!orderErr, "Alex cannot create a free order");

  const evil = new Blob(["%PDF-1.4 test"], { type: "application/pdf" });
  const { error: upErr } = await alex.c.storage
    .from("client-files")
    .upload(`${blake.id}/${blakeOrderId}/resume/evil.pdf`, evil);
  check(!!upErr, "Alex cannot upload into Blake's private folder");

  const { data: listB } = await alex.c.storage.from("client-files").list(blake.id);
  check((listB ?? []).length === 0, "Alex cannot list Blake's files");

  const { error: signErr } = await alex.c.storage
    .from("client-files")
    .createSignedUrl(`${blake.id}/${blakeOrderId}/resume/anything.pdf`, 60);
  check(!!signErr, "Alex cannot create a download link for Blake's files");

  const pub = createClient(url, anon, { auth: { persistSession: false } });
  const { data: anonOrders } = await pub.from("orders").select("id");
  check((anonOrders ?? []).length === 0, "Signed-out visitors see no orders");
  const { data: pkgs } = await pub.from("packages").select("tier");
  check(pkgs?.length === 3, "Signed-out visitors can see the 3 packages");

  console.log(failures ? `\n${failures} CHECK(S) FAILED` : "\nALL LIVE ISOLATION CHECKS PASSED");
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
