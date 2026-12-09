"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { RequireAuth } from "@/components/RequireAuth";
import { StatusBadge } from "@/components/StatusBadge";
import { loadAdminData, type AdminData, type AdminOrder } from "@/lib/admin-data";
import { shortDate, usd } from "@/lib/format";
import { missingInputs } from "@/lib/inputs";
import { isOpenForInput, TIER_NAMES } from "@/lib/tiers";
import { BRANCH_LABELS } from "@/lib/branches";
import { STATUS_LABELS } from "@/lib/site";
import type { Profile, ServiceTier } from "@/lib/supabase/types";

type Tab = "orders" | "clients" | "revenue";

export function AdminHome() {
  return <RequireAuth admin>{(me) => <AdminBody me={me} />}</RequireAuth>;
}

function AdminBody({ me }: { me: Profile }) {
  const [data, setData] = useState<AdminData | null>(null);
  const [tab, setTab] = useState<Tab>("orders");

  useEffect(() => {
    let active = true;
    loadAdminData(me.id).then((d) => {
      if (active) setData(d);
    });
    return () => {
      active = false;
    };
  }, [me.id]);

  const nameById = useMemo(
    () => new Map((data?.clients ?? []).map((c) => [c.id, c.full_name || c.email])),
    [data],
  );

  if (!data) return <p className="py-16 text-center text-muted">Loading…</p>;

  const paidOrders = data.orders.filter((o) => !!o.paid_at);
  const active = paidOrders.filter((o) => isOpenForInput(o.status) || o.status === "ready_for_review").length;
  const unreadTotal = [...data.unreadByOrder.values()].reduce((a, b) => a + b, 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-gold">Admin</p>
      <h1 className="text-3xl font-bold text-gold">Admin dashboard</h1>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Clients" value={data.clients.length} />
        <Stat label="Paid orders" value={paidOrders.length} />
        <Stat label="Active orders" value={active} />
        <Stat label="Unread messages" value={unreadTotal} highlight={unreadTotal > 0} />
      </div>

      <div role="tablist" aria-label="Admin sections" className="mt-8 grid grid-cols-3 gap-2 sm:flex sm:gap-2">
        {(["orders", "clients", "revenue"] as Tab[]).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`min-h-11 rounded-lg border px-4 font-semibold capitalize transition ${
              tab === t
                ? "border-gold bg-panel-2 text-text"
                : "border-line bg-transparent text-muted hover:text-text"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="mt-6">
        {tab === "orders" && <OrdersTab data={data} nameById={nameById} />}
        {tab === "clients" && <ClientsTab data={data} />}
        {tab === "revenue" && <RevenueTab orders={data.orders} />}
      </div>
    </div>
  );
}

/* ---------------- orders ---------------- */

function OrdersTab({ data, nameById }: { data: AdminData; nameById: Map<string, string> }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [tier, setTier] = useState("");
  const [vet, setVet] = useState("");
  const [branch, setBranch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [showUnpaid, setShowUnpaid] = useState(false);

  const emailById = useMemo(() => new Map(data.clients.map((c) => [c.id, c.email])), [data]);
  const vetById = useMemo(() => new Map(data.clients.map((c) => [c.id, c.is_veteran])), [data]);

  const base = showUnpaid ? data.orders : data.orders.filter((o) => !!o.paid_at);
  const rows = base.filter((o) => {
    const needle = q.trim().toLowerCase();
    if (needle) {
      const hay = `${nameById.get(o.user_id) ?? ""} ${emailById.get(o.user_id) ?? ""}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    if (status && o.status !== status) return false;
    if (tier && o.tier !== tier) return false;
    if (vet && String(!!vetById.get(o.user_id)) !== vet) return false;
    if (branch && (data.branchByUser.get(o.user_id) ?? "") !== branch) return false;
    const day = o.created_at.slice(0, 10);
    if (from && day < from) return false;
    if (to && day > to) return false;
    return true;
  });

  const activeCount = [status, tier, vet, branch, from, to].filter(Boolean).length;
  const anyFilter = q || activeCount > 0;

  return (
    <>
      <div className="rounded-xl border border-line bg-panel p-4">
        <Filter label="Search name or email">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            type="search"
            placeholder="e.g. Rivera or gmail.com"
            className="min-h-11 w-full rounded-lg border border-line bg-panel-2 px-3 py-2"
          />
        </Filter>
        <details className="mt-3 group">
          <summary className="cursor-pointer text-sm font-medium text-gold">
            More filters{activeCount > 0 ? ` (${activeCount} on)` : ""}
          </summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Filter label="Status">
              <Select value={status} onChange={setStatus} options={Object.entries(STATUS_LABELS)} />
            </Filter>
            <Filter label="Package">
              <Select value={tier} onChange={setTier} options={Object.entries(TIER_NAMES)} />
            </Filter>
            <Filter label="Veteran">
              <Select value={vet} onChange={setVet} options={[["true", "Veterans / service members"], ["false", "Civilians"]]} />
            </Filter>
            <Filter label="Branch">
              <Select value={branch} onChange={setBranch} options={Object.entries(BRANCH_LABELS)} />
            </Filter>
            <Filter label="Ordered from">
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="min-h-11 w-full rounded-lg border border-line bg-panel-2 px-3 py-2" />
            </Filter>
            <Filter label="Ordered to">
              <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="min-h-11 w-full rounded-lg border border-line bg-panel-2 px-3 py-2" />
            </Filter>
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={showUnpaid} onChange={(e) => setShowUnpaid(e.target.checked)} className="h-4 w-4 accent-gold" />
            Include unfinished checkouts (never paid)
          </label>
        </details>
        {anyFilter && (
          <button
            onClick={() => {
              setQ("");
              setStatus("");
              setTier("");
              setVet("");
              setBranch("");
              setFrom("");
              setTo("");
            }}
            className="mt-3 text-sm text-gold underline"
          >
            Clear filters
          </button>
        )}
      </div>

      <p className="mt-4 text-sm text-muted" aria-live="polite">
        {rows.length} of {base.length} orders
      </p>

      <ul className="mt-2 space-y-3">
        {rows.map((o) => (
          <OrderCard key={o.id} o={o} data={data} name={nameById.get(o.user_id) ?? "—"} veteran={!!vetById.get(o.user_id)} />
        ))}
        {!rows.length && <li className="rounded-xl border border-dashed border-line p-6 text-center text-muted">No matching orders.</li>}
      </ul>
    </>
  );
}

