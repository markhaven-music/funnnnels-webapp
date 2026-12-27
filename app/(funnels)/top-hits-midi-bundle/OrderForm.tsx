"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
// "pure": Stripe.js loads when loadStripe is called, not as soon as this file does.
import { loadStripe } from "@stripe/stripe-js/pure";
import { Elements, useElements, useStripe } from "@stripe/react-stripe-js";
import { cookieCountry, type Currency, SIGN } from "@/lib/geo";
import { isPreview, track } from "@/lib/beacon";
import { pixel } from "../jazz-midi-pack/Tracking";
import { CardFields, cardElements, INTER, payWithCard, payWithWallet, Wallet, useFirstTouch, type PayLater } from "../CardFields";
import { OwnerSkip } from "../OwnerSkip";
import { withSkin, type Styles } from "../skin";
import type { OrderOffer } from "../midi-drum-kit/offer";
import { funnel } from "./funnel";
import { FORM, type FormWords } from "./formWords";
import { B } from "./Lines";
import { Rich } from "./Rich";
import base from "./order.module.css";
import extras from "../midi-drums-bible/order/options.module.css";
import { bumpFull } from "@/lib/bumpFull";
import "../bumpDraft";
import { LinkedText } from "../LinkedText";

// The ClickFunnels order form of /order-top-hits-midi-bundle, step for step:
//   1 · Your Info → first, last, email (saved as a lead), "GO TO STEP 2"
//   2 · Payment   → product card, Card | Paypal, three tick-box offers,
//                   Summary, "GET THE PACK!"
// Both buttons are the landing's green one (./order.module.css .cta). Card
// fields are Stripe's, laid out like ClickFunnels' (../CardFields.tsx); PayPal
// sends the buyer to PayPal and back (/api/checkout/paypal → /api/checkout/paypal/return).
// What it sells (`offer`: names, prices, add-ons with their words) comes from
// the server page, as dashboard → Products has it (./offer.ts). Prices shown
// here are only a preview: the server prices the order itself.

const PAYPAL_ON = Boolean(process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID);

type Method = "card" | "paypal";
type Info = { firstName: string; lastName: string; email: string };
// afterOrder: where Stripe sends the buyer once paid (the upsell, or the
// thank-you page); upsell: that page's offer, skipped when ticked as an add-on.
// sells: the funnel the form checks out, TOP HITS unless another funnel lends
// itself the form (the Famous Beats Bundle's order page).
// payLater: Affirm / Klarna tabs next to the card (the funnel's PaymentIntents must allow them, app/api/checkout/intent).
export type Sells = { slug: string; tagline: string; thankYou: string; payLater?: readonly PayLater[] };
// skin: a stylesheet (CSS module) whose classes join the ones of
// ./order.module.css with the same name, for a page drawn in its own style
// (the Famous Beats Bundle's, like its landing).
// buttons: a stylesheet whose cta, ctaPay, ctaSub and ctaArrow classes draw the
// two buttons instead of the template's, as the MIDI Drum Kit's form does
// (../midi-drum-kit/order.module.css; the Famous Beats Bundle wears its form).
type Props = {
  currency: Currency;
  country: string;
  publishableKey: string | null;
  afterOrder: string;
  upsell: string | null;
  offer: OrderOffer;
  sells?: Sells;
  skin?: Styles;
  buttons?: Styles;
  /** A direct BIBLE ?preview=open must neither start a checkout nor count a visit. */
  previewOnly?: boolean;
  /** Its words (./formWords.ts), with the dashboard's edits. */
  words?: FormWords;
};

const Skin = createContext<Styles>(base);
const Words = createContext<FormWords>(FORM);

const TOP_HITS: Sells = { slug: funnel.slug, tagline: funnel.tagline, thankYou: funnel.checkout.thankYou };

const stripeCache = new Map<string, ReturnType<typeof loadStripe>>();
function stripeFor(key: string) {
  if (!stripeCache.has(key)) stripeCache.set(key, loadStripe(key));
  return stripeCache.get(key)!;
}

