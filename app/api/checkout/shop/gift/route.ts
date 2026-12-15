import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { isEmail } from "@/lib/contacts";
import { isDryRun } from "@/lib/funnels";
import { currencyFor, visitorCountry } from "@/lib/geo";
import { GIFT_WORDS, applyGift, claimable, lookup, release, spend } from "@/lib/gift";
import { money } from "@/lib/launch";
import type { Order } from "@/lib/orders";
import { recordSale } from "@/lib/sales";
import { SHOP_SLUG, priceCart } from "@/lib/shop";

export const runtime = "nodejs";

// The gift card in the shop's cart (lib/gift.ts; a launch-week buyer of the MIDI DRUMS BIBLE has one).
//
//   GET ?code=BIBLE-XXXX-XXXX → { balance } in cents, or { error } in plain words. Nothing about who owns the
//   card ever leaves the server.
//
//   POST { items, email, gift, country, expected?, waiver? } → { orderId }: an order the card pays in full.
//   No Stripe, no PayPal: the use is written to the card (gift_use(), which refuses what the card can't cover),
//   then the order is recorded like every sale (lib/sales.ts recordSale: provider "gift", amount 0, funnel
//   "shop", items = the slugs), under an id gf_… that /shop/thank-you?gift_order=… and /shop/download resolve
//   from the database (lib/orders.ts getOrder). When something is left to pay this answers 409: that order
//   goes through /api/checkout/shop/intent or …/paypal with the same `gift`.

const NO_STORE = { "cache-control": "no-store" };

export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get("code");
  try {
    const card = await lookup(code);
    if ("error" in card) return NextResponse.json({ error: card.error }, { status: 404, headers: NO_STORE });
    return NextResponse.json({ balance: card.balance }, { headers: NO_STORE });
  } catch (err) {
    console.error("shop gift: lookup failed", err);
    return NextResponse.json({ error: GIFT_WORDS.failed }, { status: 502, headers: NO_STORE });
  }
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const email = String(body.email ?? "").trim();
  if (!isEmail(email)) {
    return NextResponse.json({ error: "Please enter a valid email." }, { status: 400 });
  }
  const country = visitorCountry(await headers(), body.country);
  const currency = currencyFor(country);
  const cart = await priceCart(body.items, currency).catch((err) => {
    console.error("shop gift: pricing failed", err);
    return { error: "We couldn't make your order. Please try again." };
  });
  if ("error" in cart) return NextResponse.json({ error: cart.error }, { status: 409 });
  // The cart showed a total; if a price changed since, say so before the card is touched.
  if (typeof body.expected === "number" && Math.round(body.expected * 100) !== cart.amount) {
    return NextResponse.json(
      { error: `A price just changed: the total is now ${money(cart.amount / 100, currency)}. Refresh the page and check your cart.`, amount: cart.amount / 100 },
      { status: 409 },
    );
  }

  const card = await claimable(body.gift).catch((err) => {
    console.error("shop gift: gift card check failed", err);
    return { error: GIFT_WORDS.failed };
  });
  if ("error" in card) return NextResponse.json({ error: card.error }, { status: 409 });
  const { use, due } = applyGift(cart.amount, card.balance);
  if (use <= 0) return NextResponse.json({ error: GIFT_WORDS.usedUp }, { status: 409 });
  if (due > 0) {
    return NextResponse.json(
      { error: `Your gift card doesn't cover this order any more: ${money(due / 100, currency)} is left to pay. Refresh the page and pay the rest.`, due: due / 100 },
      { status: 409 },
    );
  }
  const items = cart.items.map((i) => i.slug);
  if (isDryRun(body)) return NextResponse.json({ dryRun: true, amount: 0, currency, items, gift: use });

  const orderId = `gf_${randomBytes(16).toString("hex")}`;
  try {
    // The card first: it is the one thing that can run out. False: another order took the balance a moment ago.
    if (!(await spend(orderId, card.code, use))) return NextResponse.json({ error: GIFT_WORDS.usedUp }, { status: 409 });
  } catch (err) {
    console.error("shop gift: the use was not written", err);
    return NextResponse.json({ error: GIFT_WORDS.failed }, { status: 502 });
  }
  const order: Order = {
    id: orderId,
    provider: "gift",
    status: "succeeded",
    email: email.toLowerCase(),
    amount: 0,
    currency,
    items,
    visitorId: null,
    offer: null,
    parent: null,
    name: null,
    country,
    lang: "en",
    waiver: body.waiver === true,
  };
  try {
    if (!(await recordSale(order, SHOP_SLUG, "en"))) throw new Error("the order was not recorded");
  } catch (err) {
    // No order, so the card gets its cents back (and without its 'used' row the id opens no download).
    console.error(`shop gift: order ${orderId} failed`, err);
    await release(orderId).catch((e) => console.error(`shop gift: the use of ${orderId} was not given back`, e));
    return NextResponse.json({ error: "We couldn't make your order. Nothing was taken from your gift card. Please try again." }, { status: 502 });
  }
  return NextResponse.json({ orderId });
}
