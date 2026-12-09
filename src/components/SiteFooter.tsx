import Link from "next/link";
import { SITE } from "@/lib/site";
import { PUBLIC_LINKS } from "@/lib/nav";

export function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 text-sm sm:grid-cols-[1fr_auto]">
        <div>
          <p className="font-display text-lg font-bold text-gold">Jumpymouse</p>
          <p className="mt-1 max-w-sm text-muted">
            Military-to-civilian resumes and LinkedIn profiles, written by a Navy veteran. Proud veteran-owned business.
          </p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-x-8 gap-y-2 sm:grid-cols-3">
          {PUBLIC_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="text-muted hover:text-gold">
              {l.label}
            </Link>
          ))}
          <Link href="/privacy/" className="text-muted hover:text-gold">
            Privacy
          </Link>
          <Link href="/terms/" className="text-muted hover:text-gold">
            Terms
          </Link>
        </nav>
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-6xl px-4 py-4 text-xs text-muted">
          © {new Date().getFullYear()} {SITE.business}. All sales are final.
        </p>
      </div>
    </footer>
  );
}
