import { CURRENCIES, type Currency } from "@/lib/geo";
import { isLang, LANGS } from "../../../i18n";
import { upsellHtml } from "../../../upsell";
import { mediaHtml } from "@/lib/media";

// The "top-hits" upsell page (../../../upsell.ts), one prebuilt document per
// language and currency; proxy.ts rewrites /midi-drum-kit/last-offer and
// /<lang>/midi-drum-kit/last-offer here.

export const dynamic = "force-static";
// Its price is dashboard → Products' (saving there revalidates it; hourly at the latest).
export const revalidate = 3600;

export function generateStaticParams() {
  return LANGS.flatMap((lang) => CURRENCIES.map((currency) => ({ lang, currency })));
}

export async function GET(_req: Request, { params }: { params: Promise<{ lang: string; currency: string }> }) {
  const { lang, currency } = await params;
  const html = isLang(lang) && CURRENCIES.includes(currency as Currency) ? await upsellHtml("top-hits", lang, currency as Currency) : null;
  if (!html) return new Response("Not found", { status: 404 });
  return new Response(mediaHtml(html), { headers: { "content-type": "text/html; charset=utf-8" } });
}
