"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { RequireAuth } from "@/components/RequireAuth";
import { supabase } from "@/lib/supabase/client";
import { TIER_NAMES } from "@/lib/tiers";
import type { OrderStatus, ServiceTier } from "@/lib/supabase/types";

type State = { status: OrderStatus; tier: ServiceTier } | null;

export function Success() {
  return <RequireAuth>{() => <Waiting />}</RequireAuth>;
}

/** Stripe sends people here right after paying; we wait for the webhook to confirm. */
function Waiting() {
  const orderId = useSearchParams().get("order") ?? "";
  const [order, setOrder] = useState<State>(null);
  const [gaveUp, setGaveUp] = useState(false);

  useEffect(() => {
    let tries = 0;
    let active = true;
    const check = async () => {
      const { data } = await supabase().from("orders").select("status, tier").eq("id", orderId).maybeSingle();
      if (!active) return;
      if (data) setOrder(data);
      if (data && data.status !== "pending_payment") return;
      if (++tries >= 30) return setGaveUp(true); // ~60 seconds
      timer = setTimeout(check, 2000);
    };
    let timer = setTimeout(check, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [orderId]);

  const confirmed = order && order.status !== "pending_payment" && order.status !== "cancelled";

  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      {confirmed ? (
        <>
          <p aria-hidden className="text-5xl">✓</p>
          <h1 className="mt-3 text-2xl font-semibold text-navy-900">Payment received — thank you!</h1>
          <p className="mt-2 text-muted">
            Your <strong>{TIER_NAMES[order.tier]}</strong> order is confirmed. A receipt from Stripe is on its way
            to your email.
          </p>
          <p className="mt-4 text-muted">Next step: upload your current resume so James can get started.</p>
          <Link
            href={`/order/?id=${orderId}`}
            className="mt-6 inline-block rounded-md bg-navy-900 px-5 py-3 font-medium text-cream hover:bg-navy-700"
          >
            Upload my resume →
          </Link>
        </>
      ) : gaveUp ? (
        <>
          <h1 className="text-2xl font-semibold text-navy-900">Confirming your payment…</h1>
          <p className="mt-2 text-muted">
            This is taking longer than usual. If you completed payment, your order will appear on your dashboard
            shortly — no need to pay again.
          </p>
          <Link href="/dashboard/" className="mt-6 inline-block text-navy-700 underline">
            Go to my dashboard
          </Link>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-semibold text-navy-900">Confirming your payment…</h1>
          <p role="status" className="mt-2 text-muted">
            This usually takes a few seconds. Please keep this page open.
          </p>
        </>
      )}
    </div>
  );
}
