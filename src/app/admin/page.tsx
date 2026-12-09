import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { StatusBadge } from "@/components/StatusBadge";
import { shortDate, usd } from "@/lib/format";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminHome() {
  const { supabase } = await requireAdmin();

  // As admin, RLS lets these queries see every client.
  const [{ data: clients }, { data: orders }] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, is_veteran, created_at")
      .eq("is_admin", false)
      .order("created_at", { ascending: false }),
    supabase
      .from("orders")
      .select("id, user_id, tier, status, amount_cents, created_at")
      .order("created_at", { ascending: false }),
  ]);

  const nameById = new Map((clients ?? []).map((c) => [c.id, c.full_name || c.email]));

  return (
    <>
      <h1 className="text-3xl font-semibold text-navy-900">Client overview</h1>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Clients" value={clients?.length ?? 0} />
        <Stat label="Orders" value={orders?.length ?? 0} />
        <Stat label="Veterans" value={clients?.filter((c) => c.is_veteran).length ?? 0} />
      </div>

      <section className="mt-8 overflow-x-auto rounded-xl border border-line bg-paper">
        <table className="w-full text-left text-sm">
          <caption className="p-4 text-left text-lg font-semibold text-navy-900">Recent orders</caption>
          <thead className="border-y border-line bg-cream text-muted">
            <tr>
              <th className="px-4 py-2 font-medium">Client</th>
              <th className="px-4 py-2 font-medium">Tier</th>
              <th className="px-4 py-2 font-medium">Status</th>
              <th className="px-4 py-2 font-medium">Paid</th>
              <th className="px-4 py-2 font-medium">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {(orders ?? []).map((o) => (
              <tr key={o.id}>
                <td className="px-4 py-2">{nameById.get(o.user_id) ?? "—"}</td>
                <td className="px-4 py-2 capitalize">{o.tier}</td>
                <td className="px-4 py-2">
                  <StatusBadge status={o.status} />
                </td>
                <td className="px-4 py-2">{usd(o.amount_cents)}</td>
                <td className="px-4 py-2">{shortDate(o.created_at)}</td>
              </tr>
            ))}
            {!orders?.length && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-muted">
                  No orders yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
      <p className="mt-4 text-sm text-muted">
        Full client spaces, file delivery, and status updates arrive in Stage 3.
      </p>
    </>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-line bg-paper p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-3xl font-semibold text-navy-900">{value}</p>
    </div>
  );
}