const money = (n: number, c: Currency) => `${SIGN[c]}${n.toFixed(2)}`;

export function OrderForm({ currency, country, publishableKey, afterOrder, upsell, offer, sells = TOP_HITS, skin, buttons, previewOnly = false, words = FORM }: Props) {
  const w = words;
  const s = useMemo(() => {
    const k = withSkin(base, skin);
    return buttons ? { ...k, cta: buttons.cta, ctaPay: buttons.ctaPay, ctaSub: buttons.ctaSub, ctaArrow: buttons.ctaArrow } : k;
  }, [skin, buttons]);
  const [step, setStep] = useState<1 | 2>(1);
  // The dashboard's editor (funnel map → Edit, "Form step 2") opens the form on step 2, to edit its words.
  useEffect(() => {
    if (/[?&]edit=1(&|$)/.test(location.search) && /[?&]step=2(&|$)/.test(location.search)) setStep(2);
  }, []);
  const [info, setInfo] = useState<Info>({ firstName: "", lastName: "", email: "" });
  const bible = sells.slug === "midi-drums-bible";
  const [paymentInFlight, setPaymentInFlight] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [boxUnavailable, setBoxUnavailable] = useState(false);
  const available = bible && boxUnavailable ? offer.bumps.filter((b) => b.id !== "box") : offer.bumps;
  const [method, setMethod] = useState<Method>("card");
  // The server's price when it differs from the one the page was built with (the launch
  // price ended while the tab was open): the next click then pays the new total, not the
  // same refused one again (a buyer was stuck on "Check the total and pay again", 2026-11-23).
  const [repriced, setRepriced] = useState<number | null>(null);
  const bumpsTotal = available.filter((b) => picked.includes(b.id)).reduce((n, b) => n + b.price, 0);
  const price = repriced ?? offer.price;
  const total = price + bumpsTotal;
  const onRepriced = (amount: number) => setRepriced(Math.round((amount - bumpsTotal) * 100) / 100);
  // Stripe.js (≈150 KB of script) loads once the buyer starts on the form, not
  // with the page, which kept the order page under 90 on PageSpeed mobile (docs/page-speed.md).
  const [wanted, setWanted] = useState(false);
  // …or, sooner, once they do anything on the page (../CardFields.tsx useFirstTouch).
  const touched = useFirstTouch();
  const stripePromise = useMemo(() => (publishableKey && (wanted || touched) ? stripeFor(publishableKey) : null), [publishableKey, wanted, touched]);
  // Paid by card: the upsell, unless its product is already in the order.
  const next = upsell && picked.includes(upsell) ? sells.thankYou : afterOrder;
  const state: PayState = {
    currency, country, info, method, picked, setPicked, total, next, slug: sells.slug, onRepriced,
    offer: bible ? { ...offer, price, bumps: available } : offer,
    removeBox: bible && picked.includes("box") ? () => {
      setBoxUnavailable(true);
      setPicked((previous) => previous.filter((id) => id !== "box"));
    } : undefined,
    previewOnly,
    lockOrder: bible ? setPaymentInFlight : undefined,
    locked: paymentInFlight,
  };

  return (
    <Words.Provider value={w}>
    <Skin.Provider value={s}>
      <div className={bible ? s.widget : s.form} onFocusCapture={() => setWanted(true)} onPointerDownCapture={() => setWanted(true)}>
        {bible && (
          <ol className={s.tabs}>
            <li>
              <button type="button" className={`${s.tab} ${step === 1 ? s.tabOn : ""}`} aria-current={step === 1 ? "step" : undefined}
                disabled={paymentInFlight} onClick={() => setStep(1)}>
                <span className={s.tabNum}>1</span>
                <span><span className={s.tabTitle}>{w.step1}</span><span className={s.tabSub}>{w.step1Sub}</span></span>
              </button>
            </li>
            <li>
              <div className={`${s.tab} ${step === 2 ? s.tabOn : ""}`} aria-current={step === 2 ? "step" : undefined}>
                <span className={s.tabNum}>2</span>
                <span><span className={s.tabTitle}>{w.step2}</span><span className={s.tabSub}>{w.step2Sub}</span></span>
              </div>
            </li>
          </ol>
        )}
        {step === 1 ? (
          <>
            {!bible && <ol className={s.steps}>
              <li className={s.stepOn}>
                <span className={s.stepNum}>1</span>
                <span>
                  <span className={s.stepTitle}>{w.step1}</span>
                  <span className={s.stepSub}>{w.step1Sub}</span>
                </span>
              </li>
              <li>
                <span className={s.stepNum}>2</span>
                <span>
                  <span className={s.stepTitle}>{w.step2}</span>
                  <span className={s.stepSub}>{w.step2Sub}</span>
                </span>
              </li>
            </ol>}
            <InfoStep
              info={info}
              previewOnly={previewOnly}
              slug={sells.slug}
              onDone={(next) => {
                setInfo(next);
                setWanted(true);
                setStep(2);
                // No scroll on "Go to step 2": the page stays where the buyer is ("dovrebbe rimanere normale").
                // Changing the delivery email is still the same checkout.
                if (previewOnly || (bible && !!info.email)) return;
                pixel("InitiateCheckout", { content_name: offer.product, value: price, currency: currency.toUpperCase() });
                track({ funnel: sells.slug, page: "checkout" });
              }}
            />
          </>
        ) : (
          <div className={s.body}>
            {bible && info.email && <div className={extras.delivery}>
              <span>Send my files to</span>
              <strong dir="ltr">{info.email.slice(0, info.email.lastIndexOf("@"))}<wbr />{info.email.slice(info.email.lastIndexOf("@"))}</strong>
              <button type="button" disabled={paymentInFlight} onClick={() => setStep(1)}>Edit</button>
            </div>}
            {(!bible || !info.email) && <button type="button" className={s.back} disabled={paymentInFlight} onClick={() => setStep(1)}>
              <svg viewBox="0 0 448 512" width="14" height="14" aria-hidden>
                <path
                  fill="currentColor"
                  d="M257.5 445.1l-22.2 22.2c-9.4 9.4-24.6 9.4-33.9 0L7 273c-9.4-9.4-9.4-24.6 0-33.9L201.4 44.7c9.4-9.4 24.6-9.4 33.9 0l22.2 22.2c9.5 9.5 9.3 25-.4 34.3L136.6 216H424c13.3 0 24 10.7 24 24v32c0 13.3-10.7 24-24 24H136.6l120.5 114.8c9.8 9.3 10 24.8.4 34.3z"
                />
              </svg>
              {w.back}
            </button>}

            {bible ? (
              <div className={s.orderBox}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className={s.orderPic} src="/funnels/midi-drums-bible/v3/fit/box-glass-136.webp" alt="" width={52} height={67} />
                <span className={s.orderText}>
                  <strong className={s.orderName}>{offer.product}</strong>
                  <span className={s.orderDesc}>Digital pack · 6 bonuses included</span>
                  <span className={s.orderPrice}>{money(price, currency)} · One payment</span>
                </span>
              </div>
            ) : (
              <label className={s.product}>
                <input type="radio" checked readOnly className={s.radio} />
                <span className={s.productText}>
                  <span className={s.productName}>{offer.name}</span>
                  {sells.tagline && <span className={s.productDesc}>{sells.tagline}</span>}
                </span>
                <span className={s.productPrice}>{money(price, currency)}</span>
              </label>
            )}

            {bible && available.length > 0 && (
              <details className={extras.options}>
                <summary>Optional extras · {picked.length ? picked.length + " selected · +" + money(bumpsTotal, currency) : available.some(b => b.id === "box") ? "TOP HITS & USB" : "TOP HITS Vol. 2"}</summary>
                {[...available].sort((a,b) => a.price - b.price).map(b => (
                  <div key={b.id} className={extras.option}>
                    <label data-bump={b.id}>
                      <input type="checkbox" disabled={paymentInFlight} checked={picked.includes(b.id)} onChange={e => {
                        const checked = e.target.checked;
                        setPicked(previous => checked ? [...previous, b.id] : previous.filter(id => id !== b.id));
                      }} />
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img width="50" height="76" loading="lazy" src={b.image} alt="" />
                      <b>{b.name}</b>
                      <strong>+{money(b.price, currency)}</strong>
                      <small>{b.body.map((line, i) => <Rich key={i} text={line} currency={currency} />)}</small>
                    </label>
                  </div>
                ))}
              </details>
            )}
            <p className={s.label}>
              <span>{w.payInfo}</span>
            </p>
            <div className={s.methods} role="radiogroup" aria-label="Payment method">
              <button
                type="button"
                role="radio"
                aria-checked={method === "card"}
                disabled={paymentInFlight}
                className={`${s.method} ${method === "card" ? s.methodOn : ""}`}
                onClick={() => setMethod("card")}
              >
                <CardGlyph /> {w.card}
              </button>
              {PAYPAL_ON && (
                <button
                  type="button"
                  role="radio"
                  aria-checked={method === "paypal"}
                  disabled={paymentInFlight}
                  className={`${s.method} ${method === "paypal" ? s.methodOn : ""}`}
                  onClick={() => setMethod("paypal")}
                >
                  <PayPalGlyph /> {w.paypal}
                </button>
              )}
            </div>

            {stripePromise ? (
              <Elements stripe={stripePromise} options={cardElements(INTER, "en", { total, currency }, sells.payLater ?? [])}>
                <CardPay {...state} stripePromise={stripePromise} />
              </Elements>
            ) : (
              <>
                {previewOnly ? (
                  <div className={extras.preview}>Preview only. Payments and contact collection are off.</div>
                ) : method === "card" && <div className={s.notConnected}>Card payments switch on once the Stripe keys are added.</div>}
                <PayBody {...state} cardOff />
              </>
            )}
          </div>
        )}
      </div>
    </Skin.Provider>
    </Words.Provider>
  );
}

