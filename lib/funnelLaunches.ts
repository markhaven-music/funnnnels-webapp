import { getFunnel, offeredBumps } from "@/lib/funnels";
import { roughEuros } from "@/lib/geo";
import { usdToEur } from "@/lib/analytics";
import { WINDOW_DAYS } from "@/lib/emailInsights";
import { spendByAd } from "@/lib/metaSpend";
import { addDays, dayIn } from "@/lib/tz";
import { supabase } from "@/lib/supabase";
import { FUNNEL_LAUNCHES, type FunnelLaunchDef } from "@/lib/funnelLaunchDefs";

// Dashboard → Launches → a code funnel's launch: what it made, where people
// stopped, its emails and its orders, in one place ("puoi mettere tutte le
// stats del lancio neatly in LAUNCHES tab", TOP HITS, 2026-11-16).
// The launch-kit launches (lib/products.ts) have their own detail; these
// are code funnels whose launch is a run of broadcasts and a price window.
//
// The numbers are the launch window's (start → ends): what the funnel sold
// afterwards is apart, in `later`. Every number comes from the tables the
// rest of the dashboard reads:
//   sales      orders on the funnel, with the fee Stripe / PayPal took (orders.fee_cents)
//   ads        Meta, the campaigns with def.adCampaign in their name
//   people     page_views (browsers per page per UTC day, kept for good). Not live_events: it keeps
//              30 days, so a launch's funnel would empty itself a month later (TOP HITS' did).
//   sources    live_visitors, for the 30 days it is kept
//   emails     broadcasts with def.emailMatch in the body + email_stats / email_attribution (db/email-insights.sql)

export { FUNNEL_LAUNCHES, type FunnelLaunchDef } from "@/lib/funnelLaunchDefs";

export type LaunchEmailStat = {
  id: string;
  subject: string;
  at: string | null;
  /** out: it went out; stopped: cancelled halfway through; scheduled; draft: nobody gets it unless it is scheduled. */
  state: "out" | "stopped" | "scheduled" | "draft";
  sent: number;
  clickers: number;
  orders: number; // orders credited to a click on it (Email → Insights' rule)
  revenue: number; // € (dollars at today's rate)
  /** before: it went out before the opening; after: a later newsletter that links to the funnel (a P.S.). */
  when: "before" | "launch" | "after";
};

export type LaunchOrder = {
  id: string;
  at: string;
  country: string | null;
  what: string; // "TOP HITS MIDI Bundle", or the upsell / add-ons
  amount: number;
  currency: string;
  euros: number;
  provider: string;
  credit: string | null; // the email it is credited to, if any
};

export type FunnelLaunchStats = {
  def: FunnelLaunchDef;
  phase: "upcoming" | "live" | "ended";
  usdToEur: number;
  /** € everything bought on the funnel in the launch, upsells included. */
  revenue: number;
  /** € Stripe's and PayPal's fees; the sales whose fee isn't known count with none, in feesUnknown. */
  fees: number;
  feesUnknown: number;
  /** € of its Meta ads; null when Meta doesn't answer (adsError says why). 0 when it had none. */
  ads: number | null;
  adsError: string | null;
  profit: number; // revenue − fees − ads (ads 0 when null)
  orders: number; // main orders
  upsells: number;
  buyers: number;
  addOns: number; // main orders that took at least one add-on
  sells: { upsells: boolean; addOns: boolean }; // what the funnel offers at all
  copies: number | null; // at the launch price, with def.cap
  /** The early-access list, and how many on it bought. */
  list: { people: number; bought: number } | null;
  lastSaleAt: string | null;
  /** People per step, in funnel order; the last one is the buyers. */
  steps: { page: string; label: string; people: number }[];
  /** Where they came from; null once live_visitors has dropped the launch's first days. */
  sources: { source: string; visitors: number }[] | null;
  emails: LaunchEmailStat[];
  /** The launch's own emails ("launch" ones). */
  emailTotals: { out: number; sent: number; clickers: number };
  nextEmail: { subject: string; at: string } | null;
  days: { day: string; orders: number; upsells: number; revenue: number }[];
  sales: LaunchOrder[];
  /** What the funnel sold after the launch ended. */
  later: { orders: number; revenue: number };
};

