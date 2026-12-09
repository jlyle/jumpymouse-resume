// CORS + JSON helpers. Only the live site (and local dev) may call these functions from a browser.
const DEFAULT_ORIGINS = ["https://jlyle.github.io", "http://localhost:3000"];

function allowedOrigins(): string[] {
  const extra = Deno.env.get("ALLOWED_ORIGINS");
  return extra ? [...DEFAULT_ORIGINS, ...extra.split(",").map((s) => s.trim()).filter(Boolean)] : DEFAULT_ORIGINS;
}

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const allow = allowedOrigins().includes(origin) ? origin : DEFAULT_ORIGINS[0];
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

export function json(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json" },
  });
}

export const SITE_URL = () => (Deno.env.get("SITE_URL") ?? "https://jlyle.github.io/jumpymouse-resume").replace(/\/$/, "");
