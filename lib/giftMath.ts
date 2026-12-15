// The gift card's arithmetic and words, with no imports: the cart page (browser), the checkout routes (server)
// and tools/gift-math.test.mjs all read this one file. The rest is lib/gift.ts.

/** Stripe's smallest charge, in cents, in every currency the shop sells in. */
export const MIN_CHARGE_CENTS = 50;

/** What a card is worth, in cents of the buyer's currency (€25, $25, £25, CHF 25). */
export const GIFT_CENTS = 2500;

/** BIBLE-XXXX-XXXX: upper case, an alphabet without 0 O 1 I L. */
export const GIFT_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const GIFT_CODE = /^BIBLE-[A-HJKMNP-Z2-9]{4}-[A-HJKMNP-Z2-9]{4}$/;

/** A typed code as the database keeps it (trimmed, upper case), or "" when it isn't one. */
export function cleanGiftCode(raw: unknown): string {
  const code = typeof raw === "string" ? raw.trim().toUpperCase() : "";
  return GIFT_CODE.test(code) ? code : "";
}

export const GIFT_WORDS = {
  unknown: "That code is not a gift card.",
  usedUp: "This gift card is used up.",
  failed: "We couldn't check your gift card. Please try again.",
};

/**
 * A cart paid with a card's balance, both in cents: `use` comes off the card, `due` is left to pay.
 * The card pays as much as it can; when that would leave less than Stripe's smallest charge (1 to 49 cents),
 * it pays a little less so exactly 50 cents are left. use = 0 means the card has nothing to give.
 */
export function applyGift(cartCents: number, balanceCents: number): { use: number; due: number } {
  const cart = Math.max(0, Math.round(cartCents));
  const balance = Math.max(0, Math.round(balanceCents));
  let use = Math.min(cart, balance);
  if (cart - use > 0 && cart - use < MIN_CHARGE_CENTS) use = Math.max(0, cart - MIN_CHARGE_CENTS);
  return { use, due: cart - use };
}
