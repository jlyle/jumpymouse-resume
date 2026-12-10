// Site-wide notice while the site is being finished. Remove this component
// from src/app/layout.tsx (and the banner in public/testing.html) at launch.
export const TARGET_LAUNCH = "January 30, 2027";

export function ConstructionBanner() {
  return (
    <div role="note" className="border-b border-warn/50 bg-warn/15 text-center text-sm font-semibold text-warn">
      <p className="mx-auto max-w-6xl px-4 py-2">
        🚧 Site under construction — shooting for a live date of {TARGET_LAUNCH}.
      </p>
    </div>
  );
}
