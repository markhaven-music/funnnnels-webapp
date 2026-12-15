import { createHmac, timingSafeEqual } from "node:crypto";
import type Stripe from "stripe";
import { funnel as drumKit, unlocked as drumKitUnlocked } from "@/app/(funnels)/midi-drum-kit/funnel";
import { funnel as jazz, unlocked as jazzUnlocked } from "@/app/(funnels)/jazz-midi-pack/funnel";
import { funnel as famousBeats } from "@/app/(funnels)/famous-beats-bundle/funnel";
import { funnel as drunkGrooves, unlocked as drunkGroovesUnlocked } from "@/app/(funnels)/drunk-swing-grooves/funnel";
import { funnel as bible, unlocked as bibleUnlocked } from "@/app/(funnels)/midi-drums-bible/funnel";
import { funnel as topHits } from "@/app/(funnels)/top-hits-midi-bundle/funnel";
import { funnel as topHitsChords, unlocked as topHitsChordsUnlocked } from "@/app/(funnels)/top-hits-chords/funnel";
import { resolveFunnel } from "@/lib/funnels";
import { SHOP_HOME } from "@/lib/liveUrl";
import { getOrder, giftOrdersOf, orderFromIntent, type Order } from "@/lib/orders";
import { SHOP_SLUG, orderTitle, shopLabels, type ShopLabel } from "@/lib/shop";
import { stripe, stripeConfigured } from "@/lib/stripe";
import { supabase } from "@/lib/supabase";

// The customer login (m.thegrind.studio/account): a buyer types the email
// they bought with, gets a sign-in link by email, and sees everything bought
// with that email, with its download buttons. No password, no account table:
//   - the link and the session are signed tokens (email, language, expiry);
//   - the purchases are asked to Stripe (metadata.email) and read from
//     paypal_sales, then each one is checked like on the thank-you pages;
//     the shop orders a gift card paid in full are read from `orders`
//     (lib/orders.ts giftOrdersOf: no payment to ask about);
//   - purchases made before funnnnels (ClickFunnels) are rows of
//     legacy_purchases (db/legacy-purchases.sql), downloaded from /shop/download.

export type Lang = "en" | "fr" | "es" | "de" | "it";
export const LANGS: readonly Lang[] = ["en", "fr", "es", "de", "it"];
export const isLang = (l: unknown): l is Lang => LANGS.includes(l as Lang);

export const SESSION_COOKIE = "gs_account";
export const LANG_COOKIE = "gs_lang";
export const SESSION_DAYS = 30;
const LINK_MINUTES = 30;

// Where a buyer finds their downloads again: the thank-you pages link here.
export const ACCOUNT_URL = "https://m.thegrind.studio/account";

// ── Signed tokens ──────────────────────────────────────────────────────────
// ACCOUNT_SECRET if set, otherwise a key derived from the server's Supabase
// secret (never sent anywhere): changing either signs everybody out.
function key(): Buffer {
  const secret = process.env.ACCOUNT_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("ACCOUNT_SECRET (or SUPABASE_SERVICE_ROLE_KEY) is not set");
  return createHmac("sha256", secret).update("grind-account-v1").digest();
}

type Claims = { e: string; l: Lang; x: number; p: "link" | "session" };

const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");
const mac = (body: string) => createHmac("sha256", key()).update(body).digest();

function sign(claims: Claims): string {
  const body = b64(JSON.stringify(claims));
  return `${body}.${b64(mac(body))}`;
}

function verify(token: unknown, purpose: Claims["p"]): Claims | null {
  if (typeof token !== "string" || token.length > 600) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const want = mac(body);
  const got = Buffer.from(sig, "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try {
    const c = JSON.parse(Buffer.from(body, "base64url").toString()) as Claims;
    if (c.p !== purpose || typeof c.e !== "string" || !isLang(c.l) || !(c.x > Date.now())) return null;
    return c;
  } catch {
    return null;
  }
}

export const linkToken = (email: string, lang: Lang) => sign({ e: email, l: lang, x: Date.now() + LINK_MINUTES * 60_000, p: "link" });
export const sessionToken = (email: string, lang: Lang) => sign({ e: email, l: lang, x: Date.now() + SESSION_DAYS * 86_400_000, p: "session" });
export const readLink = (token: unknown) => verify(token, "link");
export const readSession = (token: unknown) => verify(token, "session");
export { LINK_MINUTES };

export const cleanEmail = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase() : "");
export const isEmail = (v: string) => v.length <= 200 && /^[^\s@'"\\]+@[^\s@'"\\]+\.[^\s@'"\\]+$/.test(v);

