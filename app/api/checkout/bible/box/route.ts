import { NextResponse } from "next/server";
import { getOrder } from "@/lib/orders";
import { saveBoxAddress } from "@/lib/bibleBox";
import { funnel } from "@/app/(funnels)/midi-drums-bible/funnel";

export const runtime = "nodejs";

// The Collector Box shipping form on the MIDI DRUMS BIBLE thank-you page (../BoxAddress.tsx). The order id
// is checked with Stripe or PayPal (lib/orders.ts getOrder): only a paid order that has the box can send one.
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const clip = (k: string, n = 120) => String(b[k] ?? "").trim().slice(0, n);
  const a = { ship_name: clip("ship_name", 80), line1: clip("line1"), line2: clip("line2"), city: clip("city", 80), region: clip("region", 80), postal: clip("postal", 20), country: clip("country", 60), phone: clip("phone", 30) };
  if (!a.ship_name || !a.line1 || !a.city || !a.postal || !a.country) return NextResponse.json({ error: "Fill in your name, street, city, postal code and country." }, { status: 400 });
  const order = await getOrder(String(b.order ?? ""), funnel.slug).catch(() => null);
  if (!order || order.status !== "succeeded" || !order.items.includes("box")) return NextResponse.json({ error: "This order has no Collector Box." }, { status: 403 });
  try {
    await saveBoxAddress(order.id, a);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("bible box address failed", err);
    return NextResponse.json({ error: `We couldn't save it just now. Email your address to ${funnel.support}.` }, { status: 503 });
  }
}