function OrderCard({ o, data, name, veteran }: { o: AdminOrder; data: AdminData; name: string; veteran: boolean }) {
  const unread = data.unreadByOrder.get(o.id) ?? 0;
  const branch = data.branchByUser.get(o.user_id);
  const missing = isOpenForInput(o.status) ? missingInputs(o, data.withResume) : [];
  return (
    <li>
      <Link
        href={`/order/?id=${o.id}`}
        className="block rounded-xl border border-line bg-panel p-4 hover:border-gold"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="font-semibold text-text">
              {name}
              {unread > 0 && (
                <span className="ml-2 rounded-full bg-gold px-2 py-0.5 text-xs font-semibold text-gold-ink">
                  {unread} new
                </span>
              )}
            </p>
            <p className="text-sm text-muted">
              {TIER_NAMES[o.tier]} · {usd(o.amount_cents)} · ordered {shortDate(o.created_at)}
            </p>
          </div>
          <StatusBadge status={o.status} />
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          {veteran && <span>★ Veteran{o.veteran_discount_applied ? " (10% off)" : ""}</span>}
          {branch && <span>{BRANCH_LABELS[branch]}</span>}
          {o.consultation_at && <span>Consultation {shortDate(o.consultation_at)}</span>}
          {isOpenForInput(o.status) &&
            (missing.length ? (
              <span className="text-gold">Missing {missing.join(", ")}</span>
            ) : (
              <span className="text-good">Inputs complete</span>
            ))}
        </div>
      </Link>
    </li>
  );
}

/* ---------------- clients ---------------- */