function KitButtonLabel({ text, sub }: { text: string; sub?: string }) {
  const s = useContext(Skin);
  return (
    <>
      <span className={s.shine} aria-hidden />
      <span className={s.buttonLabel}>
        <span>{text}</span>
        <svg className={s.ctaArrow} aria-hidden width="26" height="26" viewBox="0 0 24 24" fill="none">
          <path d="M13 5l7 7-7 7M4 12h16" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      {sub && <span className={s.ctaSub}>{sub}</span>}
    </>
  );
}

function InfoStep({ info, slug, previewOnly, onDone }: { info: Info; slug: string; previewOnly: boolean; onDone: (info: Info) => void }) {
  const s = useContext(Skin);
  const w = useContext(Words);
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Info;
    // The lead is saved in the background: step 2 opens at once either way.
    if (!previewOnly) fetch("/api/checkout/lead", {
      method: "POST",
      headers: { "content-type": "application/json" },
      // own: an owner or test device (lib/beacon.ts isPreview): not counted as a real checkout start.
      body: JSON.stringify({ ...data, funnel: slug, own: isPreview() }),
      keepalive: true,
    }).catch(() => {});
    onDone(data);
  }
  if (slug === "midi-drums-bible") return (
    <form onSubmit={submit} className={s.contactForm}>
      <div className={s.contactRow}>
        <input className={s.contactInput} name="firstName" aria-label={w.firstName} placeholder={w.firstName}
          autoComplete="given-name" defaultValue={info.firstName} required />
        <input className={s.contactInput} name="lastName" aria-label={`${w.lastName} (optional)`} placeholder={w.lastName}
          autoComplete="family-name" defaultValue={info.lastName} />
      </div>
      <input className={s.contactInput} name="email" aria-label={w.email} placeholder={w.email} type="email"
        inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} defaultValue={info.email} required />
      <button className={s.cta}><KitButtonLabel text={w.toStep2} /></button>
      <p className={s.fine}>{w.respect}</p>
      <OwnerSkip onSkip={() => onDone(info)} />
    </form>
  );
  return (
    <form onSubmit={submit} className={s.body}>
      <div className={s.fields}>
        <input name="firstName" placeholder={w.firstName} autoComplete="given-name" defaultValue={info.firstName} required className={s.input} />
        <input name="lastName" placeholder={w.lastName} autoComplete="family-name" defaultValue={info.lastName} className={s.input} />
        <input
          name="email"
          type="email"
          placeholder={w.email}
          autoComplete="email"
          inputMode="email"
          defaultValue={info.email}
          required
          className={`${s.input} ${s.wide}`}
        />
      </div>
      <button className={s.cta}>
        <svg viewBox="0 0 448 512" className={s.ctaArrow} aria-hidden>
          <path
            fill="currentColor"
            d="M190.5 66.9l22.2-22.2c9.4-9.4 24.6-9.4 33.9 0L441 239c9.4 9.4 9.4 24.6 0 33.9L246.6 467.3c-9.4 9.4-24.6 9.4-33.9 0l-22.2-22.2c-9.5-9.5-9.3-25 .4-34.3L311.4 296H24c-13.3 0-24-10.7-24-24v-32c0-13.3 10.7-24 24-24h287.4L190.9 101.2c-9.8-9.3-10-24.8-.4-34.3z"
          />
        </svg>
        {w.toStep2}
      </button>
      <p className={s.respect}>{w.respect}</p>
      <OwnerSkip onSkip={() => onDone(info)} />
    </form>
  );
}

