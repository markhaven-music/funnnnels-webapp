import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CURRENCIES, type Currency } from "@/lib/geo";
import { OrderView } from "./OrderView";

// The order page, the Jazz order page's (../../../../jazz-midi-pack/order): red bar, the
// 5-minute bonus (the MIDI Drum Kit Expansions, ../../../fiveMinBonus.ts), the box and
// what's in the order beside the white two-step checkout (card / PayPal, tick boxes),
// the guarantee under it. Live at /famous-beats-bundle/order since 2026-11-10 ("Sì, passa alla v2").
// The page itself is ./OrderView.tsx, shared with the personal-price links (./[deal]).

export const revalidate = 3600;

export function generateStaticParams() {
  return CURRENCIES.map((currency) => ({ currency }));
}

export const metadata: Metadata = {
  title: "Order · Famous Beats Bundle · GRIND STUDIO",
  robots: { index: false, follow: false },
};

export default async function OrderPage({ params }: { params: Promise<{ currency: string }> }) {
  const { currency } = (await params) as { currency: Currency };
  if (!CURRENCIES.includes(currency)) notFound();
  return <OrderView currency={currency} />;
}
