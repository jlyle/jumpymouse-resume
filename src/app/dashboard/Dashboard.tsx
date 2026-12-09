"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RequireAuth } from "@/components/RequireAuth";
import { StatusBadge } from "@/components/StatusBadge";
import { supabase } from "@/lib/supabase/client";
import { shortDate, usd } from "@/lib/format";
import { TIER_NAMES, isOpenForInput } from "@/lib/tiers";
import { missingInputs } from "@/lib/inputs";
import { consultWhen } from "@/components/ConsultationCard";
import type { Order, Profile } from "@/lib/supabase/types";

type OrderRow = Pick<
  Order,
  | "id"
  | "tier"
  | "status"
  | "amount_cents"
  | "veteran_discount_applied"
  | "created_at"
  | "linkedin_url"
  | "paid_at"
  | "consultation_at"
>;

export function Dashboard() {
  return <RequireAuth>{(profile) => <DashboardBody profile={profile} />}</RequireAuth>;
}

function DashboardBody({ profile }: { profile: Profile }) {
  const sp = useSearchParams();
  const [orders, setOrders] = useState<OrderRow[] | null>(null);
  const [withResume, setWithResume] = useState<Set<string>>(new Set());
  const [hasBackground, setHasBackground] = useState<boolean | null>(null);
  const [unread, setUnread] = useState<Map<string, number>>(new Map());
  const [delivered, setDelivered] = useState<Set<string>>(new Set());

  useEffect(() => {
    // Always filter to this user's own rows. Row-level security already does
    // that for clients, but the admin can see everyone's — and this page is
    // "my" dashboard, not the admin view.
    const sb = supabase();
    Promise.all([
      sb
        .from("orders")
        .select("id, tier, status, amount_cents, veteran_discount_applied, created_at, linkedin_url, paid_at, consultation_at")
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false }),
      sb.from("order_files").select("order_id, kind").eq("user_id", profile.id).in("kind", ["resume", "deliverable"]),
      sb.from("service_backgrounds").select("user_id").eq("user_id", profile.id).maybeSingle(),
      sb.from("messages").select("order_id").is("read_at", null).neq("sender_id", profile.id),
    ]).then(([o, f, bg, m]) => {
      const mine = new Set((o.data ?? []).map((r) => r.id));
      const u = new Map<string, number>();
      for (const r of m.data ?? [])
        if (mine.has(r.order_id)) u.set(r.order_id, (u.get(r.order_id) ?? 0) + 1);
      setUnread(u);
      setDelivered(new Set((f.data ?? []).filter((r) => r.kind === "deliverable").map((r) => r.order_id)));
      // Checkouts that were abandoned or expired before payment aren't real orders.
      setOrders((o.data ?? []).filter((r) => !(r.status === "cancelled" && !r.paid_at)));
      setWithResume(new Set((f.data ?? []).filter((r) => r.kind === "resume").map((r) => r.order_id)));
      setHasBackground(!!bg.data);
    });
  }, [profile.id]);

  const firstName = profile.full_name?.split(" ")[0] ?? "there";

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      {sp.get("password") === "updated" && (
        <p role="status" className="mb-6 rounded-md bg-good/10 px-3 py-2 text-sm text-good">
          Your password was updated.
        </p>
      )}

      {profile.is_admin && (
        <p className="mb-6 rounded-lg border border-gold bg-gold/10 px-4 py-3 text-sm text-text">
          You&apos;re the admin.{" "}
          <Link href="/admin/" className="font-semibold underline">
            Go to the admin dashboard →
          </Link>{" "}
          This page shows only your own packages, as a client would see them.
        </p>
      )}
      <h1 className="text-3xl font-semibold text-text">Welcome, {firstName}</h1>
      <p className="mt-1 text-muted">This is your private space. Only you and James can see it.</p>

      <section aria-labelledby="orders-h" className="mt-8 rounded-xl border border-line bg-panel p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="orders-h" className="text-lg font-semibold text-text">
            My packages
          </h2>
          {!!orders?.length && (
            <Link href="/checkout/" className="text-sm font-medium text-gold underline">
              Buy another package
            </Link>
          )}
        </div>
        {orders === null ? (
          <p className="mt-4 text-muted">Loading…</p>
        ) : !orders.length ? (
          <div className="mt-4 rounded-lg border border-dashed border-line p-6 text-center">
            <p className="text-muted">You haven&apos;t purchased a package yet.</p>
            <Link
              href="/checkout/"
              className="mt-4 inline-block rounded-md bg-gold px-5 py-2.5 font-medium text-gold-ink hover:bg-gold-hover"
            >
              Choose a package
            </Link>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-line">
            {orders.map((o) => {
              const missing = isOpenForInput(o.status) ? missingInputs(o, withResume) : [];
              return (
                <li key={o.id}>
                  <Link
                    href={o.status === "pending_payment" ? `/checkout/?tier=${o.tier}` : `/order/?id=${o.id}`}
                    className="-mx-2 flex flex-wrap items-center justify-between gap-2 rounded-lg px-2 py-3 hover:bg-panel-2"
                  >
                    <div>
                      <p className="font-medium text-text">{TIER_NAMES[o.tier]}</p>
                      <p className="text-sm text-muted">
                        Ordered {shortDate(o.created_at)} · {usd(o.amount_cents)}
                        {o.veteran_discount_applied && " · Veteran 10% off"}
                      </p>
                      {o.status === "pending_payment" && (
                        <p className="mt-1 text-sm font-medium text-gold">
                          Payment not completed — tap to finish checkout
                        </p>
                      )}
                      {o.consultation_at && ["awaiting_upload", "consultation_scheduled", "in_progress"].includes(o.status) && (
                        <p className="mt-1 text-sm text-text">Consultation: {consultWhen(o.consultation_at)}</p>
                      )}
                      {(unread.get(o.id) ?? 0) > 0 && (
                        <p className="mt-1 text-sm font-semibold text-text">
                          ✉ New message from James
                        </p>
                      )}
                      {delivered.has(o.id) && (o.status === "ready_for_review" || o.status === "complete") && (
                        <p className="mt-1 text-sm font-semibold text-good">Your finished files are ready</p>
                      )}
                      {missing.length > 0 && (
                        <p className="mt-1 text-sm font-medium text-gold">Needed from you: {missing.join(" and ")}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusBadge status={o.status} />
                      <span aria-hidden className="text-gold">
                        →
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        <Link href="/profile/" className="block rounded-xl border border-line bg-panel p-6 hover:border-gold">
          <h2 className="font-semibold text-text">My profile &amp; service background</h2>
          <p className="mt-1 text-sm text-muted">
            {hasBackground
              ? "Thanks — your service background is on file. Tap to review or update."
              : "Tell James about your branch, rating/MOS, and goals so he can prepare for your call."}
          </p>
        </Link>
        <section className="rounded-xl border border-line bg-panel p-6">
          <h2 className="font-semibold text-text">Consultation</h2>
          <p className="mt-1 text-sm text-muted">
            Every package includes a 30-minute phone or video call with James. Open a package above to schedule it.
          </p>
        </section>
      </div>

      <p className="mt-8 text-sm text-muted">
        Signed in as {profile.email}.{" "}
        <Link href="/forgot-password/" className="text-gold hover:underline">
          Change password
        </Link>
      </p>
    </div>
  );
}
