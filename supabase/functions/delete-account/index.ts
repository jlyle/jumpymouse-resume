// POST /functions/v1/delete-account  { confirm: "DELETE" }
// Header: Authorization: Bearer <the signed-in user's access token>
// Permanently deletes the caller's uploaded and delivered files, then their
// account — which removes their profile, orders, messages and history.

import { adminClient } from "../_shared/supabase-admin.ts";
import { corsHeaders, json } from "../_shared/http.ts";
import { deletionBlocked } from "./rules.ts";

const BUCKET = "client-files";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);

  try {
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    const db = adminClient();
    const { data: auth } = await db.auth.getUser(token);
    const user = auth?.user;
    if (!user) return json(req, { error: "Please log in again." }, 401);

    const body = await req.json().catch(() => ({}));
    if (body?.confirm !== "DELETE") return json(req, { error: "Please type DELETE to confirm." }, 400);

    const [{ data: profile }, { data: orders }] = await Promise.all([
      db.from("profiles").select("is_admin").eq("id", user.id).single(),
      db.from("orders").select("status").eq("user_id", user.id),
    ]);
    const blocked = deletionBlocked({ isAdmin: !!profile?.is_admin, orderStatuses: (orders ?? []).map((o) => o.status) });
    if (blocked) return json(req, { error: blocked }, 409);

    // 1. Files: everything recorded for this client, plus anything else left in their folder.
    const paths = new Set<string>();
    const { data: files } = await db.from("order_files").select("storage_path").eq("user_id", user.id);
    for (const f of files ?? []) paths.add(f.storage_path);
    for (const p of await listFolder(db, user.id)) paths.add(p);
    const all = [...paths];
    for (let i = 0; i < all.length; i += 100) {
      const { error } = await db.storage.from(BUCKET).remove(all.slice(i, i + 100));
      if (error) throw error;
    }

    // 2. The account (profile, orders, files records, messages go with it).
    const { error } = await db.auth.admin.deleteUser(user.id);
    if (error) throw error;

    console.log(`deleted account ${user.id} (${all.length} files)`);
    return json(req, { ok: true, filesRemoved: all.length });
  } catch (e) {
    console.error("delete-account failed", e);
    return json(req, { error: "Your account couldn't be deleted right now. Please try again or contact James." }, 500);
  }
});

/** Lists every file under {userId}/ (folders are {userId}/{orderId}/{kind}/file). */
async function listFolder(db: ReturnType<typeof adminClient>, prefix: string, depth = 0): Promise<string[]> {
  if (depth > 3) return [];
  const { data } = await db.storage.from(BUCKET).list(prefix, { limit: 1000 });
  const out: string[] = [];
  for (const item of data ?? []) {
    const path = `${prefix}/${item.name}`;
    if (item.id) out.push(path); // a file
    else out.push(...(await listFolder(db, path, depth + 1))); // a folder
  }
  return out;
}
