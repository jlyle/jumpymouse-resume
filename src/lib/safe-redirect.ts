/**
 * Only allow redirects to pages on this site (blocks "open redirect" tricks
 * like ?next=https://evil.example or ?next=//evil.example).
 * Paths are site-relative; the router adds the /jumpymouse-resume prefix.
 */
export function safeNextPath(next: unknown, fallback = "/dashboard/"): string {
  if (typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
