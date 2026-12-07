// Personal prices: one buyer, one funnel, one price, for a while (2026-12-07, the owner about a support customer who
// saw the Black Friday 9.99 in an ad and found 27 in the cart: "give him black friday price").
//
// The buyer gets a link of their own, /<funnel>/order/<code> (proxy.ts rewrites it to the order page with the code,
// app/(funnels)/famous-beats-bundle/order/[currency]/[deal]). The page shows the personal price (the regular one
// struck) and sends the code as the order's variant; the checkout (lib/personalDealCheck.ts) charges that price only
// for the email the link was sent to, only until `until`. Everyone else, and every other address, pays the funnel's
// own price. Add-ons and upsells keep theirs. Client-safe: plain data, no email (only its SHA-256).

import type { Money } from "@/lib/launch";

export type PersonalDeal = {
  /** The link's last segment and the orders' variant: "pd-" + a-z0-9-, at most 20 characters (cleanVariant-safe). */
  code: string;
  funnel: string;
  price: Money;
  /** ISO. After it the link opens the funnel's own order page and the checkout charges the regular price. */
  until: string;
  /** SHA-256 of the buyer's email, lower-case and trimmed: the only address the price is charged to. */
  emailSha256: string;
  /** Why, for the next reader. */
  note: string;
};

export const PERSONAL_DEALS: readonly PersonalDeal[] = [
  {
    code: "pd-jb-ngt7pj",
    funnel: "famous-beats-bundle",
    price: { eur: 9.99, usd: 9.99 },
    until: "2026-12-14T23:59:00Z",
    emailSha256: "dc8a04a4e4eafd67280323df230b010a606841c8eddf8b3b356587a1ff76474e",
    note: "Support, 2026-12-07: J Bminor, Black Friday ad at 9.99, cart at 27. The owner: \"give him black friday price\".",
  },
];

export const DEAL_CODE = /^pd-[a-z0-9-]{1,17}$/;

export const dealByCode = (code: unknown): PersonalDeal | undefined =>
  typeof code === "string" && DEAL_CODE.test(code) ? PERSONAL_DEALS.find((d) => d.code === code) : undefined;

export const dealLive = (d: PersonalDeal, now = Date.now()) => now < Date.parse(d.until);