const STEPS: [string, string][] = [
  ["landing", "Opened the page"],
  ["order", "Opened the order page"],
  ["checkout", "Reached the payment"],
];

/** A buyer already on the order page at the close has a few minutes to finish (lib/bibleGate.ts). */
const CLOSE_GRACE_MS = 30 * 60_000;
const KEPT_MS = 30 * 86_400_000; // live_visitors (db/live.sql)

type OrderRow = {
  id: string;
  funnel: string;
  items: string[];
  amount_cents: number;
  fee_cents: number | null;
  currency: string;
  country: string | null;
  provider: string;
  offer: string | null;
  parent: string | null;
  email: string | null;
  created_at: string;
};

/** Rows of a query past PostgREST's 1,000-row page. */
async function all<T>(make: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await make(from, from + 999);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < 1000) return out;
  }
}

/** The launch's ad spend in €, from the warm-up to its end; null with the reason when Meta doesn't answer. */
async function launchAds(def: FunnelLaunchDef, warmup: string, now: number): Promise<{ ads: number | null; adsError: string | null }> {
  const campaign = def.adCampaign;
  if (!campaign) return { ads: 0, adsError: null };
  const got = await spendByAd(dayIn(Date.parse(warmup)), dayIn(Math.min(now, Date.parse(def.ends))));
  if (!got.connected) return { ads: null, adsError: got.reason };
  const spend = got.ads.filter((a) => a.campaignName.toUpperCase().includes(campaign.toUpperCase())).reduce((n, a) => n + a.spend, 0);
  return { ads: Math.round(spend * 100) / 100, adsError: null };
}

