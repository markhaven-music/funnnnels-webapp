import { randomInt } from "node:crypto";
import { LAUNCH, launchNow } from "@/app/free/bible/launch";
import { egMode, egRowOf, personalOf } from "@/lib/bibleEvergreen";
import { BIBLE_FUNNEL } from "@/lib/bibleCounts";
import { GIFT_ALPHABET, GIFT_CENTS, GIFT_WORDS, cleanGiftCode } from "@/lib/giftMath";
import type { Order } from "@/lib/orders";
import { PayPalError, isPayPalOrderId, paypal, paypalConfigured, type PayPalOrder } from "@/lib/paypal";
import { stripe, stripeConfigured } from "@/lib/stripe";
import { supabase } from "@/lib/supabase";

// Gift cards (owner 2026-12-15, "€25 sullo shop", then "la gift card è un bonus"): launch bonus #4 of the MIDI
// DRUMS BIBLE. Whoever buys the pack in its launch week gets a card worth 25 in their currency to spend in the
// shop (db/gift-cards.sql: gift_cards, gift_uses, gift_use()). After the launch week no new card is made.
//
// A card is issued when its order is recorded (lib/sales.ts) and again, to the same card, when its thank-you
// page opens. The buyer types the code in the cart (app/shop/CartView.tsx):
//   - the card covers the cart: /api/checkout/shop/gift writes the use and the order (id gf_…, provider "gift");
//   - something is left to pay: /api/checkout/shop/intent and …/paypal charge the rest and put a HOLD on the
//     card for that payment (gift_uses 'held', keyed by the PaymentIntent or PayPal order id), which becomes
//     'used' when the order is learned to be paid (settle, from lib/sales.ts recordSale).
//
// A balance is never spent twice:
//   - a hold or a use is written by the database function gift_use(), which locks the card and refuses what
//     the card can't cover, so two checkouts at the same moment can't both take it;
//   - a hold is only given back ('released') once its payment can't happen any more: its PaymentIntent is
//     cancelled at Stripe first (a cancelled one can't be confirmed), and a PayPal order whose hold was
//     released is refused at the capture (claimForCapture, app/api/checkout/paypal/return).
// And a declined card costs the buyer nothing: the next try (claimable) gives up the payments that were
// started with the card and never paid, so the whole balance is there again.

export { GIFT_CENTS, GIFT_WORDS, applyGift, cleanGiftCode } from "@/lib/giftMath";

export type GiftCard = { code: string; email: string | null; sourceOrder: string; amountCents: number; createdAt: string };

type CardRow = { code: string; email: string | null; source_order: string; amount_cents: number; created_at: string; voided_at: string | null };
type UseRow = { order_id: string; code: string; cents: number; status: "held" | "used" | "released"; created_at: string };

const CARD = "code, email, source_order, amount_cents, created_at, voided_at";

const toCard = (r: CardRow): GiftCard => ({ code: r.code, email: r.email, sourceOrder: r.source_order, amountCents: r.amount_cents, createdAt: r.created_at });

function newCode(): string {
  const four = () => Array.from({ length: 4 }, () => GIFT_ALPHABET[randomInt(GIFT_ALPHABET.length)]).join("");
  return `BIBLE-${four()}-${four()}`;
}

// ─── issuing ───────────────────────────────────────────────────────

// A card is made only while the launch week runs (LAUNCH.close, Dec 28 05:00 UTC), plus one hour for an order
// paid in the last minutes and recorded a little later (orders are recorded on payment and by a sweep each
// minute). After that an order keeps the card it has and gets no new one.
const ISSUE_GRACE_MS = 60 * 60_000;
const issuing = () => launchNow() < Date.parse(LAUNCH.close) + ISSUE_GRACE_MS;

/** The evergreen launch (lib/bibleEvergreen.ts): a buyer inside their own launch week earns the card too. */
async function issuingFor(email: string): Promise<boolean> {
  if (issuing()) return true;
  if (egMode() === "off") return false;
  const r = await egRowOf(email).catch(() => null);
  if (!r) return false;
  const p = personalOf(r);
  const now = Date.now();
  return now >= p.opens && now < p.closes + ISSUE_GRACE_MS;
}

