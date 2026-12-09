import Link from "next/link";

// Placeholder home page — the full marketing home (pricing, how it works, FAQ)
// is built in Stage 6.
export default function Home() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
      <p className="rounded-lg border border-gold/50 bg-gold/10 px-4 py-2.5 text-center text-sm font-semibold text-gold">
        Proud Veteran-Owned Business — 10% off for US Veterans and Transitioning Service Members
      </p>
      <section className="mt-6 rounded-xl border border-line bg-panel px-5 py-12 sm:px-10 sm:py-16">
        <h1 className="max-w-3xl text-3xl font-bold leading-tight text-gold sm:text-5xl">
          Translate your service into a civilian career.
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-muted">
          Resumes and LinkedIn profiles for transitioning service members and veterans, written by a Navy veteran with
          30+ years in IT. Every package includes a 30-minute phone or video consultation.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/signup/"
            className="inline-flex min-h-12 items-center rounded-lg bg-gold px-6 text-lg font-semibold text-gold-ink hover:bg-gold-hover"
          >
            Get started
          </Link>
          <Link
            href="/login/"
            className="inline-flex min-h-12 items-center rounded-lg border border-line bg-panel-2 px-6 text-lg font-semibold hover:border-gold/60"
          >
            Client log in
          </Link>
        </div>
      </section>
    </div>
  );
}
