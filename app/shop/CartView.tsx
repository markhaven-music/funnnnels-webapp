"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CheckoutWidget } from "@/app/(funnels)/jazz-midi-pack/CheckoutWidget";
import { GlassButton } from "@/components/ui/GlassButton";
import { SIGN, cookieCountry, type Currency } from "@/lib/geo";
import { GIFT_WORDS, applyGift } from "@/lib/giftMath";
import { money } from "@/lib/launch";
import { cart, useCart } from "./cart";
import s from "./shop.module.css";

// The cart page: what's in the cart (app/shop/cart.ts), at today's prices,
// and the two-step checkout for all of it. Its own module so that only this
// page carries the checkout and Stripe.

/** A product as the cart page needs it, at the page's currency. */
export type CartLine = { slug: string; name: string; price: number; image: string | null };

// A gift card (lib/gift.ts; a launch-week buyer of the MIDI DRUMS BIBLE has one): its code is typed under the total or comes
// with the link (/shop/cart?gift=CODE), and stays in this browser until it is used up, so a reload or a trip
// back to the shop keeps it. What it is worth is always asked to the server; the checkout's server works out
// what it takes off again before any payment (/api/checkout/shop/*).
const GIFT_KEY = "shop:gift";
type Gift = { code: string; balance: number }; // the balance in cents

const storedGift = () => {
  try {
    return localStorage.getItem(GIFT_KEY) ?? "";
  } catch {
    return ""; // no storage (private mode)
  }
};
const storeGift = (code: string | null) => {
  try {
    if (code) localStorage.setItem(GIFT_KEY, code);
    else localStorage.removeItem(GIFT_KEY);
  } catch {
    // no storage: the code lasts as long as the page
  }
};

/** What a code is worth now. `gone`: it is no gift card, or it is used up (not: the check itself failed). */
async function giftBalance(typed: string): Promise<Gift | { error: string; gone: boolean }> {
  const code = typed.trim().toUpperCase();
  if (!code) return { error: GIFT_WORDS.unknown, gone: true };
  try {
    const res = await fetch(`/api/checkout/shop/gift?code=${encodeURIComponent(code)}`, { cache: "no-store" });
    const json = await res.json().catch(() => ({}));
    if (res.ok && typeof json.balance === "number" && json.balance > 0) return { code, balance: json.balance };
    return { error: typeof json.error === "string" ? json.error : GIFT_WORDS.failed, gone: res.status === 404 };
  } catch {
    return { error: GIFT_WORDS.failed, gone: false };
  }
}

/** Cents as the gift lines show them: always two decimals ("€13.00", "CHF 13.00"). */
const cash = (cents: number, currency: Currency) => `${SIGN[currency]}${(cents / 100).toFixed(2)}`;