/**
 * The card a MIDI DRUMS BIBLE order earns as its launch bonus: made the first time, the same one every time
 * after (source_order is unique). Only for the pack's own paid order (not an upsell), with an email, bought in
 * the launch week. Null for every other order.
 */
export async function issueGift(order: Pick<Order, "id" | "status" | "email" | "offer" | "parent">, funnel: string): Promise<GiftCard | null> {
  if (funnel !== BIBLE_FUNNEL || order.offer || order.parent || order.status !== "succeeded") return null;
  const email = order.email?.trim().toLowerCase();
  if (!email) return null;
  if (!(await issuingFor(email))) return giftOf(order.id);
  const db = supabase();
  for (let tries = 0; ; tries++) {
    const { error } = await db
      .from("gift_cards")
      .upsert({ code: newCode(), email, source_order: order.id, amount_cents: GIFT_CENTS }, { onConflict: "source_order", ignoreDuplicates: true });
    if (!error) break;
    // 23505 here is the code itself, already another order's (one chance in 850 billion): draw again.
    if (error.code !== "23505" || tries >= 2) throw error;
  }
  return giftOf(order.id);
}

/** issueGift for pages and jobs: never throws, only logs (no card shown beats a broken page). */
export async function noteGift(order: Pick<Order, "id" | "status" | "email" | "offer" | "parent"> | null, funnel: string): Promise<GiftCard | null> {
  if (!order) return null;
  try {
    return await issueGift(order, funnel);
  } catch (err) {
    console.error(`gift card for order ${order.id} not issued`, err);
    return null;
  }
}

/** The card an order earned (not a voided one). */
export async function giftOf(sourceOrder: string): Promise<GiftCard | null> {
  const { data, error } = await supabase().from("gift_cards").select(CARD).eq("source_order", sourceOrder).is("voided_at", null).maybeSingle();
  if (error) throw error;
  return data ? toCard(data as CardRow) : null;
}

/** Every card of a buyer, newest first (not the voided ones). */
export async function giftsOf(email: string): Promise<GiftCard[]> {
  const e = email.trim().toLowerCase();
  if (!e) return [];
  const { data, error } = await supabase().from("gift_cards").select(CARD).eq("email", e).is("voided_at", null).order("created_at", { ascending: false }).limit(50);
  if (error) throw error;
  return ((data ?? []) as CardRow[]).map(toCard);
}

// ─── the balance ───────────────────────────────────────────────────

// A hold nobody can check (Stripe or PayPal didn't answer) stops counting on the cart page after this long.
// It keeps counting where money is taken (claimable) until it can be checked.
const HOLD_MS = 60 * 60_000;
// Holds asked to Stripe / PayPal per look, newest first; a card with more counts the rest as they are.
const CHECKED_HOLDS = 8;

async function findCard(code: string): Promise<CardRow | null> {
  const { data, error } = await supabase().from("gift_cards").select(CARD).eq("code", code).is("voided_at", null).maybeSingle();
  if (error) throw error;
  return (data as CardRow | null) ?? null;
}

// What became of the payment a hold was placed for:
//   paid    = the money is in;
//   flight  = it may still come in on its own (a bank still confirming);
//   idle    = started and not paid (a declined card, a closed tab, PayPal's page left): it could still be
//             paid later, so it is given up before its hold is released;
//   dead    = it can never be paid (cancelled, or PayPal no longer knows it);
//   unknown = the provider didn't answer.
type Payment = "paid" | "flight" | "idle" | "dead" | "unknown";

async function paymentOf(orderId: string): Promise<Payment> {
  try {
    if (/^pi_[A-Za-z0-9]+$/.test(orderId)) {
      if (!stripeConfigured()) return "unknown";
      const { status } = await stripe().paymentIntents.retrieve(orderId);
      if (status === "succeeded") return "paid";
      if (status === "processing" || status === "requires_capture") return "flight";
      return status === "canceled" ? "dead" : "idle";
    }
    if (isPayPalOrderId(orderId)) {
      if (!paypalConfigured()) return "unknown";
      const order = await paypal<PayPalOrder>(`/v2/checkout/orders/${orderId}`);
      const capture = order.purchase_units[0]?.payments?.captures?.[0]?.status;
      if (capture === "COMPLETED" || capture === "REFUNDED" || capture === "PARTIALLY_REFUNDED") return "paid";
      return capture === "PENDING" ? "flight" : "idle";
    }
  } catch (err) {
    if (err instanceof PayPalError && err.status === 404) return "dead";
    console.error(`gift: the payment ${orderId} couldn't be checked`, err);
  }
  return "unknown";
}

