// Must match the database check on orders.linkedin_url.
const LINKEDIN_RE = /^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/in\/[A-Za-z0-9\-_%]{3,100}\/?$/i;

/**
 * Accepts what people actually paste — "linkedin.com/in/jane-doe",
 * "www.linkedin.com/in/jane-doe?utm=…", "http://…" — and returns a clean
 * https://www.linkedin.com/in/jane-doe/ form, or null if it isn't a profile URL.
 */
export function normalizeLinkedIn(input: string): string | null {
  let s = input.trim();
  if (!s) return null;
  if (!/^https?:\/\//i.test(s)) s = "https://" + s;
  let url: URL;
  try {
    url = new URL(s);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (host !== "linkedin.com" && !/^[a-z]{2,3}\.linkedin\.com$/.test(host)) return null;
  const m = url.pathname.match(/^\/in\/([^/]+)\/?$/);
  if (!m) return null;
  const out = `https://www.linkedin.com/in/${m[1]}/`;
  return LINKEDIN_RE.test(out) ? out : null;
}
