// Server-side PayPal (Orders v2 REST API), next to Stripe rather than through
// it: Stripe only offers PayPal to European accounts, and ours is a US LLC.
// Sandbox unless PAYPAL_ENV=live, so test keys can never move real money and
// live keys without the flag fail loudly instead of half-working.

const LIVE = process.env.PAYPAL_ENV === "live";
const BASE = LIVE ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";

/** PayPal's own checkout page for an order, e.g. to let a declined buyer pick another source. */
export function paypalCheckoutUrl(orderId: string): string {
  return `${LIVE ? "https://www.paypal.com" : "https://www.sandbox.paypal.com"}/checkoutnow?token=${orderId}`;
}

export function paypalConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET);
}

// Where PayPal may send buyers back to: the brand domain the funnel lives on
// (it forwards /api/checkout/* here), this deployment, and local dev.
const RETURN_HOSTS = new Set(["m.thegrind.studio", "jazz.thegrind.studio", "funnnnels.vercel.app", "localhost"]);

/** PayPal page languages for the funnels' non-English pages. */
export const PAYPAL_LOCALE: Record<string, string> = { fr: "fr-FR", it: "it-IT", de: "de-DE", nl: "nl-NL", es: "es-ES" };

/** The origin PayPal sends the buyer back to: theirs when it's one of ours, else the brand domain. */
export function returnOrigin(raw: unknown): string {
  try {
    const url = new URL(String(raw));
    if (RETURN_HOSTS.has(url.hostname) || url.hostname.endsWith(".local")) return url.origin;
  } catch {
    // not a URL: fall through to the brand domain
  }
  return "https://m.thegrind.studio";
}

/** PayPal order ids look like "5O190127TN364715T". */
export function isPayPalOrderId(id: unknown): id is string {
  return typeof id === "string" && /^[A-Z0-9]{10,24}$/.test(id);
}

/** Cents → PayPal's "36.00". */
export function paypalValue(cents: number): string {
  return (cents / 100).toFixed(2);
}

export type PayPalOrder = {
  id: string;
  create_time?: string;
  status: string; // "CREATED" | "APPROVED" | "COMPLETED" | …
  payer?: { email_address?: string; name?: { given_name?: string; surname?: string } };
  // With a vault request (vaultAttributes): the saved PayPal, once the buyer approved and paid.
  payment_source?: { paypal?: { attributes?: { vault?: { id?: string; status?: string; customer?: { id?: string } } } } };
  links?: { rel: string; href: string }[];
  purchase_units: {
    custom_id?: string;
    amount: { currency_code: string; value: string };
    // The order's lines, when it has them (the shop: sku = the product's slug).
    items?: { name: string; sku?: string; quantity: string; unit_amount: { currency_code: string; value: string } }[];
    payments?: {
      captures?: {
        id: string;
        create_time?: string;
        status: string;
        amount: { currency_code: string; value: string };
        // What PayPal kept and what reached us (the fee in the sale's currency).
        seller_receivable_breakdown?: { paypal_fee?: { currency_code: string; value: string } };
      }[];
    };
  }[];
};

export class PayPalError extends Error {
  constructor(
    readonly status: number,
    readonly issue: string | undefined,
    body: unknown,
  ) {
    super(`PayPal ${status}${issue ? ` ${issue}` : ""}: ${JSON.stringify(body).slice(0, 500)}`);
  }
}

let token: { value: string; expires: number } | null = null;

async function accessToken(): Promise<string> {
  if (token && token.expires > Date.now()) return token.value;
  const id = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID;
  const secret = process.env.PAYPAL_CLIENT_SECRET;
  if (!id || !secret) throw new Error("PayPal keys are not set");
  const res = await fetch(`${BASE}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new PayPalError(res.status, json.error, json);
  // Renew a minute early so a token never expires mid-request.
  token = { value: json.access_token, expires: Date.now() + (json.expires_in - 60) * 1000 };
  return token.value;
}

export async function paypal<T>(path: string, init: { method?: string; body?: unknown; requestId?: string } = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: init.method ?? "GET",
    headers: {
      authorization: `Bearer ${await accessToken()}`,
      "content-type": "application/json",
      prefer: "return=representation",
      // Idempotency: the same id within PayPal's window returns the first answer, not a second charge.
      ...(init.requestId ? { "paypal-request-id": init.requestId } : {}),
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new PayPalError(res.status, json.details?.[0]?.issue ?? json.name, json);
  return json as T;
}

// One-tap PayPal upsells (2026-11-16, vault switched on on the account): the main
// order asks PayPal to save the buyer's PayPal for this merchant; the buyer agrees
// on PayPal's page and the capture hands back a payment token (vault id) that the
// upsells charge with no PayPal page (app/api/checkout/upsell).
export const vaultAttributes = {
  vault: { store_in_vault: "ON_SUCCESS", usage_type: "MERCHANT", customer_type: "CONSUMER", permit_multiple_payment_tokens: false },
};

/** The saved PayPal of a paid order, from its capture or the order itself. */
export function vaultOf(order: PayPalOrder | null | undefined): { vaultId: string | null; customer: string | null } {
  const v = order?.payment_source?.paypal?.attributes?.vault;
  return { vaultId: v?.status === "VAULTED" && v.id ? v.id : null, customer: v?.customer?.id ?? null };
}

/** A token not handed back with the capture (status APPROVED, made a moment later): asked by customer. */
export async function vaultIdOfCustomer(customer: string): Promise<string | null> {
  const r = await paypal<{ payment_tokens?: { id: string; payment_source?: { paypal?: unknown } }[] }>(
    `/v3/vault/payment-tokens?customer_id=${encodeURIComponent(customer)}`,
  );
  return r.payment_tokens?.find((t) => t.payment_source?.paypal)?.id ?? null;
}
