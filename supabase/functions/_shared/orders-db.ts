import { adminClient } from "./supabase-admin.ts";
import type { SettleDb } from "./settle.ts";

export function ordersDb(): SettleDb {
  const db = adminClient();
  return {
    async getOrder(id) {
      const { data, error } = await db
        .from("orders")
        .select("id, status, list_price_cents, amount_cents, payment_order_id")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    async markPaid(id, v) {
      const { error } = await db
        .from("orders")
        .update({ ...v, status: "awaiting_upload" })
        .eq("id", id)
        .eq("status", "pending_payment");
      if (error) throw error;
    },
  };
}
