import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { cookies } from "next/headers";
import { EARLY_COOKIE, EG_COOKIE, biblePhase, boxOpen, verifyEarly } from "@/lib/bibleGate";
import { egMode, readEg } from "@/lib/bibleEvergreen";
import { EVERGREEN } from "../../evergreen";
import { getFunnel, nextStep, resolveFunnel } from "@/lib/funnels";
import { money } from "@/lib/launch";
import { CURRENCIES, type Currency, listOf } from "@/lib/geo";
import { GIFT_CENTS } from "@/lib/giftMath";
import { OrderForm } from "../../../top-hits-midi-bundle/OrderForm";
import { Check } from "../../../top-hits-midi-bundle/sections";
import { Tracking } from "../../../top-hits-midi-bundle/Tracking";
import base from "../../../top-hits-midi-bundle/order.module.css";
import dk from "../../../midi-drum-kit/order.module.css";
import j from "../../../jazz-midi-pack/checkout.module.css";
import k from "../../../jazz-midi-pack/btn.module.css";
import { poppins } from "../../../midi-drum-kit/fonts";
import { Beacon } from "../../../Beacon";
import { withSkin } from "../../../skin";
import { fill, wordsFor } from "@/lib/words";
import { ORDER } from "../../words";
import { EndsIn } from "../../EndsIn";
import { LAUNCH, testNow } from "@/app/free/bible/launch";
import { badgeSet, glassSet } from "../../artwork";
import { B } from "../../../top-hits-midi-bundle/Lines";
import { funnel } from "../../funnel";
import { fontVars, inter } from "../../../famous-beats-bundle/fonts";
import { orderOffer } from "../../offer";
import skin from "../../../famous-beats-bundle/order.module.css";
import opt from "../options.module.css";
import green from "../green.module.css";

// The MIDI DRUMS BIBLE order page: Drunk Swing Grooves' (TOP HITS' template with the MIDI Drum Kit's
// form), with this pack's picture, words and the Collector Box. Rendered on every visit, because it
// follows the launch (lib/bibleGate.ts): before 11 AM New York on Dec 21 it sends you back to the sales
// page, from 11 AM only the early-access list (its signed cookie) gets in, from 12 PM everyone, and when the launch week is over (Dec 28 05:00 UTC) it sends you back again: the pack is off sale; the box
// is closed for new orders. ?preview=open: the owner's look at any time
// (the checkout APIs still refuse a payment before the hour).

export const dynamic = "force-dynamic";

const FALLBACK_COUNTRY: Record<Currency, string> = { eur: "IT", usd: "US", gbp: "GB", chf: "CH" };
const IMG = "/funnels/top-hits-midi-bundle";

const FB = "/funnels/famous-beats-bundle";
const s = withSkin(base, skin);
const IMG_OWN = "/funnels/midi-drums-bible";

// Reuse the Drum Kit's light widget and physical buttons. Pass only the styles
// this offer uses so other checkouts don't need to load these stylesheets.
const widget = {
  ...opt,
  widget: `${j.widget} ${j.light} ${opt.widget}`,
  tabs: j.tabs, tab: j.tab, tabOn: j.tabOn, tabNum: j.tabNum, tabTitle: j.tabTitle, tabSub: j.tabSub,
  contactForm: `${j.body} ${j.form}`, contactRow: j.row, contactInput: j.input, fine: j.fine,
  orderBox: `${j.orderBox} ${j.orderBoxPic}`, orderPic: j.orderPic, orderText: j.orderText,
  orderName: j.orderName, orderDesc: j.orderDesc, orderPrice: j.orderPrice,
  shine: k.shine, buttonLabel: k.label,
};
// Use the Drum Kit's bump cards and itemised total instead of layering
// two competing sets of grid, checkbox and selection styles on each card.
const orderLines = {
  bump: j.bump, bumpPremium: j.bumpPremium, bumpImg: j.bumpPic, bumpHead: j.bumpHead,
  bumpArrow: j.bumpArrow, bumpCheck: j.bumpCheck, bumpTitle: j.bumpTitle, bumpPrice: j.bumpPrice,
  bumpWas: j.bumpWas, bumpNow: j.bumpNow, bumpText: j.bumpPitch, bumpPara: j.bumpPara, oto: j.bumpOffer,
  sumBody: j.summary, sumRow: j.sumRow, sumTotal: j.sumTotal,
};
const buttons = {
  cta: `${k.btn} ${k.full} ${dk.bigBtn}`, ctaPay: opt.ctaPay,
  ctaSub: `${k.inner} ${dk.bigInner}`, ctaArrow: k.arrow,
};


