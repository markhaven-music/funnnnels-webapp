import type { Currency } from "@/lib/geo";

// Search data for the pages meant to be found (app/sitemap.ts), since 2026-12-11
// ("il SEO del sito è ottimale?" → "Sì, applica 1-4"): one address per page
// (canonical), a share picture, and the product with its price for Google's
// results.

/** The brand domain, where every public page lives (proxy.ts FUNNEL_HOME). */
export const SITE = "https://m.thegrind.studio";

/** A site path or picture as a full address. */
export const abs = (path: string) => (/^https?:/.test(path) ? path : `${SITE}${path}`);

/**
 * A sales page's product for Google (schema.org Product with one Offer), as the text of a
 * <script type="application/ld+json">. The price is the one the page shows, in its currency
 * (dashboard → Products, priceIn), so it follows every price change. No ratings: ours are not
 * the kind Google can verify.
 */
export function productJsonLd(o: { name: string; description: string; path: string; image: string; price: number; currency: Currency }): string {
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: o.name,
    description: o.description,
    image: abs(o.image),
    brand: { "@type": "Brand", name: "GRIND STUDIO" },
    offers: {
      "@type": "Offer",
      url: abs(o.path),
      price: o.price.toFixed(2),
      priceCurrency: o.currency.toUpperCase(),
      availability: "https://schema.org/InStock",
    },
  };
  // "<" escaped: the text sits inside a <script>.
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
