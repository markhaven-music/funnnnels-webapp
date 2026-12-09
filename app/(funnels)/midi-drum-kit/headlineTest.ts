// A/B/C/D test of the MIDI Drum Kit landing's headline (2026-11-19, "ok testiamo AB e poi voglio una piu emotiva e una
// che segue le regole del D2C", "lascia tutto identico cambia solo headline"): only the hero's <h1> changes, the
// line above it, the sub, the video and the rest of the page stay as they are, every visitor in green (the accent
// test's winner). Emotional = what the producer feels; D2C = outcome + speed + no effort + proof in numbers.
//
// The letter rides in the landing test's cookie (ab_lp, ./landingTest.ts LP.draw): proxy.ts gives each English or
// Italian visitor one of the two on their first visit and keeps it, so the page views, the checkout and the order
// (Stripe metadata.variant, PayPal custom_id) carry it, and Analytics counts each headline to the sale
// (lib/analytics.ts TESTS, "Headline"). The page is cached HTML: both headlines are in it, a tiny script sets
// <html data-hl="…"> from the cookie before anything paints and the CSS shows that one. ?hl=stiff|prog shows one
// without touching the cookie (with ?preview=1 nothing is counted).

// 2026-12-06 ("pulisci A/B test che sono chiusi o varianti off"): B, C and D, out of the draw since 11-20, are gone
// from the page and from A/B Tests; A against E is what is left.
export const HL = {
  variants: ["hl-stiff", "hl-prog"] as const,
  /** When the test went live (its deploy). */
  from: "2026-11-19T22:02:00Z",
  /**
   * 2026-11-20 ("rimetti anche l'headline di prima"): E, the headline the page had before the test, back in the draw
   * beside A, C and D (B off the same day, ./landingTest.ts). Counted from its deploy.
   */
  progFrom: "2026-11-20T20:20:00Z",
  /** 2026-12-09: over, E kept for everyone (landingTest.ts draw). */
  ended: "2026-12-09T01:00:00Z",
};
export type HlVariant = (typeof HL.variants)[number];
export const isHl = (v: unknown): v is HlVariant => (HL.variants as readonly string[]).includes(v as string);
export type HlKey = "stiff" | "prog";
export const HL_KEYS: readonly HlKey[] = ["stiff", "prog"];

/** The two headlines left, A and E, *highlighted* and _underlined_ parts like the one before. */
export const HEADLINES: Record<"en" | "it", Record<HlKey, string>> = {
  en: {
    stiff: "Your Beats Sound Stiff. *Theirs Bounce*. _Here's The Difference_.",
    // E: the page's headline before the test (landingNewJazz.ts WORDS.heroHead), word for word
    prog: "Stop Programming Drums Hit By Hit. 10,296 *MIDI Drum Patterns* That Bounce, _Drag One Into Your Beat_.",
  },
  it: {
    stiff: "I Tuoi Beat Suonano Rigidi. *I Loro Rimbalzano*. _Ecco La Differenza_.",
    prog: "Smetti Di Programmare La Batteria Colpo Per Colpo. 10.296 *Pattern MIDI Di Batteria* Con Il Bounce, _Trascinane Uno Nel Tuo Beat_.",
  },
};

/** One headline shown: the visitor's, or the first one when the script can't run. */
export const HL_CSS =
  `.jz-heroHead[data-hl]{display:none}` +
  `html:not([data-hl]) .jz-heroHead[data-hl="prog"]{display:block}` +
  HL_KEYS.map((k) => `html[data-hl="${k}"] .jz-heroHead[data-hl="${k}"]{display:block}`).join("");

/** Runs first thing in the page: ?hl= (a look) or the cookie's headline on <html data-hl>. */
export const HL_SCRIPT = `(function(){try{
var q=(location.search.match(/[?&]hl=(${HL_KEYS.join("|")})(?:&|$)/)||[])[1];
var c=(document.cookie.match(/(?:^|; )ab_lp=hl-(${HL_KEYS.join("|")})(?:;|$)/)||[])[1];
var v=q||c;if(v)document.documentElement.setAttribute('data-hl',v);
}catch(e){}})();`;
