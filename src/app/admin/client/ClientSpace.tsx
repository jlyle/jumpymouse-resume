"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RequireAuth } from "@/components/RequireAuth";
import { StatusBadge } from "@/components/StatusBadge";
import { BackgroundSummary } from "@/app/order/AdminTools";
import { supabase } from "@/lib/supabase/client";
import { shortDate, usd } from "@/lib/format";
import { TIER_NAMES } from "@/lib/tiers";
import type { Database, Order, Profile } from "@/lib/supabase/types";

type Background = Database["public"]["Tables"]["service_backgrounds"]["Row"];
type Loaded = { p: Profile; bg: Background | null; orders: Order[] } | null;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function ClientSpace() {
  return <RequireAuth admin>{() => <Space />}</RequireAuth>;
}

async function fetchClient(id: string): Promise<Loaded> {
  const sb = supabase();
  const [p, bg, o] = await Promise.all([
    sb.from("profiles").select("*").eq("id", id).maybeSingle(),
    sb.from("service_backgrounds").select("*").eq("user_id", id).maybeSingle(),
    sb.from("orders").select("*").eq("user_id", id).order("created_at", { ascending: false }),
  ]);
  return p.data ? { p: p.data, bg: bg.data, orders: o.data ?? [] } : null;
}

function Space() {
  const id = useSearchParams().get("id") ?? "";
  const valid = UUID_RE.test(id);
  const [data, setData] = useState<Loaded | "loading">("loading");

  useEffect(() => {
    if (!valid) return;
    let active = true;
    fetchClient(id).then((d) => {
      if (active) setData(d);
    });
    return () => {
      active = false;
    };
  }, [id, valid]);

  if (valid && data === "loading") return <p className="py-16 text-center text-muted">Loading…</p>;
  if (!valid || !data || data === "loading")
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold text-navy-900">Client not found</h1>
        <Link href="/admin/" className="mt-6 inline-block text-navy-700 hover:underline">
          ← Back to admin
        </Link>
      </div>
    );

  const { p, bg, orders } = data;
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <Link href="/admin/" className="text-sm text-navy-700 hover:underline">
        ← Back to admin
      </Link>
      <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-gold-600">Client space</p>
      <h1 className="text-2xl font-semibold text-navy-900 sm:text-3xl">{p.full_name || p.email}</h1>
      <p className="mt-1 text-sm text-muted">Joined {shortDate(p.created_at)}</p>

      <section className="mt-6 rounded-xl border border-line bg-paper p-5 text-sm">
        <h2 className="font-semibold text-navy-900">Contact</h2>
        <p className="mt-2">
          <a className="text-navy-700 underline" href={`mailto:${p.email}`}>
            {p.email}
          </a>
        </p>
        <p className="mt-1">
          {p.phone ? (
            <a className="text-navy-700 underline" href={`tel:${p.phone}`}>
              {p.phone}
            </a>
          ) : (
            <span className="text-muted">No phone on file</span>
          )}
        </p>
        <p className="mt-1">Veteran / service member: {p.is_veteran ? "Yes" : "No"}</p>
      </section>

      <section className="mt-6 rounded-xl border border-line bg-paper p-5">
        <h2 className="font-semibold text-navy-900">Service background</h2>
        {bg ? <BackgroundSummary bg={bg} /> : <p className="mt-2 text-sm text-muted">Not provided yet.</p>}
      </section>

      <section className="mt-6 rounded-xl border border-line bg-paper p-5">
        <h2 className="font-semibold text-navy-900">Orders</h2>
        {!orders.length ? (
          <p className="mt-2 text-sm text-muted">No orders yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {orders.map((o) => (
              <li key={o.id}>
                <Link href={`/order/?id=${o.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 hover:bg-cream">
                  <div>
                    <p className="font-medium text-navy-900">{TIER_NAMES[o.tier]}</p>
                    <p className="text-sm text-muted">
                      {shortDate(o.created_at)} · {usd(o.amount_cents)}
                    </p>
                  </div>
                  <StatusBadge status={o.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