export const metadata: Metadata = {
  title: "Order the MIDI DRUMS BIBLE",
  robots: { index: false, follow: false },
};

export default async function OrderPage({ params, searchParams }: { params: Promise<{ currency: string }>; searchParams: Promise<{ preview?: string; eg?: string }> }) {
  const { currency } = (await params) as { currency: Currency };
  if (!CURRENCIES.includes(currency)) notFound();
  const shop = listOf(currency);
  const gift = money(GIFT_CENTS / 100, shop);
  const query = await searchParams;
  const preview = query.preview === "open";
  const phase = biblePhase();
  const jar = await cookies();
  const early = verifyEarly(jar.get(EARLY_COOKIE)?.value);
  // After the December launch week: open only inside this person's own evergreen launch week (lib/bibleEvergreen.ts).
  const eg = phase === "closed" && egMode() !== "off" ? readEg(query.eg ?? jar.get(EG_COOKIE)?.value) : null;
  const egOpen = Boolean(eg && Date.now() >= eg.opens && Date.now() < eg.closes + EVERGREEN.graceMs);
  if (!preview && (phase === "before" || (phase === "closed" && !egOpen) || (phase === "early" && !early))) redirect(`/${funnel.slug}`);
  const closeAt = egOpen && eg ? new Date(eg.closes).toISOString() : LAUNCH.close;
  const withBox = funnel.boxCap > 0 && (preview || (await boxOpen()));
  // What it sells, as dashboard → Products has it (../../offer.ts); saving there revalidates the page.
  const product = (await resolveFunnel(funnel.slug)) ?? getFunnel(funnel.slug)!;
  // Its words, with the dashboard's edits (funnel map → Edit).
  const edited = await wordsFor(funnel.slug, "order", ORDER, { strict: true });
  const w = {
    ...edited, redbar: ORDER.redbar, reviews: ORDER.reviews, guarantee: ORDER.guarantee,
    payLater: ORDER.payLater, payments: ORDER.payments,
    form: { ...edited.form, pay: ORDER.form.pay, paypalNote: ORDER.form.paypalNote },
  };
  const offer = await orderOffer(currency, product, ORDER.bumps, withBox);

  return (
    <main className={`${s.page} ${green.green} ${opt.checkout} ${fontVars} ${inter.variable} ${poppins.variable}`}>
      {!preview && <>
        <Tracking value={offer.price} currency={currency} event={null} product={funnel.product} />
        <Beacon funnel={funnel.slug} page="order" />
      </>}
      <div className={`${base.redbar} ${skin.dk} ${opt.strip}`}>
        <B text={fill(w.redbar, { price: money(offer.price, currency) })} />
        <EndsIn close={closeAt} label={ORDER.ends} testNow={testNow()} />
      </div>
      <header className={opt.heading}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={opt.wordmark} src="/funnels/drunk-swing-grooves/logo.webp" alt="GRIND STUDIO" width={236} height={28} />
        <h1 className={opt.secure}>
          <svg viewBox="0 0 448 512" aria-hidden>
            <path
              fill="currentColor"
              d="M400 224h-24v-72C376 68.2 307.8 0 224 0S72 68.2 72 152v72H48c-26.5 0-48 21.5-48 48v192c0 26.5 21.5 48 48 48h352c26.5 0 48-21.5 48-48V272c0-26.5-21.5-48-48-48zm-104 0H152v-72c0-39.7 32.3-72 72-72s72 32.3 72 72v72z"
            />
          </svg>
          {w.secure}
        </h1>
      </header>

      <div className={`${s.cols} ${opt.columns}`}>
        <section className={`${s.summaryCol} ${opt.overview}`}>
          <h2 className={s.colTitle}>{w.summaryTitle}</h2>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className={`${s.productImg} ${opt.art}`}
            src={`${IMG_OWN}/v3/box-glass-640.webp?v=2`}
            alt="The MIDI DRUMS BIBLE"
            width={640}
            height={826}
            srcSet={glassSet}
            sizes="(max-width: 769px) 66px, 238px"
            fetchPriority="high"
          />
          <div className={opt.quick}>
            <strong>MIDI DRUMS BIBLE</strong>
            <span>1,920 drum tracks · 48 styles</span>
            <span>6 bonuses including a {gift} gift card</span>
          </div>
          <p className={opt.caption}>1,920 drum tracks in 48 styles</p>
          <ul className={s.list}>
            {ORDER.bullets.map((b, i) => (
              <li key={i}>
                <Check />
                {b}
              </li>
            ))}
          </ul>
          <div className={opt.credit}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${IMG_OWN}/v3/gift-${shop}-240.webp`} width={81} height={61} alt="" />
            <p><strong>{gift} gift card included</strong>{shop !== currency && "The shop checks out in euros. "}Use it on GRIND STUDIO shop packs marked “Add to cart”.</p>
          </div>
        </section>

        <section id="complete-order" className={opt.complete}>
          <h2 className={s.colTitle}>{w.completeTitle}</h2>
          {/* Keep the shared checkout buttons and payment handling. Scope the surrounding styling to this offer. */}
          <div className={skin.dk}>
            <OrderForm
              currency={currency}
              country={FALLBACK_COUNTRY[currency]}
              publishableKey={preview ? null : process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || null}
              previewOnly={preview}
              afterOrder={nextStep(product, "en", null)}
              upsell={product.offers?.[0]?.id ?? null}
              offer={offer}
              sells={{ slug: funnel.slug, tagline: "", thankYou: funnel.checkout.thankYou, payLater: funnel.payLater }}
              beforeBumps={funnel.boxCap <= 0 && (
                <div className={opt.closedBox}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src="/funnels/midi-drums-bible/v3/collector-360.webp" alt="" width={38} height={57} loading="lazy" />
                  <div><strong>Collector Box</strong><span>No longer available</span></div>
                </div>
              )}
              skin={widget}
              overrides={orderLines}
              buttons={buttons}
              words={w.form}
            />
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className={s.paylogos} src={`${IMG}/payment-logos.webp`} alt="PayPal, Visa, Mastercard, American Express, Discover" width={190} height={22} />
          {currency === "usd" && process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY && (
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

      <section className={`${s.guarantee} ${opt.assurance}`}>
        <div className={s.gGrid}>
          <div className={s.g}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/funnels/midi-drum-kit/badge-quality-sm.webp" srcSet={badgeSet("badge-quality", "/funnels/midi-drum-kit/badge-quality-sm.webp")} sizes="(max-width: 769px) 50px, 70px" alt="60-day quality guarantee" width={86} height={86} loading="lazy" decoding="async" />
            <div>
              <h2>{w.guarantee.title}</h2>
              <p>{fill(w.guarantee.text, { email: funnel.support, days: funnel.guaranteeDays })}</p>
            </div>
          </div>
          <div className={s.g}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`${FB}/badge-secure.webp`} srcSet={badgeSet("badge-secure", `${FB}/badge-secure.webp`)} sizes="(max-width: 769px) 50px, 70px" alt="Secure payments" width={86} height={86} loading="lazy" decoding="async" />
            <div>
              <h2>{w.payments.title}</h2>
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
