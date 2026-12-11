import { getFunnel, resolveFunnel } from "@/lib/funnels";
import { type Currency, priceIn } from "@/lib/geo";
import { productJsonLd } from "@/lib/seo";

// A sales page's product for Google's results (lib/seo.ts): its name, picture and the price
// dashboard → Products has now, in the page's currency. On the page meant to be found only,
// never on a Black Friday copy, an order page or an upsell.
export async function ProductData({ slug, name, description, path, image, currency }: { slug: string; name: string; description: string; path: string; image: string; currency: Currency }) {
  const f = (await resolveFunnel(slug)) ?? getFunnel(slug)!;
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: productJsonLd({ name, description, path, image, price: priceIn(f.price, currency), currency }) }} />;
}
