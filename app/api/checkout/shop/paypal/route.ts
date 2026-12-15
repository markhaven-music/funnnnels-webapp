import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { BRAND } from "@/app/(funnels)/_kit/brand";
import { isEmail } from "@/lib/contacts";
import { isDryRun } from "@/lib/funnels";
import { currencyFor, visitorCountry, priceIn } from "@/lib/geo";
import { GIFT_WORDS, applyGift, claimable, hold, release } from "@/lib/gift";
import { money, toCents } from "@/lib/launch";
import { cleanVisitorId } from "@/lib/neoIds";
import { notePayPalOrder } from "@/lib/orders";
import { buyerDevice } from "@/lib/buyerDevice";
import { paypal, paypalConfigured, paypalValue, returnOrigin, type PayPalOrder } from "@/lib/paypal";
import { SHOP_SLUG, priceCart } from "@/lib/shop";

export const runtime = "nodejs";

// The PayPal twin of /api/checkout/shop/intent, like /api/checkout/paypal for
// the funnels: it creates the order with one line per product (sku = its
// slug), records what it sells (lib/orders.ts notePayPalOrder: the proof the
// order is ours, which the download asks for) and hands back
// PayPal's page for approving it. PayPal then sends the buyer to
// /api/checkout/paypal/return?funnel=shop, which takes the money and goes on
// to /shop/thank-you.
//
// With `gift` (a gift card's code, lib/gift.ts): the order keeps its lines at their prices and takes the card's
// part off as PayPal's `discount`, the record (notePayPalOrder) has what PayPal is asked to charge, and the
// card gets a hold for this order. The return captures it only while that hold stands (claimForCapture).
// A code that is wrong, empty or used up is an error, never an order at the full price.

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  if (!isDryRun(body) && !paypalConfigured()) {
    return NextResponse.json({ error: "PayPal is not connected yet." }, { status: 503 });
  }

  const email = String(body.email ?? "").trim();
  if (!isEmail(email)) {
    return NextResponse.json({ error: "Please enter a valid email." }, { status: 400 });
  }
  const country = visitorCountry(await headers(), body.country);
  const currency = currencyFor(country);
  const cart = await priceCart(body.items, currency).catch((err) => {
    console.error("shop paypal: pricing failed", err);
    return { error: "We couldn't start the PayPal payment. Please try again." };
  });
  if ("error" in cart) return NextResponse.json({ error: cart.error }, { status: 409 });
  // What PayPal is asked for: the cart, less what a gift card takes off.
  let amount = cart.amount;
  let gift: { code: string; cents: number } | null = null;
  if (body.gift !== undefined) {
    const card = await claimable(body.gift).catch((err) => {
      console.error("shop paypal: gift card check failed", err);
      return { error: GIFT_WORDS.failed };
    });
    if ("error" in card) return NextResponse.json({ error: card.error }, { status: 409 });
    const { use, due } = applyGift(cart.amount, card.balance);
    if (use <= 0) return NextResponse.json({ error: GIFT_WORDS.usedUp }, { status: 409 });
    // Nothing left to pay is not a PayPal order: the cart page sends that order to /api/checkout/shop/gift.
    if (due <= 0) return NextResponse.json({ error: "Your gift card covers this order. Refresh the page to get your downloads." }, { status: 409 });
    amount = due;
    gift = { code: card.code, cents: use };
  }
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

  const origin = returnOrigin(body.origin);
  // custom_id (127 characters): what the thank-you page and Analytics need,
  // then neo's visitor id, then the step-1 email, as they fit.
  const meta = { f: SHOP_SLUG, w: body.waiver === true ? 1 : 0, c: country };
  const vid = cleanVisitorId(body.ft_vid) || cleanVisitorId((await cookies()).get("ft_vid")?.value);
  const fits = (m: object) => (JSON.stringify(m).length <= 127 ? JSON.stringify(m) : null);
  const customId =
    fits({ ...meta, ...(vid ? { n: vid } : {}), e: email }) ?? fits({ ...meta, ...(vid ? { n: vid } : {}) }) ?? fits({ ...meta, e: email }) ?? JSON.stringify(meta);
  const code = currency.toUpperCase();

  try {
    const order = await paypal<PayPalOrder>("/v2/checkout/orders", {
      method: "POST",
      body: {
        intent: "CAPTURE",
        purchase_units: [
          {
            reference_id: SHOP_SLUG,
            custom_id: customId,
            description: cart.items.map((i) => i.name).join(" + ").slice(0, 127),
            amount: {
              currency_code: code,
              value: paypalValue(amount),
              // item_total less discount must equal the value: the lines keep their prices, the gift card is the discount.
              breakdown: {
                item_total: { currency_code: code, value: paypalValue(cart.amount) },
                ...(gift ? { discount: { currency_code: code, value: paypalValue(gift.cents) } } : {}),
              },
            },
            items: cart.items.map((i) => ({
              name: i.name.slice(0, 127),
              sku: i.slug,
              quantity: "1",
              category: "DIGITAL_GOODS",
              unit_amount: { currency_code: code, value: paypalValue(toCents(priceIn(i.price, currency))) },
            })),
          },
        ],
        payment_source: {
          paypal: {
            email_address: email,
            experience_context: {
              brand_name: BRAND.name,
              shipping_preference: "NO_SHIPPING",
              user_action: "PAY_NOW",
              // PayPal appends ?token=<order id>&PayerID=… to both.
              return_url: `${origin}/api/checkout/paypal/return?funnel=${SHOP_SLUG}`,
              cancel_url: `${origin}/shop/cart`,
            },
          },
        },
      },
    });
    const approve = order.links?.find((l) => l.rel === "payer-action" || l.rel === "approve");
    if (!approve) throw new Error(`PayPal order ${order.id} came back without an approval link`);
    if (gift) {
      // The hold, now that the order has an id. Without it the buyer never gets PayPal's page for this order
      // (and a card that couldn't cover it leaves the order a 'released' row, which the return refuses to capture).
      const held = await hold(order.id, gift.code, gift.cents).catch((err) => {
        console.error(`shop paypal: no hold for ${order.id}`, err);
        return null;
      });
      if (!held) return NextResponse.json({ error: held === false ? GIFT_WORDS.usedUp : GIFT_WORDS.failed }, { status: 409 });
    }
    try {
      await notePayPalOrder({ id: order.id, funnel: SHOP_SLUG, amountCents: amount, currency, items: cart.items.map((i) => i.slug), ...buyerDevice(req.headers) });
    } catch (err) {
      // Not recorded, so never handed to the buyer: the card gets its cents back.
      if (gift) await release(order.id).catch((e) => console.error(`shop paypal: hold of ${order.id} not released`, e));
      throw err;
    }
    return NextResponse.json({ orderId: order.id, approveUrl: approve.href });
  } catch (err) {
    console.error("shop paypal order failed", err);
    return NextResponse.json({ error: "We couldn't start the PayPal payment. Please try again." }, { status: 502 });
  }
}
