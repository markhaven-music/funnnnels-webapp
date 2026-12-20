import { resolveFunnel } from "@/lib/funnels";
import type { Metadata } from "next";
import { ACCOUNT_URL } from "@/lib/account";
import { after } from "next/server";
import { reportSaleToNeo } from "@/lib/neo";
import { noteSale } from "@/lib/sales";
import { getOrder, type Order } from "@/lib/orders";
import { fill, wordsFor } from "@/lib/words";
import { THANKS } from "../../top-hits-midi-bundle/words";
import { Slots } from "../../top-hits-midi-bundle/Lines";
import { fontVars } from "../../top-hits-midi-bundle/fonts";
import { PurchasePixel } from "../../top-hits-midi-bundle/Tracking";
import s from "../../top-hits-midi-bundle/order.module.css";
import t from "../../top-hits-midi-bundle/thank-you/thanks.module.css";
import { Beacon } from "../../Beacon";
import { Clarity } from "../../Clarity";
import { funnel, unlocked } from "../funnel";
import { noteBoxOrder } from "@/lib/bibleBox";
import { SIGN, isCurrency } from "@/lib/geo";
import { GIFT_CENTS, noteGift } from "@/lib/gift";
import { BoxAddress } from "../BoxAddress";
import g from "./gift.module.css";

// TOP HITS' thank-you page (../../top-hits-midi-bundle/thank-you) for the MIDI DRUMS BIBLE, as Drunk Swing
// Grooves' is. A Collector Box order also gets the shipping form, and support@ hears about it (lib/bibleBox.ts).
// A launch-week buyer gets a gift card for the shop, bonus #4 (owner 2026-12-15, "€25 sullo shop", "la gift card è
// un bonus"; lib/gift.ts): its code is shown here, in the receipt email and in the account.

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Thank you · MIDI DRUMS BIBLE",
  robots: { index: false, follow: false },
};

const LABELS: Record<string, string> = {
  pack: funnel.product,
  ...Object.fromEntries(funnel.bumps.map((b) => [b.id, b.name])),
  ...Object.fromEntries(funnel.offers.map((o) => [o.id, o.name])),
  ...funnel.fileNames,
};