function ClientsTab({ data }: { data: AdminData }) {
  const [q, setQ] = useState("");
  const countByUser = new Map<string, number>();
  for (const o of data.orders) countByUser.set(o.user_id, (countByUser.get(o.user_id) ?? 0) + 1);
  const rows = data.clients.filter((c) =>
    `${c.full_name ?? ""} ${c.email}`.toLowerCase().includes(q.trim().toLowerCase()),
  );
  return (
    <>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        type="search"
        aria-label="Search clients"
        placeholder="Search name or email"
        className="min-h-11 w-full rounded-lg border border-line bg-panel-2 px-3 py-2"
      />
      <ul className="mt-4 divide-y divide-line rounded-xl border border-line bg-panel">
        {rows.map((c) => {
          const branch = data.branchByUser.get(c.id);
          return (
            <li key={c.id}>
              <Link href={`/admin/client/?id=${c.id}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-panel-2">
                <div className="min-w-0">
                  <p className="font-medium text-text">{c.full_name || c.email}</p>
                  <p className="truncate text-sm text-muted">{c.email}</p>
                </div>
                <div className="flex flex-wrap gap-x-3 text-xs text-muted">
                  {c.is_veteran && <span>★ Veteran</span>}
                  {branch && <span>{BRANCH_LABELS[branch]}</span>}
                  <span>
                    {countByUser.get(c.id) ?? 0} order{countByUser.get(c.id) === 1 ? "" : "s"}
                  </span>
                  <span>Joined {shortDate(c.created_at)}</span>
                </div>
              </Link>
            </li>
          );
        })}
        {!rows.length && <li className="p-6 text-center text-muted">No clients found.</li>}
      </ul>
    </>
  );
}

/* ---------------- revenue ---------------- */

function RevenueTab({ orders }: { orders: AdminOrder[] }) {
  const paid = orders.filter((o) => o.paid_at && o.status !== "pending_payment");
  const tiers: ServiceTier[] = ["resume", "linkedin", "bundle"];

  const months = new Map<string, Record<ServiceTier, number> & { total: number; discounts: number; count: number }>();
  for (const o of paid) {
    const key = o.paid_at!.slice(0, 7);
    const m = months.get(key) ?? { resume: 0, linkedin: 0, bundle: 0, total: 0, discounts: 0, count: 0 };
    m[o.tier] += o.amount_cents;
    m.total += o.amount_cents;
    m.discounts += o.veteran_discount_applied ? o.discount_cents : 0;
    m.count += 1;
    months.set(key, m);
  }
  const keys = [...months.keys()].sort().reverse();
  const total = paid.reduce((a, o) => a + o.amount_cents, 0);
  const discounts = paid.reduce((a, o) => a + (o.veteran_discount_applied ? o.discount_cents : 0), 0);
  const byTier = tiers.map((t) => ({
    t,
    n: paid.filter((o) => o.tier === t).length,
    sum: paid.filter((o) => o.tier === t).reduce((a, o) => a + o.amount_cents, 0),
  }));
  const monthName = (k: string) =>
    new Date(`${k}-15T12:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Money label="Total revenue" cents={total} />
        <Money label="Veteran discounts given" cents={discounts} />
        <Stat label="Paid orders" value={paid.length} />
        <Money label="Average order" cents={paid.length ? Math.round(total / paid.length) : 0} />
      </div>

      <h2 className="mt-8 font-semibold text-text">By package</h2>
      <ul className="mt-2 divide-y divide-line rounded-xl border border-line bg-panel">
        {byTier.map(({ t, n, sum }) => (
          <li key={t} className="flex justify-between px-4 py-3 text-sm">
            <span>
              {TIER_NAMES[t]} <span className="text-muted">× {n}</span>
            </span>
            <span className="font-medium">{usd(sum)}</span>
          </li>
        ))}
      </ul>

      <h2 className="mt-8 font-semibold text-text">By month</h2>
      {!keys.length ? (
        <p className="mt-2 text-sm text-muted">No paid orders yet.</p>
      ) : (
        <div className="mt-2 overflow-x-auto rounded-xl border border-line bg-panel">
          <table className="w-full min-w-[34rem] text-left text-sm">
            <thead className="border-b border-line bg-panel-2 text-muted">
              <tr>
                <th className="px-4 py-2 font-medium">Month</th>
                <th className="px-4 py-2 text-right font-medium">Resume</th>
                <th className="px-4 py-2 text-right font-medium">LinkedIn</th>
                <th className="px-4 py-2 text-right font-medium">Bundle</th>
                <th className="px-4 py-2 text-right font-medium">Vet. discounts</th>
                <th className="px-4 py-2 text-right font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {keys.map((k) => {
                const m = months.get(k)!;
                return (
                  <tr key={k}>
                    <td className="px-4 py-2">{monthName(k)}</td>
                    <td className="px-4 py-2 text-right">{usd(m.resume)}</td>
                    <td className="px-4 py-2 text-right">{usd(m.linkedin)}</td>
                    <td className="px-4 py-2 text-right">{usd(m.bundle)}</td>
                    <td className="px-4 py-2 text-right text-muted">−{usd(m.discounts)}</td>
                    <td className="px-4 py-2 text-right font-semibold">{usd(m.total)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-3 text-xs text-muted">Amounts are what clients paid, after any veteran discount. Unpaid orders aren&apos;t counted.</p>
    </>
  );
}

/* ---------------- bits ---------------- */

function Stat({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className={`rounded-xl border bg-panel p-4 ${highlight ? "border-gold" : "border-line"}`}>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-text">{value}</p>
    </div>
  );
}

function Money({ label, cents }: { label: string; cents: number }) {
  return (
    <div className="rounded-xl border border-line bg-panel p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-text">{usd(cents)}</p>
    </div>
  );
}

function Filter({ label, className = "", children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={`block text-sm ${className}`}>
      <span className="mb-1 block font-medium">{label}</span>
      {children}
    </label>
  );
}

function Select({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="min-h-11 w-full rounded-lg border border-line bg-panel-2 px-3 py-2">
      <option value="">All</option>
      {options.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  );
}
