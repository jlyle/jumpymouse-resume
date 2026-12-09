import Link from "next/link";
import { Suspense } from "react";
import { DeletedNotice } from "@/components/DeletedNotice";
import { PricingCards } from "@/components/PricingCards";
import { FAQ } from "@/lib/faq";

const STEPS = [
  {
    n: "1",
    title: "Choose a package",
    text: "Resume, LinkedIn, or both. Veterans and transitioning service members save 10%.",
  },
  {
    n: "2",
    title: "Upload & talk it through",
    text: "Share your current resume in your private space, then book a 30-minute phone or video consultation.",
  },
  {
    n: "3",
    title: "Review your new documents",
    text: "James delivers your civilian-ready resume and LinkedIn profile. Message him with any changes.",
  },
];

export default function Home() {
  return (
    <>
      <Suspense>
        <DeletedNotice />
      </Suspense>
      <div className="mx-auto max-w-6xl px-4 pt-6">
        <p className="rounded-lg border border-gold/50 bg-gold/10 px-4 py-2.5 text-center text-sm font-semibold text-gold">
          Proud Veteran-Owned Business — 10% off for US Veterans and Transitioning Service Members
        </p>
      </div>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pt-6">
        <div className="rounded-xl border border-line bg-panel px-5 py-12 sm:px-10 sm:py-16">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted">Military-to-civilian transition</p>
          <h1 className="mt-2 max-w-3xl text-3xl font-bold leading-tight text-gold sm:text-5xl">
            Translate your service into a civilian career.
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-muted">
            Your experience is real — employers just need it in their language. Resumes and LinkedIn profiles for
            transitioning service members and veterans, written by a Navy veteran with 30+ years in IT.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/pricing/"
              className="inline-flex min-h-12 items-center rounded-lg bg-gold px-6 text-lg font-semibold text-gold-ink hover:bg-gold-hover"
            >
              See packages
            </Link>
            <Link
              href="/about/"
              className="inline-flex min-h-12 items-center rounded-lg border border-line bg-panel-2 px-6 text-lg font-semibold hover:border-gold/60"
            >
              Meet James
            </Link>
          </div>
          <p className="mt-6 text-sm text-muted">Every package includes a 30-minute phone or video consultation.</p>
        </div>
      </section>

      {/* How it works */}
      <section aria-labelledby="how-h" className="mx-auto max-w-6xl px-4 pt-14">
        <h2 id="how-h" className="text-2xl font-bold text-gold">
          How it works
        </h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.n} className="rounded-xl border border-line bg-panel p-5">
              <span className="font-display text-3xl font-bold text-gold">{s.n}</span>
              <h3 className="mt-2 text-lg font-bold">{s.title}</h3>
              <p className="mt-1 text-muted">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Pricing */}
      <section aria-labelledby="pricing-h" className="mx-auto max-w-6xl px-4 pt-14">
        <h2 id="pricing-h" className="text-2xl font-bold text-gold">
          Packages
        </h2>
        <p className="mt-2 text-muted">Straightforward pricing. All sales are final.</p>
        <div className="mt-8">
          <PricingCards />
        </div>
      </section>

      {/* Testimonials placeholder — real client quotes only, added with permission */}
      <section aria-labelledby="stories-h" className="mx-auto max-w-6xl px-4 pt-14">
        <h2 id="stories-h" className="text-2xl font-bold text-gold">
          Client stories
        </h2>
        <div className="mt-6 rounded-xl border border-dashed border-line p-8 text-center text-muted">
          Stories from clients will appear here — shared with their permission.
        </div>
      </section>

      {/* FAQ preview */}
      <section aria-labelledby="faq-h" className="mx-auto max-w-6xl px-4 pt-14">
        <h2 id="faq-h" className="text-2xl font-bold text-gold">
          Common questions
        </h2>
        <div className="mt-6 grid gap-3">
          {FAQ.slice(0, 4).map((f) => (
            <details key={f.q} className="group rounded-xl border border-line bg-panel p-4 open:border-gold/50">
              <summary className="cursor-pointer list-none font-semibold [&::-webkit-details-marker]:hidden">
                <span className="mr-2 inline-block text-gold transition group-open:rotate-90">›</span>
                {f.q}
              </summary>
              <p className="mt-2 text-muted">{f.a}</p>
            </details>
          ))}
        </div>
        <Link href="/faq/" className="mt-4 inline-block font-semibold text-gold underline">
          All questions →
        </Link>
      </section>

      {/* Final call to action */}
      <section className="mx-auto max-w-6xl px-4 pt-14">
        <div className="rounded-xl border border-gold/50 bg-gold/5 p-8 text-center">
          <h2 className="text-2xl font-bold text-gold">Ready for your next mission?</h2>
          <p className="mx-auto mt-2 max-w-xl text-muted">
            Create your free account to get started — you&apos;ll choose a package when you&apos;re ready.
          </p>
          <Link
            href="/signup/"
            className="mt-6 inline-flex min-h-12 items-center rounded-lg bg-gold px-6 text-lg font-semibold text-gold-ink hover:bg-gold-hover"
          >
            Create my account
          </Link>
        </div>
      </section>
    </>
  );
}
