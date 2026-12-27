import { sayBumps } from "@/lib/bumpText";
import { priceIn } from "@/lib/geo";
import { getFunnel, resolveFunnel, type Product } from "@/lib/funnels";
import type { Currency } from "@/lib/geo";
import { restate } from "@/lib/restate";
import type { OrderOffer } from "../midi-drum-kit/offer";
import { funnel } from "./funnel";
import { ORDER } from "./words";

// The MIDI DRUMS BIBLE order form's offer (Drunk Swing Grooves' offer.ts). What the order form sells, as dashboard → Products has it, like Famous Beats'
// (../famous-beats-bundle/offer.ts): the pack's name and price, the add-ons in
// their order, their words from ./words.ts with the price restated when it
// changed. An add-on added from Products says its name and tagline.

// words: the add-ons' words as the page has them (with the dashboard's edits), else ./words.ts'.
// withBox: false when the Collector Box is closed or unavailable (lib/bibleGate.ts boxOpen).
export async function orderOffer(currency: Currency, product?: Product, words: Record<string, string[]> = ORDER.bumps, withBox = false): Promise<OrderOffer> {
  const code = getFunnel(funnel.slug)!;
  const f = product ?? (await resolveFunnel(funnel.slug)) ?? code;
  const offer = {
    product: f.product,
    name: f.product === code.product ? funnel.orderName : f.product,
    price: priceIn(f.price, currency),
    // Retire TOP HITS Vol. 2 from new BIBLE checkouts, including dashboard offers.
    // Keep its catalog entry for checkouts already open and paid downloads.
    bumps: (f.bumps ?? []).filter((b) => b.id !== "top-hits-2" && (b.id !== "box" || (funnel.boxCap > 0 && withBox))).map((b) => {
      const known = funnel.bumps.find((x) => x.id === b.id);
      const was = priceIn(known?.price, currency) ?? priceIn(b.price, currency);
      return {
        id: b.id,
        name: b.name,
        price: priceIn(b.price, currency),
        image: known?.image ?? b.image ?? "",
        headline: known?.headline ?? `YES! Add ${b.name}!`,
        body: (words[b.id] ?? ORDER.bumps[b.id] ?? (b.pitch ? [b.pitch] : [])).map((p) => restate(p, was, priceIn(b.price, currency))),
      };
    }),
  };
  // The product's own words where dashboard → Products has some (lib/bumpText.ts).
  return { ...offer, bumps: await sayBumps(funnel.slug, offer.bumps, "en") };
}
