import { inviteBuyer } from "@/lib/bibleInvites";
import type { Currency } from "@/lib/geo";
import { BIBLE_FUNNEL } from "@/lib/bibleCounts";
import { productsOfOrders, ownsTags } from "@/lib/catalog";
import { upsertContact } from "@/lib/contacts";
import { resolveFunnel } from "@/lib/funnels";
import { noteGift, settle } from "@/lib/gift";
import type { Order } from "@/lib/orders";
import { SHOP_SLUG } from "@/lib/shop";
import { supabase } from "@/lib/supabase";

// Every paid order, saved once in `orders` (db/orders.sql + db/email.sql):
// what the dashboard's Orders panel lists, what the receipt email is sent
// from (lib/outbox.ts, a few minutes later so the one-click upsells bought
// right after ride in the same email), and how the abandoned-checkout
// reminder knows someone bought.
//
// Called from every place that learns about a payment: the page Stripe sends
// a card buyer back to, a one-click upsell's charge, the email job's sweep of
// Stripe (lib/stripeSales.ts), the Stripe webhook, the PayPal return, and the
// thank-you pages. Safe to call again and again for the same order: true only
// the first time.
//
// Stripe or PayPal stays the judge of whether an order paid: downloads ask
// them, never this table.
export async function recordSale(order: Order, funnel: string, lang?: string | null): Promise<boolean> {
  if (order.status !== "succeeded") return false;
  const f = await resolveFunnel(funnel);
  if (!f) return false;
  const email = order.email?.trim().toLowerCase() || null;
  const language = order.lang || lang || "en";

  const { data: inserted, error } = await supabase()
    .from("orders")
    .upsert(
      {
        id: order.id,
        provider: order.provider,
        funnel,
        items: order.items,
        amount_cents: Math.round(order.amount * 100),
        currency: order.currency,
        email,
        name: order.name ?? null,
        country: order.country ?? null,
        status: order.status,
        withdrawal_waiver: order.waiver ?? false,
        lang: language,
        offer: order.offer,
        parent: order.parent,
      },
      { onConflict: "id", ignoreDuplicates: true },
    )
    .select("id");
  if (error) throw error;

  // Gift cards (lib/gift.ts), every time and not only the first, so a step that failed once is done on the next
  // call: a paid shop order that was started with a card turns its hold into a use (a card payment says so in
  // its metadata, a PayPal order has a row of its own or nothing happens), and a MIDI DRUMS BIBLE order earns
  // its card. Never in the way of the order itself: a failure is logged and the order stays recorded.
  try {
    if (funnel === SHOP_SLUG && (order.gift || order.provider === "paypal")) await settle(order.id, order.gift);
  } catch (err) {
    console.error(`order ${order.id}: its gift card's hold was not settled`, err);
  }
  if (funnel === BIBLE_FUNNEL) await noteGift(order, funnel);

  // Private BIBLE series. This cannot block a receipt or change marketing consent.
  if (f.brand === "GRIND STUDIO") {
    await inviteBuyer(order, funnel).catch(() => console.error("BIBLE invitation registration failed"));
  }

  // A new buyer: tag them (which can start a sequence, db/email.sql).
  if (inserted?.length && email) {
    try {
      // The shop also tags what was bought (buyer-shop-<slug>), for emails to its buyers.
      // owns-<product> for everything the order brings, add-ons and upsells too (lib/catalog.ts
      // productsOfOrders): sequences selling a product exit on it, and nobody is sold what they have.
      const owns = ownsTags(await productsOfOrders([{ funnel, items: order.items }]).catch(() => new Set<string>()));
      const tags = [...f.checkout.buyerTags, ...(f.kind === "shop" ? order.items.map((s) => `buyer-shop-${s}`) : []), ...owns];
      await upsertContact({ email, name: order.name ?? undefined, source: funnel, tags, lang: language });
    } catch (err) {
      console.error(`order ${order.id}: tagging the buyer failed`, err);
    }
  }
  return Boolean(inserted?.length);
}

/** recordSale for pages and routes: never throws, only logs. */
export async function noteSale(order: Order | null, funnel: string, lang?: string | null): Promise<void> {
  if (!order) return;
  try {
    await recordSale(order, funnel, lang);
  } catch (err) {
    console.error(`recording order ${order.id} failed`, err);
  }
}

/** Has this email paid for this product (any provider)? */
export async function hasPaidOrder(funnel: string, email: string): Promise<boolean> {
  const { count, error } = await supabase()
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("funnel", funnel)
    .eq("email", email.trim().toLowerCase())
    .eq("status", "succeeded");
  if (error) throw error;
  return (count ?? 0) > 0;
}

// ─── dashboard ─────────────────────────────────────────────────────

export type OrderRow = {
  id: string;
  provider: "stripe" | "paypal" | "gift";
  funnel: string;
  items: string[];
  amountCents: number;
  currency: Currency;
  email: string | null;
  name: string | null;
  country: string | null;
  lang: string;
  offer: string | null;
  parent: string | null;
  emailSentAt: string | null;
  emailError: string | null;
  createdAt: string;
};

export async function listOrders(limit = 1000): Promise<OrderRow[]> {
  const { data, error } = await supabase().from("orders").select("*").order("created_at", { ascending: false }).limit(limit);
  if (error) throw error;
  return (data ?? []).map(toOrderRow);
}

/** One buyer's orders, newest first (dashboard → Support). */
export async function ordersByEmail(email: string): Promise<OrderRow[]> {
  const { data, error } = await supabase().from("orders").select("*").ilike("email", email.replace(/[%_\\]/g, "\\$&")).order("created_at", { ascending: false }).limit(100);
  if (error) throw error;
  return (data ?? []).map(toOrderRow);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toOrderRow(r: any): OrderRow {
  return {
    id: r.id,
    provider: r.provider,
    funnel: r.funnel,
    items: r.items ?? [],
    amountCents: r.amount_cents,
    currency: r.currency,
    email: r.email,
    name: r.name,
    country: r.country,
    lang: r.lang,
    offer: r.offer,
    parent: r.parent,
    emailSentAt: r.email_sent_at,
    emailError: r.email_error,
    createdAt: r.created_at,
  };
}
