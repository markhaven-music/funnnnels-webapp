import { PACKS } from "@/app/free/packs";
import { CODE_FUNNELS } from "@/lib/catalog";
import { signedDownload } from "@/lib/products";
import { presignedDownload, r2Configured } from "@/lib/r2";
import { supabase } from "@/lib/supabase";

export const runtime = "nodejs";
export const maxDuration = 60;

// Every zip a buyer can download, checked in storage (2026-12-08, owner: downloads
// must work 100%, "è la parte più importante dello store"): the Products zips
// (catalog), the launch-kit products (products.files), the code funnels' own
// file maps and the free packs. Each is asked for its first byte, as the
// download route asks for the whole file, and the answer lists what is missing.
// GET with `Authorization: Bearer $CRON_SECRET` (callable from SQL with pg_net,
// the secret stays in Vault, like the support agent's route).

type Entry = { source: string; store: "r2" | "supabase"; path: string };

async function entries(): Promise<Entry[]> {
  const db = supabase();
  const out: Entry[] = [];
  const { data: catalog, error: e1 } = await db.from("catalog").select("slug, store, file").not("file", "is", null);
  if (e1) throw e1;
  for (const c of catalog ?? []) if (c.store === "r2" || c.store === "supabase") out.push({ source: `catalog/${c.slug}`, store: c.store, path: c.file });
  const { data: products, error: e2 } = await db.from("products").select("slug, files");
  if (e2) throw e2;
  for (const p of products ?? [])
    for (const [key, path] of Object.entries((p.files ?? {}) as Record<string, unknown>))
      if (typeof path === "string") out.push({ source: `products/${p.slug}/${key}`, store: "supabase", path });
  for (const f of CODE_FUNNELS)
    for (const [key, path] of Object.entries(f.files)) out.push({ source: `code/${f.slug}/${key}`, store: "r2", path });
  for (const [slug, p] of Object.entries(PACKS)) out.push({ source: `free/${slug}`, store: "r2", path: p.key });
  return out;
}

async function check(e: Entry): Promise<{ ok: boolean; status: number; bytes: number | null }> {
  const link = e.store === "r2" ? (r2Configured() ? presignedDownload(e.path, e.path.split("/").pop() ?? "x.zip") : null) : await signedDownload(e.path);
  if (!link) return { ok: false, status: 0, bytes: null };
  // A storage that doesn't answer in 15 s counts as missing, so one file can't hang the whole check.
  const res = await fetch(link, { headers: { range: "bytes=0-0" }, cache: "no-store", signal: AbortSignal.timeout(15_000) }).catch(() => null);
  await res?.body?.cancel().catch(() => {});
  const total = res?.headers.get("content-range")?.split("/")[1];
  return { ok: !!res && (res.status === 206 || res.status === 200), status: res?.status ?? 0, bytes: total ? Number(total) : null };
}

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const list = await entries();
  const seen = new Map<string, Promise<Awaited<ReturnType<typeof check>>>>();
  const rows = await Promise.all(
    list.map(async (e) => {
      const k = `${e.store}:${e.path}`;
      if (!seen.has(k)) seen.set(k, check(e));
      return { ...e, ...(await seen.get(k)!) };
    }),
  );
  const missing = rows.filter((r) => !r.ok);
  return Response.json({ checked: rows.length, files: seen.size, missing: missing.length, rows });
}