async function mark(orderId: string, from: UseRow["status"], to: UseRow["status"]): Promise<boolean> {
  const { data, error } = await supabase().from("gift_uses").update({ status: to }).eq("order_id", orderId).eq("status", from).select("order_id");
  if (error) throw error;
  return Boolean(data?.length);
}

/** Give up a payment that was started and not paid, then release its hold. False when it stands after all. */
async function giveUp(orderId: string, payment: "idle" | "dead"): Promise<boolean> {
  if (payment === "idle" && orderId.startsWith("pi_")) {
    try {
      // A cancelled PaymentIntent can't be confirmed any more; one that paid in the meantime refuses the cancel.
      if ((await stripe().paymentIntents.cancel(orderId)).status !== "canceled") return false;
    } catch (err) {
      console.error(`gift: the payment ${orderId} couldn't be cancelled, its hold stays`, err);
      return false;
    }
  }
  // A PayPal order can't be cancelled: once its hold is 'released' the return refuses to capture it
  // (claimForCapture), and only one of the two changes of a 'held' row can win.
  return mark(orderId, "held", "released");
}

/**
 * The cents of a card that are taken: its uses, plus the holds whose payment may still come in.
 * `free` (a new payment is about to start with the card): the payments started with it and never paid are
 * given up and their holds released, and a hold that can't be checked counts whatever its age.
 */
async function taken(code: string, free: boolean): Promise<number> {
  const { data, error } = await supabase().from("gift_uses").select("order_id, code, cents, status, created_at").eq("code", code).in("status", ["held", "used"]).order("created_at", { ascending: false });
  if (error) throw error;
  const rows = (data ?? []) as UseRow[];
  let cents = rows.filter((r) => r.status === "used").reduce((sum, r) => sum + r.cents, 0);
  const held = rows.filter((r) => r.status === "held");
  const payments = await Promise.all(held.map((r, i) => (i < CHECKED_HOLDS ? paymentOf(r.order_id) : ("unknown" as const))));
  for (const [i, r] of held.entries()) {
    const payment = payments[i];
    if (payment === "paid") {
      await mark(r.order_id, "held", "used");
      cents += r.cents;
    } else if (payment === "idle" || payment === "dead") {
      // Only looked at (the cart page): an abandoned payment doesn't count, and nothing is cancelled.
      if (free && !(await giveUp(r.order_id, payment))) cents += r.cents;
    } else if (payment === "flight" || free || Date.now() - Date.parse(r.created_at) < HOLD_MS) {
      cents += r.cents;
    }
  }
  return cents;
}

async function balance(raw: unknown, free: boolean): Promise<{ code: string; balance: number } | { error: string }> {
  const code = cleanGiftCode(raw);
  if (!code) return { error: GIFT_WORDS.unknown };
  const card = await findCard(code);
  if (!card) return { error: GIFT_WORDS.unknown };
  const left = card.amount_cents - (await taken(code, free));
  return left > 0 ? { code, balance: left } : { error: GIFT_WORDS.usedUp };
}

/** What a typed code is worth now, in cents, or why not in plain words. For showing: it changes nothing a buyer could lose. */
export const lookup = (raw: unknown) => balance(raw, false);

/**
 * The same, for a payment about to start with the card: the payments started with it earlier and never paid
 * are given up first (a declined card, PayPal's page left), so their holds don't stand in the way.
 */
export const claimable = (raw: unknown) => balance(raw, true);

// ─── holds and uses ────────────────────────────────────────────────

