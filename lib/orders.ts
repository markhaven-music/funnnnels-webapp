import { BIBLE_FUNNEL } from "@/lib/bibleCounts";
import { isCurrency, priceIn } from "@/lib/geo";
import type Stripe from "stripe";
import { stripe, stripeConfigured } from "@/lib/stripe";
import { isPayPalOrderId, paypal, paypalConfigured, paypalValue, type PayPalOrder } from "@/lib/paypal";
import { getFunnel, offerOf, offeredBumps, possibleAmounts, resolveFunnel } from "@/lib/funnels";
import { toCents } from "@/lib/launch";
import { SHOP_SLUG, shopItems } from "@/lib/shop";
import { supabase } from "@/lib/supabase";

export type Order = {
  created?: number; // Provider timestamp in milliseconds, independent of receipt visits.
  id: string;
  // "gift": an order a gift card paid in full (lib/gift.ts): no payment, its id is gf_… and it lives in `orders`.
  provider: "stripe" | "paypal" | "gift";
  status: string; // Stripe PaymentIntent status: "succeeded", "processing", … (PayPal mapped onto it)
  email: string | null;
  amount: number; // in currency units, e.g. 36
  currency: string; // "eur" | "usd"
  items: string[]; // file keys this order unlocks, e.g. ["pack", "chord-pack"]
  visitorId: string | null; // neo's ft_vid from the checkout, for lib/neo.ts
  // The buyer's IP and browser at checkout (lib/buyerDevice.ts): neo's match when the cookie was lost.
  buyerIp?: string | null;
  buyerUa?: string | null;
  // A one-click upsell (funnel.offers): its id and the order it followed.
  offer: string | null;
  parent: string | null;
  // For the receipt and the dashboard (lib/sales.ts); not always known.
  name?: string | null;
  country?: string | null;
  lang?: string | null;
  waiver?: boolean;
  // The gift card a card payment was started with and the cents it took off (Stripe metadata gift_code,
  // gift_cents; lib/gift.ts settle). Only on an order that used one.
  gift?: { code: string; cents: number };
};

// Until orders live in the database (Phase 3b), the Stripe PaymentIntent or
// the PayPal order IS the order: we ask the provider directly, so a guessed or
// edited URL proves nothing.
export async function getOrder(id: unknown, funnelSlug: string): Promise<Order | null> {
  if (typeof id === "string" && /^pi_[A-Za-z0-9]+$/.test(id)) return getStripeOrder(id, funnelSlug);
  if (isPayPalOrderId(id)) return getPayPalOrder(id, funnelSlug);
  if (isGiftOrderId(id)) return getGiftOrder(id, funnelSlug);
  return null;
}

// An order a gift card paid in full (app/api/checkout/shop/gift): there is no payment to ask Stripe or PayPal
// about, so the database is the judge. It counts only when both its rows are there: the order (provider
// "gift", succeeded) and the card's use of the same id ('used'). The id is 32 random hex characters, as hard
// to guess as a PaymentIntent's.
const GIFT_ORDER = /^gf_[a-f0-9]{32}$/;
export const isGiftOrderId = (id: unknown): id is string => typeof id === "string" && GIFT_ORDER.test(id);

type GiftOrderRow = { id: string; funnel: string; items: string[] | null; amount_cents: number; currency: string; email: string | null; name: string | null; country: string | null; lang: string | null; withdrawal_waiver: boolean | null; created_at: string };
const GIFT_ORDER_COLUMNS = "id, funnel, items, amount_cents, currency, email, name, country, lang, withdrawal_waiver, created_at";

const giftOrder = (r: GiftOrderRow): Order => ({
  id: r.id,
  provider: "gift",
  status: "succeeded",
  email: r.email,
  amount: r.amount_cents / 100,
  currency: r.currency,
  items: r.items ?? [],
  visitorId: null,
  offer: null,
  parent: null,
  name: r.name,
  country: r.country,
  lang: r.lang,
  waiver: r.withdrawal_waiver ?? false,
});

