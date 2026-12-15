import { checkoutPages, nextStep, offerOf, resolveFunnel } from "@/lib/funnels";
import { after } from "next/server";
import { recordPayPalSale } from "@/lib/analytics";
import { claimForCapture, unclaim } from "@/lib/gift";
import { getOrder, notePayPalVault } from "@/lib/orders";
import { sendSaleToNeo } from "@/lib/neo";
import { noteSale } from "@/lib/sales";
import { saleName } from "@/lib/stripeSales";
import { isPayPalOrderId, paypal, paypalCheckoutUrl, paypalConfigured, PayPalError, vaultOf, type PayPalOrder } from "@/lib/paypal";

export const runtime = "nodejs";

// PayPal sends the buyer here after they approve on PayPal's page:
//   /api/checkout/paypal/return?funnel=jazz-midi-pack&token=<order id>&PayerID=…
// (plus &lang=fr when the buyer paid from a translated page, and for a
// one-click upsell &offer=<id>&paypal_order=<the order it follows>&u=<upsells so far>)
// This takes the money, then hands them to the thank-you page, which asks
// PayPal again whether the order paid: nothing here is trusted on its own.
// Capturing is safe to expose: it only works on an order this server created
// and the buyer approved.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const f = await resolveFunnel(url.searchParams.get("funnel"));
  const orderId = url.searchParams.get("token");
  const pages = f ? checkoutPages(f, url.searchParams.get("lang")) : null;
  if (!f || !pages || !isPayPalOrderId(orderId) || !paypalConfigured()) return redirect(pages ? pages.orderPage : "/");
  const offer = offerOf(f, url.searchParams.get("offer"));
  const parent = url.searchParams.get("paypal_order");

  // An order a gift card took something off (the shop's, lib/gift.ts) is captured only while the card's hold
  // for it stands. If the hold was released (the buyer started another payment with the same card since),
  // PayPal would take the lower price for a balance that went elsewhere: nothing is captured, and the
  // thank-you page says the payment was not completed. Asked by the order's id, whatever `funnel` the
  // address says (it is the visitor's to type); an order without a gift card costs one read and goes on as always.
  const gift = await claimForCapture(orderId);
  if (gift === "gone") {
    console.warn(`paypal capture refused: order ${orderId} lost its gift card hold`);
    return redirect(`${pages.thankYou}?paypal_order=${orderId}`);
  }

  let captured = false;
  let capture: PayPalOrder | null = null;
  try {
    capture = await paypal<PayPalOrder>(`/v2/checkout/orders/${orderId}/capture`, { method: "POST", body: {} });
    captured = true;
  } catch (err) {
    // The buyer's card or bank said no: back to PayPal to pick another source.
    // Logged: it was the one way an approved upsell could go unpaid without a trace.
    if (err instanceof PayPalError && err.issue === "INSTRUMENT_DECLINED") {
      console.warn(`paypal capture declined (INSTRUMENT_DECLINED): order ${orderId}, funnel ${f.slug}${offer ? `, upsell ${offer.id}` : ""}`);
      if (gift === "claimed") await unclaim(orderId);
      return redirect(paypalCheckoutUrl(orderId));
    }
    // A reload or a double redirect: the money is already in. Anything else,
    // the thank-you page shows "not completed" with a way back to checkout.
    if (!(err instanceof PayPalError && err.issue === "ORDER_ALREADY_CAPTURED")) {
      console.error("paypal capture failed", err);
      // No money taken: the gift card's use is a hold again.
      if (gift === "claimed") await unclaim(orderId);
    } else {
      captured = true;
    }
  }
  // PayPal can't list our orders, so dashboard → Analytics counts them from here.
  if (captured) {
    try {
      const paid = await paypal<PayPalOrder>(`/v2/checkout/orders/${orderId}`);
      await recordPayPalSale(paid, pages.lang ?? "en");
      // The buyer's saved PayPal (main orders ask for it), for one-tap upsells.
      if (!offer) {
        const v = vaultOf(capture);
        await notePayPalVault(orderId, v.vaultId || v.customer ? v : vaultOf(paid)).catch((err) => console.error("paypal vault not noted", err));
      }
    } catch (err) {
      console.error("paypal sale not recorded", err);
    }
    // The order too (the receipt email goes from there), once the buyer is on their way,
    // and neo hears of it now: a buyer who leaves on an upsell never reaches the
    // thank-you page that used to tell it (neo dedupes by order id).
    const lang = pages.lang ?? "en";
    after(async () => {
      const order = await getOrder(orderId, f.slug);
      await noteSale(order, f.slug, lang);
      if (order) await sendSaleToNeo(order, saleName(f, order));
    });
  }
  // Next: the upsells (with the order and what was bought so far), then the thank-you page.
  if (offer && isPayPalOrderId(parent)) {
    const u = (url.searchParams.get("u") ?? "").split(",").filter((id) => isPayPalOrderId(id));
    if (captured) u.push(orderId);
    // An offer that ends the funnel (`last`) goes straight to the downloads.
    const next = captured && offer.last ? checkoutPages(f, url.searchParams.get("lang")).thankYou : nextStep(f, url.searchParams.get("lang"), offer.id);
    return redirect(`${next}?paypal_order=${parent}${u.length ? `&u=${u.join(",")}` : ""}`);
  }
  // An upsell the buyer already ticked as an add-on is skipped.
  const owned = captured && f.offers?.length ? ((await getOrder(orderId, f.slug))?.items ?? []) : [];
  return redirect(`${nextStep(f, url.searchParams.get("lang"), null, owned)}?paypal_order=${orderId}`);
}

// Relative on purpose: the buyer arrived through the brand domain
// (m.thegrind.studio forwards /api/checkout/* here) and stays on it.
function redirect(location: string) {
  return new Response(null, { status: 303, headers: { location, "cache-control": "no-store" } });
}