async function take(orderId: string, code: string, cents: number, status: "held" | "used"): Promise<boolean> {
  const { data, error } = await supabase().rpc("gift_use", { p_order: orderId, p_code: code, p_cents: cents, p_status: status });
  if (error) throw error;
  return typeof data === "number" && data >= 0;
}

/** Keep `cents` of the card for a payment that is starting. False when the card can't cover them (any more). The same order again: the same answer. */
export const hold = (orderId: string, code: string, cents: number) => take(orderId, code, cents, "held");

/** Take `cents` off the card for an order it pays in full. False when the card can't cover them (any more). */
export const spend = (orderId: string, code: string, cents: number) => take(orderId, code, cents, "used");

/**
 * The order is paid: its hold becomes a use. Safe to call again and again, and for orders without a gift card.
 * `known` (a card payment's gift_code and gift_cents, from Stripe): if the hold is missing or was released and
 * the money came in anyway, the use is written all the same, so the card's books stay true.
 */
export async function settle(orderId: string, known?: { code: string; cents: number } | null): Promise<void> {
  const db = supabase();
  const { data, error } = await db.from("gift_uses").update({ status: "used" }).eq("order_id", orderId).eq("status", "held").select("order_id");
  if (error) throw error;
  if (data?.length || !known) return;
  const { data: row, error: rErr } = await db.from("gift_uses").select("status").eq("order_id", orderId).maybeSingle();
  if (rErr) throw rErr;
  if (row?.status === "used") return;
  console.error(`gift: order ${orderId} was paid with ${known.cents} cents of card ${known.code} and had ${row ? "a released hold" : "no hold"}: written as used`);
  const { error: wErr } = await db.from("gift_uses").upsert({ order_id: orderId, code: known.code, cents: known.cents, status: "used" }, { onConflict: "order_id" });
  if (wErr) throw wErr;
}

/** Give a use or a hold back to its card: for an order that was never made (its payment couldn't start, its record failed). */
export async function release(orderId: string): Promise<void> {
  const { error } = await supabase().from("gift_uses").update({ status: "released" }).eq("order_id", orderId).in("status", ["held", "used"]);
  if (error) throw error;
}

// Every PayPal return waits for this one read before it captures, so it never waits long.
const CLAIM_WAIT_MS = 3000;

/**
 * Before a PayPal order's money is taken (app/api/checkout/paypal/return):
 *   "none"    = no gift card on this order: capture as always;
 *   "claimed" = its hold is now a use, capture (and unclaim if the capture fails);
 *   "used"    = already a use (the buyer reloaded the return): capture answers "already captured";
 *   "gone"    = its hold was released, the card's balance went to another order: don't capture.
 * Never throws and never hangs: when the tables can't be read, or don't answer in 3 seconds, the order is
 * captured as always.
 */
export async function claimForCapture(orderId: string): Promise<"none" | "claimed" | "used" | "gone"> {
  const read = async (): Promise<"none" | "claimed" | "used" | "gone"> => {
    // One read for an order without a gift card (every funnel's PayPal return passes here).
    const { data, error } = await supabase().from("gift_uses").select("status").eq("order_id", orderId).maybeSingle();
    if (error) throw error;
    if (!data) return "none";
    if (data.status === "used") return "used";
    // Only one change of a 'held' row can win: this one, or the release by a newer payment (giveUp).
    return data.status === "held" && (await mark(orderId, "held", "used")) ? "claimed" : "gone";
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      read(),
      new Promise<"none">((resolve) => {
        timer = setTimeout(() => {
          console.error(`gift: the hold of PayPal order ${orderId} wasn't read in ${CLAIM_WAIT_MS} ms, captured as an order without a gift card`);
          resolve("none");
        }, CLAIM_WAIT_MS);
      }),
    ]);
  } catch (err) {
    console.error(`gift: the hold of PayPal order ${orderId} couldn't be read`, err);
    return "none";
  } finally {
    clearTimeout(timer);
  }
}

/** The capture failed after claimForCapture said "claimed": the use is a hold again. Never throws. */
export async function unclaim(orderId: string): Promise<void> {
  try {
    await mark(orderId, "used", "held");
  } catch (err) {
    console.error(`gift: the hold of PayPal order ${orderId} couldn't be put back`, err);
  }
}