type PayState = {
  currency: Currency;
  country: string;
  info: Info;
  method: Method;
  picked: string[];
  setPicked: (ids: string[]) => void;
  total: number;
  next: string;
  offer: OrderOffer;
  slug: string;
  onRepriced: (amount: number) => void;
  previewOnly: boolean;
  lockOrder?: (busy: boolean) => void;
  removeBox?: () => void;
  locked: boolean;
};

// One response contract for card, pay later, wallets and PayPal. A price or inventory
// change always stops this attempt. Only the buyer can submit the revised order.
async function checkoutResult(res: Response, onRepriced: PayState["onRepriced"], removeBox: PayState["removeBox"]) {
  const json = await res.json().catch(() => ({}));
  if (res.status === 409 && typeof json.amount === "number") onRepriced(json.amount);
  if (res.status === 403 && json.unavailableBump === "box" && removeBox) {
    removeBox();
    throw new Error("We removed the unavailable Collector Box. Check your new total before paying.");
  }
  return json;
}

function CardPay({ stripePromise, ...props }: PayState & { stripePromise: ReturnType<typeof loadStripe> }) {
  const s = useContext(Skin);
  const w = useContext(Words);
  const stripe = useStripe();
  const elements = useElements();
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasWallet, setHasWallet] = useState(false);
  // The country too: the card fields don't ask it (../CardFields.tsx).
  const billing = { name: `${props.info.firstName} ${props.info.lastName}`.trim(), email: props.info.email, address: { country: cookieCountry(props.currency, props.country) } };

  // The PaymentIntent, at the server's price; its client secret.
  async function intent(): Promise<string> {
    const res = await fetch("/api/checkout/intent", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        funnel: props.slug,
        ...props.info,
        bumps: props.picked,
        country: cookieCountry(props.currency, props.country),
        expected: props.total,
      }),
    });
    const json = await checkoutResult(res, props.onRepriced, props.removeBox);
    if (!res.ok || !json.clientSecret) throw new Error(json.error ?? "Payment couldn't start.");
    return json.clientSecret;
  }

  async function payByCard() {
    if (!stripe || !elements || props.previewOnly || props.locked) return;
    props.lockOrder?.(true);
    setPaying(true);
    setError(null);
    try {
      await payWithCard(stripe, elements, billing, intent, props.next);
    } catch (err) {
      setError((err as Error).message);
      props.lockOrder?.(false);
      setPaying(false);
    }
  }

  return (
    <>
      {/* Hidden, not unmounted, on the Paypal tab: switching back keeps what was typed. */}
      <div hidden={props.method !== "card"} className={s.cardPane}>
        <Elements
          stripe={stripePromise}
          options={{ mode: "payment", amount: Math.round(props.total * 100), currency: props.currency, allowedPaymentMethodTypes: ["card"] }}
        >
          <Wallet
            pay={async (st, el) => {
              if (props.locked || props.previewOnly) throw new Error("Please check your order.");
              props.lockOrder?.(true);
              try {
                await payWithWallet(st, el, billing, intent, props.next);
              } catch (error) {
                props.lockOrder?.(false);
                throw error;
              }
            }}
            onReady={setHasWallet}
            onError={setError}
          />
        </Elements>
        {hasWallet && (
          <div className={s.orCard}>
            <span>{w.orCard}</span>
          </div>
        )}
        <CardFields words={{ number: w.cardNumber, expiry: w.cardExpiry, cvc: w.cardCvc }} look={INTER} />
      </div>
      <PayBody {...props} onCard={payByCard} cardPaying={paying || !stripe} cardError={error} />
    </>
  );
}