export async function getFunnelLaunch(id: string, now = Date.now()): Promise<FunnelLaunchStats | null> {
  const def = FUNNEL_LAUNCHES.find((l) => l.id === id);
  if (!def) return null;
  const db = supabase();
  const start = Date.parse(def.start);
  const ends = Date.parse(def.ends);
  const warmup = def.warmup ?? `${addDays(def.start.slice(0, 10), -7)}T00:00:00Z`;
  const sourcesKept = now - start < KEPT_MS;

  const [orders, views, visitors, broadcasts, stats, attr, rate, signups, spend] = await Promise.all([
    all<OrderRow>((a, b) =>
      db
        .from("orders")
        .select("id, funnel, items, amount_cents, fee_cents, currency, country, provider, offer, parent, email, created_at")
        .eq("status", "succeeded")
        .gte("created_at", def.start)
        .order("created_at")
        .range(a, b),
    ),
    all<{ page: string; views: number }>((a, b) =>
      db
        .from("page_views")
        .select("page, views")
        .eq("funnel", def.funnel)
        .gte("day", def.start.slice(0, 10))
        .lte("day", def.ends.slice(0, 10))
        .order("day")
        .order("page")
        .order("lang")
        .order("variant")
        .order("country")
        .range(a, b),
    ),
    sourcesKept
      ? all<{ source: string | null }>((a, b) =>
          db.from("live_visitors").select("source").eq("funnel", def.funnel).gte("last_seen", def.start).order("last_seen").range(a, b),
        )
      : null,
    db.from("broadcasts").select("id, subject, status, sent_at, send_at").ilike("body", `%${def.emailMatch}%`).gte("send_at", warmup).order("send_at"),
    db.rpc("email_stats", { p_since: warmup }),
    db.rpc("email_attribution", { p_since: def.start, p_days: WINDOW_DAYS }),
    usdToEur(),
    def.list ? all<{ email: string }>((a, b) => db.from("launch_signups").select("email").eq("launch", def.list!).order("id").range(a, b)) : null,
    launchAds(def, warmup, now),
  ]);
  for (const r of [broadcasts, stats, attr]) if (r.error) throw r.error;

  const euros = (cents: number, currency: string) => {
    const amount = cents / 100;
    return currency === "usd" ? amount * rate : roughEuros(amount, currency);
  };

  const inLaunch = (o: OrderRow) => Date.parse(o.created_at) < ends + CLOSE_GRACE_MS;
  const onFunnel = orders.filter((o) => o.funnel === def.funnel);
  const mine = onFunnel.filter(inLaunch);
  const main = mine.filter((o) => !o.offer);
  const later = onFunnel.filter((o) => !inLaunch(o));

  // Copies: as the close job counts them (main orders on either funnel, or the product as an item elsewhere).
  const cap = def.cap;
  const copies = cap ? orders.filter((o) => inLaunch(o) && ((cap.funnels.includes(o.funnel) && !o.offer) || o.items.includes(cap.item))).length : null;

  // Credit: the broadcast whose link the buyer clicked (same address) in the WINDOW_DAYS before paying.
  const mineIds = new Set(mine.map((o) => o.id));
  const subjects = new Map((broadcasts.data ?? []).map((b) => [b.id as string, b.subject as string]));
  const credit = new Map<string, string>();
  const perEmail = new Map<string, { orders: number; revenue: number }>();
  for (const a of (attr.data ?? []) as { order_id: string; amount_cents: number; currency: string; offer: string | null; kind: string | null; ref: string | null; how: string | null }[]) {
    if (a.kind !== "broadcast" || !a.ref || !subjects.has(a.ref) || !mineIds.has(a.order_id)) continue;
    credit.set(a.order_id, `${a.how === "click" ? "clicked" : "got"} “${subjects.get(a.ref)}”`);
    if (a.how !== "click") continue;
    const e = perEmail.get(a.ref) ?? { orders: 0, revenue: 0 };
    if (!a.offer) e.orders += 1;
    e.revenue += euros(a.amount_cents, a.currency);
    perEmail.set(a.ref, e);
  }

  const statOf = new Map(((stats.data ?? []) as { kind: string; ref: string; sent: number; clickers: number }[]).filter((s) => s.kind === "broadcast").map((s) => [s.ref, s]));
  const emails: LaunchEmailStat[] = (broadcasts.data ?? []).flatMap((b) => {
    const s = statOf.get(b.id);
    const e = perEmail.get(b.id);
    const sent = Number(s?.sent ?? 0);
    const state = b.status === "cancelled" ? "stopped" : b.status === "draft" ? "draft" : b.status === "scheduled" ? "scheduled" : "out";
    // Cancelled before anybody got it: it never was an email of the launch.
    if (state === "stopped" && !sent) return [];
    const at: string = b.sent_at ?? b.send_at;
    const t = Date.parse(at);
    // A draft whose hour has passed never went out.
    if (state === "draft" && t < now) return [];
    return [
      {
        id: b.id,
        subject: b.subject || "Untitled",
        at,
        state,
        sent,
        clickers: Number(s?.clickers ?? 0),
        orders: e?.orders ?? 0,
        revenue: e?.revenue ?? 0,
        // The "launch is closed" note goes out within hours of the end: still the launch's.
        when: t < start ? "before" : t > ends + 12 * 3600_000 ? "after" : "launch",
      } satisfies LaunchEmailStat,
    ];
  });

  const people = new Map<string, number>();
  for (const v of views) people.set(v.page, (people.get(v.page) ?? 0) + v.views);
  const buyers = new Set(main.map((o) => o.email?.toLowerCase() ?? o.id)).size;
  const steps = [...STEPS.map(([page, label]) => ({ page, label, people: people.get(page) ?? 0 })), { page: "paid", label: "Paid", people: buyers }];

  const bySource = new Map<string, number>();
  for (const v of visitors ?? []) bySource.set(v.source || "Direct", (bySource.get(v.source || "Direct") ?? 0) + 1);

  // Every day of the launch so far, empty ones included.
  const first = dayIn(start);
  const last = dayIn(Math.min(now, ends - 1));
  const days: FunnelLaunchStats["days"] = [];
  for (let d = first; d <= last; d = addDays(d, 1)) days.push({ day: d, orders: 0, upsells: 0, revenue: 0 });
  const dayRow = new Map(days.map((d) => [d.day, d]));

  // Names, not ids: the funnel's upsells and add-ons.
  const f = getFunnel(def.funnel);
  const bumps = f ? offeredBumps(f) : [];
  const names = new Map<string, string>([...(f?.offers ?? []), ...bumps].map((x) => [x.id, x.name]));
  const named = (item: string) => names.get(item) ?? item;

  let revenue = 0;
  let fees = 0;
  let feesUnknown = 0;
  const sales: LaunchOrder[] = [];
  for (const o of mine) {
    const e = euros(o.amount_cents, o.currency);
    revenue += e;
    if (o.fee_cents === null) feesUnknown += 1;
    else fees += euros(o.fee_cents, o.currency);
    // A sale in the minutes after the close counts on the last day.
    const d = dayRow.get(dayIn(Date.parse(o.created_at))) ?? days.at(-1);
    if (d) {
      d.revenue += e;
      if (o.offer) d.upsells += 1;
      else d.orders += 1;
    }
    const addOns = o.items.filter((i) => i !== "pack");
    sales.push({
      id: o.id,
      at: o.created_at,
      country: o.country,
      what: o.offer ? `Upsell: ${named(o.offer)}` : addOns.length ? `${def.name} + ${addOns.map(named).join(", ")}` : def.name,
      amount: o.amount_cents / 100,
      currency: o.currency,
      euros: e,
      provider: o.provider,
      // An upsell rides on its order's credit.
      credit: credit.get(o.id) ?? (o.parent ? credit.get(o.parent) ?? null : null),
    });
  }
  sales.reverse();

  const onList = signups ? new Set(signups.map((s) => s.email.toLowerCase())) : null;
  const own = emails.filter((e) => e.when === "launch" && e.state !== "draft" && e.state !== "scheduled");
  const next = emails.find((e) => e.state === "scheduled" && e.at && Date.parse(e.at) > now);
  return {
    def,
    phase: now < start ? "upcoming" : now < ends ? "live" : "ended",
    usdToEur: rate,
    revenue,
    fees,
    feesUnknown,
    ...spend,
    profit: revenue - fees - (spend.ads ?? 0),
    orders: main.length,
    upsells: mine.length - main.length,
    buyers,
    addOns: main.filter((o) => o.items.some((i) => i !== "pack")).length,
    sells: { upsells: (f?.offers?.length ?? 0) > 0, addOns: bumps.length > 0 },
    copies,
    list: onList ? { people: onList.size, bought: new Set(main.flatMap((o) => (o.email && onList.has(o.email.toLowerCase()) ? [o.email.toLowerCase()] : []))).size } : null,
    lastSaleAt: main.at(-1)?.created_at ?? null,
    steps,
    sources: visitors ? [...bySource].map(([source, n]) => ({ source, visitors: n })).sort((a, b) => b.visitors - a.visitors) : null,
    emails,
    emailTotals: { out: own.length, sent: own.reduce((n, e) => n + e.sent, 0), clickers: own.reduce((n, e) => n + e.clickers, 0) },
    nextEmail: next?.at ? { subject: next.subject, at: next.at } : null,
    days,
    sales,
    later: { orders: later.filter((o) => !o.offer).length, revenue: later.reduce((n, o) => n + euros(o.amount_cents, o.currency), 0) },
  };
}
