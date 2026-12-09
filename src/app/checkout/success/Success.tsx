"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { RequireAuth } from "@/components/RequireAuth";
import { supabase } from "@/lib/supabase/client";
import { TIER_NAMES } from "@/lib/tiers";
import type { OrderStatus, ServiceTier } from "@/lib/supabase/types";

type State = { status: OrderStatus; tier: ServiceTier } | null;

export function Success() {
  return <RequireAuth>{() => <Confirming />}</RequireAuth>;
}

/**
 * PayPal sends the client here after they approve. We ask our server to collect
 * (capture) the payment, then show the result. PayPal also tells the server
 * directly, so if this page is closed early the order is still confirmed.
 */
function Confirming() {
  const sp = useSearchParams();
  const orderId = sp.get("order") ?? "";
  const [order, setOrder] = useState<State>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [gaveUp, setGaveUp] = useState(false);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let tries = 0;

    const check = async () => {
      const { data } = await supabase().from("orders").select("status, tier").eq("id", orderId).maybeSingle();
      if (!active) return;
      if (data) setOrder(data);
      if (data && data.status !== "pending_payment") return;
      if (++tries >= 30) return setGaveUp(true); // about a minute
      timer = setTimeout(check, 2000);
    };

    (async () => {
      const { data, error } = await supabase().functions.invoke<{ status?: string; error?: string }>(
        "capture-payment",
        { body: { orderId } },
      );
      if (!active) return;
      let msg: string | undefined = data?.status === "declined" ? data.error : undefined;
      if (error instanceof FunctionsHttpError) {
        try {
          const body = await error.context.json();
          if (error.context.status !== 500) msg = body.error;
        } catch {
          /* keep going: we'll still check the order below */
        }
      }
      if (msg) setProblem(msg);
      check();
    })();

    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [orderId]);

  const confirmed = order && order.status !== "pending_payment" && order.status !== "cancelled";

  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      {confirmed ? (
        <>
          <p aria-hidden className="text-5xl text-good">
            ✓
          </p>
          <h1 className="mt-3 text-2xl font-bold text-gold">Payment received — thank you!</h1>
          <p className="mt-2 text-muted">
            Your <strong className="text-text">{TIER_NAMES[order.tier]}</strong> order is confirmed. PayPal will
            email you a receipt.
          </p>
          <p className="mt-4 text-muted">Next step: upload your current resume so James can get started.</p>
          <Link
            href={`/order/?id=${orderId}`}
            className="mt-6 inline-flex min-h-12 items-center rounded-lg bg-gold px-6 font-semibold text-gold-ink hover:bg-gold-hover"
          >
            Upload my resume →
          </Link>
        </>
      ) : problem ? (
        <>
          <h1 className="text-2xl font-bold text-gold">Payment not completed</h1>
          <p role="alert" className="mt-2 text-bad">
            {problem}
          </p>
          <Link
            href={order ? `/checkout/?tier=${order.tier}` : "/checkout/"}
            className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-gold px-5 font-semibold text-gold-ink hover:bg-gold-hover"
          >
            Try again
          </Link>
        </>
      ) : gaveUp ? (
        <>
          <h1 className="text-2xl font-bold text-gold">Confirming your payment…</h1>
          <p className="mt-2 text-muted">
            This is taking longer than usual. If you completed payment with PayPal, your order will appear on your
            dashboard shortly — no need to pay again.
          </p>
          <Link href="/dashboard/" className="mt-6 inline-block text-gold underline">
            Go to my dashboard
          </Link>
        </>
      ) : (
        <>
          <h1 className="text-2xl font-bold text-gold">Confirming your payment…</h1>
          <p role="status" className="mt-2 text-muted">
            This usually takes a few seconds. Please keep this page open.
          </p>
        </>
      )}
    </div>
  );
}
