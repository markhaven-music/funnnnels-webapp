import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { LAUNCH, launchNow } from "@/app/free/bible/launch";
import { BIBLE_FUNNEL } from "@/lib/bibleCounts";
import { bibleSeries, type BibleSeries } from "@/lib/bibleSeries";
import type { Order } from "@/lib/orders";
import { supabase } from "@/lib/supabase";

// Separate namespaces from December, from the explicit early list and from SMS.
// A series record is an invitation, never a change to the buyer's consent.
export const SERIES = "bible-series-v1";
export const EARLY_LIST = "bible-series-early-v1";
export const INVITE_COOKIE = "gs_bible_invite";
export type Invite = { id: number; email: string; created_at: string; utm: { purchase: string } };
export type Access = { id: number; email: string; series: BibleSeries };
export const INVITE_FIELDS = "id,email,created_at,utm";
const norm = (email: string) => email.trim().toLowerCase();
const reference = (id: string) => createHash("sha256").update(id).digest("hex");

// Only verified provider orders are passed here. Re-opening a receipt from
// before the launch ended must never create a new invitation.
export function qualifies(order: Order, funnel: string) {
  return funnel !== BIBLE_FUNNEL && order.status === "succeeded" && !order.offer && !order.parent &&
    (order.provider === "stripe" || order.provider === "paypal") && order.amount > 0 &&
    !!order.email?.trim() && !!order.created && order.created >= Date.parse(LAUNCH.close);
}

export async function inviteBuyer(order: Order, funnel: string) {
  if (!qualifies(order, funnel)) return;
  // A webhook, the sweep, a returning tab and another paid order may all
  // race here. The original timestamp and order always win.
  const { error } = await supabase().from("launch_signups").upsert({
    email: norm(order.email!), launch: SERIES, page: "/" + funnel + "/thank-you",
    utm: { purchase: reference(order.id) },
  }, { onConflict: "launch,email", ignoreDuplicates: true });
  if (error) throw error;
}

// Invitations carry a signed series row ID only. No account login, raw email
// or order ID (which would itself grant access to downloads) in their URLs.
function signature(id: string) {
  const secret = process.env.ACCOUNT_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("Missing invitation signing key");
  return createHmac("sha256", secret).update(SERIES + ":" + id).digest("base64url");
}

export function inviteToken(id: number) {
  return id + "." + signature(String(id));
}

export function readInvite(token: string | null | undefined): number | null {
  const match = /^(\d{1,16})\.([\w-]{43})$/.exec(token ?? "");
  if (!match || !Number.isSafeInteger(Number(match[1]))) return null;
  return timingSafeEqual(Buffer.from(match[2]), Buffer.from(signature(match[1]))) ? Number(match[1]) : null;
}

export function invitePath(id: number, path: string, source: string) {
  const query = new URLSearchParams({ i: inviteToken(id), to: path, utm_source: source, utm_campaign: "bible-series" });
  return "/midi-drums-bible/invite?" + query;
}

// Read in batches for the email job, and re-check the very same purchase
// for each visit and payment. A refund or an existing BIBLE removes access.
export async function activeInvites(rows: Invite[], now = launchNow()): Promise<Access[]> {
  if (!rows.length) return [];
  const emails = rows.map(r => r.email);
  const db = supabase();
  const [orders, early] = await Promise.all([
    db.from("orders").select("email,id,funnel,provider,amount_cents,offer,parent", { count: "exact" })
      .in("email", emails).eq("status", "succeeded").gte("created_at", LAUNCH.early),
    db.from("launch_signups").select("email,created_at").eq("launch", EARLY_LIST).in("email", emails),
  ]);
  if (orders.error || early.error) throw orders.error || early.error;
  if (orders.count != null && orders.count !== orders.data?.length) throw new Error("Incomplete order history");
  const owners = new Set<string>();
  const paid = new Set<string>();
  for (const o of orders.data ?? []) {
    if (o.funnel === BIBLE_FUNNEL) owners.add(o.email);
    else if (!o.offer && !o.parent && o.amount_cents > 0 && ["stripe", "paypal"].includes(o.provider)) {
      paid.add(o.email + ":" + reference(o.id));
    }
  }
  const joins = new Map((early.data ?? []).map(r => [r.email, Date.parse(r.created_at)]));
  return rows.flatMap(r => {
    const start = Date.parse(r.created_at);
    if (!Number.isFinite(start) || start > now || owners.has(r.email) || !paid.has(r.email + ":" + r.utm?.purchase)) return [];
    const series = bibleSeries(start);
    const joined = joins.get(r.email);
    series.listed = joined !== undefined && joined >= start && joined < series.early;
    return now < series.close ? [{ id: r.id, email: r.email, series }] : [];
  });
}

export async function invitationFor(identity: number | string): Promise<Access | null> {
  const query = supabase().from("launch_signups").select(INVITE_FIELDS).eq("launch", SERIES);
  const { data, error } = await (typeof identity === "number" ? query.eq("id", identity) : query.eq("email", norm(identity))).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return (await activeInvites([data]))[0] ?? null;
}
