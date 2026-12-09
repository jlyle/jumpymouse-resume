"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RequireAuth } from "@/components/RequireAuth";
import { StatusBadge } from "@/components/StatusBadge";
import { supabase } from "@/lib/supabase/client";
import { shortDate, usd } from "@/lib/format";
import type { Order, Profile } from "@/lib/supabase/types";

const TIER_NAMES = {
  resume: "Create/Update Resume",
  linkedin: "Create/Update LinkedIn Profile",
  bundle: "Resume + LinkedIn Bundle",
} as const;

type OrderRow = Pick<Order, "id" | "tier" | "status" | "amount_cents" | "veteran_discount_applied" | "created_at">;

export function Dashboard() {
  return <RequireAuth>{(profile) => <DashboardBody profile={profile} />}</RequireAuth>;
}

function DashboardBody({ profile }: { profile: Profile }) {
  const sp = useSearchParams();
  const [orders, setOrders] = useState<OrderRow[] | null>(null);

  useEffect(() => {
    // Row-level security guarantees this returns only this client's orders.
    supabase()
      .from("orders")
      .select("id, tier, status, amount_cents, veteran_discount_applied, created_at")
      .order("created_at", { ascending: false })
      .then(({ data }) => setOrders(data ?? []));
  }, []);

  const firstName = profile.full_name?.split(" ")[0] ?? "there";

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      {sp.get("password") === "updated" && (
        <p role="status" className="mb-6 rounded-md bg-green-50 px-3 py-2 text-sm text-success">
          Your password was updated.
        </p>
      )}

      <h1 className="text-3xl font-semibold text-navy-900">Welcome, {firstName}</h1>
      <p className="mt-1 text-muted">This is your private space. Only you and James can see it.</p>

      <section aria-labelledby="orders-h" className="mt-8 rounded-xl border border-line bg-paper p-6">
        <h2 id="orders-h" className="text-lg font-semibold text-navy-900">
          My packages
        </h2>
        {orders === null ? (
          <p className="mt-4 text-muted">Loading…</p>
        ) : !orders.length ? (
          <div className="mt-4 rounded-lg border border-dashed border-line p-6 text-center">
            <p className="text-muted">You haven&apos;t purchased a package yet.</p>
            <p className="mt-1 text-sm text-muted">Package checkout opens in the payments stage.</p>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-line">
            {orders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <p className="font-medium">{TIER_NAMES[o.tier]}</p>
                  <p className="text-sm text-muted">
                    Ordered {shortDate(o.created_at)} · {usd(o.amount_cents)}
                    {o.veteran_discount_applied && " · Veteran 10% off"}
                  </p>
                </div>
                <StatusBadge status={o.status} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        <Placeholder title="Upload documents" note="Resume upload arrives in Stage 2." />
        <Placeholder title="Service background" note="Military transition intake arrives in Stage 2." />
        <Placeholder title="Consultation" note="Scheduling arrives in Stage 5." />
        <Placeholder title="Deliverables & messages" note="Arrives in Stage 3." />
      </div>

      <p className="mt-8 text-sm text-muted">
        Signed in as {profile.email}.{" "}
        <Link href="/forgot-password/" className="text-navy-700 hover:underline">
          Change password
        </Link>
      </p>
    </div>
  );
}

function Placeholder({ title, note }: { title: string; note: string }) {
  return (
    <section className="rounded-xl border border-line bg-paper p-6">
      <h2 className="font-semibold text-navy-900">{title}</h2>
      <p className="mt-1 text-sm text-muted">{note}</p>
    </section>
  );
}