function PayBody({
  currency,
  country,
  info,
  method,
  picked,
  setPicked,
  total,
  offer,
  slug,
  onRepriced,
  onCard,
  cardPaying,
  cardOff,
  cardError,
  previewOnly,
  lockOrder,
  removeBox,
  locked,
}: PayState & { onCard?: () => void; cardPaying?: boolean; cardOff?: boolean; cardError?: string | null }) {
  const s = useContext(Skin);
  const w = useContext(Words);
  const [paypalBusy, setPaypalBusy] = useState(false);
  const [paypalError, setPaypalError] = useState<string | null>(null);
  const paypal = method === "paypal";
  const busy = paypal ? paypalBusy : Boolean(cardPaying);
  const blocked = previewOnly || locked || busy || (!paypal && (cardOff || !onCard));
  const error = paypal ? paypalError : cardError;
  const alert = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error && slug === "midi-drums-bible") alert.current?.scrollIntoView({ block: "nearest" });
  }, [error, slug]);

  async function payWithPayPal() {
    if (blocked) return;
    lockOrder?.(true);
    setPaypalBusy(true);
    setPaypalError(null);
    try {
      const res = await fetch("/api/checkout/paypal", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          funnel: slug,
          ...info,
          bumps: picked,
          country: cookieCountry(currency, country),
          origin: window.location.origin,
          expected: total,
        }),
      });
      const json = await checkoutResult(res, onRepriced, removeBox);
      if (!res.ok || !json.approveUrl) throw new Error(json.error ?? "PayPal couldn't start.");
      window.location.assign(json.approveUrl);
    } catch (err) {
      setPaypalError((err as Error).message);
      lockOrder?.(false);
      setPaypalBusy(false);
    }
  }

  const toggle = (id: string, on: boolean) => setPicked(on ? [...picked, id] : picked.filter((x) => x !== id));
  const chosen = offer.bumps.filter((b) => picked.includes(b.id));

  return (
    <>
      {paypal && (
        <div className={s.paypalNote}>
          <PayPalGlyph />
          {/* One flex item: the note box is a flex row, so a bare <b> would become a column of its own. */}
          <span>
            <B text={w.paypalNote} />
          </span>
        </div>
      )}

      {/* Cheapest first, always (the owner, 2026-11-24). */}
      {slug !== "midi-drums-bible" && [...offer.bumps].sort((a, b) => a.price - b.price).map((b) => {
        const on = picked.includes(b.id);
        const full = bumpFull(b.id, b.price);
        return (
          <label key={b.id} className={b.id === "hustle" ? `${s.bump} ${s.bumpPremium}` : s.bump} data-bump={b.id}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={b.image} alt="" className={s.bumpImg} width={80} height={80} />
            <span className={s.bumpHead}>
              {/* Gone once ticked, as on ClickFunnels. */}
              {!on && <BumpArrow />}
              <input type="checkbox" checked={on} onChange={(e) => toggle(b.id, e.target.checked)} className={s.bumpCheck} />
              <span className={s.bumpTitle} data-bump-h>{b.headline}</span>
              <span className={s.bumpPrice}>
                {full && <s className={s.bumpWas}>{money(full, currency)}</s>}
                <b className={s.bumpNow}>{money(b.price, currency)}</b>
              </span>
            </span>
            <span className={s.bumpText} data-bump-b>
              {b.body.map((p, i) => (
                <span key={i} className={s.bumpPara}>
                  {i === 0 && <span className={s.oto} data-bump-oto>{w.oto}</span>} <Rich text={p} currency={currency} />
                </span>
              ))}
            </span>
          </label>
        );
      })}

      <details className={s.summary}>
        <summary>
          <span className={s.sumLeft}>
            <BasketGlyph /> {w.summary}
          </span>
          <span className={s.sumRight} aria-live={slug === "midi-drums-bible" ? "polite" : undefined} aria-atomic={slug === "midi-drums-bible" ? true : undefined}>
            {money(total, currency)}
            <svg viewBox="0 0 448 512" width="12" height="12" aria-hidden className={s.chev}>
              <path
                fill="currentColor"
                d="M207 381.5L12.7 187.1c-9.4-9.4-9.4-24.6 0-33.9l22.7-22.7c9.4-9.4 24.5-9.4 33.9 0L224 284.5l154.7-154c9.4-9.3 24.5-9.3 33.9 0l22.7 22.7c9.4 9.4 9.4 24.6 0 33.9L241 381.5c-9.4 9.4-24.6 9.4-33.9 0z"
              />
            </svg>
          </span>
        </summary>
        <div className={s.sumBody}>
          <div className={s.sumRow}>
            <span>{offer.name}</span>
            <span>{money(offer.price, currency)}</span>
          </div>
          {chosen.map((b) => (
            <div key={b.id} className={s.sumRow}>
              <span>{b.name}</span>
              <span>{money(b.price, currency)}</span>
            </div>
          ))}
          <div className={`${s.sumRow} ${s.sumTotal}`}>
            <span>{w.total}</span>
            <span>{money(total, currency)}</span>
          </div>
        </div>
      </details>

      <button type="button" className={`${s.cta} ${s.ctaPay}`} disabled={blocked} onClick={() => (paypal ? payWithPayPal() : onCard?.())}>
        {busy && !cardOff ? (
          paypal ? w.openingPaypal : w.processing
        ) : slug === "midi-drums-bible" ? (
          <KitButtonLabel text={w.pay} sub={w.paySub} />
        ) : (
          <>
            <svg viewBox="0 0 448 512" className={s.ctaArrow} aria-hidden>
              <path
                fill="currentColor"
                d="M190.5 66.9l22.2-22.2c9.4-9.4 24.6-9.4 33.9 0L441 239c9.4 9.4 9.4 24.6 0 33.9L246.6 467.3c-9.4 9.4-24.6 9.4-33.9 0l-22.2-22.2c-9.5-9.5-9.3-25 .4-34.3L311.4 296H24c-13.3 0-24-10.7-24-24v-32c0-13.3 10.7-24 24-24h287.4L190.9 101.2c-9.8-9.3-10-24.8-.4-34.3z"
              />
            </svg>
            {w.pay}
            <span className={s.ctaSub}>{w.paySub}</span>
          </>
        )}
      </button>
      {error && (
        <p ref={alert} className={s.error} role="alert">
          <LinkedText text={error} />
        </p>
      )}
      <p className={s.respect}>{w.respect}</p>
    </>
  );
}

