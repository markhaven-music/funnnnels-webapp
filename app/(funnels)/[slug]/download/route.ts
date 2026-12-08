import { resolveFunnel } from "@/lib/funnels";
import { getOrder } from "@/lib/orders";
import { deliver } from "@/lib/catalog";
import { productFile } from "@/lib/products";

export const runtime = "nodejs";
// The zip streams through this function (lib/catalog.ts deliver): a 1 GB one needs time.
export const maxDuration = 800;

// /<slug>/download?order=pi_…|<PayPal order id>&file=pack|<add-on id>
// For launch-kit products: once Stripe or PayPal says this order succeeded and
// includes the file, stream the zip from the private bucket (lib/catalog.ts
// deliver: from our own domain, resumable). The bucket's link is never shown.
export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const f = await resolveFunnel(slug);
  if (!f || f.kind !== "kit") return new Response("Not found", { status: 404 });

  const url = new URL(req.url);
  const key = url.searchParams.get("file") ?? "pack";
  const order = await getOrder(url.searchParams.get("order"), f.slug);
  if (!order || order.status !== "succeeded" || !order.items.includes(key)) {
    return new Response("This download link isn't valid for a completed order.", { status: 403 });
  }

  const path = await productFile(f.slug, key);
  const res = path && (await deliver({ store: "supabase", path }, req));
  if (!res) {
    console.error(`download: no file "${key}" for ${f.slug}`);
    return new Response("This file isn't available right now. Email support@thegrind.studio and we'll send it.", { status: 503 });
  }
  return res;
}
