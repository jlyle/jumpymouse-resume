import Link from "next/link";

// Stage 1 placeholder home page. The full marketing home (pricing cards,
// how-it-works, FAQ, testimonials) is built in a later stage.
export default function Home() {
  return (
    <>
      <div className="bg-gold-100 text-center text-sm font-medium text-navy-900">
        <p className="px-4 py-2">
          Proud Veteran-Owned Business — 10% off for US Veterans and Transitioning Service Members
        </p>
      </div>
      <section className="bg-navy-900 text-cream">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <h1 className="max-w-3xl text-4xl font-semibold leading-tight sm:text-5xl">
            Translate your service into a civilian career.
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-cream/85">
            Resumes and LinkedIn profiles for transitioning service members and veterans, written by a
            Navy veteran with 30+ years in IT. Every package includes a 30-minute phone or video
            consultation.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/signup/"
              className="rounded-md bg-gold-500 px-5 py-3 font-medium text-navy-950 hover:bg-gold-100"
            >
              Get started
            </Link>
            <Link
              href="/login/"
              className="rounded-md border border-cream/40 px-5 py-3 font-medium hover:border-gold-500 hover:text-gold-500"
            >
              Client log in
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
