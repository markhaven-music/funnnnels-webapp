import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cookies } from "next/headers";
import { EARLY_COOKIE, biblePhase, boxOpen, verifyEarly } from "@/lib/bibleGate";
import { getFunnel, nextStep, resolveFunnel } from "@/lib/funnels";
import { money } from "@/lib/launch";
import { CURRENCIES, type Currency } from "@/lib/geo";
import { OrderForm } from "../../../top-hits-midi-bundle/OrderForm";
import { Check } from "../../../top-hits-midi-bundle/sections";
import { Tracking } from "../../../top-hits-midi-bundle/Tracking";
import base from "../../../top-hits-midi-bundle/order.module.css";
import dk from "../../../midi-drum-kit/order.module.css";
import { poppins } from "../../../midi-drum-kit/fonts";
import { Beacon } from "../../../Beacon";
import { withSkin } from "../../../skin";
import { fill, wordsFor } from "@/lib/words";
import { ORDER } from "../../words";
import { B } from "../../../top-hits-midi-bundle/Lines";
import { funnel } from "../../funnel";
import { fontVars, inter } from "../../../famous-beats-bundle/fonts";
import { orderOffer } from "../../offer";
import skin from "../../../famous-beats-bundle/order.module.css";
import green from "../green.module.css";

// The MIDI DRUMS BIBLE order page: Drunk Swing Grooves' (TOP HITS' template with the MIDI Drum Kit's
// form), with this pack's picture, words and the Collector Box. Rendered on every visit, because it
// follows the launch (lib/bibleGate.ts): before 11 AM New York on Dec 21 it sends you back to the sales
// page, from 11 AM only the early-access list (its signed cookie) gets in, from 12 PM everyone, and when the launch week is over (Dec 28 05:00 UTC) it sends you back again: the pack is off sale; the box
// shows while fewer than 10 are paid and the launch week lasts. ?preview=open: the owner's look at any time
// (the checkout APIs still refuse a payment before the hour).

export const dynamic = "force-dynamic";

const FALLBACK_COUNTRY: Record<Currency, string> = { eur: "IT", usd: "US", gbp: "GB", chf: "CH" };
const IMG = "/funnels/top-hits-midi-bundle";
const FB = "/funnels/famous-beats-bundle";
const s = withSkin(base, skin);
const IMG_OWN = "/funnels/midi-drums-bible";


export const metadata: Metadata = {
  title: "Order the MIDI DRUMS BIBLE",
  robots: { index: false, follow: false },
};

