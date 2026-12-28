import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { isEmail } from "@/lib/contacts";
import { checkoutPhase, isDryRun, orderAmount, orderDescription, pickedBumps, requestNow, resolveFunnel, upsellsOn } from "@/lib/funnels";
import { money } from "@/lib/launch";
import { currencyFor, visitorCountry } from "@/lib/geo";
import { stripe, stripeConfigured } from "@/lib/stripe";
import { cleanVariant } from "@/app/(funnels)/midi-drum-kit/abtest";
import { withBlackFriday } from "@/lib/blackFriday";
import { withPersonalDeal } from "@/lib/personalDealCheck";
import { cleanVisitorId } from "@/lib/neoIds";
import { buyerDevice } from "@/lib/buyerDevice";
import { EARLY_COOKIE, EG_COOKIE, bibleCheckoutError } from "@/lib/bibleGate";
import { funnel as bible } from "@/app/(funnels)/midi-drums-bible/funnel";
import { alreadyOwnedError } from "@/lib/alreadyOwned";
import { bonusCookieFor, orderBonus, readStart } from "@/lib/bonusClock";

export const runtime = "nodejs";

// Step 2 of the checkout: the card form is already filled in the browser;
// this creates the PaymentIntent the browser then confirms. The amount and
// currency are worked out here from the funnel and the visitor's country —
// whatever the browser displayed, it can only ever pay the real price.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  // The Black Friday pages (lib/blackFriday.ts): 9.99 until Black Friday ends, then the regular price.
  const f = withBlackFriday(await resolveFunnel(body.funnel), cleanVariant(body.variant));
  // The shop prices a cart: /api/checkout/shop/*.
  if (!f || f.kind === "shop") return NextResponse.json({ error: "Unknown funnel" }, { status: 404 });
  // Launches: no sales before the cart opens; the early-bird price only until its deadline.
  const now = requestNow(body);
  if (checkoutPhase(f, now) === "waitlist") {
    return NextResponse.json({ error: "The cart isn't open yet." }, { status: 403 });
  }
  if (!isDryRun(body) && !stripeConfigured()) {
    return NextResponse.json({ error: "Payments are not connected yet." }, { status: 503 });
  }

  const email = String(body.email ?? "").trim();
  if (!isEmail(email)) {
    return NextResponse.json({ error: "Please enter a valid email." }, { status: 400 });
  }
  // A personal price (lib/personalDeals.ts): only for its funnel, its buyer's email, until its date.
  const deal = withPersonalDeal(f, cleanVariant(body.variant), email, now);
  if (deal.error) return NextResponse.json({ error: deal.error }, { status: 403 });
  const bumps = pickedBumps(f, body);
  // MIDI DRUMS BIBLE: the launch hours, the list's head start and the 10 Collector Boxes (lib/bibleGate.ts).
  if (f.slug === bible.slug) {
    if (Array.isArray(body.bumps) && body.bumps.some((id: unknown) => !bumps.some(b => b.id === id))) {
      return NextResponse.json({ error: "The extras have changed. Reload the page and check your order before paying." }, { status: 409 });
    }
    const jar = await cookies();
    const no = await bibleCheckoutError({ now, early: jar.get(EARLY_COOKIE)?.value, eg: jar.get(EG_COOKIE)?.value, email, bumps: bumps.map((b) => b.id) });
    if (no) return NextResponse.json(no, { status: 403 });
  }
  // Already theirs (lib/alreadyOwned.ts): their files, not a second charge.
  const owned = await alreadyOwnedError(email, f);
  if (owned) return NextResponse.json({ error: owned, owned: true }, { status: 409 });
  // The 5-minute bonus of the Drum Kit's and Jazz's order pages (lib/bonusClock.ts): free, so not in the amount.
  const bonusName = bonusCookieFor(f.slug);
  const bonusCookie = bonusName ? (await cookies()).get(bonusName)?.value : undefined;
  const bonus = orderBonus(f, body, bonusCookie, bumps);
  // When this buyer's 5 minutes started (ms), for Analytics → 5-minute bonus: how long they took to pay.
  const bonusStart = bonusName ? readStart(bonusCookie) : null;
  if (bonus.expired) return NextResponse.json({ error: bonus.expired, bonusExpired: true }, { status: 409 });
  const country = visitorCountry(await headers(), body.country);
  // The code funnels charge pounds and francs too (lib/geo.ts); a launch kit euros or dollars, as its page showed.
  const currency = currencyFor(country, f.kind === "code");
  const name = [body.firstName, body.lastName]
    .map((v) => String(v ?? "").trim())
    .filter(Boolean)
    .join(" ")
    .slice(0, 80);
  const amount = orderAmount(deal.f, currency, bumps, now);
  // The page showed a total; if the price changed since (the early-bird just
  // ended), say so instead of charging something the buyer didn't see.
  if (typeof body.expected === "number" && Math.round(body.expected * 100) !== amount) {
    return NextResponse.json(
      { error: `The price just changed: it's now ${money(amount / 100, currency)}. Check the total and pay again.`, amount: amount / 100 },
      { status: 409 },
    );
  }
  if (isDryRun(body)) return NextResponse.json({ dryRun: true, amount, currency, phase: checkoutPhase(f, now), bonus: bonus.item });

  try {
    // With one-click upsells after the order, the card is kept on a customer
    // so each "Okay, add to my order" charges it without asking again.
    const keepCard = upsellsOn(f);
    const customer = keepCard ? await stripe().customers.create({ email, name: name || undefined, metadata: { funnel: f.slug } }) : null;
    const intent = await stripe().paymentIntents.create({
      amount,
      currency,
      ...(customer ? { customer: customer.id, setup_future_usage: "off_session" as const } : {}),
      // Cards, matching the checkout's card fields (Apple Pay / Google Pay are cards); Affirm and Klarna too where
      // the funnel offers them (the MIDI DRUMS BIBLE: tabs next to the card). Never with a kept card.
      allowed_payment_method_types: f.slug === bible.slug && !customer ? ["card", ...bible.payLater] : ["card"],
      receipt_email: email,
      description: orderDescription(f, bonus.item ? [...bumps, bonus.item] : bumps),
      metadata: {
        funnel: f.slug,
        // The add-ons' ids, comma-separated (one for single-bump products), the free bonus included.
        bump: [...bumps, ...(bonus.item ? [bonus.item] : [])].map((b) => b.id).join(","),
        // The add-on given free by the 5-minute bonus, if any.
        bonus: bonus.item?.id ?? "",
        bonus_start: bonusStart ? String(bonusStart) : "",
        // Lower-case: the customer login finds orders by it (lib/account.ts).
        email: email.toLowerCase(),
        name,
        country,
        withdrawal_waiver: body.waiver === true ? "accepted" : "",
        // The A/B test variant the buyer saw (e.g. the button colour), if any.
        variant: cleanVariant(body.variant),
        // The page's language ("fr" for /fr/midi-drum-kit), for Analytics.
        lang: typeof body.lang === "string" && f.langs?.includes(body.lang) ? body.lang : "en",
        // neo's visitor id (its snippet adds it to the form, and sets the cookie), for lib/neo.ts.
        ft_vid: cleanVisitorId(body.ft_vid) || cleanVisitorId((await cookies()).get("ft_vid")?.value),
        // The buyer's IP and browser: neo's fallback when the cookie was lost (lib/buyerDevice.ts).
        ...buyerDevice(req.headers),
      },
    });
    return NextResponse.json({ clientSecret: intent.client_secret });
  } catch (err) {
    console.error("checkout intent failed", err);
    return NextResponse.json(
      { error: "We couldn't start the payment. Please try again." },
      { status: 502 },
    );
  }
}
