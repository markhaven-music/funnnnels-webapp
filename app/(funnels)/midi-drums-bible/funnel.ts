// MIDI DRUMS BIBLE: the €297 flagship launched on December 21, 2026 (owner 2026-11-22: "proviamo 297
// come prezzo", name "Ci sta"), sold on the Cymatics model (owner 2026-11-29: "we're modeling it after
// them"): the list gets in 1 hour early, a Collector Box for the first 10 buyers, launch week to Dec 27.
// Everything that isn't layout lives here; the launch times in app/free/bible/launch.ts. Claims: ./BRIEF.md.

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
  // Launch video 1 (Wistia), the loop vs the song.
  vsl: { wistiaId: "nl6o2a0jlc" },
  tagline: "48 drum styles. Every beat comes as a full song, part by part, in MIDI.",
  // The launch price. The price after the launch week is not decided yet (POST_LAUNCH_PRICE stays equal).
  price: { eur: 297, usd: 297 },
  // The Collector Box: a printed box with a USB stick (the whole pack + secret hooks + secret MIDI drums
  // that are only on the stick), shipped. Owner 2026-11-22: "57 €"; 2026-11-29: "do less like 10".
  boxCap: 10,
  bumps: [
    {
      id: "box",
      name: "Collector Box (USB, shipped)",
      headline: "YES! Ship me the Collector Box!",
      price: { eur: 57, usd: 57 },
      image: "/funnels/midi-drums-bible/box.svg",
      pitch: "A printed box with a USB stick: the whole pack, plus secret hooks and secret MIDI drums that are only on the stick. Only 10 exist.",
    },
  ],
  // Paid zip in Cloudflare R2 (lib/r2.ts). NOT UPLOADED YET: it must be there before December 21.
  files: {
    pack: "midi-drums-bible/MIDI DRUMS BIBLE.zip",
    // The launch bonuses (owner 2026-12-10, "Bonus nuovi, solo per la Bible", "model it after cymatics
    // bonuses too"): two packs that exist nowhere else, made with the Bible's engine (beats 681-690 of each
    // style; the Bible is 1-40, the Vault 41-640, Vol.2 641-680), checked against all 680 earlier beats of
    // their style. #3 is ORACLE, inside the pack. Famous Beats, Drunk Swing Grooves and the other packs of
    // 2026-12-08 came out: Drum Kit and Famous Beats buyers already own them.
    exodus: "midi-drums-bible/EXODUS.zip",
    revelation: "midi-drums-bible/REVELATION.zip",
  },
  // The pack brings its 2 bonus zips. The bonuses are for the launch week only (they end Dec 28 05:00 UTC
  // with the box): take them out of `includes` once the launch week is over.
  includes: { pack: ["exodus", "revelation"] } as Record<string, readonly string[]>,
  fileNames: {
    exodus: "Bonus #1: EXODUS (210 hip-hop beats)",
    revelation: "Bonus #2: REVELATION (270 club, latin and afro beats)",
  } as Record<string, string>,
  // No upsells: one big offer.
  offers: [] as readonly { id: string; path: string; name: string; price: { eur: number; usd: number } }[],
  checkout: {
    leadTags: ["checkout-started"],
    buyerTags: ["buyer", "buyer-midi-drums-bible"],
    thankYou: "/midi-drums-bible/thank-you",
    orderPage: "/midi-drums-bible/order",
  },
} as const;

/** An order's files: the box is shipped, so the pack and its bonuses download. */
export const unlocked = (items: readonly string[]) => [...new Set(items.filter((i) => i !== "box").flatMap((i) => [i, ...(funnel.includes[i] ?? [])]))];