// ── The products a buyer can own ───────────────────────────────────────────
// Per funnel: what each file key is called, what an order unlocks (bonuses
// come with the pack), the download link, the cover.
type Shelf = {
  product: string;
  labels: Record<string, string>;
  unlocked: (items: string[]) => string[];
  cover: (order: Order) => string;
  download: (order: Order, file: string) => string;
  /** Keys that are a page to open, not a file: their label is the whole button ("Open ORACLE…"), no "Download". */
  plain?: readonly string[];
};

const OFFER_COVERS: Record<string, string> = {
  "famous-beats": "/funnels/midi-drum-kit/bonus-famous.webp",
  "top-hits": "/funnels/top-hits-midi-bundle/product.webp",
  "jazz-pack": "/funnels/jazz-midi-pack/box-520.webp",
  jazz: "/funnels/jazz-midi-pack/box-520.webp",
};

const SHELVES: Record<string, Shelf> = {
  [drumKit.slug]: {
    product: drumKit.product,
    labels: {
      pack: `${drumKit.product} Bundle`,
      ...Object.fromEntries(drumKit.bumps.map((b) => [b.id, b.name])),
      ...Object.fromEntries(drumKit.offers.map((o) => [o.id, o.name])),
      ...drumKit.fileNames,
    },
    unlocked: drumKitUnlocked,
    cover: (o) => (o.offer ? (OFFER_COVERS[o.offer] ?? "/funnels/midi-drum-kit/kit-box.webp") : "/funnels/midi-drum-kit/kit-box.webp"),
    download: (o, file) => `/${drumKit.slug}/download?order=${o.id}&file=${file}`,
  },
  [topHits.slug]: {
    product: topHits.product,
    labels: { pack: topHits.product, ...Object.fromEntries(topHits.bumps.map((b) => [b.id, b.name])) },
    unlocked: (items) => items,
    cover: () => "/funnels/top-hits-midi-bundle/product.webp",
    download: (o, file) => `/${topHits.slug}/download?order=${o.id}&file=${file}`,
  },
  // TOP HITS' new funnel: the bundle comes with its six bonuses, the Jazz upsell with its own.
  [topHitsChords.slug]: {
    product: topHitsChords.product,
    labels: {
      pack: topHitsChords.product,
      ...Object.fromEntries(topHitsChords.bumps.map((b) => [b.id, b.name])),
      ...Object.fromEntries(topHitsChords.offers.map((o) => [o.id, o.name])),
      ...topHitsChords.fileNames,
    },
    unlocked: topHitsChordsUnlocked,
    cover: (o) => (o.offer ? (OFFER_COVERS[o.offer] ?? "/funnels/top-hits-midi-bundle/product.webp") : "/funnels/top-hits-midi-bundle/product.webp"),
    download: (o, file) => `/${topHitsChords.slug}/download?order=${o.id}&file=${file}`,
  },
  [famousBeats.slug]: {
    product: famousBeats.product,
    labels: {
      pack: famousBeats.product,
      ...Object.fromEntries(famousBeats.bumps.map((b) => [b.id, b.name])),
      ...Object.fromEntries(famousBeats.offers.map((o) => [o.id, o.name])),
    },
    unlocked: (items) => items,
    cover: (o) => (o.offer ? (OFFER_COVERS[o.offer] ?? "/funnels/famous-beats-bundle/product.webp") : "/funnels/famous-beats-bundle/product.webp"),
    download: (o, file) => `/${famousBeats.slug}/download?order=${o.id}&file=${file}`,
  },
  [drunkGrooves.slug]: {
    product: drunkGrooves.product,
    labels: {
      pack: drunkGrooves.product,
      ...Object.fromEntries(drunkGrooves.bumps.map((b) => [b.id, b.name])),
      ...Object.fromEntries(drunkGrooves.offers.map((o) => [o.id, o.name])),
      ...drunkGrooves.fileNames,
    },
    unlocked: drunkGroovesUnlocked,
    cover: (o) => (o.offer ? (OFFER_COVERS[o.offer] ?? "/funnels/drunk-swing-grooves/product-600.webp") : "/funnels/drunk-swing-grooves/product-600.webp"),
    download: (o, file) => `/${drunkGrooves.slug}/download?order=${o.id}&file=${file}`,
  },
  // ORACLE (bonus #3, app/(funnels)/midi-drums-bible/oracle) is a page, not a zip: it comes with the pack, and its
  // link opens it with the order (the account and the receipt email list it with the downloads).
  [bible.slug]: {
    product: bible.product,
    labels: {
      pack: bible.product,
      box: "Collector Box (shipped)",
      ...bible.fileNames,
      oracle: "Open ORACLE (Bonus #3): find the right beat for your song",
      "box-address": "Your Collector Box: tell us where to ship it",
    },
    // A Collector Box order also gets the way back to its shipping form (the thank-you page), in the receipt
    // email and the account: a buyer who closed the page before sending the address had no other way (2026-12-13).
    unlocked: (items) => [...bibleUnlocked(items), ...(bibleUnlocked(items).includes("pack") ? ["oracle"] : []), ...(items.includes("box") ? ["box-address"] : [])],
    cover: () => "/funnels/midi-drums-bible/v3/box-glass-640.webp?v=2",
    download: (o, file) =>
      file === "oracle"
        ? `/${bible.slug}/oracle?order=${o.id}`
        : file === "box-address"
          ? `${bible.checkout.thankYou}?${o.id.startsWith("pi_") ? "payment_intent" : "paypal_order"}=${o.id}#box`
          : `/${bible.slug}/download?order=${o.id}&file=${file}`,
    plain: ["oracle", "box-address"],
  },
  [jazz.slug]: {
    product: jazz.product,
    labels: { pack: jazz.product, [jazz.bump.id]: jazz.bump.name, ...Object.fromEntries(jazz.bonuses.map((x) => [x.id, x.name])) },
    unlocked: jazzUnlocked,
    cover: () => "/funnels/jazz-midi-pack/box-520.webp",
    download: (o, file) => `/${jazz.slug}/download?order=${o.id}&file=${file}`,
  },
};

