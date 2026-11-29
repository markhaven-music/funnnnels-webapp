import { funnel } from "@/app/(funnels)/midi-drums-bible/funnel";
import { sendEmail } from "@/lib/ses";
import { supabase } from "@/lib/supabase";
import type { Order } from "@/lib/orders";

// MIDI DRUMS BIBLE Collector Box orders (only 10 exist): one row per paid box order in bible_boxes, made
// when the buyer reaches the thank-you page, the address when they send the form there. support@ gets an
// email for each: the new box order, then its address.

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

async function tellSupport(subject: string, lines: string[]) {
  const text = lines.join("\n");
  await sendEmail({ to: funnel.support, subject, text, html: `<pre style="font:14px/1.5 monospace">${esc(text)}</pre>` });
}

/** The first visit of a paid box order's thank-you page: its row, and one email to support@. */
export async function noteBoxOrder(order: Order) {
  const { data, error } = await supabase()
    .from("bible_boxes")
    .upsert({ order_id: order.id, email: order.email, name: order.name ?? null }, { onConflict: "order_id", ignoreDuplicates: true })
    .select("order_id");
  if (error) throw error;
  if (!data?.length) return; // already noted
  await tellSupport(`Collector Box order ${order.id}`, [
    "A MIDI DRUMS BIBLE Collector Box was paid.",
    `Order: ${order.id} (${order.provider})`,
    `Buyer: ${order.name ?? ""} <${order.email ?? ""}>`,
    "The shipping address comes in a second email when the buyer sends it (table bible_boxes).",
  ]);
}

export type BoxAddress = { ship_name: string; line1: string; line2: string; city: string; region: string; postal: string; country: string; phone: string };

/** The buyer's shipping address for their box. */
export async function saveBoxAddress(orderId: string, a: BoxAddress) {
  const { error } = await supabase()
    .from("bible_boxes")
    .upsert({ order_id: orderId, ...a, address_at: new Date().toISOString() }, { onConflict: "order_id" });
  if (error) throw error;
  await tellSupport(`Collector Box address · ${a.ship_name}`, [
    `Order: ${orderId}`,
    a.ship_name,
    a.line1,
    a.line2,
    `${a.postal} ${a.city} ${a.region}`.trim(),
    a.country,
    a.phone ? `Phone: ${a.phone}` : "",
  ].filter(Boolean));
}
