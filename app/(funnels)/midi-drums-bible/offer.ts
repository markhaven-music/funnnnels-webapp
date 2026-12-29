import { priceIn } from "@/lib/geo";
import { getFunnel, resolveFunnel, type Product } from "@/lib/funnels";
import type { Currency } from "@/lib/geo";
import type { OrderOffer } from "../midi-drum-kit/offer";
import { funnel } from "./funnel";

// Retired extras remain in the catalog for past orders only.
export async function orderOffer(currency: Currency, product?: Product): Promise<OrderOffer> {
  const code = getFunnel(funnel.slug)!;
  const f = product ?? (await resolveFunnel(funnel.slug)) ?? code;
  return {
    product: f.product,
    name: f.product === code.product ? funnel.orderName : f.product,
    price: priceIn(f.price, currency),
    bumps: [],
  };
}
