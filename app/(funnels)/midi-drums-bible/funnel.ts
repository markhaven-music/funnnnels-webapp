import { LAUNCH, launchNow } from "@/app/free/bible/launch";

// MIDI DRUMS BIBLE: the €297 flagship launched on December 21, 2026 (owner 2026-11-22: "proviamo 297
// come prezzo", name "Ci sta"), sold on the Cymatics model (owner 2026-11-29: "we're modeling it after
// them"): the list gets in 1 hour early, a Collector Box for the first 10 buyers, launch week to Dec 27.
// Everything that isn't layout lives here; the launch times in app/free/bible/launch.ts. Claims: ./BRIEF.md.

import { PACK_PARTS, PART_FILES, PART_NAMES } from "./parts";

export const funnel = {
  slug: "midi-drums-bible",
  product: "MIDI DRUMS BIBLE",
  orderName: "MIDI DRUMS BIBLE (48 drum styles, every beat a full song)",
  brand: "GRIND STUDIO",
  tracking: {
    metaPixelId: "1679148316291540",
    clarityId: "yum5a2rsel",
    neoSnippet: "https://t.thegrind.studio/api/s/3d5ba6a05e6bcaea",
  },
  support: "support@thegrind.studio",
  guaranteeDays: 60,
  legal: {
    terms: "/terms-and-conditions",
    privacy: "/privacy-policy",
    refund: "/refund-policy",
  },
  // The hero video: launch video 1 (the loop vs the song) until the list gets in, then video 4 "It is out" (the
  // open-cart video, v2 of 2026-12-15: EXODUS 210 beats, REVELATION 270, ORACLE, the gift card as bonus four, no Collector Box
  // (owner: "the collector box is only on the order bump page"), the four bonuses end Dec 27 midnight New York).
  // Switched at render time by heroVideo() (the page revalidates every minute), so launch day needs no deploy.
  vsl: { wistiaId: "nl6o2a0jlc", title: "Why your beats stay loops" },
  vslOpen: { wistiaId: "lq12tp0znn", title: "It is out" },
  tagline: "48 drum styles. Every beat comes as a full song, part by part, in MIDI.",
  // The launch price.
  price: { eur: 297, usd: 297 },
  // The value stack on the sales page (owner 2026-12-15: "offer stack devi far vedere meglio i prezzi value di tutto e
  // poi sommi e aggiungi vari discounts così 297 sembra una super offerta"; asked for the numbers he answered
  // "Decidi tu"). These are stated values, not later prices: owner 2026-12-15, "dopo il pack viene tolto e inizia
  // evergreen solo per nuovi acquisti". When the launch week closes the pack comes off sale, it does not go to
  // `regular`, and the bonuses are not sold in the shop. The gift card is worth its face (25). Never write "the pack
  // is 497 after the launch".
  regular: { eur: 497, usd: 497 },
  values: {
    exodus: { eur: 97, usd: 97 },
    revelation: { eur: 97, usd: 97 },
    oracle: { eur: 47, usd: 47 },
  },
  // The Collector Box: a printed box with a USB stick (the whole pack + secret hooks + secret MIDI drums
  // that are only on the stick), shipped. Owner 2026-11-22: "57 €"; 2026-11-29: "do less like 10".
  // 0 = the box is not sold (owner 2026-12-19: "don't push the box that's not what cymatics does"): the order page hides it and the checkout refuses it (lib/bibleGate.ts boxOpen).
  boxCap: 0,
  bumps: [
    {
      id: "box",
      name: "Collector Box (USB, shipped)",
      headline: "YES! Ship me the Collector Box!",
      price: { eur: 57, usd: 57 },
      // the case as a render (owner 2026-12-15: "dovrebbe essere an actual box"); the box is sold here only, not on the sales page
      image: "/funnels/midi-drums-bible/v3/collector-360.webp",
      pitch: "A printed box with a USB stick: the whole pack, plus secret hooks and secret MIDI drums that are only on the stick. Ships in early January. Only 10 exist.",
    },
    // TOP HITS MIDI Bundle Vol. 2 (owner 2026-12-12, "Yes, both"): 320 chord progressions of Billboard hits 2000-2025,
    // in no other pack (Vol. 1 included), each checked against the song (T7 "17. TOP HITS MIDI Bundle 2").
    {
      id: "top-hits-2",
      name: "TOP HITS MIDI Bundle Vol. 2",
      headline: "YES! Add TOP HITS Vol. 2!",
      price: { eur: 27, usd: 27 },
      image: "/funnels/midi-drums-bible/bump-top-hits-2.webp",
      pitch: "320 chord progressions from the biggest hits of the last 25 years, in MIDI.",
    },
  ],
  // Paid zips in Cloudflare R2 (lib/r2.ts), uploaded 2026-12-11: the pack and its 10 parts (./parts.ts).
  files: {
    ...PART_FILES,
    pack: "midi-drums-bible/MIDI DRUMS BIBLE.zip",
    // The launch bonuses (owner 2026-12-11, Cymatics' numbered stack): #1 EXODUS and #2 REVELATION, two packs of
    // beats that are in no other pack (beats 681-690 of every style, ~/Desktop/MIDI Drum Kit 2 Tools/bonus.py).
    // #3 is ORACLE, its own page (./oracle).
    exodus: "midi-drums-bible/EXODUS.zip",
    revelation: "midi-drums-bible/REVELATION.zip",
    // The TOP HITS Vol. 2 add-on, uploaded 2026-12-12.
    "top-hits-2": "midi-drums-bible/TOP HITS MIDI Bundle 2.zip",
  },
  // The pack brings its 2 bonus zips. The emails say the bonuses are for the launch week only
  // (they end Dec 28 05:00 UTC with the box): take them out of `includes` once the launch week is over.
  includes: { pack: ["exodus", "revelation"] } as Record<string, readonly string[]>,
  fileNames: {
    ...PART_NAMES,
    exodus: "Bonus #1: EXODUS (210 hip-hop full song beats)",
    revelation: "Bonus #2: REVELATION (270 full song beats)",
    "top-hits-2": "TOP HITS MIDI Bundle Vol. 2 (320 chord progressions)",
  } as Record<string, string>,
  // Paying in instalments, as tabs next to the card on the order form, allowed on its PaymentIntents (both
  // already on in Stripe, USD only on our US account). Affirm first: Cymatics' PANDORA launch sold with
  // "Affirm $0 down", monthly payments; Klarna (4 payments every 2 weeks) for whoever Affirm turns down.
  // Owner 2026-12-12: "Yes, both" (instalments), then "se cymatics usano affirm ci sarà un motivo no?".
  payLater: ["affirm", "klarna"] as const,
  // No upsells: one big offer.
  offers: [] as readonly { id: string; path: string; name: string; price: { eur: number; usd: number } }[],
  checkout: {
    leadTags: ["checkout-started"],
    buyerTags: ["buyer", "buyer-midi-drums-bible"],
    thankYou: "/midi-drums-bible/thank-you",
    orderPage: "/midi-drums-bible/order",
  },
} as const;

/** An order's files: the box is shipped, so the pack (with its Vault and preview zips) and its bonuses download. */
export const unlocked = (items: readonly string[]) => [
  ...new Set(items.filter((i) => i !== "box").flatMap((i) => [i, ...(i === "pack" ? PACK_PARTS : []), ...(funnel.includes[i] ?? [])])),
];

/** The hero video right now: video 4 from the list time (LAUNCH.early) on, video 1 before. */
export const heroVideo = (now = launchNow()) => (now >= new Date(LAUNCH.early).getTime() ? funnel.vslOpen : funnel.vsl);
