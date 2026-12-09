import { SITE } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="mt-10 border-t border-line">
      <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-6 text-sm text-muted sm:flex-row sm:justify-between">
        <p>
          © {new Date().getFullYear()} <span className="font-display text-gold">{SITE.business}</span> · Proud
          veteran-owned business
        </p>
        <p>All sales are final.</p>
      </div>
    </footer>
  );
}
