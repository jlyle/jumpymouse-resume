/**
 * Only allow redirects to paths on this site (blocks "open redirect" tricks
 * like ?next=https://evil.example or ?next=//evil.example).
 */
export function safeNextPath(next: unknown, fallback = "/dashboard"): string {
  if (typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
