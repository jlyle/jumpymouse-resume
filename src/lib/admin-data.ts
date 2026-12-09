"use client";
import { supabase } from "@/lib/supabase/client";
import type { MilitaryBranch, Order, Profile } from "@/lib/supabase/types";

export type AdminOrder = Pick<
  Order,
  | "id"
  | "user_id"
  | "tier"
  | "status"
  | "list_price_cents"
  | "discount_cents"
  | "amount_cents"
  | "veteran_discount_applied"
  | "paid_at"
  | "created_at"
  | "linkedin_url"
  | "consultation_at"
>;
export type AdminClient = Pick<Profile, "id" | "full_name" | "email" | "phone" | "is_veteran" | "created_at">;

export type AdminData = {
  clients: AdminClient[];
  orders: AdminOrder[];
  branchByUser: Map<string, MilitaryBranch | null>;
  withResume: Set<string>;
  unreadByOrder: Map<string, number>;
  myId: string;
};

/**
 * Everything the admin overview needs, in five queries. Only works for the
 * admin: for anyone else, row-level security returns just their own rows.
 */
export async function loadAdminData(myId: string): Promise<AdminData> {
  const sb = supabase();
  const [c, o, bg, f, m] = await Promise.all([
    sb
      .from("profiles")
      .select("id, full_name, email, phone, is_veteran, created_at")
      .eq("is_admin", false)
      .order("created_at", { ascending: false }),
    sb
      .from("orders")
      .select(
        "id, user_id, tier, status, list_price_cents, discount_cents, amount_cents, veteran_discount_applied, paid_at, created_at, linkedin_url, consultation_at",
      )
      .order("created_at", { ascending: false }),
    sb.from("service_backgrounds").select("user_id, branch"),
    sb.from("order_files").select("order_id").eq("kind", "resume"),
    sb.from("messages").select("order_id").is("read_at", null).neq("sender_id", myId),
  ]);
  const unread = new Map<string, number>();
  for (const r of m.data ?? []) unread.set(r.order_id, (unread.get(r.order_id) ?? 0) + 1);
  return {
    clients: c.data ?? [],
    orders: o.data ?? [],
    branchByUser: new Map((bg.data ?? []).map((r) => [r.user_id, r.branch])),
    withResume: new Set((f.data ?? []).map((r) => r.order_id)),
    unreadByOrder: unread,
    myId,
  };
}
