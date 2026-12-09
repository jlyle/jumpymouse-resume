// Minimal PayPal REST client (Orders v2 + webhook verification).
// PAYPAL_ENV = "sandbox" (default, test money) or "live".

type Fetch = typeof fetch;

export type PayPalConfig = { clientId: string; secret: string; env: "sandbox" | "live" };

export function paypalConfig(): PayPalConfig {
  const clientId = Deno.env.get("PAYPAL_CLIENT_ID");
  const secret = Deno.env.get("PAYPAL_CLIENT_SECRET");
  if (!clientId || !secret) throw new Error("PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET are not set");
  return { clientId, secret, env: Deno.env.get("PAYPAL_ENV") === "live" ? "live" : "sandbox" };
}

export const apiBase = (env: "sandbox" | "live") =>
  env === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";

export class PayPalError extends Error {
  constructor(public status: number, public body: { name?: string; details?: { issue?: string }[] } & Record<string, unknown>) {
    super(`PayPal ${status}: ${body?.name ?? ""} ${body?.details?.map((d) => d.issue).join(",") ?? ""}`.trim());
  }
  /** e.g. "ORDER_ALREADY_CAPTURED", "INSTRUMENT_DECLINED" */
  hasIssue(issue: string) {
    return !!this.body?.details?.some((d) => d.issue === issue);
  }
}

export class PayPal {
  private token: { value: string; until: number } | null = null;
  constructor(private cfg: PayPalConfig, private http: Fetch = fetch) {}

  private async accessToken(): Promise<string> {
    if (this.token && this.token.until > Date.now()) return this.token.value;
    const res = await this.http(`${apiBase(this.cfg.env)}/v1/oauth2/token`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${btoa(`${this.cfg.clientId}:${this.cfg.secret}`)}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
    });
    const j = await res.json();
    if (!res.ok || !j.access_token) throw new PayPalError(res.status, j);
    this.token = { value: j.access_token, until: Date.now() + Math.max(60, (j.expires_in ?? 300) - 60) * 1000 };
    return j.access_token;
  }

  async call<T = Record<string, unknown>>(method: string, path: string, body?: unknown, extraHeaders: Record<string, string> = {}): Promise<T> {
    const res = await this.http(`${apiBase(this.cfg.env)}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${await this.accessToken()}`,
        "Content-Type": "application/json",
        Prefer: "return=representation",
        ...extraHeaders,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    const j = text ? JSON.parse(text) : {};
    if (!res.ok) throw new PayPalError(res.status, j);
    return j as T;
  }

  createOrder(body: unknown, requestId: string) {
    // PayPal-Request-Id makes retries safe: the same id never creates two orders.
    return this.call<PayPalOrder>("POST", "/v2/checkout/orders", body, { "PayPal-Request-Id": requestId });
  }

  captureOrder(paypalOrderId: string) {
    return this.call<PayPalOrder>("POST", `/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}/capture`, {}, {
      "PayPal-Request-Id": `capture-${paypalOrderId}`,
    });
  }

  getOrder(paypalOrderId: string) {
    return this.call<PayPalOrder>("GET", `/v2/checkout/orders/${encodeURIComponent(paypalOrderId)}`);
  }

  /** Asks PayPal whether a webhook really came from PayPal. */
  async verifyWebhook(headers: Headers, event: unknown, webhookId: string): Promise<boolean> {
    const h = (n: string) => headers.get(n) ?? "";
    if (!h("paypal-transmission-sig")) return false;
    const r = await this.call<{ verification_status?: string }>("POST", "/v1/notifications/verify-webhook-signature", {
      auth_algo: h("paypal-auth-algo"),
      cert_url: h("paypal-cert-url"),
      transmission_id: h("paypal-transmission-id"),
      transmission_sig: h("paypal-transmission-sig"),
      transmission_time: h("paypal-transmission-time"),
      webhook_id: webhookId,
      webhook_event: event,
    });
    return r.verification_status === "SUCCESS";
  }
}

export type PayPalCapture = {
  id: string;
  status: string; // COMPLETED, PENDING, DECLINED, ...
  amount?: { currency_code: string; value: string };
  custom_id?: string;
};

export type PayPalOrder = {
  id: string;
  status: string; // CREATED, PAYER_ACTION_REQUIRED, APPROVED, COMPLETED, ...
  links?: { href: string; rel: string; method?: string }[];
  purchase_units?: {
    reference_id?: string;
    custom_id?: string;
    payments?: { captures?: PayPalCapture[] };
  }[];
};

export const centsToValue = (cents: number) => (cents / 100).toFixed(2);
export const valueToCents = (v: string | undefined) => {
  if (!v || !/^\d+(\.\d{1,2})?$/.test(v)) return null;
  return Math.round(Number(v) * 100);
};
