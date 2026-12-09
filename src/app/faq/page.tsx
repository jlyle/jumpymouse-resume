import Link from "next/link";
import type { Metadata } from "next";
import { Page } from "@/components/Page";
import { FAQ } from "@/lib/faq";

export const metadata: Metadata = {
  title: "FAQ",
  description: "Answers about packages, the consultation, the veteran discount, privacy, payment and refunds.",
};

export default function FaqPage() {
  return (
    <Page eyebrow="FAQ" title="Frequently asked questions">
      <div className="grid gap-3">
        {FAQ.map((f, i) => (
          <details key={f.q} open={i === 0} className="group rounded-xl border border-line bg-panel p-4 open:border-gold/50">
            <summary className="cursor-pointer list-none font-semibold [&::-webkit-details-marker]:hidden">
              <span className="mr-2 inline-block text-gold transition group-open:rotate-90">›</span>
              {f.q}
            </summary>
            <p className="mt-2 leading-relaxed text-muted">{f.a}</p>
          </details>
        ))}
      </div>
      <p className="mt-8 text-muted">
        Still have a question?{" "}
        <Link href="/contact/" className="font-semibold text-gold underline">
          Send James a note
        </Link>
        .
      </p>
    </Page>
  );
}