// ClickFunnels' red arrow: Font Awesome's long-arrow-alt-right at 16px, wobbling.
function BumpArrow() {
  const s = useContext(Skin);
  return (
    <svg viewBox="0 0 448 512" className={s.bumpArrow} aria-hidden>
      <path
        fill="currentColor"
        d="M313.941 216H12c-6.627 0-12 5.373-12 12v56c0 6.627 5.373 12 12 12h301.941v46.059c0 21.382 25.851 32.09 40.971 16.971l86.059-86.059c9.373-9.373 9.373-24.569 0-33.941l-86.059-86.059c-15.119-15.119-40.971-4.411-40.971 16.971V216z"
      />
    </svg>
  );
}

function CardGlyph() {
  return (
    <svg viewBox="0 0 20 16" width="16" height="13" aria-hidden>
      <rect x="1" y="1" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <rect x="1" y="4.5" width="18" height="3" fill="currentColor" />
      <rect x="4" y="10.5" width="5" height="1.8" rx="0.9" fill="currentColor" />
    </svg>
  );
}

function PayPalGlyph() {
  return (
    <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden>
      <path
        fill="#179bd7"
        d="M20.07 7.62c.02-.13.02-.27.02-.4C19.86 4 17.4 3 14.27 3H8.4c-.42 0-.78.3-.85.72L5.12 19.14c-.05.3.18.57.48.57h3.6l-.25 1.57c-.04.26.16.5.43.5h3.04c.37 0 .68-.27.74-.63l.03-.16.59-3.72.04-.2c.06-.37.37-.64.74-.64h.47c3.03 0 5.4-1.23 6.09-4.79.29-1.49.14-2.73-.63-3.6a3 3 0 0 0-.42-.42z"
      />
      <path
        fill="#253b80"
        d="M19.06 7.87c-.1-.06-.21-.11-.33-.15l-.4-.1-.42-.08a10.7 10.7 0 0 0-1.66-.12h-5.03a.8.8 0 0 0-.79.68l-1.07 6.79-.03.2c.07-.45.45-.78.9-.78h1.89c3.7 0 6.6-1.5 7.45-5.86l.07-.37a4.6 4.6 0 0 0-.58-.21zM10.43 7.4a.8.8 0 0 1 .79-.68h5.03c.6 0 1.15.04 1.66.12a7.9 7.9 0 0 1 1.15.28c.25.08.48.18.7.3.25-1.6 0-2.7-.87-3.7C17.94 2.63 16.2 2.1 13.96 2.1H7.48c-.46 0-.85.33-.92.78L3.86 19.98c-.05.34.21.65.55.65h4l1-6.36 1.02-6.87z"
      />
    </svg>
  );
}

function BasketGlyph() {
  return (
    <svg viewBox="0 0 576 512" width="15" height="13" aria-hidden>
      <path
        fill="currentColor"
        d="M576 216v16c0 13.3-10.7 24-24 24h-8l-26.1 182.8C514.5 462.5 494.2 480 470.3 480H105.7c-23.9 0-44.2-17.5-47.5-41.2L32 256h-8c-13.3 0-24-10.7-24-24v-16c0-13.3 10.7-24 24-24h67.3l106.8-146.8c10.4-14.3 30.4-17.5 44.7-7.1 14.3 10.4 17.5 30.4 7.1 44.7L170.4 192h235.2L326.1 82.8c-10.4-14.3-7.2-34.3 7.1-44.7 14.3-10.4 34.3-7.2 44.7 7.1L484.7 192H552c13.3 0 24 10.7 24 24z"
      />
    </svg>
  );
}
