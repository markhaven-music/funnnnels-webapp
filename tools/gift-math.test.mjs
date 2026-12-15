// The gift card's arithmetic (lib/giftMath.ts applyGift, cleanGiftCode), checked without a database:
//   node tools/gift-math.test.mjs      (Node 23.6+ reads the .ts file as it is)
import assert from "node:assert/strict";
import { GIFT_ALPHABET, applyGift, cleanGiftCode } from "../lib/giftMath.ts";

const cases = [
  // [cart, balance, use, due]
  [1200, 2500, 1200, 0], // the card covers the cart: free, 1300 stay on it
  [2700, 2500, 2500, 200], // the card is emptied, 2.00 left to pay
  [2530, 2500, 2480, 50], // 0.30 would be left, under Stripe's 0.50: the card takes 0.20 less
  [2700, 1300, 1300, 1400], // what stayed on the card after the first order
  [2500, 2500, 2500, 0], // exactly the card
  [2549, 2500, 2499, 50], // 0.49 left → 0.50
  [2550, 2500, 2500, 50], // 0.50 left is a payment Stripe takes
  [1200, 0, 0, 1200], // an empty card takes nothing: the routes answer "This gift card is used up."
  [1200, -500, 0, 1200], // more taken than the card had (never, but): the same
];
for (const [cart, balance, use, due] of cases) {
  assert.deepEqual(applyGift(cart, balance), { use, due }, `cart ${cart} / balance ${balance}`);
}
// Never more than the card has, never more than the cart, and what is left is nothing or a real payment.
for (let cart = 50; cart <= 6000; cart += 7) {
  for (const balance of [0, 1, 49, 50, 51, 1300, 2480, 2500]) {
    const { use, due } = applyGift(cart, balance);
    assert.ok(use >= 0 && use <= balance && use <= cart, `use ${use} for cart ${cart} / balance ${balance}`);
    assert.equal(use + due, cart);
    assert.ok(due === 0 || due >= 50, `due ${due} for cart ${cart} / balance ${balance}`);
  }
}

assert.equal(GIFT_ALPHABET.length, 31);
assert.ok(!/[0O1IL]/.test(GIFT_ALPHABET));
assert.equal(cleanGiftCode("  bible-abcd-2345 "), "BIBLE-ABCD-2345"); // trimmed, any case
assert.equal(cleanGiftCode("BIBLE-ABCD-234"), ""); // too short
assert.equal(cleanGiftCode("BIBLE-ABCO-2345"), ""); // O is not in the alphabet
assert.equal(cleanGiftCode(""), "");
assert.equal(cleanGiftCode(undefined), "");
assert.equal(cleanGiftCode("BIBLE-ABCD-2345' or 1=1"), "");

console.log(`gift math: ${cases.length} cases and the sweep pass`);