export function CartView({
  catalog,
  currency,
  country,
  publishableKey,
}: {
  catalog: CartLine[];
  currency: Currency;
  country: string;
  publishableKey: string | null;
}) {
  const slugs = useCart();
  const [ready, setReady] = useState(false);
  const bySlug = useMemo(() => new Map(catalog.map((l) => [l.slug, l])), [catalog]);
  const [gift, setGift] = useState<Gift | null>(null);
  const [giftCode, setGiftCode] = useState("");
  const [giftError, setGiftError] = useState<string | null>(null);
  const [giftBusy, setGiftBusy] = useState(false);

  useEffect(() => {
    // /shop/cart?add=a,b (a link in an email or an ad) puts those products in the cart.
    const query = new URLSearchParams(window.location.search);
    const add = query.get("add");
    // /shop/cart?gift=CODE (the MIDI DRUMS BIBLE's thank-you page, its email, the account) applies that card.
    const linked = query.get("gift");
    if (add) cart.add(add.split(",").filter((x) => bySlug.has(x)));
    if (add || linked) window.history.replaceState(null, "", window.location.pathname);
    // Kept at once (the address no longer has it), dropped again below if it turns out to be no gift card.
    if (linked) storeGift(linked.trim().toUpperCase().slice(0, 40));
    setReady(true);
    // The link's code, else the one kept from last time. A kept code that is used up by now just goes,
    // without a word: only a code the visitor brought or typed gets an error.
    const code = linked ?? storedGift();
    if (!code) return;
    let stale = false;
    giftBalance(code).then((g) => {
      if (stale) return;
      if ("error" in g) {
        if (g.gone) storeGift(null);
        if (linked) setGiftError(g.error);
        return;
      }
      storeGift(g.code);
      setGift(g);
    });
    return () => {
      stale = true;
    };
  }, [bySlug]);

  async function applyTyped() {
    if (giftBusy) return;
    setGiftBusy(true);
    setGiftError(null);
    const g = await giftBalance(giftCode);
    setGiftBusy(false);
    if ("error" in g) return setGiftError(g.error);
    storeGift(g.code);
    setGift(g);
    setGiftCode("");
  }

  function removeGift() {
    storeGift(null);
    setGift(null);
    setGiftError(null);
  }

  // Products taken off sale since they were added drop out.
  useEffect(() => {
    const gone = slugs.filter((x) => !bySlug.has(x));
    if (ready && gone.length) cart.remove(gone);
  }, [ready, slugs, bySlug]);

  if (!ready) return <div className={s.cartWait} aria-busy />;

  const lines = slugs.flatMap((x) => bySlug.get(x) ?? []);
  if (lines.length === 0) {
    return (
      <div className={s.emptyCart}>
        <h1 className={s.h1}>Your cart is empty.</h1>
        <p className={s.intro}>
          {gift ? `Your gift card has ${cash(gift.balance, currency)} on it. Choose a pack marked “Add to cart” in the shop. Your credit will be here when you return.` : "Everything in the shop is an instant download."}
        </p>
        {!gift && giftError && (
          <p className={s.giftError} role="alert">
            {giftError}
          </p>
        )}
        <GlassButton href="/shop" variant="clear" size="md" label="Browse the shop" />
      </div>
    );
  }

  const total = Math.round(lines.reduce((sum, l) => sum + l.price, 0) * 100) / 100;
  // With a gift card: what it takes off (`use`), what is left to pay (`due`) and what stays on it, in cents.
  const paid = gift ? applyGift(Math.round(total * 100), gift.balance) : null;
  const stays = gift && paid ? gift.balance - paid.use : 0;
  return (
    <div className={s.cartPage}>
      <section>
        <h1 className={s.h1}>Your cart</h1>
        <ul className={s.lines}>
          {lines.map((l) => (
            <li key={l.slug} className={s.line}>
              {l.image ? (
                <img className={s.linePic} src={l.image} alt="" width={64} height={64} />
              ) : (
                <span className={s.linePic} aria-hidden />
              )}
              <span>
                <a href={`/shop/${l.slug}`} className={s.lineName}>
                  {l.name}
                </a>
                <span className={s.lineTag}>Instant download</span>
              </span>
              <span className={s.lineEnd}>
                <span className={s.linePrice}>{money(l.price, currency)}</span>
                <button type="button" className={s.remove} onClick={() => cart.remove([l.slug])}>
                  Remove
                </button>
              </span>
            </li>
          ))}
        </ul>
        {gift && paid ? (
          <>
            <div className={s.sumLine}>
              <span>Subtotal</span>
              <span>{cash(Math.round(total * 100), currency)}</span>
            </div>
            <div className={s.sumLine}>
              <span>
                Gift card{" "}
                <button type="button" className={s.remove} onClick={removeGift}>
                  Remove
                </button>
              </span>
              <span>−{cash(paid.use, currency)}</span>
            </div>
            <div className={s.total}>
              <span>Total</span>
              <span>{cash(paid.due, currency)}</span>
            </div>
            {stays > 0 && <p className={s.giftLeft}>{cash(stays, currency)} stays on your gift card</p>}
          </>
        ) : (
          <>
            <div className={s.total}>
              <span>Total</span>
              <span>{money(total, currency)}</span>
            </div>
            <form
              className={s.gift}
              onSubmit={(e) => {
                e.preventDefault();
                applyTyped();
              }}
            >
              <label className={s.giftLabel} htmlFor="gift-code">
                Gift card code
              </label>
              <div className={s.giftRow}>
                <input
                  id="gift-code"
                  className={s.giftInput}
                  value={giftCode}
                  onChange={(e) => setGiftCode(e.target.value)}
                  placeholder="BIBLE-XXXX-XXXX"
                  autoComplete="off"
                  autoCapitalize="characters"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={40}
                />
                <button className={s.giftApply} type="submit" disabled={giftBusy}>
                  Apply
                </button>
              </div>
              {giftError && (
                <p className={s.giftError} role="alert">
                  {giftError}
                </p>
              )}
            </form>
          </>
        )}
        <a className={s.keep} href="/shop">
          ← Keep shopping
        </a>
      </section>
      <section className={s.pay}>
        {gift && paid && paid.due === 0 ? (
          // The gift card pays it all: no card form, no PayPal. An email for the downloads and one button.
          <FreeOrder
            gift={gift}
            used={paid.use}
            total={total}
            slugs={lines.map((l) => l.slug)}
            currency={currency}
            country={country}
          />
        ) : (
          <CheckoutWidget
            funnel="shop"
            product={lines.length === 1 ? lines[0].name : `${lines.length} products`}
            tagline=""
            currency={currency}
            country={country}
            // With a gift card, what is left to pay; the widget's summary shows what the card took off.
            price={gift && paid ? paid.due / 100 : total}
            bump={null}
            thankYou="/shop/thank-you"
            publishableKey={publishableKey}
            cart={lines.map(({ slug, name, price }) => ({ slug, name, price }))}
            deferStripe
            {...(gift && paid ? { gift: { code: gift.code, amount: paid.use / 100 } } : {})}
          />
        )}
      </section>
    </div>
  );
}


// An order the gift card pays in full: /api/checkout/shop/gift writes the card's use and the order, then the
// shop's thank-you page shows the downloads (?gift_order=gf_…). The card leaves this browser once it is empty.
function FreeOrder({
  gift,
  used,
  total,
  slugs,
  currency,
  country,
}: {
  gift: Gift;
  used: number;
  total: number;
  slugs: string[];
  currency: Currency;
  country: string;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const email = String(new FormData(e.currentTarget).get("email") ?? "");
      const res = await fetch("/api/checkout/shop/gift", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ items: slugs, email, gift: gift.code, country: cookieCountry(currency, country), expected: total }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || typeof json.orderId !== "string") throw new Error(typeof json.error === "string" ? json.error : "We couldn't make your order. Please try again.");
      if (gift.balance - used <= 0) storeGift(null);
      window.location.assign(`/shop/thank-you?gift_order=${encodeURIComponent(json.orderId)}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form ref={form} className={s.free} onSubmit={submit}>
      <p className={s.freeTitle}>Nothing left to pay.</p>
      <input name="email" type="email" required placeholder="Email" autoComplete="email" inputMode="email" className={s.giftInput} aria-label="Email" />
      <GlassButton onClick={() => form.current?.requestSubmit()} variant="solid" size="md" label={busy ? "One moment…" : "Get my downloads"} cta />
      <p className={s.fine}>Your download links go to this email.</p>
      {error && (
        <p className={s.giftError} role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
