import type { GiftCard } from "@/lib/gift";
import { supabase } from "@/lib/supabase";

// Account display only. Do not reconcile, release or settle a payment while
// reading a customer's library. The cart handles verification on its own.
export type CardActivity = { used: number; held: boolean };
type Use = { code: string; cents: number; status: "used" | "held" };

export async function cardActivity(cards: readonly GiftCard[]): Promise<Map<string, CardActivity>> {
  const activity = new Map<string, CardActivity>();
  if (!cards.length) return activity;
  const owned = new Map(cards.map((card) => [card.code, card]));
  try {
    const { data, error, count } = await supabase()
      .from("gift_uses")
      .select("code, cents, status", { count: "exact" })
      .in("code", Array.from(owned.keys()))
      .in("status", ["held", "used"])
      .abortSignal(AbortSignal.timeout(1800));
    // A partial response could overstate the balance. Keep access to the code
    // and let the cart check it without displaying any unconfirmed figure.
    if (error || !data || count !== data.length) return activity;
    for (const card of cards) activity.set(card.sourceOrder, { used: 0, held: false });
    for (const use of data as Use[]) {
      const card = owned.get(use.code);
      if (!card) continue;
      const row = activity.get(card.sourceOrder);
      if (!row) continue;
      if (!Number.isSafeInteger(use.cents) || use.cents <= 0 || !["held", "used"].includes(use.status)) {
        activity.delete(card.sourceOrder);
        continue;
      }
      if (use.status === "held") row.held = true;
      else row.used += use.cents;
    }
    return activity;
  } catch {
    // The customer's downloads must work even when gift activity cannot load.
    return new Map();
  }
}