async function getGiftOrder(id: string, funnelSlug: string): Promise<Order | null> {
  try {
    const db = supabase();
    const [{ data: row, error }, { data: use, error: useErr }] = await Promise.all([
      db.from("orders").select(GIFT_ORDER_COLUMNS).eq("id", id).eq("provider", "gift").eq("status", "succeeded").maybeSingle(),
      db.from("gift_uses").select("status").eq("order_id", id).maybeSingle(),
    ]);
    if (error) throw error;
    if (useErr) throw useErr;
    if (!row || row.funnel !== funnelSlug || use?.status !== "used") return null;
    return giftOrder(row as GiftOrderRow);
  } catch {
    return null;
  }
}

/** The orders this email got with a gift card alone, for the customer library (lib/account.ts). */
export async function giftOrdersOf(email: string): Promise<{ order: Order; funnel: string; date: Date; lang: string }[]> {
  const db = supabase();
  const { data, error } = await db.from("orders").select(GIFT_ORDER_COLUMNS).eq("provider", "gift").eq("status", "succeeded").eq("email", email.trim().toLowerCase()).limit(200);
  if (error) throw error;
  const rows = (data ?? []) as GiftOrderRow[];
  if (!rows.length) return [];
  const { data: uses, error: useErr } = await db.from("gift_uses").select("order_id").in("order_id", rows.map((r) => r.id)).eq("status", "used");
  if (useErr) throw useErr;
  const used = new Set((uses ?? []).map((u) => u.order_id as string));
  return rows.filter((r) => used.has(r.id)).map((r) => ({ order: giftOrder(r), funnel: r.funnel, date: new Date(r.created_at), lang: r.lang || "en" }));
}

async function getStripeOrder(id: string, funnelSlug: string): Promise<Order | null> {
  if (!stripeConfigured()) return null;
  try {
    const intent = await stripe().paymentIntents.retrieve(id);
    if (intent.metadata.funnel !== funnelSlug) return null;
    return orderFromIntent(intent);
  } catch {
    return null;
  }
}

/** The order a PaymentIntent is (the customer library lists them from Stripe's search, lib/account.ts). */
export function orderFromIntent(intent: Stripe.PaymentIntent): Order {
  // An upsell unlocks its own file only; an order, the pack and its add-ons
  // (metadata.bump: their ids, comma-separated); a shop order, its products
  // (metadata.items: their slugs).
  const offer = intent.metadata.offer || null;
  const items = intent.metadata.funnel === SHOP_SLUG ? shopItems(intent.metadata.items) : offer ? [offer] : ["pack"];
  if (!offer && intent.metadata.bump) items.push(...intent.metadata.bump.split(","));
  return {
    id: intent.id,
    created: intent.created * 1000,
    provider: "stripe",
    status: intent.status,
    email: intent.receipt_email,
    amount: intent.amount / 100,
    currency: intent.currency,
    items,
    visitorId: intent.metadata.ft_vid || null,
    buyerIp: intent.metadata.ip || null,
    buyerUa: intent.metadata.ua || null,
    offer,
    parent: intent.metadata.parent || null,
    name: intent.metadata.name || null,
    country: intent.metadata.country || null,
    lang: intent.metadata.lang || null,
    waiver: intent.metadata.withdrawal_waiver === "accepted",
    ...giftOfIntent(intent),
  };
}

/** `gift`, for a PaymentIntent a gift card took something off (app/api/checkout/shop/intent); nothing otherwise. */
function giftOfIntent(intent: Stripe.PaymentIntent): Pick<Order, "gift"> {
  const code = intent.metadata.gift_code;
  const cents = Number(intent.metadata.gift_cents);
  return code && Number.isInteger(cents) && cents > 0 ? { gift: { code, cents } } : {};
}

// Every PayPal order this server creates, with what it sells and for how
// much (db/catalog.sql paypal_orders). PayPal's custom_id alone proves
// nothing: anyone can create an order to our account in a browser with the
// public client id, with any amount and custom_id. The record also outlives
// a price changed in dashboard → Products.
export async function notePayPalOrder(o: { id: string; funnel: string; amountCents: number; currency: string; items: string[]; offer?: string | null; ip?: string; ua?: string; vaultAsked?: boolean }) {
  const { error } = await supabase()
    .from("paypal_orders")
    .insert({ id: o.id, funnel: o.funnel, amount_cents: o.amountCents, currency: o.currency, items: o.items, offer: o.offer ?? null, ip: o.ip || null, ua: o.ua || null, vault_asked: o.vaultAsked ?? false });
  if (error) throw error;
}