/** An order's downloads with their names, as links on the brand domain (the receipt email, lib/outbox.ts). Null for products without a shelf. */
export function shelfOf(funnel: string, order: Pick<Order, "id" | "items" | "offer">): { name: string; files: { key: string; label: string; href: string; plain?: boolean }[] } | null {
  const shelf = SHELVES[funnel];
  if (!shelf) return null;
  const o = order as Order;
  return {
    name: o.offer ? (shelf.labels[o.offer] ?? o.offer) : shelf.product,
    files: shelf.unlocked(o.items).map((k) => ({ key: k, label: shelf.labels[k] ?? k, href: `${ACCOUNT_URL.replace(/\/account$/, "")}${shelf.download(o, k)}`, plain: shelf.plain?.includes(k) })),
  };
}

// The shop's orders (lib/shop.ts) have no shelf: their products are named in
// the database, and each one is a download of its own.
const owned = (funnel: string) => Boolean(SHELVES[funnel]) || funnel === SHOP_SLUG;
const SHOP_COVER = "/funnels/dashboard/orders.webp"; // for products without a picture

export type Purchase = {
  id: string; // the order's, or legacy:<product>
  funnel: string;
  name: string; // the product, or the upsell bought after it
  date: Date | null; // unknown for some legacy purchases
  lang: string; // the language of the funnel it was bought in
  currency?: string; // what it was paid in (the account shows a MIDI DRUMS BIBLE order's gift card in it)
  cover: string;
  files: { key: string; label: string; href: string }[];
};

