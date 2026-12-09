"use client";
import { useEffect, useRef } from "react";
import type { Order } from "@/lib/supabase/types";

// e.g. "jumpymouse/consultation" — set at build time (see docs/email-and-scheduling-setup.md)
const CAL_LINK = process.env.NEXT_PUBLIC_CALCOM_LINK ?? "";
const CAL_ORIGIN = "https://app.cal.com";

export const consultWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });

type CalFn = ((...args: unknown[]) => void) & { loaded?: boolean; ns?: Record<string, unknown>; q?: unknown[] };
declare global {
  interface Window {
    Cal?: CalFn;
  }
}

/** Loads Cal.com's official embed script once (popup booking). */
function loadCal(onBooked: () => void) {
  const w = window;
  if (!w.Cal) {
    const p = (a: CalFn, ar: unknown) => a.q!.push(ar);
    const cal = function (...ar: unknown[]) {
      const c = w.Cal!;
      if (!c.loaded) {
        c.ns = {};
        c.q = c.q || [];
        const s = document.createElement("script");
        s.src = `${CAL_ORIGIN}/embed/embed.js`;
        s.async = true;
        document.head.appendChild(s);
        c.loaded = true;
      }
      p(c, ar);
    } as CalFn;
    cal.q = [];
    w.Cal = cal;
    w.Cal("init", { origin: CAL_ORIGIN });
  }
  w.Cal!("on", { action: "bookingSuccessful", callback: onBooked });
}

export function ConsultationCard({
  order,
  adminView,
  clientName,
  clientEmail,
  onBooked,
}: {
  order: Order;
  adminView: boolean;
  clientName: string;
  clientEmail: string;
  onBooked: () => void;
}) {
  const booked = useRef(onBooked);
  useEffect(() => {
    booked.current = onBooked;
  }, [onBooked]);

  const canSchedule =
    !adminView &&
    !!CAL_LINK &&
    !order.consultation_at &&
    ["awaiting_upload", "consultation_scheduled", "in_progress"].includes(order.status);

  useEffect(() => {
    // After a booking, Cal.com tells our server; give it a few seconds, then refresh.
    if (canSchedule) loadCal(() => setTimeout(() => booked.current(), 4000));
  }, [canSchedule]);

  const how = order.consultation_type === "phone" ? "Phone call" : order.consultation_type === "video" ? "Video call" : "Call";
  const config = JSON.stringify({ name: clientName, email: clientEmail, "metadata[orderId]": order.id, layout: "month_view" });
  const directUrl =
    `https://cal.com/${CAL_LINK}?` +
    new URLSearchParams({ name: clientName, email: clientEmail, "metadata[orderId]": order.id }).toString();

  return (
    <section aria-labelledby="consult-h" className="mt-6 rounded-xl border border-line bg-paper p-5">
      <h2 id="consult-h" className="font-semibold text-navy-900">
        30-minute consultation
      </h2>

      {order.consultation_at ? (
        <div className="mt-3">
          <p className="text-lg font-semibold text-navy-900">{consultWhen(order.consultation_at)}</p>
          <p className="text-sm text-muted">{how} with James</p>
          {!adminView && (
            <p className="mt-2 text-sm text-muted">
              Need a different time? Use the reschedule link in your calendar invitation email.
            </p>
          )}
        </div>
      ) : adminView ? (
        <p className="mt-2 text-sm text-muted">Not scheduled yet.</p>
      ) : canSchedule ? (
        <div className="mt-3">
          <p className="text-sm text-muted">
            Pick a time that works for you, and choose a phone or video call. It&apos;s a chance to talk through
            your goals so nothing gets missed.
          </p>
          <button
            type="button"
            data-cal-link={CAL_LINK}
            data-cal-config={config}
            className="mt-3 w-full rounded-md bg-gold-500 px-4 py-3 font-semibold text-navy-950 hover:bg-gold-100 sm:w-auto"
          >
            Schedule your consultation
          </button>
          <p className="mt-2 text-xs text-muted">
            Trouble with the calendar?{" "}
            <a href={directUrl} target="_blank" rel="noopener noreferrer" className="underline">
              Open the scheduling page in a new tab
            </a>
            .
          </p>
        </div>
      ) : (
        <p className="mt-2 text-sm text-muted">
          {order.status === "pending_payment"
            ? "You can schedule once payment is complete."
            : "James will reach out to set a time for your call."}
        </p>
      )}
    </section>
  );
}
