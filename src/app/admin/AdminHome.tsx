"use client";
import { useEffect, useState } from "react";
import { RequireAuth } from "@/components/RequireAuth";
import { StatusBadge } from "@/components/StatusBadge";
import { supabase } from "@/lib/supabase/client";
import Link from "next/link";
import { shortDate, usd } from "@/lib/format";
import { missingInputs } from "@/lib/inputs";
import { isOpenForInput } from "@/lib/tiers";
import type { Order, Profile } from "@/lib/supabase/types";

type Client = Pick<Profile, "id" | "full_name" | "email" | "is_veteran" | "created_at">;
type OrderRow = Pick<Order, "id" | "user_id" | "tier" | "status" | "amount_cents" | "created_at" | "linkedin_url">;

export function AdminHome() {
  return <RequireAuth admin>{() => <AdminBody />}</RequireAuth>;
}

function AdminBody() {
  const [clients, setClients] = useState<Client[]>([]);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [withResume, setWithResume] = useState<Set<string>>(new Set());

  useEffect(() => {
    // The database only returns other clients' rows because this user is the admin.
    const sb = supabase();
    Promise.all([
      sb
        .from("profiles")
        .select("id, full_name, email, is_veteran, created_at")
        .eq("is_admin", false)
        .order("created_at", { ascending: false }),
      sb
        .from("orders")
        .select("id, user_id, tier, status, amount_cents, created_at, linkedin_url")
        .order("created_at", { ascending: false }),
      sb.from("order_files").select("order_id").eq("kind", "resume"),
    ]).then(([c, o, f]) => {
      setWithResume(new Set((f.data ?? []).map((r) => r.order_id)));
      setClients(c.data ?? []);
      setOrders(o.data ?? []);
      setLoaded(true);
    });
  }, []);

  const nameById = new Map(clients.map((c) => [c.id, c.full_name || c.email]));

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gold-600">Admin</p>
      <h1 className="text-3xl font-semibold text-navy-900">Client overview</h1>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Clients" value={clients.length} />
        <Stat label="Orders" value={orders.length} />
        <Stat label="Veterans" value={clients.filter((c) => c.is_veteran).length} />
      </div>

      <section className="mt-8 overflow-x-auto rounded-xl border border-line bg-paper">
        <table className="w-full text-left text-sm">
          <caption className="p-4 text-left text-lg font-semibold text-navy-900">Recent orders</caption>
          <thead className="border-y border-line bg-cream text-muted">
            <tr>
              <th className="px-4 py-2 font-medium">Client</th>
              <th className="px-4 py-2 font-medium">Tier</th>
              <th className="px-4 py-2 font-medium">Status</th>
              <th className="px-4 py-2 font-medium">Client inputs</th>
              <th className="px-4 py-2 font-medium">Paid</th>
              <th className="px-4 py-2 font-medium">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {orders.map((o) => (
              <tr key={o.id}>
                <td className="px-4 py-2">
                  <Link href={`/order/?id=${o.id}`} className="font-medium text-navy-700 hover:underline">
                    {nameById.get(o.user_id) ?? "—"}
                  </Link>
                </td>
                <td className="px-4 py-2 capitalize">{o.tier}</td>
                <td className="px-4 py-2">
                  <StatusBadge status={o.status} />
                </td>
                <td className="px-4 py-2">
                  {(() => {
                    if (!isOpenForInput(o.status)) return <span className="text-muted">—</span>;
                    const m = missingInputs(o, withResume);
                    return m.length ? (
                      <span className="text-gold-600">Missing {m.join(", ")}</span>
                    ) : (
                      <span className="text-success">Complete</span>
                    );
                  })()}
                </td>
                <td className="px-4 py-2">{usd(o.amount_cents)}</td>
                <td className="px-4 py-2">{shortDate(o.created_at)}</td>
              </tr>
            ))}
            {loaded && !orders.length && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-muted">
                  No orders yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
      <p className="mt-4 text-sm text-muted">
        Tap a client to see their uploads and LinkedIn details. Delivering files, status updates, and messages arrive in Stage 3.
      </p>
    </div>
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