/** Everything bought with this email, newest first. */
export async function purchasesOf(email: string): Promise<Purchase[]> {
  const found: { order: Order; funnel: string; date: Date; lang: string }[] = [];

  if (stripeConfigured() && isEmail(email)) {
    const intents: Stripe.PaymentIntent[] = [];
    let page: string | undefined;
    for (let i = 0; i < 5; i++) {
      const res = await stripe().paymentIntents.search({ query: `status:'succeeded' AND metadata['email']:'${email}'`, limit: 100, ...(page ? { page } : {}) });
      intents.push(...res.data);
      if (!res.has_more || !res.next_page) break;
      page = res.next_page;
    }
    for (const intent of intents) {
      if (!owned(intent.metadata.funnel)) continue;
      found.push({ order: orderFromIntent(intent), funnel: intent.metadata.funnel, date: new Date(intent.created * 1000), lang: intent.metadata.lang || "en" });
    }
  }

  const { data: rows } = isEmail(email)
    ? await supabase()
        .from("paypal_sales")
        .select("order_id, funnel, lang, created_at")
        .or(`email.eq."${email}",payer_email.eq."${email}"`)
        .limit(200)
    : { data: [] };
  const paypal = await Promise.all(
    (rows ?? [])
      .filter((r) => owned(r.funnel))
      .map(async (r) => ({ order: await getOrder(r.order_id, r.funnel), funnel: r.funnel as string, date: new Date(r.created_at), lang: r.lang as string })),
  );
  for (const p of paypal) if (p.order?.status === "succeeded") found.push({ ...p, order: p.order });

  // The shop orders a gift card paid in full (lib/gift.ts): in no Stripe search and no paypal_sales row.
  const gifted = isEmail(email)
    ? await giftOrdersOf(email).catch((err) => {
        console.error("account: gift card orders", err instanceof Error ? err.message : err);
        return [];
      })
    : [];
  found.push(...gifted.filter((p) => owned(p.funnel)));

  // Newest order first, each followed by the one-click upsells bought after it.
  const byDate = (a: { date: Date }, b: { date: Date }) => b.date.getTime() - a.date.getTime();
  const mains = found.filter((p) => !p.order.offer).sort(byDate);
  const ids = new Set(mains.map((p) => p.order.id));
  const ordered = [
    ...mains.flatMap((m) => [m, ...found.filter((p) => p.order.offer && p.order.parent === m.order.id).sort((a, b) => -byDate(a, b))]),
    ...found.filter((p) => p.order.offer && !ids.has(p.order.parent ?? "")).sort(byDate),
  ];
  const shop = await shopLabels(found.filter((p) => p.funnel === SHOP_SLUG).flatMap((p) => p.order.items)).catch((): Record<string, ShopLabel> => ({}));
  // The add-ons' and upsells' names as dashboard → Products has them (one added there is on no shelf).
  const names: Record<string, Record<string, string>> = Object.fromEntries(
    await Promise.all(
      [...new Set(found.map((p) => p.funnel).filter((f) => SHELVES[f]))].map(async (slug) => {
        const f = await resolveFunnel(slug).catch(() => undefined);
        return [slug, Object.fromEntries([...(f?.bumps ?? []), ...(f?.offers ?? [])].map((x) => [x.id, x.name]))] as const;
      }),
    ),
  );
  const current = ordered.map(({ order, funnel, date, lang }) => {
      if (funnel === SHOP_SLUG) {
        return {
          id: order.id,
          funnel,
          date,
          lang,
          name: orderTitle(order.items, shop),
          cover: order.items.map((k) => shop[k]?.image?.sm).find(Boolean) ?? SHOP_COVER,
          files: order.items.map((k) => ({ key: k, label: shop[k]?.name ?? k, href: `${SHOP_HOME}/shop/download?order=${order.id}&file=${k}` })),
        };
      }
      const shelf = SHELVES[funnel];
      const label = (k: string) => names[funnel]?.[k] ?? shelf.labels[k] ?? k;
      return {
        id: order.id,
        funnel,
        date,
        lang,
        name: order.offer ? label(order.offer) : shelf.product,
        currency: order.currency,
        cover: shelf.cover(order),
        files: shelf.unlocked(order.items).map((k) => ({ key: k, label: label(k), href: shelf.download(order, k), plain: shelf.plain?.includes(k) })),
      };
    });
  return [...current, ...(await legacyPurchases(email))];
}

// ── Bought before funnnnels ────────────────────────────────────────────────
// A catalog product each, after the funnnnels orders (they're older). The
// download link has no order: /shop/download checks the signed-in session
// against legacy_purchases (ownsLegacy).
async function legacyPurchases(email: string): Promise<Purchase[]> {
  if (!isEmail(email)) return [];
  const { data, error } = await supabase().from("legacy_purchases").select("product, bought_at").eq("email", email).order("bought_at", { ascending: false, nullsFirst: false });
  if (error) {
    console.error("account: legacy purchases", error.message);
    return [];
  }
  const rows = data ?? [];
  const labels = await shopLabels(rows.map((r) => r.product)).catch((): Record<string, ShopLabel> => ({}));
  return rows.map((r) => ({
    id: `legacy:${r.product}`,
    funnel: "legacy",
    name: labels[r.product]?.name ?? r.product,
    date: r.bought_at ? new Date(r.bought_at) : null,
    lang: "", // not known: the account keeps the sign-in's language
    cover: labels[r.product]?.image?.sm ?? SHOP_COVER,
    files: [{ key: r.product, label: labels[r.product]?.name ?? r.product, href: `/shop/download?file=${r.product}` }],
  }));
}

/** Whether this email bought this catalog product before funnnnels. */
export async function ownsLegacy(email: string, product: string): Promise<boolean> {
  if (!isEmail(email)) return false;
  const { data, error } = await supabase().from("legacy_purchases").select("product").eq("email", email).eq("product", product).maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

/** The language a buyer bought in most recently: their account's language. */
export const purchaseLang = (purchases: Purchase[]): Lang | null => {
  const l = purchases[0]?.lang;
  return isLang(l) ? l : null;
};

// ── One sign-in email per address per minute ───────────────────────────────
export async function mayEmail(email: string): Promise<boolean> {
  const db = supabase();
  const { data } = await db.from("account_logins").select("sent_at").eq("email", email).maybeSingle();
  if (data && Date.now() - new Date(data.sent_at).getTime() < 60_000) return false;
  await db.from("account_logins").upsert({ email, sent_at: new Date().toISOString() });
  return true;
}
