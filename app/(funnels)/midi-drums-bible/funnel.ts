import { LAUNCH, launchNow } from "@/app/free/bible/launch";

// MIDI DRUMS BIBLE: the €297 flagship launched on December 21, 2026 (owner 2026-11-22: "proviamo 297
// come prezzo", name "Ci sta"), sold on the Cymatics model (owner 2026-11-29: "we're modeling it after
// them"): the list gets in 1 hour early, 10 optional Collector Boxes, launch week to Dec 27.
// From Dec 28, new paid orders unlock a private series (lib/bibleSeries.ts). No physical box. Claims: ./BRIEF.md.

import { BIBLE_RELEASE, PACK_PARTS, PART_FILES, PART_NAMES } from "./parts";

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
  // Archived videos describe the opening-day offer. Keep their IDs for old links.
  // This sales page uses Trap 01 and the current launch bonuses instead.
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
    // 2026-12-24, for the two bonuses added in the launch week: 27, what our single packs cost (TOP HITS Vol. 2, the
    // Jazz MIDI Pack, the MIDI Drum Kit).
    psalms: { eur: 27, usd: 27 },
    swing: { eur: 27, usd: 27 },
  },
  // The Collector Box: a printed box with a USB stick (the whole pack + secret hooks + secret MIDI drums
  // that are only on the stick), shipped. Owner 2026-11-22: "57 €"; 2026-11-29: "do less like 10".
  boxCap: 0, // Closed by the owner on Dec 27. Keep paid orders and their shipping form intact.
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
  // Paid zips in Cloudflare R2 (lib/r2.ts), release 20261220: the pack and its 11 parts (./parts.ts).
  files: {
    ...PART_FILES,
    pack: `${BIBLE_RELEASE}/MIDI DRUMS BIBLE.zip`,
    // The launch bonuses (owner 2026-12-11, Cymatics' numbered stack): #1 EXODUS and #2 REVELATION, two packs of
    // beats that are in no other pack (beats 681-690 of every style, ~/Desktop/MIDI Drum Kit 2 Tools/bonus.py).
    // #3 is ORACLE, its own page (./oracle).
    exodus: `${BIBLE_RELEASE}/EXODUS.zip`,
    revelation: `${BIBLE_RELEASE}/REVELATION.zip`,
    psalms: "midi-drums-bible/bonus-20261223/PSALMS.zip",
    swing: "midi-drums-bible/bonus-20261223/DRUNK SWING GROOVES II.zip",
    // The TOP HITS Vol. 2 add-on, uploaded 2026-12-12.
    "top-hits-2": "midi-drums-bible/TOP HITS MIDI Bundle 2.zip",
  },
  // The gate ends sales. Keep these entitlements for existing buyers after closing.
  includes: { pack: ["psalms", "swing", "exodus", "revelation"] } as Record<string, readonly string[]>,
  fileNames: {
    ...PART_NAMES,
    psalms: "PSALMS · 100 matching MIDI sets",
    swing: "Drunk Swing Grooves II · 500 grooves and 100 templates",
    exodus: "EXODUS (210 hip-hop full song beats)",
    revelation: "REVELATION (270 full song beats)",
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
  ...new Set(items.filter((i) => i !== "box").flatMap((i) => [i, ...(funnel.includes[i] ?? []), ...(i === "pack" ? PACK_PARTS : [])])),
];

/** The hero video right now: video 4 from the list time (LAUNCH.early) on, video 1 before. */
export const heroVideo = (now = launchNow()) => (now >= new Date(LAUNCH.early).getTime() ? funnel.vslOpen : funnel.vsl);