export default async function OrderPage({ params, searchParams }: { params: Promise<{ currency: string }>; searchParams: Promise<{ preview?: string }> }) {
  const { currency } = (await params) as { currency: Currency };
  if (!CURRENCIES.includes(currency)) notFound();
  const preview = (await searchParams).preview === "open";
  const phase = biblePhase();
  const early = verifyEarly((await cookies()).get(EARLY_COOKIE)?.value);
  if (!preview && (phase === "before" || phase === "closed" || (phase === "early" && !early))) redirect(`/${funnel.slug}`);
  const withBox = (preview && funnel.boxCap > 0) || (await boxOpen()); // boxCap 0: no box, in the preview too
  // What it sells, as dashboard → Products has it (../../offer.ts); saving there revalidates the page.
  const product = (await resolveFunnel(funnel.slug)) ?? getFunnel(funnel.slug)!;
  // Its words, with the dashboard's edits (funnel map → Edit).
  const w = await wordsFor(funnel.slug, "order", ORDER, { strict: true });
  const offer = await orderOffer(currency, product, w.bumps, withBox);

  const box = offer.bumps.find((b) => b.id === "box");

  return (
    <main className={`${s.page} ${green.green} ${fontVars} ${inter.variable} ${poppins.variable}`}>
      <Tracking value={offer.price} currency={currency} event={null} product={funnel.product} />
      <Beacon funnel={funnel.slug} page="order" />
      <div className={`${base.redbar} ${skin.dk}`}>
        <B text={fill(w.redbar, { price: money(offer.price, currency) })} />
        {box && <> · Optional Collector Box +{money(box.price, currency)} (10 total)</>}
      </div>
      <header className={s.header}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={s.logo} src="/funnels/drunk-swing-grooves/logo.webp" alt="GRIND STUDIO" width={236} height={28} />
      </header>

      <div className={s.secure}>
        <svg viewBox="0 0 448 512" aria-hidden>
          <path
            fill="currentColor"
            d="M400 224h-24v-72C376 68.2 307.8 0 224 0S72 68.2 72 152v72H48c-26.5 0-48 21.5-48 48v192c0 26.5 21.5 48 48 48h352c26.5 0 48-21.5 48-48V272c0-26.5-21.5-48-48-48zm-104 0H152v-72c0-39.7 32.3-72 72-72s72 32.3 72 72v72z"
          />
        </svg>
        {w.secure}
      </div>

      <div className={s.cols}>
        <section className={s.summaryCol}>
          <h2 className={s.colTitle}>{w.summaryTitle}</h2>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className={s.productImg}
            src={`${IMG_OWN}/v3/box-glass-640.webp?v=2`}
            alt="The MIDI DRUMS BIBLE"
            width={640}
            height={826}
            style={{ display: "block", width: "min(58vw, 290px)", height: "auto", margin: "0 auto" }}
            fetchPriority="high"
          />
          <p className={s.dl}>{w.dl}</p>
          <ul className={s.list}>
            {w.bullets.map((b, i) => (
              <li key={i}>
                <Check />
                {b}
              </li>
            ))}
          </ul>
        </section>

        <section id="complete-order">
          <h2 className={s.colTitle}>{w.completeTitle}</h2>
          {/* The MIDI Drum Kit order page's form, exactly: no skin, its buttons, its font (../../order.module.css .dk). */}
          <div className={skin.dk}>
            <OrderForm
              currency={currency}
              country={FALLBACK_COUNTRY[currency]}
              publishableKey={process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || null}
              afterOrder={nextStep(product, "en", null)}
              upsell={product.offers?.[0]?.id ?? null}
              offer={offer}
              sells={{ slug: funnel.slug, tagline: "", thankYou: funnel.checkout.thankYou, payLater: funnel.payLater }}
              buttons={dk}
              words={w.form}
            />
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={s.paylogos} src={`${IMG}/payment-logos.webp`} alt="PayPal, Visa, Mastercard, American Express, Discover" width={190} height={22} />
          {currency === "usd" && (
            <p style={{ textAlign: "center", fontSize: 15, lineHeight: 1.45, margin: "12px auto 0", maxWidth: 360 }}>
              <B text={w.payLater} />
            </p>
          )}
        </section>
      </div>

      {w.reviews.length > 0 && (
      <section className={s.reviews}>
        <div className={s.reviewGrid}>
          {w.reviews.map((r, i) => (
            <figure key={i} className={s.review}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className={s.stars} src={`${IMG}/stars.png`} alt="5 stars" width={300} height={99} loading="lazy" decoding="async" />
              <blockquote className={s.quote}>&quot;{r.quote}&quot;</blockquote>
              <figcaption className={s.who}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`${IMG}/icon-instagram.png`} alt="" width={50} height={50} loading="lazy" decoding="async" />
                <span>
                  <span className={s.name}>{r.name}</span>
                  <span className={s.role}>{r.role}</span>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
      )}

      <section className={s.guarantee}>
        <div className={s.gGrid}>
          <div className={s.g}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/funnels/midi-drum-kit/badge-quality-sm.webp" alt="60-day quality guarantee" width={86} height={86} loading="lazy" decoding="async" />
            <div>
              <h3>{w.guarantee.title}</h3>
              <p>{fill(w.guarantee.text, { email: funnel.support, days: funnel.guaranteeDays })}</p>
            </div>
          </div>
          <div className={s.g}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${FB}/badge-secure.webp`} alt="Secure payments" width={86} height={86} loading="lazy" decoding="async" />
            <div>
              <h3>{w.payments.title}</h3>
              <p>{w.payments.text}</p>
            </div>
          </div>
        </div>
      </section>

      <footer className={s.footer}>
        © 2026 {funnel.brand} - <a href={funnel.legal.terms}>Terms and Conditions</a> -{" "}
        <a href={funnel.legal.privacy}>Privacy Policy</a> - <a href={funnel.legal.refund}>Refund Policy</a> -{" "}
        <b>Contact:</b> <a href={`mailto:${funnel.support}`}>{funnel.support}</a>
      </footer>
    </main>
  );
}