/** The buyer's saved PayPal, once their order is paid (app/api/checkout/paypal/return). */
export async function notePayPalVault(id: string, v: { vaultId: string | null; customer: string | null }) {
  if (!v.vaultId && !v.customer) return;
  const { error } = await supabase().from("paypal_orders").update({ vault_id: v.vaultId, paypal_customer: v.customer }).eq("id", id);
  if (error) throw error;
}

/** What an order saved of the buyer's PayPal, for a one-tap upsell. */
export async function payPalVaultOf(id: string): Promise<{ vaultId: string | null; customer: string | null }> {
  const { data, error } = await supabase().from("paypal_orders").select("vault_id, paypal_customer").eq("id", id).maybeSingle();
  if (error) throw error;
  return { vaultId: data?.vault_id ?? null, customer: data?.paypal_customer ?? null };
}

type MadeRow = { funnel: string; amount_cents: number; currency: string; items: string[]; offer: string | null; ip: string | null; ua: string | null };

async function getPayPalOrder(id: string, funnelSlug: string): Promise<Order | null> {
  if (!paypalConfigured()) return null;
  try {
    const [order, { data: made, error: madeErr }] = await Promise.all([
      paypal<PayPalOrder>(`/v2/checkout/orders/${id}`),
      supabase().from("paypal_orders").select("funnel, amount_cents, currency, items, offer, ip, ua").eq("id", id).maybeSingle(),
    ]);
    if (madeErr) throw madeErr;
    const unit = order.purchase_units[0];
    const meta = JSON.parse(unit?.custom_id ?? "{}");
    if (meta.f !== funnelSlug) return null;

    const currency = unit.amount.currency_code.toLowerCase();
    if (!isCurrency(currency)) return null;
    let items: string[];
    let offer: string | null;
    if (made) {
      // Ours: it unlocks what we sold, for the amount we asked.
      const m = made as MadeRow;
      if (m.funnel !== funnelSlug || m.currency !== currency || paypalValue(m.amount_cents) !== unit.amount.value) return null;
      items = m.items;
      offer = m.offer;
    } else {
      // Not recorded: made before orders were (2026-10-22), so checked
      // against the code's prices, the ones of that time. The shop records all of its own.
      const f = funnelSlug === SHOP_SLUG ? undefined : (getFunnel(funnelSlug) ?? (await resolveFunnel(funnelSlug)));
      if (!f) return null;
      // An upsell (custom_id u = its id, p = the order it followed): its price only.
      const up = typeof meta.u === "string" ? offerOf(f, meta.u) : undefined;
      if (meta.u && !up) return null;
      const ids = up ? [] : String(meta.b ?? "").split(",");
      const bumps = offeredBumps(f).filter((b) => ids.includes(b.id));
      // Only hand over files the amount actually paid for (at the early-bird or the full price).
      const paid = up ? [toCents(priceIn(up.price, currency))] : possibleAmounts(f, currency, bumps);
      if (!paid.some((a) => paypalValue(a) === unit.amount.value)) return null;
      items = up ? [up.id] : ["pack", ...bumps.map((b) => b.id)];
      offer = up?.id ?? null;
    }

    // The order says COMPLETED once captured; the capture itself can still be
    // PENDING (an eCheck, a review), which is Stripe's "processing".
    const capture = unit.payments?.captures?.[0];
    const status =
      capture?.status === "COMPLETED" ? "succeeded" : capture?.status === "PENDING" ? "processing" : order.status.toLowerCase();

    return {
      id,
      provider: "paypal",
      created: Date.parse(capture?.create_time ?? order.create_time ?? "") || undefined,
      status,
      email: made && funnelSlug === BIBLE_FUNNEL && meta.i === 1 && typeof meta.e === "string"
        ? meta.e : order.payer?.email_address ?? meta.e ?? null,
      amount: Number(unit.amount.value),
      currency,
      items,
      visitorId: typeof meta.n === "string" ? meta.n : null,
      buyerIp: (made as MadeRow | null)?.ip ?? null,
      buyerUa: (made as MadeRow | null)?.ua ?? null,
      offer,
      parent: typeof meta.p === "string" ? meta.p : null,
      name: [order.payer?.name?.given_name, order.payer?.name?.surname].filter(Boolean).join(" ") || null,
      country: typeof meta.c === "string" ? meta.c : null,
      waiver: meta.w === 1,
    };
  } catch {
    return null;
  }
}
