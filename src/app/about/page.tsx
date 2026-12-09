import Link from "next/link";
import type { Metadata } from "next";
import { Card, Page } from "@/components/Page";

export const metadata: Metadata = {
  title: "About James",
  description: "James Lyle — US Navy veteran (USS Midway, Desert Shield/Storm) with 30+ years in IT, helping service members make the move to civilian careers.",
};

const FACTS = [
  ["US Navy, 1984–1995", "Aviation Storekeeper (AK2) — aviation logistics and supply"],
  ["USS Midway", "Including Operations Desert Shield and Desert Storm"],
  ["Five years in Japan", "Stationed overseas with the fleet"],
  ["30+ years in IT", "Enterprise Linux, infrastructure, security and automation"],
  ["~15 years at Red Hat", "Senior Technical Account Manager for enterprise customers"],
  ["Certifications", "RHCSA · CompTIA Security+ · CompTIA Linux+ · CEH"],
] as const;

export default function AboutPage() {
  return (
    <Page eyebrow="About" title="James Lyle" intro="Navy veteran. Thirty-plus years in IT. Here to help you translate your service.">
      <div className="space-y-5 text-lg leading-relaxed">
        <p>
          I served in the US Navy from 1984 to 1995 as an Aviation Storekeeper, working in aviation logistics and
          supply. That included time aboard the USS Midway during Operations Desert Shield and Desert Storm, and about
          five years stationed in Japan.
        </p>
        <p>
          After the Navy I built a career in information technology that has now passed 30 years — including about
          fifteen years at Red Hat as a Senior Technical Account Manager, working with enterprise customers on Linux,
          infrastructure, security and automation, and mentoring colleagues along the way.
        </p>
        <p>
          Jumpymouse is where those two worlds meet. Your leadership, responsibility and technical skill are real —
          they just need to be written in language civilian employers and recruiters understand. I&apos;ll work with
          you one-on-one, starting with a conversation about where you want to go next.
        </p>
      </div>

      <div className="mt-10 grid gap-3 sm:grid-cols-2">
        {FACTS.map(([k, v]) => (
          <Card key={k}>
            <p className="font-display font-bold text-gold">{k}</p>
            <p className="mt-1 text-sm text-muted">{v}</p>
          </Card>
        ))}
      </div>

      <div className="mt-10 rounded-xl border border-gold/50 bg-gold/5 p-6">
        <p className="font-display text-lg font-bold text-gold">Jumpymouse LLC</p>
        <p className="mt-1 text-muted">
          A proud veteran-owned business. US veterans and transitioning service members get 10% off every package.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/pricing/" className="inline-flex min-h-11 items-center rounded-lg bg-gold px-5 font-semibold text-gold-ink hover:bg-gold-hover">
            See packages
          </Link>
          <Link href="/contact/" className="inline-flex min-h-11 items-center rounded-lg border border-line bg-panel-2 px-5 font-semibold hover:border-gold/60">
            Ask a question
          </Link>
        </div>
      </div>
    </Page>
  );
}
