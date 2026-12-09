import Link from "next/link";

// Shown on the home and pricing pages. Prices here are for display; the
// checkout server looks up the real price from the database.
const TIERS = [
  {
    tier: "resume",
    name: "Create/Update Resume",
    price: 99,
    points: [
      "A civilian-ready resume, built around the jobs you're targeting",
      "Military jargon, ratings and MOS translated into plain language",
      "Delivered to your private space, with revisions through messages",
    ],
  },
  {
    tier: "linkedin",
    name: "Create/Update LinkedIn Profile",
    price: 50,
    points: [
      "Headline, About section and experience written for recruiters",
      "Keywords that help you show up in recruiter searches",
      "Needs your current resume and LinkedIn profile URL",
    ],
  },
  {
    tier: "bundle",
    name: "Resume + LinkedIn Bundle",
    price: 125,
    badge: "Best Value – Save $24",
    points: ["Everything in both packages", "Resume and LinkedIn written to tell the same story", "One consultation covers both"],
  },
] as const;

const fmt = (n: number) => `$${Number.isInteger(n) ? n : n.toFixed(2)}`;

export function PricingCards() {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {TIERS.map((t) => {
        const featured = t.tier === "bundle";
        return (
          <div
            key={t.tier}
            className={`relative flex flex-col rounded-xl border-2 bg-panel p-5 ${featured ? "border-gold" : "border-line"}`}
          >
            {"badge" in t && (
              <span className="absolute -top-3 right-4 rounded-full bg-gold px-3 py-0.5 text-xs font-bold text-gold-ink">
                {t.badge}
              </span>
            )}
            <h3 className="text-lg font-bold text-text">{t.name}</h3>
            <p className="mt-3">
              <span className="font-display text-4xl font-bold text-gold">{fmt(t.price)}</span>
            </p>
            <p className="mt-1 text-sm text-muted">
              Veterans &amp; transitioning service members: <strong className="text-text">${(t.price * 0.9).toFixed(2)}</strong>
            </p>
            <ul className="mt-4 flex-1 space-y-2 text-sm">
              {t.points.map((p) => (
                <li key={p} className="flex gap-2">
                  <span aria-hidden className="text-gold">
                    ✓
                  </span>
                  {p}
                </li>
              ))}
              <li className="flex gap-2 font-semibold">
                <span aria-hidden className="text-gold">
                  ✓
                </span>
                Includes a 30-minute phone/video consultation to make sure all your needs are captured
              </li>
            </ul>
            <Link
              href={`/checkout/?tier=${t.tier}`}
              className={`mt-5 inline-flex min-h-11 items-center justify-center rounded-lg px-4 font-semibold ${
                featured ? "bg-gold text-gold-ink hover:bg-gold-hover" : "border border-line bg-panel-2 hover:border-gold/60"
              }`}
            >
              Choose {t.tier === "bundle" ? "the bundle" : "this package"}
            </Link>
          </div>
        );
      })}
    </div>
  );
}
