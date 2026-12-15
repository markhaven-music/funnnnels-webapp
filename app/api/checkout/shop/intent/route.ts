import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { isEmail } from "@/lib/contacts";
import { isDryRun } from "@/lib/funnels";
import { currencyFor, visitorCountry } from "@/lib/geo";
import { GIFT_WORDS, applyGift, claimable, hold } from "@/lib/gift";
import { money } from "@/lib/launch";
import { cleanVisitorId } from "@/lib/neoIds";
import { buyerDevice } from "@/lib/buyerDevice";
import { SHOP_SLUG, priceCart } from "@/lib/shop";
import { stripe, stripeConfigured } from "@/lib/stripe";

export const runtime = "nodejs";

// The shop's twin of /api/checkout/intent: the card fields are filled in the
// browser; this prices the cart (`items`: the products' slugs) from the
// database at the visitor's currency and creates the PaymentIntent the
// browser then confirms. Whatever the cart page showed, it can only pay
// today's prices.
//
// With `gift` (a gift card's code, lib/gift.ts; the cart sends it only once a code is applied): the card pays
// what it can and the PaymentIntent is for the rest, with a hold on the card for this payment. A code that is
// wrong, empty or used up is an error, never a payment at the full price. Without `gift` nothing here changes.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (!isDryRun(body) && !stripeConfigured()) {
    return NextResponse.json({ error: "Payments are not connected yet." }, { status: 503 });
  }

  const email = String(body.email ?? "").trim();
  if (!isEmail(email)) {
    return NextResponse.json({ error: "Please enter a valid email." }, { status: 400 });
  }
  const country = visitorCountry(await headers(), body.country);
  const currency = currencyFor(country);
  const cart = await priceCart(body.items, currency).catch((err) => {
    console.error("shop intent: pricing failed", err);
    return { error: "We couldn't start the payment. Please try again." };
  });
  if ("error" in cart) return NextResponse.json({ error: cart.error }, { status: 409 });
  // What the card is charged: the cart, less what a gift card takes off.
  let amount = cart.amount;
  let gift: { code: string; cents: number } | null = null;
  if (body.gift !== undefined) {
    const card = await claimable(body.gift).catch((err) => {
      console.error("shop intent: gift card check failed", err);
      return { error: GIFT_WORDS.failed };
    });
    if ("error" in card) return NextResponse.json({ error: card.error }, { status: 409 });
    const { use, due } = applyGift(cart.amount, card.balance);
    if (use <= 0) return NextResponse.json({ error: GIFT_WORDS.usedUp }, { status: 409 });
    // Nothing left to pay is not a card payment: the cart page sends that order to /api/checkout/shop/gift.
    if (due <= 0) return NextResponse.json({ error: "Your gift card covers this order. Refresh the page to get your downloads." }, { status: 409 });
    amount = due;
    gift = { code: card.code, cents: use };
  }
  // The cart showed a total; if a price changed since, say so instead of
  // charging something the buyer didn't see.
  if (typeof body.expected === "number" && Math.round(body.expected * 100) !== amount) {
    return NextResponse.json(
      {
        error: gift
          ? `Your total changed: it is now ${money(amount / 100, currency)}. Refresh the page and pay again.`
          : `A price just changed: the total is now ${money(cart.amount / 100, currency)}. Check your cart and pay again.`,
        amount: amount / 100,
      },
      { status: 409 },
    );
  }
  if (isDryRun(body)) return NextResponse.json({ dryRun: true, amount, currency, items: cart.items.map((i) => i.slug), ...(gift ? { gift: gift.cents } : {}) });
  const items = cart.items.map((i) => i.slug).join(",");
  if (items.length > 500) {
    return NextResponse.json({ error: "That's too many products for one card payment. Split the order in two." }, { status: 409 });
  }

  const name = [body.firstName, body.lastName]
    .map((v) => String(v ?? "").trim())
    .filter(Boolean)
    .join(" ")
    .slice(0, 80);
  try {
    const intent = await stripe().paymentIntents.create({
      amount,
      currency,
      allowed_payment_method_types: ["card"],
      receipt_email: email,
      description: cart.items.map((i) => i.name).join(" + ").slice(0, 500),
      metadata: {
        funnel: SHOP_SLUG,
        // The products' slugs, comma-separated (lib/orders.ts → order.items).
        items,
        // Lower-case: the customer login finds orders by it (lib/account.ts).
        email: email.toLowerCase(),
        name,
        country,
        withdrawal_waiver: body.waiver === true ? "accepted" : "",
        lang: "en",
        ft_vid: cleanVisitorId(body.ft_vid) || cleanVisitorId((await cookies()).get("ft_vid")?.value),
        // The buyer's IP and browser: neo's fallback when the cookie was lost (lib/buyerDevice.ts).
        ...buyerDevice(req.headers),
        // The gift card and the cents it takes off (lib/orders.ts → order.gift, settled once this is paid).
        ...(gift ? { gift_code: gift.code, gift_cents: String(gift.cents) } : {}),
      },
    });
    if (gift) {
      // The hold, now that the payment has an id. The card can't cover it after all (another order took the
      // balance a moment ago), or the hold can't be written: this payment must not be confirmable.
      const held = await hold(intent.id, gift.code, gift.cents).catch((err) => {
        console.error(`shop intent: no hold for ${intent.id}`, err);
        return null;
      });
      if (!held) {
        // If the cancel fails too, the payment is never handed to the browser (no client secret leaves here).
        await stripe().paymentIntents.cancel(intent.id).catch((err) => console.error(`shop intent: ${intent.id} not cancelled`, err));
        return NextResponse.json({ error: held === false ? GIFT_WORDS.usedUp : GIFT_WORDS.failed }, { status: 409 });
      }
    }
    return NextResponse.json({ clientSecret: intent.client_secret });
  } catch (err) {
    console.error("shop intent failed", err);
    return NextResponse.json({ error: "We couldn't start the payment. Please try again." }, { status: 502 });
  }
}
