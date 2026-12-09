"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { STATUS_LABELS } from "@/lib/site";
import { BRANCH_LABELS } from "@/lib/branches";
import type { Database, Order, OrderStatus, Profile } from "@/lib/supabase/types";

type Background = Database["public"]["Tables"]["service_backgrounds"]["Row"];

/* ---------------- client details (admin only) ---------------- */

export function ClientPanel({ userId }: { userId: string }) {
  const [p, setP] = useState<Profile | null>(null);
  const [bg, setBg] = useState<Background | null>(null);

  useEffect(() => {
    const sb = supabase();
    Promise.all([
      sb.from("profiles").select("*").eq("id", userId).maybeSingle(),
      sb.from("service_backgrounds").select("*").eq("user_id", userId).maybeSingle(),
    ]).then(([a, b]) => {
      setP(a.data);
      setBg(b.data);
    });
  }, [userId]);

  if (!p) return null;
  return (
    <section className="mt-6 rounded-xl border border-gold/50 bg-gold/5 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold text-text">Client</h2>
        <Link href={`/admin/client/?id=${userId}`} className="text-sm text-gold hover:underline">
          Open client space →
        </Link>
      </div>
      <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <Item label="Name">{p.full_name || "—"}</Item>
        <Item label="Email">
          <a className="text-gold underline" href={`mailto:${p.email}`}>
            {p.email}
          </a>
        </Item>
        <Item label="Phone">
          {p.phone ? (
            <a className="text-gold underline" href={`tel:${p.phone}`}>
              {p.phone}
            </a>
          ) : (
            "—"
          )}
        </Item>
        <Item label="Veteran / service member">{p.is_veteran ? "Yes" : "No"}</Item>
      </dl>
      {bg ? <BackgroundSummary bg={bg} /> : <p className="mt-3 text-sm text-muted">No service background on file.</p>}
    </section>
  );
}

export function BackgroundSummary({ bg }: { bg: Background }) {
  const rows: [string, React.ReactNode][] = [
    ["Branch", bg.branch ? BRANCH_LABELS[bg.branch] : null],
    ["Rank / paygrade", bg.rank_paygrade],
    ["Rating / MOS / AFSC", bg.rating_mos_afsc],
    ["Years of service", bg.years_of_service],
    ["Separation date", bg.separation_date],
    ["Clearance", bg.clearance_level],
    ["Deployments / commands", bg.deployments_commands],
    ["Target roles", bg.target_roles],
    ["Target industries", bg.target_industries],
    ["Preferred location", bg.preferred_location],
    ["Willing to relocate", bg.willing_to_relocate === null ? null : bg.willing_to_relocate ? "Yes" : "No"],
  ];
  const shown = rows.filter(([, v]) => v !== null && v !== "");
  return (
    <div className="mt-4 border-t border-gold/30 pt-3">
      <h3 className="text-sm font-semibold text-text">Service background</h3>
      <dl className="mt-2 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {shown.map(([k, v]) => (
          <Item key={k} label={k}>
            <span className="whitespace-pre-wrap">{v}</span>
          </Item>
        ))}
      </dl>
    </div>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-0.5 break-words">{children}</dd>
    </div>
  );
}

/* ---------------- status control (admin only) ---------------- */

const CHOICES: OrderStatus[] = [
  "awaiting_upload",
  "consultation_scheduled",
  "in_progress",
  "ready_for_review",
  "complete",
  "cancelled",
];

export function StatusControl({ order, onChanged }: { order: Order; onChanged: () => void }) {
  const [next, setNext] = useState<OrderStatus>(order.status);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function save() {
    if (next === order.status) return;
    if (next === "cancelled" && !confirm("Cancel this order? (All sales are final — this doesn't refund anything.)")) return;
    setBusy(true);
    setMsg(null);
    const { error } = await supabase().from("orders").update({ status: next }).eq("id", order.id);
    setBusy(false);
    if (error) {
      const text = /Required inputs/i.test(error.message)
        ? "The client still needs to provide their resume (and LinkedIn URL for LinkedIn packages) before the order can move past Awaiting Upload."
        : /not been paid/i.test(error.message)
          ? "This order hasn't been paid yet."
          : `Couldn't update the status: ${error.message}`;
      return setMsg({ ok: false, text });
    }
    setMsg({ ok: true, text: `Status changed to ${STATUS_LABELS[next]}.` });
    onChanged();
  }

  return (
    <section className="mt-6 rounded-xl border border-line bg-panel p-5">
      <h2 className="font-semibold text-text">Order status</h2>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <div className="min-w-48 flex-1">
          <label htmlFor="status-select" className="block text-sm font-medium">
            Move this order to
          </label>
          <select
            id="status-select"
            value={next}
            onChange={(e) => setNext(e.target.value as OrderStatus)}
            className="mt-1 block min-h-11 w-full rounded-lg border border-line bg-panel-2 px-3 py-2"
          >
            {order.status === "pending_payment" && <option value="pending_payment">{STATUS_LABELS.pending_payment}</option>}
            {CHOICES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
        <button
          onClick={save}
          disabled={busy || next === order.status}
          className="rounded-md bg-gold px-4 py-2.5 font-medium text-gold-ink hover:bg-gold-hover disabled:opacity-50"
        >
          {busy ? "Updating…" : "Update status"}
        </button>
      </div>
      {msg && (
        <p role={msg.ok ? "status" : "alert"} className={`mt-3 text-sm ${msg.ok ? "text-good" : "text-bad"}`}>
          {msg.text}
        </p>
      )}
      <p className="mt-3 text-xs text-muted">The client is emailed automatically about each status change.</p>
    </section>
  );
}

/* ---------------- progress history (client and admin) ---------------- */

type Hist = { id: number; to_status: OrderStatus; changed_at: string };

export function StatusHistory({ orderId, version }: { orderId: string; version: string }) {
  const [rows, setRows] = useState<Hist[]>([]);
  useEffect(() => {
    supabase()
      .from("order_status_history")
      .select("id, to_status, changed_at")
      .eq("order_id", orderId)
      .order("changed_at", { ascending: true })
      .then(({ data }) => setRows(data ?? []));
  }, [orderId, version]);

  if (!rows.length) return null;
  return (
    <ol className="mt-1 space-y-2 border-l-2 border-line pl-4">
      {rows.map((h) => (
        <li key={h.id} className="relative text-sm">
          <span aria-hidden className="absolute -left-[1.4rem] top-1.5 h-2.5 w-2.5 rounded-full bg-gold" />
          <span className="font-medium">{STATUS_LABELS[h.to_status]}</span>
          <span className="text-muted">
            {" "}
            ·{" "}
            {new Date(h.changed_at).toLocaleString("en-US", {
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
            })}
          </span>
        </li>
      ))}
    </ol>
  );
}
