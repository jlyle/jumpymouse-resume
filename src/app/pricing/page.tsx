import Link from "next/link";
import type { Metadata } from "next";
import { Page } from "@/components/Page";
import { PricingCards } from "@/components/PricingCards";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Resume $99, LinkedIn profile $50, or both for $125. 10% off for US veterans and transitioning service members.",
};

export default function PricingPage() {
  return (
    <Page
      wide
      eyebrow="Packages"
      title="Simple, upfront pricing"
      intro="Every package includes a 30-minute phone or video consultation to make sure all your needs are captured."
    >
      <p className="mb-8 rounded-lg border border-gold/50 bg-gold/10 px-4 py-3 text-sm text-gold">
        <strong>Veterans &amp; transitioning service members save 10%.</strong> Tick the box at checkout — honor system,
        no proof needed.
      </p>
      <PricingCards />
      <div className="mt-10 grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-line bg-panel p-5">
          <h2 className="text-lg font-bold">What happens next</h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-muted">
            <li>Pay securely through Stripe.</li>
            <li>Upload your current resume (and LinkedIn URL for LinkedIn packages).</li>
            <li>Book your 30-minute consultation — phone or video.</li>
            <li>Review your finished documents and message James with any changes.</li>
          </ol>
        </div>
        <div className="rounded-xl border border-line bg-panel p-5">
          <h2 className="text-lg font-bold">Good to know</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-muted">
            <li>All sales are final and non-refundable.</li>
            <li>Card payments are handled by Stripe — we never see your card details.</li>
            <li>
              Questions first? Read the <Link href="/faq/" className="text-gold underline">FAQ</Link> or{" "}
              <Link href="/contact/" className="text-gold underline">contact James</Link>.
            </li>
          </ul>
        </div>
      </div>
    </Page>
  );
}
