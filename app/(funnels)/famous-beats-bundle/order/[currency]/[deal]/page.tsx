import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CURRENCIES, type Currency } from "@/lib/geo";
import { dealByCode, dealLive } from "@/lib/personalDeals";
import { funnel } from "../../../funnel";
import { OrderView } from "../OrderView";

// A personal-price link (lib/personalDeals.ts): /famous-beats-bundle/order/<code>, rewritten here by proxy.ts with the
// visitor's currency. The order page at the deal's price; past its date, the funnel's own order page.

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order · Famous Beats Bundle · GRIND STUDIO",
  robots: { index: false, follow: false },
};

export default async function DealOrderPage({ params }: { params: Promise<{ currency: string; deal: string }> }) {
  const { currency, deal: code } = (await params) as { currency: Currency; deal: string };
  const deal = dealByCode(code);
  if (!CURRENCIES.includes(currency) || !deal || deal.funnel !== funnel.slug) notFound();
  if (!dealLive(deal)) redirect(`/${funnel.slug}/order`);
  return <OrderView currency={currency} deal={deal} />;
}
