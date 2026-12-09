"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { RequireAuth } from "@/components/RequireAuth";
import { supabase } from "@/lib/supabase/client";
import { usd } from "@/lib/format";
import { discounted } from "@/lib/pricing";
import { TIER_NAMES } from "@/lib/tiers";
import type { Package, Profile, ServiceTier } from "@/lib/supabase/types";

const BLURB: Record<ServiceTier, string> = {
  resume: "A civilian-ready resume that translates your military experience for employers and recruiters.",
  linkedin: "A LinkedIn profile that gets found by recruiters. Requires your current resume and LinkedIn URL.",
  bundle: "Both services together — your resume and LinkedIn profile, written to match.",
};

const FALLBACK: Pick<Package, "tier" | "price_cents">[] = [
  { tier: "resume", price_cents: 9900 },
  { tier: "linkedin", price_cents: 5000 },
  { tier: "bundle", price_cents: 12500 },
];

export function Checkout() {
  return <RequireAuth>{(me) => <CheckoutForm me={me} />}</RequireAuth>;
}

function CheckoutForm({ me }: { me: Profile }) {
  const sp = useSearchParams();
  const initial = sp.get("tier");
  const [tier, setTier] = useState<ServiceTier>(
    initial === "resume" || initial === "linkedin" || initial === "bundle" ? initial : "bundle",
  );
  const [veteran, setVeteran] = useState(me.is_veteran);
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prices, setPrices] = useState(FALLBACK);

  useEffect(() => {
    supabase()
      .from("packages")
      .select("tier, price_cents")
      .eq("active", true)
      .order("sort_order")
      .then(({ data }) => {
        if (data?.length) setPrices(data);
      });
  }, []);

  const priceOf = (t: ServiceTier) => prices.find((p) => p.tier === t)?.price_cents ?? 0;
  const total = discounted(priceOf(tier), veteran);

  async function pay(e: React.FormEvent) {
    e.preventDefault();
    if (!ack) return setError("Please confirm you understand all sales are final.");
    setBusy(true);
    setError(null);
    const { data, error } = await supabase().functions.invoke<{ url: string }>("create-checkout", {
      body: { tier, veteran, acceptNoRefund: true },
    });
    if (error || !data?.url) {
      let msg = "Checkout couldn't start. Please try again in a moment.";
      if (error instanceof FunctionsHttpError) {
        try {
          msg = (await error.context.json()).error ?? msg;
        } catch {
          /* keep default */
        }
      }
      setBusy(false);
      return setError(msg);
    }
    window.location.assign(data.url); // Stripe's secure payment page
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <h1 className="text-2xl font-semibold text-navy-900 sm:text-3xl">Choose your package</h1>
      <p className="mt-1 text-muted">Every package includes a 30-minute phone or video consultation.</p>

      {sp.get("canceled") === "1" && (
        <p role="status" className="mt-4 rounded-lg border border-gold-500 bg-gold-100 px-4 py-3 text-sm text-navy-900">
          Checkout was canceled — you weren&apos;t charged. You can try again below.
        </p>
      )}

      <form onSubmit={pay} className="mt-6 space-y-6">
        <fieldset>
          <legend className="sr-only">Package</legend>
          <div className="grid gap-3">
            {(["resume", "linkedin", "bundle"] as ServiceTier[]).map((t) => {
              const list = priceOf(t);
              const now = discounted(list, veteran);
              const selected = tier === t;
              return (
                <label
                  key={t}
                  className={`relative block cursor-pointer rounded-xl border-2 bg-paper p-4 transition has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-gold-500 ${
                    selected ? "border-navy-700 shadow-sm" : "border-line hover:border-navy-700/50"
                  }`}
                >
                  <input
                    type="radio"
                    name="tier"
                    value={t}
                    checked={selected}
                    onChange={() => setTier(t)}
                    className="sr-only"
                  />
                  {t === "bundle" && (
                    <span className="absolute -top-2.5 right-4 rounded-full bg-gold-500 px-2.5 py-0.5 text-xs font-semibold text-navy-950">
                      Best Value – Save $24
                    </span>
                  )}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span
                        aria-hidden
                        className={`mt-1 inline-block h-4 w-4 flex-none rounded-full border-2 ${
                          selected ? "border-navy-700 bg-navy-700 ring-2 ring-inset ring-paper" : "border-line"
                        }`}
                      />
                      <div>
                        <p className="font-semibold text-navy-900">{TIER_NAMES[t]}</p>
                        <p className="mt-0.5 text-sm text-muted">{BLURB[t]}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      {veteran && <p className="text-xs text-muted line-through">{usd(list)}</p>}
                      <p className="text-lg font-semibold text-navy-900">{usd(now)}</p>
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="space-y-3 rounded-xl border border-line bg-paper p-4">
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={veteran}
              onChange={(e) => setVeteran(e.target.checked)}
              className="mt-1 h-5 w-5 flex-none accent-navy-700"
            />
            <span>
              <span className="font-medium">I am a US veteran or transitioning service member.</span>
              <span className="block text-sm text-muted">10% off — thank you for your service.</span>
            </span>
          </label>
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={ack}
              onChange={(e) => setAck(e.target.checked)}
              required
              className="mt-1 h-5 w-5 flex-none accent-navy-700"
            />
            <span className="font-medium">I understand all sales are final and non-refundable.</span>
          </label>
        </div>

        {error && (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}

        <div>
          <button
            disabled={busy || !ack}
            className="w-full rounded-md bg-navy-900 px-4 py-3 text-lg font-medium text-cream hover:bg-navy-700 disabled:opacity-50"
          >
            {busy ? "Opening secure checkout…" : `Continue to payment — ${usd(total)}`}
          </button>
          <p className="mt-2 text-center text-xs text-muted">
            Payment is handled securely by Stripe. Jumpymouse never sees your card details.
          </p>
        </div>
      </form>
    </div>
  );
}