// Stripe sends the buyer here with ?payment_intent=pi_…, PayPal's return with
// ?paypal_order=…; the upsell page adds u=<upsell orders>. We ask the
// provider about every one; the URL proves nothing.
export default async function ThankYou({
  searchParams,
}: {
  searchParams: Promise<{ payment_intent?: string; paypal_order?: string; u?: string; preview?: string }>;
}) {
  const { payment_intent, paypal_order, u, preview } = await searchParams;
  // Its words, with the dashboard's edits (funnel map → Edit).
  const w = await wordsFor(funnel.slug, "thank-you", THANKS);
  // The names dashboard → Products gives the add-ons and upsells (an added add-on too).
  const f = await resolveFunnel(funnel.slug);
  const labels: Record<string, string> = {
    ...LABELS,
    ...Object.fromEntries([...(f?.bumps ?? []), ...(f?.offers ?? [])].map((x) => [x.id, x.name])),
    ...(f && f.product !== funnel.product ? { pack: f.product } : {}),
  };
  const order = await getOrder(payment_intent ?? paypal_order, funnel.slug);

  // The upsells bought after this order, each checked with its provider.
  const upsells: Order[] = [];
  if (order && !order.offer) {
    const ids = [...new Set((u ?? "").split(",").filter(Boolean))].slice(0, funnel.offers.length);
    for (const up of await Promise.all(ids.map((id) => getOrder(id, funnel.slug)))) {
      if (up?.offer && up.parent === order.id && up.status === "succeeded") upsells.push(up);
    }
  }
  // The sale also goes to neo, labelled funnnnels (lib/neo.ts).
  if (order) reportSaleToNeo(order, funnel.product);
  for (const up of upsells) reportSaleToNeo(up, labels[up.offer!] ?? up.offer!);
  after(async () => {
    for (const o of [order, ...upsells]) await noteSale(o, funnel.slug, "en");
  });
  // The buyer's gift card: issued when the order was recorded, here again if that hasn't happened yet (the same
  // card either way: one per order). Never in the way of the downloads: no card, no block.
  const card = order ? await noteGift(order, funnel.slug) : null;
  const box = !!order && order.status === "succeeded" && order.items.includes("box");
  if (box) after(() => noteBoxOrder(order).catch((err) => console.error("bible box note failed", err)));
  // The dashboard's preview (?preview=1, not counted: lib/beacon.ts) with no order:
  // the page as someone who bought everything sees it, its buttons inert.
  const sample = !order && preview === "1";
  const paid = sample || order?.status === "succeeded";
  const pending = order?.status === "processing";
  const downloads = sample
    ? unlocked(["pack", ...funnel.bumps.map((b) => b.id), ...funnel.offers.map((o) => o.id)]).map((key) => ({ order: "preview", key }))
    : paid && order
      ? [order, ...upsells].flatMap((o) => unlocked(o.items).map((key) => ({ order: o.id, key })))
      : [];
  const state = paid ? w.paid : pending ? w.pending : w.failed;
  // The gift card in the buyer's currency: €25, $25, £25 or CHF 25, with that currency's picture.
  const giftCurrency = order && isCurrency(order.currency) ? order.currency : "eur";
  const gift = sample ? { code: "BIBLE-XXXX-XXXX", worth: GIFT_CENTS / 100 } : paid && card ? { code: card.code, worth: card.amountCents / 100 } : null;

  return (
    <main className={`${s.page} ${fontVars}`}>
      <Beacon funnel={funnel.slug} page="thank-you" />
      <Clarity purchase={paid && !!order} />
      {paid && order && <PurchasePixel orderId={order.id} value={order.amount} currency={order.currency} product={funnel.product} />}
      {upsells.map((up) => (
        <PurchasePixel key={up.id} orderId={up.id} value={up.amount} currency={up.currency} product={labels[up.offer!] ?? funnel.product} />
      ))}
      <header className={s.header} style={{ display: "block" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className={s.logo} src="/funnels/top-hits-midi-bundle/logo.png" alt="GRIND STUDIO" width={900} height={103} />
      </header>
      <section className={t.wrap}>
        <h1 className={t.title}>{state.title}</h1>
        <p className={t.lead}>{state.lead}</p>
        {downloads.length > 0 && (
          <div className={t.list}>
            {downloads.map(({ order: id, key }) => (
              <a key={`${id}-${key}`} className={key === "pack" ? `${s.orange} ${t.btn}` : t.ghost} href={`/${funnel.slug}/download?order=${id}&file=${key}`}>
                {fill(w.download, { name: labels[key] ?? key })}
              </a>
            ))}
          </div>
        )}
        {/* ORACLE (bonus #3, ../oracle): the pack's beat finder, opened with this order. */}
        {(sample || (paid && order && unlocked(order.items).includes("pack"))) && (
          <div className={t.list}>
            <a className={t.ghost} href={order ? `/${funnel.slug}/oracle?order=${order.id}` : "#"}>
              Open ORACLE: find the right beat for your song
            </a>
          </div>
        )}
        {gift && (
          <div className={g.gift}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={g.pic} src={`/funnels/midi-drums-bible/v3/gift-${giftCurrency}-480.webp`} alt="" width={480} height={361} loading="lazy" decoding="async" />
            <h2 className={g.title}>
              Your {SIGN[giftCurrency]}
              {gift.worth} gift card
            </h2>
            <p className={g.text}>Choose a pack marked “Add to cart” in the shop. Apply your code in the cart. Unused credit stays on your card.</p>
            <p className={g.code} data-clarity-mask="True">
              {gift.code}
            </p>
            <a className={t.ghost} href={sample ? "#" : `/shop/cart?gift=${gift.code}`}>
              Spend it in the shop
            </a>
          </div>
        )}
        {paid && (
          <p className={t.note} data-clarity-mask="True">
            <Slots
              text={fill(w.receipt, { provider: order?.provider === "paypal" ? "PayPal" : "Stripe", to: order?.email ? fill(w.receiptTo, { email: order.email }) : "" })}
              slots={{ support: <a href={`mailto:${funnel.support}`}>{funnel.support}</a> }}
            />
          </p>
        )}
        {(box || sample) && <BoxAddress order={order?.id ?? "preview"} />}
        {paid && (
          <p className={t.account}>
            <Slots text={w.account} slots={{ account: <a href={ACCOUNT_URL}>{ACCOUNT_URL.replace("https://", "")}</a> }} />
          </p>
        )}
        {!paid && !pending && (
          <a className={`${s.orange} ${t.btn}`} href={funnel.checkout.orderPage}>
            {w.back}
          </a>
        )}
      </section>
    </main>
  );
}
