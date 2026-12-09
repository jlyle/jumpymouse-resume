/** Shared layout for the public information pages. */
export function Page({
  eyebrow,
  title,
  intro,
  children,
  wide = false,
}: {
  eyebrow?: string;
  title: string;
  intro?: React.ReactNode;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={`mx-auto px-4 py-10 sm:py-14 ${wide ? "max-w-6xl" : "max-w-3xl"}`}>
      {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold">{eyebrow}</p>}
      <h1 className="mt-1 text-3xl font-bold text-gold sm:text-4xl">{title}</h1>
      {intro && <div className="mt-4 text-lg text-muted">{intro}</div>}
      <div className="mt-8">{children}</div>
    </div>
  );
}

/** Long-form text (privacy, terms) with comfortable spacing. */
export function Prose({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-4 leading-relaxed [&_a]:text-gold [&_a]:underline [&_h2]:mt-10 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-gold [&_h3]:mt-6 [&_h3]:font-bold [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
      {children}
    </div>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-line bg-panel p-5 ${className}`}>{children}</div>;
}
