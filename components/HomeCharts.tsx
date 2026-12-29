"use client";

import { useEffect, useId, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import type { Analytics, Day } from "@/lib/analytics";
import { I } from "@/components/icons";
import { SPEND_SINCE, type MetaDaily } from "@/lib/metaSpend";
import { dayIn } from "@/lib/tz";
import s from "./home.module.css";

// The home's answer and its one chart (docs/design.md: real numbers only,
// nearly square corners, borders the colour of the card, readable).
//
// First the answer in a sentence: what was made or lost in the range. Under it
// one card: every number of the range in a list, each against the period
// before, and beside it the chart, so both are on the first screen. The number
// picked is what the chart draws. Profit (the default) draws net revenue and
// what the Meta ads cost as two lines with the gap between them filled:
// green where the revenue beat the ads (profit), red where it didn't (loss).
// Every other number draws itself against the period before. By day, by
// week or as a running total; the same numbers as a table.
//
// Ad spend, profit and ROAS count from SPEND_SINCE: before it the ads sent
// buyers to ClickFunnels, whose sales aren't here. Money is in the currency
// picked above (DashboardHome), at the ECB rate of Analytics.usdToEur.
//
// The SVG is drawn in pixels from the measured plot, so lines stay 2.5 px
// and dots round at any size. Hover, or focus and ← →, pick a day; one
// tooltip lists every number of it. Nothing lives only in the tooltip: the
// list, the axis and the table carry the values.
//
// "By funnel" splits the picked metric into one line per funnel (Day.byFunnel).
// Meta's spend isn't split by day per funnel, so profit, ad spend and ROAS
// show each funnel's net revenue there. Refresh asks the server again.

export type Currency = "EUR" | "USD";
export const CURRENCIES: Currency[] = ["EUR", "USD"];
export const SYMBOL: Record<Currency, string> = { EUR: "€", USD: "$" };

export const dayLabel = (day: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", { ...opts, timeZone: "UTC" });
const shortDay = (d: string) => dayLabel(d, { day: "numeric", month: "short" });
const longDay = (d: string) => dayLabel(d, { weekday: "short", day: "numeric", month: "short" });
/** "Thu 5 Nov", "2 – 5 Nov", "9 Oct – 5 Nov". */
function span(from: string, to: string) {
  if (from === to) return longDay(from);
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  return `${sameMonth ? dayLabel(from, { day: "numeric" }) : shortDay(from)} – ${shortDay(to)}`;
}

/** €1,284 / €12.9K / −€16: tiles and axes. */
export function money(n: number, cur: Currency = "EUR") {
  const neg = n < 0 ? "−" : "";
  const v = Math.abs(n);
  if (v >= 10_000) return `${neg}${SYMBOL[cur]}${(v / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  return `${neg}${SYMBOL[cur]}${Math.round(v).toLocaleString("en-US")}`;
}
/** €4.50 / €1,284: one day's money, to the cent under a hundred. */
export function moneyExact(n: number, cur: Currency = "EUR") {
  const neg = n < 0 ? "−" : "";
  const v = Math.abs(n);
  const cents = v < 100 && Math.round(v * 100) % 100 !== 0;
  return `${neg}${SYMBOL[cur]}${v.toLocaleString("en-US", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 })}`;
}
/** A sum in euros (Analytics' revenue and net) in the picked currency, at the ECB rate. */
export const fromEur = (v: number, cur: Currency, rate: number) => (cur === "EUR" ? v : v / rate);

const count = (n: number) => n.toLocaleString("en-US");
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
const SINCE_LABEL = shortDay(SPEND_SINCE);

// Days when a lot shipped at once, drawn as a dashed line on the big chart so a
// before/after reads at a glance ("metti un marker 16/11 sul grafico", 2026-11-16).
const MARKS: { day: string; label: string }[] = [
  { day: "2026-11-16", label: "Many changes: 60-day guarantee, All Access, Apple/Google Pay, £/CHF" },
];

// ─── what the Meta ads cost, day by day (/api/analytics/spend) ────────────────

// Meta's answer per "since..until", so switching back and forth doesn't ask
// again; kept 2 minutes, so a page left open doesn't show this morning's spend.
const spendCache = new Map<string, { at: number; data: MetaDaily }>();
const SPEND_TTL = 2 * 60_000;
/** The last answer per "since..until": it stays while a newer one loads, so the profit doesn't drop out and come back. */
const spendLast = new Map<string, MetaDaily>();
const FAILED: MetaDaily = { connected: false, reason: "Couldn't load the ad spend." };

function useAdSpend(since: string | undefined, until: string | undefined, reload: number, era = "all", noLaunch = false): MetaDaily | null {
  const days = `${since}..${until}@${era}${noLaunch ? "-launch" : ""}`;
  const key = `${days}#${reload}`;
  const [got, setGot] = useState<{ key: string; data: MetaDaily } | null>(null);
  useEffect(() => {
    if (!since || !until) return;
    const hit = spendCache.get(key);
    if (hit && Date.now() - hit.at < SPEND_TTL) return;
    let gone = false;
    fetch(`/api/analytics/spend?since=${since}&until=${until}&era=${era}${noLaunch ? "&launch=0" : ""}`, { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<MetaDaily>) : null))
      .then((m) => {
        if (gone) return;
        const data = m ?? FAILED;
        spendCache.set(key, { at: Date.now(), data });
        if (data.connected) spendLast.set(days, data);
        setGot({ key, data });
      })
      .catch(() => !gone && setGot({ key, data: FAILED }));
    return () => {
      gone = true;
    };
  }, [key, days, since, until, reload, era, noLaunch]);
  return got?.key === key ? got.data : (spendCache.get(key)?.data ?? spendLast.get(days) ?? null);
}

// ─── rows: a day, a week, or the running total up to a day ───────────────────

type Row = {
  from: string;
  to: string;
  revenue: number; // money in the picked currency
  net: number;
  orders: number;
  upsells: number;
  visitors: number;
  ratedOrders: number; // orders on days when visitors were counted, for the conversion
  spend: number | null; // null before SPEND_SINCE, or while Meta isn't there
  adNet: number; // the net revenue of the days whose spend counts: profit and ROAS
  adOrders: number;
  clicks: number;
  /** The same per funnel (slug). */
  funnels: Record<string, FunnelPart>;
};

type FunnelPart = { revenue: number; net: number; orders: number; upsells: number; visitors: number; ratedOrders: number };

type DaySpend = Map<string, { spend: number; clicks: number }>;

function toRows(days: Day[], spend: DaySpend | null, k: number, trackingSince: string | null): Row[] {
  return days.map((d) => {
    const m = spend && d.day >= SPEND_SINCE ? (spend.get(d.day) ?? { spend: 0, clicks: 0 }) : null;
    return {
      from: d.day,
      to: d.day,
      revenue: d.revenue * k,
      net: d.net * k,
      orders: d.orders,
      upsells: d.upsells,
      visitors: d.visitors,
      ratedOrders: trackingSince && d.day >= trackingSince ? d.orders : 0,
      spend: m ? m.spend * k : null,
      adNet: m ? d.net * k : 0,
      adOrders: m ? d.orders : 0,
      clicks: m ? m.clicks : 0,
      funnels: Object.fromEntries(
        Object.entries(d.byFunnel ?? {}).map(([slug, f]) => [
          slug,
          { revenue: f.revenue * k, net: f.net * k, orders: f.orders, upsells: f.upsells, visitors: f.visitors, ratedOrders: trackingSince && d.day >= trackingSince ? f.orders : 0 },
        ]),
      ),
    };
  });
}

/** One funnel's share of a row, as a row of its own (no ad spend: Meta's isn't split by day per funnel). */
function partOf(r: Row, slug: string): Row {
  const f = r.funnels[slug];
  return {
    from: r.from,
    to: r.to,
    revenue: f?.revenue ?? 0,
    net: f?.net ?? 0,
    orders: f?.orders ?? 0,
    upsells: f?.upsells ?? 0,
    visitors: f?.visitors ?? 0,
    ratedOrders: f?.ratedOrders ?? 0,
    spend: null,
    adNet: 0,
    adOrders: 0,
    clicks: 0,
    funnels: {},
  };
}

function merge(rows: Row[]): Row {
  const out: Row = {
    from: rows[0]?.from ?? "",
    to: rows[rows.length - 1]?.to ?? "",
    revenue: 0,
    net: 0,
    orders: 0,
    upsells: 0,
    visitors: 0,
    ratedOrders: 0,
    spend: null,
    adNet: 0,
    adOrders: 0,
    clicks: 0,
    funnels: {},
  };
  for (const r of rows) {
    out.revenue += r.revenue;
    out.net += r.net;
    out.orders += r.orders;
    out.upsells += r.upsells;
    out.visitors += r.visitors;
    out.ratedOrders += r.ratedOrders;
    if (r.spend !== null) out.spend = (out.spend ?? 0) + r.spend;
    out.adNet += r.adNet;
    out.adOrders += r.adOrders;
    out.clicks += r.clicks;
    for (const [slug, f] of Object.entries(r.funnels)) {
      const o = (out.funnels[slug] ??= { revenue: 0, net: 0, orders: 0, upsells: 0, visitors: 0, ratedOrders: 0 });
      o.revenue += f.revenue;
      o.net += f.net;
      o.orders += f.orders;
      o.upsells += f.upsells;
      o.visitors += f.visitors;
      o.ratedOrders += f.ratedOrders;
    }
  }
  return out;
}

type Interval = "day" | "week" | "total";
const INTERVALS: { id: Interval; label: string }[] = [
  { id: "day", label: "Day" },
  { id: "week", label: "Week" },
  { id: "total", label: "Running total" },
];
/** Weeks need two of them to say anything. */
const WEEK_MIN = 14;

/** Weeks are counted back from the last day, so the latest one is whole. */
function bucket(rows: Row[], interval: Interval): Row[] {
  if (interval === "day") return rows;
  if (interval === "total") return rows.map((_, i) => merge(rows.slice(0, i + 1)));
  const out: Row[] = [];
  for (let end = rows.length; end > 0; end -= 7) out.unshift(merge(rows.slice(Math.max(0, end - 7), end)));
  return out;
}

// ─── the metrics: one row of the list each ──────────────────────────────────────────────

type Kind = "money" | "count" | "pct" | "ratio";
type MetricId = "profit" | "net" | "spend" | "roas" | "revenue" | "sales" | "aov" | "visitors" | "cvr";
type Metric = {
  id: MetricId;
  label: string;
  color: string;
  kind: Kind;
  /** Counts from SPEND_SINCE only. */
  ads?: boolean;
  /** Is up good? null: neither (what the ads cost). */
  upGood: boolean | null;
  of: (r: Row) => number | null;
  note: (r: Row, cur: Currency) => string;
};

// Checked for colour-blind separation (dataviz skill's validator): violet and
// orange ΔE 28, green and red ΔE 13 under deuteranopia, all ≥ 3:1 on the card.
const NET = "oklch(0.76 0.2 295)";
const SPEND = "oklch(0.77 0.18 55)";
const PROFIT = "oklch(0.85 0.17 162)";
const LOSS = "oklch(0.72 0.2 18)";
const PREV = "oklch(0.62 0.015 270)";
/** One per funnel line, in order of the funnel's total; the rest are summed as "Other funnels". */
const FUNNEL_COLORS = [
  "oklch(0.76 0.2 295)",
  "oklch(0.77 0.18 55)",
  "oklch(0.8 0.14 235)",
  "oklch(0.85 0.17 162)",
  "oklch(0.78 0.17 345)",
  "oklch(0.86 0.15 95)",
  "oklch(0.84 0.13 195)",
];
const OTHER = "oklch(0.7 0.02 270)";

const profitOf = (r: Row) => (r.spend === null ? null : r.adNet - r.spend);
const roasOf = (r: Row) => (r.spend ? r.adNet / r.spend : null);
const cvrOf = (r: Row) => (r.visitors ? r.ratedOrders / r.visitors : null);
/** Average order value: the revenue (upsells included) per order. */
const aovOf = (r: Row) => (r.orders ? r.revenue / r.orders : null);

const METRICS: Metric[] = [
  { id: "profit", label: "Profit", color: PROFIT, kind: "money", ads: true, upGood: true, of: profitOf, note: (r, cur) => `${money(r.adNet, cur)} net − ${money(r.spend ?? 0, cur)} ad spend` },
  {
    id: "net",
    label: "Net revenue",
    color: NET,
    kind: "money",
    upGood: true,
    of: (r) => r.net,
    note: (r, cur) => (r.revenue > r.net ? `${money(r.revenue - r.net, cur)} kept by Stripe and PayPal` : "Less the payment fees"),
  },
  { id: "spend", label: "Ad spend", color: SPEND, kind: "money", ads: true, upGood: null, of: (r) => r.spend, note: (r) => `Meta ads, ${count(r.clicks)} link clicks` },
  { id: "roas", label: "ROAS", color: "oklch(0.86 0.15 95)", kind: "ratio", ads: true, upGood: true, of: roasOf, note: (r, cur) => `${money(r.adNet, cur)} net ÷ ${money(r.spend ?? 0, cur)} ad spend` },
  { id: "revenue", label: "Revenue", color: "oklch(0.86 0.1 305)", kind: "money", upGood: true, of: (r) => r.revenue, note: () => "Upsells included, before fees" },
  {
    id: "sales",
    label: "Sales",
    color: "oklch(0.78 0.17 345)",
    kind: "count",
    upGood: true,
    of: (r) => r.orders,
    note: (r) => (r.upsells ? `${count(r.orders)} orders, and ${r.upsells} upsell${r.upsells === 1 ? "" : "s"} on top` : "Orders, upsells apart"),
  },
  { id: "aov", label: "AOV", color: "oklch(0.82 0.12 140)", kind: "money", upGood: true, of: aovOf, note: () => "What one order is worth, upsells included" },
  { id: "visitors", label: "Visitors", color: "oklch(0.8 0.14 235)", kind: "count", upGood: true, of: (r) => r.visitors, note: () => "Different people on the landing pages" },
  { id: "cvr", label: "Conversion", color: "oklch(0.84 0.13 195)", kind: "pct", upGood: true, of: cvrOf, note: () => "Orders per 100 visitors" },
];

function fmt(v: number | null, kind: Kind, cur: Currency, exact = false) {
  if (v === null) return "—";
  if (kind === "money") return exact ? moneyExact(v, cur) : money(v, cur);
  if (kind === "pct") return pct(v);
  if (kind === "ratio") return `${v.toFixed(2)}×`;
  return count(v);
}

type Delta = { text: string; up: boolean; tone: "good" | "bad" | "flat" };

/** Against the period before: % for money and counts, points for conversion, the difference for profit and ROAS. */
function delta(m: Metric, now: number | null, before: number | null, cur: Currency): Delta | null {
  if (now === null || before === null) return null;
  let text: string;
  if (m.id === "profit") text = money(Math.abs(now - before), cur);
  else if (m.kind === "pct") text = `${Math.abs((now - before) * 100).toFixed(1)} pts`;
  else if (m.kind === "ratio") text = `${Math.abs(now - before).toFixed(2)}×`;
  else if (before <= 0) return null;
  else text = `${Math.abs((now / before - 1) * 100).toFixed(0)}%`;
  const up = now >= before;
  return { text, up, tone: m.upGood === null ? "flat" : up === m.upGood ? "good" : "bad" };
}

// ─── geometry ────────────────────────────────────────────────────────────────

/** An element's size, kept up to date; a callback ref, so a plot shown again after the table is measured again. */
function useSize() {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return [setEl, size] as const;
}

/** Clean axis ticks from 0 past max: steps of 1, 2, 2.5, 5 × 10ⁿ (whole ones for counts), about five of them. */
function ticks(max: number, kind: Kind): number[] {
  const scale = kind === "pct" ? 100 : 1;
  let v = max * scale;
  if (!(v > 0)) v = kind === "count" ? 4 : kind === "money" ? 100 : 2;
  const raw = (v * 1.06) / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  const steps = kind === "count" ? [1, 2, 5, 10] : [1, 2, 2.5, 5, 10];
  let step = (steps.find((st) => raw <= st * p) ?? 10) * p;
  if (kind === "count") step = Math.max(1, Math.round(step));
  const top = Math.ceil((v * 1.06) / step) * step;
  const out: number[] = [];
  for (let i = 0; i * step <= top + step / 1000; i++) out.push((i * step) / scale);
  return out;
}

function tickLabel(t: number, kind: Kind, cur: Currency) {
  if (kind === "money") return money(t, cur);
  if (kind === "pct") return `${+(t * 100).toFixed(1)}%`;
  if (kind === "ratio") return `${+t.toFixed(2)}×`;
  return count(t);
}

type Pt = { x: number; y: number };
const r1 = (n: number) => Math.round(n * 10) / 10;
const SAMPLES = 14;

/**
 * Points along a smooth curve through (xs, ys) that never overshoots them
 * (monotone cubic, Fritsch–Carlson), SAMPLES per gap. Sampled rather than
 * drawn as Béziers so two curves on the same xs can be filled between.
 */
function curve(xs: number[], ys: number[]): Pt[] {
  const n = xs.length;
  if (n < 2) return xs.map((x, i) => ({ x, y: ys[i] }));
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) m[i] = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i] || 1);
  const t: number[] = [m[0]];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  t[n - 1] = m[n - 2];
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      t[i] = 0;
      t[i + 1] = 0;
      continue;
    }
    const a = t[i] / m[i];
    const b = t[i + 1] / m[i];
    const h = Math.hypot(a, b);
    if (h > 3) {
      t[i] = (3 / h) * a * m[i];
      t[i + 1] = (3 / h) * b * m[i];
    }
  }
  const out: Pt[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = xs[i + 1] - xs[i];
    for (let j = 0; j < SAMPLES; j++) {
      const u = j / SAMPLES;
      const u2 = u * u;
      const u3 = u2 * u;
      out.push({
        x: xs[i] + u * dx,
        y: (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * dx * t[i] + (-2 * u3 + 3 * u2) * ys[i + 1] + (u3 - u2) * dx * t[i + 1],
      });
    }
  }
  out.push({ x: xs[n - 1], y: ys[n - 1] });
  return out;
}

const pathOf = (pts: Pt[]) => (pts.length ? `M${pts.map((p) => `${r1(p.x)},${r1(p.y)}`).join(" L")}` : "");

/** The runs of values that aren't null, with where each starts. */
function runs(vals: (number | null)[]): { start: number; values: number[] }[] {
  const out: { start: number; values: number[] }[] = [];
  vals.forEach((v, i) => {
    if (v === null) return;
    const last = out[out.length - 1];
    if (last && last.start + last.values.length === i) last.values.push(v);
    else out.push({ start: i, values: [v] });
  });
  return out;
}

/**
 * The areas between two curves sampled on the same xs, split where they
 * cross: profit where a (net revenue) is above b (ad spend), loss below.
 */
function bands(a: Pt[], b: Pt[]): { d: string; profit: boolean }[] {
  const out: { d: string; profit: boolean }[] = [];
  let top: Pt[] = [];
  let bot: Pt[] = [];
  let sign = 0;
  const close = () => {
    if (top.length > 1 && sign !== 0) out.push({ profit: sign > 0, d: `${pathOf(top)} L${[...bot].reverse().map((p) => `${r1(p.x)},${r1(p.y)}`).join(" L")} Z` });
  };
  for (let i = 0; i < a.length; i++) {
    const d = b[i].y - a[i].y; // pixels: > 0 when the revenue is drawn above the spend
    if (sign === 0 && Math.abs(d) > 0.01) sign = Math.sign(d);
    top.push(a[i]);
    bot.push(b[i]);
    if (i === a.length - 1) break;
    const d1 = b[i + 1].y - a[i + 1].y;
    if (sign !== 0 && Math.abs(d1) > 0.01 && Math.sign(d1) !== sign) {
      const t = d / (d - d1);
      const p = { x: a[i].x + t * (a[i + 1].x - a[i].x), y: a[i].y + t * (a[i + 1].y - a[i].y) };
      top.push(p);
      bot.push(p);
      close();
      top = [p];
      bot = [p];
      sign = Math.sign(d1);
    }
  }
  close();
  return out;
}

// ─── the card ────────────────────────────────────────────────────────────────

type Props = {
  /** null while it loads. */
  a: Analytics | null;
  cur: Currency;
  /** "7 days" / "28 days" / "day" / "period". */
  periodName: string;
  /** The range at the end of the sentence: "today", "this month", "in the last 28 days". */
  phrase: string;
  /** The numbers didn't load: said by the page, so nothing here says "loading". */
  failed?: boolean;
  /** The sentence's heading level: h2 under a page title of its own. */
  as?: "h1" | "h2";
  /** Between the sentence and the card: the filters. */
  children?: ReactNode;
  /** Asks the server again for the range's numbers (and Meta for the spend). */
  onRefresh?: () => void;
  refreshing?: boolean;
  /** When the numbers on screen were loaded (ms). */
  updatedAt?: number | null;
};

export function Performance({ a, cur, periodName, phrase, failed, as: Heading = "h1", children, onRefresh, refreshing, updatedAt }: Props) {
  const [picked, setPicked] = useState<MetricId>("profit");
  const [interval, setIv] = useState<Interval>("day");
  const [view, setView] = useState<"chart" | "table">("chart");
  const [split, setSplit] = useState(false);
  const [reload, setReload] = useState(0);
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const [hover, setHover] = useState<number | null>(null);
  const [plotRef, size] = useSize();
  const gid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const days = a?.days ?? [];
  const before = a?.previous ?? [];
  const spend = useAdSpend((before[0] ?? days[0])?.day, days[days.length - 1]?.day, reload, a?.era ?? "all", !!a?.apart);

  const refreshKey = onRefresh && (
    <button
      type="button"
      className={s.refreshKey}
      disabled={refreshing}
      onClick={() => {
        setReload((n) => n + 1);
        onRefresh();
      }}
    >
      <span className={refreshing ? s.spin : undefined} aria-hidden>
        <I.refresh size={14} />
      </span>
      {refreshing ? "Refreshing…" : updatedAt ? `Refresh · ${new Date(updatedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : "Refresh"}
    </button>
  );

  if (!a) {
    return (
      <>
        <div className={s.answer}>
          <Heading className={s.answerLine}>{failed ? "The numbers didn't load." : `Adding up what you made ${phrase}…`}</Heading>
        </div>
        {children}
        <div className={`${s.card} ${s.split}`}>
          <div className={s.metrics}>
            <div className={s.metricsHead}>{failed ? "Not loaded" : "Loading"}</div>
            {METRICS.map((m) => (
              <div key={m.id} className={s.metric}>
                <span className={s.tileKey} style={{ background: m.color }} />
                <span className={s.metricName}>{m.label}</span>
                <b className={s.metricValue}>—</b>
                <span className={s.metricDelta} />
              </div>
            ))}
          </div>
          <div className={s.chartCol} />
        </div>
      </>
    );
  }

  const rate = a.usdToEur;
  const k = cur === "EUR" ? 1 : 1 / rate;
  // Meta bills in the account's currency: into euros first, then like the rest.
  const spendMap: DaySpend | null = spend?.connected
    ? new Map(spend.days.map((d) => [d.day, { spend: spend.currency === "USD" ? d.spend * rate : d.spend, clicks: d.clicks }]))
    : null;
  // The whole card counts from SPEND_SINCE ("only count the days from Nov 2"):
  // before it the ads sold on ClickFunnels, and tiles over different days
  // didn't add up (net revenue − ad spend ≠ profit). The period before is as
  // many days right before that.
  const allDays = [...toRows(before, spendMap, k, a.trackingSince), ...toRows(days, spendMap, k, a.trackingSince)];
  const rangeStartsEarly = (days[0]?.day ?? SPEND_SINCE) < SPEND_SINCE;
  const firstIn = allDays.findIndex((r) => r.from >= SPEND_SINCE);
  const rangeStart = Math.max(before.length, firstIn < 0 ? before.length : firstIn);
  const rangeRows = allDays.slice(rangeStart);
  const prevRows = a.previous && rangeStart - rangeRows.length >= 0 ? allDays.slice(rangeStart - rangeRows.length, rangeStart) : [];
  const total = merge(rangeRows);
  const prevTotal = prevRows.length ? merge(prevRows) : null;
  const spendState = spend === null ? "loading" : spend.connected ? "ok" : "off";

  const picked0 = METRICS.find((x) => x.id === picked)!;
  // By funnel: the ads' metrics aren't split by day per funnel, so each funnel's net revenue.
  const m = split && picked0.ads ? METRICS.find((x) => x.id === "net")! : picked0;
  const profitView = !split && m.id === "profit";

  // What the chart draws: the range, or for the ads' metrics the part of it
  // from SPEND_SINCE; and as many days right before it.
  const domain = rangeRows;
  const prevDomain = prevRows.length ? prevRows : null;
  const iv: Interval = interval === "week" && domain.length < WEEK_MIN ? "day" : interval;
  const rows = bucket(domain, iv);
  const prevBuckets = prevDomain ? bucket(prevDomain, iv) : null;
  const n = rows.length;

  // The series.
  const netS = rows.map((r) => r.net);
  const spendS = rows.map((r) => r.spend);
  const hasSpend = spendS.some((v) => v !== null);
  const curS = rows.map(m.of);
  const prevS = prevBuckets?.map(m.of) ?? null;
  const hasPrev = !split && !profitView && !!prevS && prevS.some((v) => v !== null);

  // By funnel: a line per funnel that had something in the range, biggest first
  // (by the metric's total, else its visitors), the eighth on summed as "Other funnels".
  const names = new Map(a.funnels.map((f) => [f.slug, f.name]));
  const domainAll = domain.length ? merge(domain) : null;
  const slugs = domainAll
    ? Object.entries(domainAll.funnels)
        .map(([slug]) => ({ slug, v: m.of(partOf(domainAll, slug)) ?? 0, visitors: domainAll.funnels[slug].visitors }))
        // A funnel with nothing of the picked metric in the range would only draw a flat zero.
        .filter((x) => x.v !== 0)
        .sort((x, y) => y.v - x.v || y.visitors - x.visitors)
        .map((x) => x.slug)
    : [];
  const lead = slugs.length > FUNNEL_COLORS.length ? slugs.slice(0, FUNNEL_COLORS.length - 1) : slugs;
  const rest = slugs.slice(lead.length);
  const restOf = (r: Row) => merge(rest.map((slug) => partOf(r, slug)).map((p) => ({ ...p, funnels: {} })));
  const series = split
    ? [
        ...lead.map((slug, i) => ({ key: slug, name: names.get(slug) ?? slug, color: FUNNEL_COLORS[i], of: (r: Row) => partOf(r, slug) })),
        ...(rest.length ? [{ key: "_other", name: `Other funnels (${rest.length})`, color: OTHER, of: restOf }] : []),
      ].map((x) => ({ ...x, vals: rows.map((r) => m.of(x.of(r))), on: !hidden[`f:${x.key}`] }))
    : [];

  const show = {
    net: profitView && !hidden.net,
    spend: profitView && hasSpend && !hidden.spend,
    cur: !profitView && !split,
    prev: hasPrev && !hidden.prev,
  };
  const visible = [
    ...(show.net ? netS : []),
    ...(show.spend ? spendS : []),
    ...(show.cur ? curS : []),
    ...(show.prev && prevS ? prevS : []),
    ...series.filter((x) => x.on).flatMap((x) => x.vals),
  ].filter((v): v is number => v !== null);
  const kind: Kind = profitView ? "money" : m.kind;
  const tks = ticks(Math.max(0, ...visible), kind);
  const top = tks[tks.length - 1] || 1;

  // Pixels.
  const W = size.w;
  const H = size.h;
  const padX = 14;
  const padTop = 10;
  const base = H - 0.5;
  const xOf = (i: number) => (n > 1 ? padX + (i * (W - 2 * padX)) / (n - 1) : W / 2);
  const yOf = (v: number) => base - (v / top) * (base - padTop);
  const lineOf = (vals: (number | null)[]) =>
    runs(vals).map((run) =>
      curve(
        run.values.map((_, j) => xOf(run.start + j)),
        run.values.map(yOf),
      ),
    );
  const netLines = show.net ? lineOf(netS) : [];
  const spendLines = show.spend ? lineOf(spendS) : [];
  const curLines = show.cur ? lineOf(curS) : [];
  const prevLines = show.prev && prevS ? lineOf(prevS) : [];
  const splitLines = series.filter((x) => x.on).map((x) => ({ key: x.key, color: x.color, lines: lineOf(x.vals) }));
  const fills = show.net && show.spend && spendS.every((v) => v !== null) && n > 1 ? bands(netLines[0] ?? [], spendLines[0] ?? []) : [];
  const dots = n <= 40;
  // Profit view: each day's (or week's) ROAS in a tag between the two lines,
  // as long as there's room for one tag per point (~42 px).
  const roasTags =
    show.net && show.spend && n > 0 && (W - 2 * padX) / Math.max(1, n - 1) >= 42
      ? rows.flatMap((r, i) => {
          const v = roasOf(r);
          if (v === null || spendS[i] === null) return [];
          const yN = yOf(netS[i]);
          const yS = yOf(spendS[i]!);
          const text = v === 0 ? "0×" : `${v < 10 ? v.toFixed(1) : Math.round(v)}×`;
          const w = text.length * 7 + 12;
          // Between the lines when the gap fits the tag, above both otherwise.
          const cy = Math.abs(yN - yS) >= 26 ? (yN + yS) / 2 : Math.max(padTop + 9, Math.min(yN, yS) - 15);
          const cx = Math.min(Math.max(xOf(i), w / 2 + 1), W - w / 2 - 1);
          return [{ i, cx, cy, w, text, good: v >= 1 }];
        })
      : [];
  const marks = MARKS.flatMap((mk) => {
    const i = rows.findIndex((r) => r.from <= mk.day && mk.day <= r.to);
    return i < 0 || n < 2 ? [] : [{ ...mk, i }];
  });
  const hv = hover !== null && hover < n ? hover : null;
  const hr = hv === null ? null : rows[hv];
  const empty = !visible.some((v) => v !== 0);

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
    setHover(n > 1 ? Math.max(0, Math.min(n - 1, Math.round(((x - padX) / (W - 2 * padX)) * (n - 1)))) : 0);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const step = e.key === "ArrowLeft" ? -1 : 1;
      setHover((h) => Math.max(0, Math.min(n - 1, (h ?? n - 1) + step)));
    } else if (e.key === "Escape") setHover(null);
  };
  const toggle = (key: string) => setHidden((h) => ({ ...h, [key]: !h[key] }));

  // The x axis: about eight dates (fewer on a phone: one every ~64 px), always the last.
  const maxLabels = Math.max(3, Math.min(8, Math.floor((W - 50) / 64)));
  const every = n <= maxLabels ? 1 : Math.ceil(n / maxLabels);
  const xLabel = (r: Row) =>
    iv === "week" ? shortDay(r.from) : iv === "day" && n <= 7 ? dayLabel(r.to, { weekday: "short", day: "numeric" }) : shortDay(r.to);
  const domainTotal = domain.length ? merge(domain) : null;
  const prevDomainTotal = prevDomain ? merge(prevDomain) : null;

  const title = split ? `${m.label} by funnel` : profitView ? "What came in against what the ads cost" : m.label;
  const what = split
    ? picked0.ads
      ? `The ad spend isn't split by day per funnel, so ${picked0.id === "spend" ? "this" : picked0.label === "ROAS" ? "ROAS" : picked0.label.toLowerCase()} shows each funnel's net revenue. Click a funnel to hide its line.`
      : "One line per funnel. Click a funnel to hide its line."
    : profitView
    ? "Green: the day made money. Red: the ads cost more than it brought in."
    : `${m.note(total, cur)}${hasPrev ? `. Grey: the ${periodName} before` : ""}.`;

  const profit = profitOf(total);
  const profitBefore = prevTotal ? profitOf(prevTotal) : null;
  const roas = roasOf(total);
  const adsFrom = dayLabel(SPEND_SINCE, { day: "numeric", month: "long" });
  // A range that started before the ads moved here counts from that day; one that's over says where it ends too.
  const when = !rangeStartsEarly ? phrase : a.until === dayIn(Date.now()) ? `since ${adsFrom}` : `${phrase}, counted from ${adsFrom}`;
  /** The whole range is from before the ads moved here. */
  const beforeAds = !rangeRows.length || rangeRows[rangeRows.length - 1].to < SPEND_SINCE;

  return (
    <>
      {/* The answer, before anything else (docs/design.md rule 6). */}
      <div className={s.answer}>
        <div>
          {beforeAds ? (
            <>
              <Heading className={s.answerLine}>{total.net > 0 ? `${money(total.net, cur)} after fees ${phrase}.` : `Nothing is counted here ${phrase}.`}</Heading>
              <p className={s.answerWhy}>
                The ads moved here from ClickFunnels on {adsFrom}: {total.net > 0 ? "before that day there is no ad spend, so no profit." : "what sold before that day isn't here."}
              </p>
            </>
          ) : spendState === "loading" ? (
            // No number that would change in a second: the sentence waits for the ads.
            <>
              <Heading className={s.answerLine}>Adding up what you made {phrase}…</Heading>
              <p className={s.answerWhy}>{money(total.net, cur)} after fees. Asking Meta what the ads cost…</p>
            </>
          ) : spendState === "off" || profit === null ? (
            <>
              <Heading className={s.answerLine}>
                {money(total.net, cur)} after fees {when}.
              </Heading>
              <p className={s.answerWhy}>There is no profit here because the ad spend isn&apos;t loading: {spend && !spend.connected ? spend.reason : "Meta didn't answer"}</p>
            </>
          ) : (
            <>
              <Heading className={s.answerLine}>
                You {profit >= 0 ? "made" : "lost"} <b className={profit >= 0 ? s.good : s.bad}>{money(Math.abs(profit), cur)}</b> {when}.
              </Heading>
              <p className={s.answerWhy}>
                {money(total.adNet, cur)} after fees, {total.spend ? <>minus {money(total.spend, cur)} of ads.</> : "with no ads running."}
                {roas !== null && (
                  <>
                    {" "}
                    Every {SYMBOL[cur]}1 of ads brought back {SYMBOL[cur]}
                    {roas.toFixed(2)}.
                  </>
                )}
                {profitBefore !== null && Math.abs(profit - profitBefore) >= 1 && (
                  <>
                    {" "}
                    <b className={profit > profitBefore ? s.good : s.bad}>
                      {money(Math.abs(profit - profitBefore), cur)} {profit > profitBefore ? "more" : "less"}
                    </b>{" "}
                    than the {periodName} before.
                  </>
                )}
              </p>
            </>
          )}
        </div>
        {refreshKey}
      </div>

      {children}

      <div className={`${s.card} ${s.split}`}>
      {/* Every number of the range; click one to chart it. */}
      <div className={s.metrics} role="group" aria-label="Pick what the chart shows">
        <div className={s.metricsHead}>
          <span>{rangeRows.length ? span(rangeRows[0].from, rangeRows[rangeRows.length - 1].to) : ""}</span>
          <span>{prevTotal ? `vs the ${periodName} before` : ""}</span>
        </div>
        {METRICS.map((x) => {
          const now = x.of(total);
          const d = prevTotal ? delta(x, now, x.of(prevTotal), cur) : null;
          const on = x.id === picked;
          const waiting = x.ads && spendState !== "ok";
          return (
            <button
              key={x.id}
              type="button"
              className={`${s.metric} ${on ? s.metricOn : ""}`}
              style={{ ["--k" as string]: x.color }}
              aria-pressed={on}
              title={waiting ? undefined : x.note(total, cur)}
              onClick={() => {
                setPicked(x.id);
                setHover(null);
              }}
            >
              <span className={s.tileKey} style={{ background: x.color }} />
              <span className={s.metricName}>{x.label}</span>
              <b className={s.metricValue}>{waiting ? "—" : fmt(now, x.kind, cur)}</b>
              <span className={`${s.metricDelta} ${d && !waiting ? s[d.tone] : ""}`}>{d && !waiting ? `${d.up ? "▲" : "▼"} ${d.text}` : ""}</span>
            </button>
          );
        })}
      </div>

      <div className={s.chartCol}>
      {/* The chart's head: what it shows, by day / week / running total, chart or table. */}
      <div className={s.chartHead}>
        <div>
          <div className={s.chartTitle}>{title}</div>
          <div className={s.chartSub}>{what}</div>
        </div>
        <div className={s.controls}>
          <div className="tabs" role="group" aria-label="Interval">
            {INTERVALS.map((x) => {
              const off = x.id === "week" && domain.length < WEEK_MIN;
              return (
                <button
                  key={x.id}
                  type="button"
                  className={`tab ${iv === x.id ? "active" : ""}`}
                  aria-pressed={iv === x.id}
                  disabled={off}
                  title={off ? "Needs two weeks of days" : undefined}
                  onClick={() => {
                    setIv(x.id);
                    setHover(null);
                  }}
                >
                  {x.label}
                </button>
              );
            })}
          </div>
          {view === "chart" && (
            <div className="tabs" role="group" aria-label="Lines">
              {([false, true] as const).map((v) => (
                <button
                  key={String(v)}
                  type="button"
                  className={`tab ${split === v ? "active" : ""}`}
                  aria-pressed={split === v}
                  onClick={() => {
                    setSplit(v);
                    setHover(null);
                  }}
                >
                  {v ? "By funnel" : "Together"}
                </button>
              ))}
            </div>
          )}
          <div className="tabs" role="group" aria-label="View">
            {(["chart", "table"] as const).map((v) => (
              <button key={v} type="button" className={`tab ${view === v ? "active" : ""}`} aria-pressed={view === v} onClick={() => setView(v)}>
                {v === "chart" ? "Chart" : "Table"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {view === "table" ? (
        <Table rows={rangeRows} interval={interval === "week" && rangeRows.length < WEEK_MIN ? "day" : interval} picked={picked} cur={cur} rate={rate} early={rangeStartsEarly} />
      ) : (
        <>
          {/* The legend: one key per series with its total; a key that's a button hides its line. */}
          <div className={s.legend}>
            {split ? (
              series.length ? (
                series.map((x) => (
                  <LegendKey
                    key={x.key}
                    color={x.color}
                    name={x.name}
                    total={domainAll ? fmt(m.of(x.of(domainAll)), m.kind, cur) : "—"}
                    off={!x.on}
                    onClick={() => toggle(`f:${x.key}`)}
                  />
                ))
              ) : (
                <span className={s.lgName}>No funnel has any {m.label.toLowerCase()} in this range.</span>
              )
            ) : profitView ? (
              <>
                <LegendKey color={NET} name="Net revenue" off={!show.net} onClick={() => toggle("net")} />
                <LegendKey
                  color={SPEND}
                  name="Ad spend"
                  total={spendState === "ok" ? undefined : spendState === "loading" ? "loading…" : "not connected"}
                  off={!show.spend}
                  onClick={spendState === "ok" ? () => toggle("spend") : undefined}
                />
                {fills.length > 0 && (
                  <span className={s.lgBands}>
                    <span className={s.lgBand}>
                      <i style={{ background: PROFIT }} /> profit
                    </span>
                    <span className={s.lgBand}>
                      <i style={{ background: LOSS }} /> loss
                    </span>
                  </span>
                )}
              </>
            ) : (
              <>
                <LegendKey
                  color={m.color}
                  name={domain.length ? span(domain[0].from, domain[domain.length - 1].to) : m.label}
                  total={domainTotal ? fmt(m.of(domainTotal), m.kind, cur) : "—"}
                />
                {hasPrev && prevDomain && prevDomainTotal && (
                  <LegendKey
                    color={PREV}
                    name={span(prevDomain[0].from, prevDomain[prevDomain.length - 1].to)}
                    total={fmt(m.of(prevDomainTotal), m.kind, cur)}
                    off={!show.prev}
                    onClick={() => toggle("prev")}
                  />
                )}
              </>
            )}
          </div>

          <div className={`${s.chart} ${s.chartFill}`}>
            <div className={s.yAxis} aria-hidden>
              {H > 0 &&
                tks.map((t) => (
                  <span key={t} style={{ top: yOf(t) }}>
                    {tickLabel(t, kind, cur)}
                  </span>
                ))}
            </div>
            <div
              ref={plotRef}
              className={`${s.plot} ${s.plotFill}`}
              tabIndex={0}
              role="group"
              aria-label={`${title}, ${iv === "total" ? "running total" : `by ${iv}`}. Use the arrow keys for each ${iv === "week" ? "week" : "day"}.`}
              onPointerMove={onMove}
              onPointerLeave={() => setHover(null)}
              onKeyDown={onKey}
              onBlur={() => setHover(null)}
            >
              {W > 0 && H > 0 && (
                <svg className={s.svg} width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
                  <defs>
                    <linearGradient id={`${gid}area`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={m.color} stopOpacity="0.34" />
                      <stop offset="100%" stopColor={m.color} stopOpacity="0.03" />
                    </linearGradient>
                  </defs>
                  {tks.map((t) => (
                    <line key={t} className={t === 0 ? s.base : s.grid} x1={0} x2={W} y1={Math.round(yOf(t)) + 0.5} y2={Math.round(yOf(t)) + 0.5} />
                  ))}
                  {fills.map((f, i) => (
                    <path key={i} d={f.d} fill={f.profit ? PROFIT : LOSS} fillOpacity={0.3} />
                  ))}
                  {curLines.map((pts, i) => (
                    <path key={`a${i}`} d={`${pathOf(pts)} L${r1(pts[pts.length - 1].x)},${base} L${r1(pts[0].x)},${base} Z`} fill={`url(#${gid}area)`} />
                  ))}
                  {prevLines.map((pts, i) => (
                    <path key={`p${i}`} d={pathOf(pts)} className={s.prevLine} />
                  ))}
                  {spendLines.map((pts, i) => (
                    <path key={`s${i}`} d={pathOf(pts)} stroke={SPEND} className={s.line} />
                  ))}
                  {netLines.map((pts, i) => (
                    <path key={`n${i}`} d={pathOf(pts)} stroke={NET} className={s.line} />
                  ))}
                  {curLines.map((pts, i) => (
                    <path key={`c${i}`} d={pathOf(pts)} stroke={m.color} className={s.line} />
                  ))}
                  {splitLines.map((x) => x.lines.map((pts, i) => <path key={`f${x.key}${i}`} d={pathOf(pts)} stroke={x.color} className={s.line} />))}
                  {dots &&
                    [
                      ...(show.spend ? spendS.map((v, i) => ({ v, i, c: SPEND, k: "s" })) : []),
                      ...(show.net ? netS.map((v, i) => ({ v, i, c: NET, k: "n" })) : []),
                      ...(show.cur ? curS.map((v, i) => ({ v, i, c: m.color, k: "c" })) : []),
                      ...series.filter((x) => x.on).flatMap((x) => x.vals.map((v, i) => ({ v, i, c: x.color, k: `f${x.key}` }))),
                    ].map((p) => (p.v === null ? null : <circle key={`${p.k}${p.i}`} cx={xOf(p.i)} cy={yOf(p.v)} r={3.5} fill={p.c} className={s.dot} />))}
                  {roasTags.map((t) => (
                    <g key={`r${t.i}`} pointerEvents="none" opacity={hv !== null && hv !== t.i ? 0.45 : 1}>
                      <rect x={t.cx - t.w / 2} y={t.cy - 10} width={t.w} height={20} rx={2} fill="var(--bg-1)" stroke={t.good ? PROFIT : LOSS} strokeWidth={1.25} />
                      <text x={t.cx} y={t.cy + 4} textAnchor="middle" fontFamily="var(--font-mono)" fontSize={12} fontWeight={600} fill={t.good ? PROFIT : LOSS}>
                        {t.text}
                      </text>
                    </g>
                  ))}
                  {marks.map((mk) => (
                    <line key={mk.day} className={s.mark} x1={Math.round(xOf(mk.i)) + 0.5} x2={Math.round(xOf(mk.i)) + 0.5} y1={0} y2={H} />
                  ))}
                  {hv !== null && (
                    <g>
                      <line className={s.cross} x1={Math.round(xOf(hv)) + 0.5} x2={Math.round(xOf(hv)) + 0.5} y1={0} y2={H} />
                      {show.prev && prevS && prevS[hv] !== null && <circle cx={xOf(hv)} cy={yOf(prevS[hv]!)} r={4.5} fill={PREV} className={s.dot} />}
                      {show.spend && spendS[hv] !== null && <circle cx={xOf(hv)} cy={yOf(spendS[hv]!)} r={6} fill={SPEND} className={s.dot} />}
                      {show.net && <circle cx={xOf(hv)} cy={yOf(netS[hv])} r={6} fill={NET} className={s.dot} />}
                      {show.cur && curS[hv] !== null && <circle cx={xOf(hv)} cy={yOf(curS[hv]!)} r={6} fill={m.color} className={s.dot} />}
                      {series.filter((x) => x.on && x.vals[hv] !== null).map((x) => <circle key={x.key} cx={xOf(hv)} cy={yOf(x.vals[hv]!)} r={5} fill={x.color} className={s.dot} />)}
                    </g>
                  )}
                </svg>
              )}
              {n === 0 ? (
                <div className={s.none}>Ad spend counts from {SINCE_LABEL}: nothing in this range yet.</div>
              ) : (
                empty && <div className={s.none}>{m.ads && spend && !spend.connected ? spend.reason : "Nothing to show in this range yet."}</div>
              )}
              {marks.map((mk) => (
                <span key={mk.day} className={s.markLabel} style={xOf(mk.i) < W / 2 ? { left: xOf(mk.i) + 6 } : { right: W - xOf(mk.i) + 6 }} title={mk.label}>
                  {shortDay(mk.day)}
                </span>
              ))}
              {hr && hv !== null && (
                <div className={s.tip} style={xOf(hv) < W / 2 ? { left: xOf(hv) + 18 } : { right: W - xOf(hv) + 18 }}>
                  <div className={s.tipHead}>{iv === "total" ? `${span(hr.from, hr.to)} · running total` : span(hr.from, hr.to)}</div>
                  {marks.filter((mk) => mk.i === hv).map((mk) => (
                    <div key={mk.day} className={s.tipMark}>{mk.label}</div>
                  ))}
                  {split ? (
                    <div className={s.tipRows}>
                      {series
                        .filter((x) => x.on)
                        .map((x) => ({ x, v: x.vals[hv] }))
                        .sort((p, q) => (q.v ?? -Infinity) - (p.v ?? -Infinity))
                        .map(({ x, v }) => (
                          <TipRow key={x.key} color={x.color} value={fmt(v, m.kind, cur, true)} label={x.name} />
                        ))}
                      <span className={s.tipRule} />
                      <TipRow value={fmt(m.of(hr), m.kind, cur, true)} label={`${m.label.toLowerCase()}, all funnels`} />
                    </div>
                  ) : (
                    <TipBig m={m} r={hr} cur={cur} />
                  )}
                  {!split && !profitView && hasPrev && prevS && prevBuckets?.[hv] && (
                    <div className={s.tipVs}>
                      {fmt(prevS[hv], m.kind, cur, true)} on {span(prevBuckets[hv].from, prevBuckets[hv].to)}
                    </div>
                  )}
                  {!split && <Details r={hr} cur={cur} />}
                </div>
              )}
            </div>
            <div className={s.xAxis} aria-hidden>
              {W > 0 &&
                rows.map((r, i) =>
                  (n - 1 - i) % every === 0 ? (
                    <span
                      key={r.from + r.to}
                      style={{ left: xOf(i), transform: n === 1 ? "translateX(-50%)" : i === 0 ? "none" : i === n - 1 ? "translateX(-100%)" : "translateX(-50%)" }}
                    >
                      {xLabel(r)}
                    </span>
                  ) : null,
                )}
            </div>
          </div>
        </>
      )}
      </div>
      </div>
    </>
  );
}

function LegendKey({ color, name, total, off, onClick }: { color: string; name: string; total?: string; off?: boolean; onClick?: () => void }) {
  const inner = (
    <>
      <i className={s.lgSwatch} style={{ background: off ? "transparent" : color, borderColor: color }} />
      <span className={s.lgName}>{name}</span>
      {total && <b className={s.lgTotal}>{total}</b>}
    </>
  );
  return onClick ? (
    <button type="button" className={`${s.lgKey} ${s.lgBtn} ${off ? s.lgOff : ""}`} aria-pressed={!off} onClick={onClick}>
      {inner}
    </button>
  ) : (
    <span className={s.lgKey}>{inner}</span>
  );
}

/** The tooltip's lead: the picked metric, big; profit says profit or loss. */
function TipBig({ m, r, cur }: { m: Metric; r: Row; cur: Currency }) {
  const v = m.of(r);
  if (m.id === "profit") {
    if (v === null) return <div className={s.tipBig}>—</div>;
    return (
      <div className={s.tipBig}>
        {moneyExact(v, cur)}
        <span className={`${s.badge} ${v >= 0 ? s.badgeProfit : s.badgeLoss}`}>{v >= 0 ? "profit" : "loss"}</span>
      </div>
    );
  }
  return <div className={s.tipBig}>{fmt(v, m.kind, cur, true)}</div>;
}

/** Every number of a day (or week): the tooltip's rows. */
function Details({ r, cur }: { r: Row; cur: Currency }) {
  const profit = profitOf(r);
  const roas = roasOf(r);
  const cvr = cvrOf(r);
  return (
    <div className={s.tipRows}>
      <TipRow color={NET} value={moneyExact(r.net, cur)} label="net revenue" />
      {r.spend !== null && <TipRow color={SPEND} value={moneyExact(r.spend, cur)} label="ad spend" />}
      {profit !== null && <TipRow mark={profit >= 0 ? "pos" : "neg"} value={moneyExact(profit, cur)} label={profit >= 0 ? "profit" : "loss"} />}
      {roas !== null && <TipRow value={`${roas.toFixed(2)}×`} label="ROAS" />}
      <span className={s.tipRule} />
      <TipRow value={moneyExact(r.revenue, cur)} label={r.revenue > r.net ? `revenue · ${moneyExact(r.revenue - r.net, cur)} fees` : "revenue"} />
      <TipRow value={count(r.orders)} label={`order${r.orders === 1 ? "" : "s"}${r.upsells ? ` + ${r.upsells} upsell${r.upsells === 1 ? "" : "s"}` : ""}`} />
      <TipRow value={count(r.visitors)} label="visitors" />
      {r.orders > 0 && <TipRow value={moneyExact(r.revenue / r.orders, cur)} label="per order (AOV)" />}
      {cvr !== null && <TipRow value={pct(cvr)} label="conversion" />}
      {r.spend !== null && r.adOrders > 0 && <TipRow value={moneyExact(r.spend / r.adOrders, cur)} label="ad cost per order" />}
      {r.spend !== null && <TipRow value={count(r.clicks)} label="link clicks" />}
      {r.spend === null && r.from < SPEND_SINCE && <div className={s.tipNote}>Ads sold on ClickFunnels before {SINCE_LABEL}: no ad spend here.</div>}
    </div>
  );
}

function TipRow({ color, mark, value, label }: { color?: string; mark?: "pos" | "neg"; value: string; label: string }) {
  return (
    <div className={s.tipRow}>
      {mark ? <span className={`${s.tipMark} ${s[mark]}`}>{mark === "pos" ? "▲" : "▼"}</span> : <i className={s.tipKey} style={{ background: color ?? "transparent" }} />}
      <b>{value}</b>
      <span>{label}</span>
    </div>
  );
}

// ─── the table view ──────────────────────────────────────────────────────────

const COLS: { id: MetricId; label: string }[] = [
  { id: "sales", label: "Orders" },
  { id: "revenue", label: "Revenue" },
  { id: "aov", label: "AOV" },
  { id: "net", label: "Net revenue" },
  { id: "spend", label: "Ad spend" },
  { id: "profit", label: "Profit" },
  { id: "roas", label: "ROAS" },
  { id: "visitors", label: "Visitors" },
  { id: "cvr", label: "Conversion" },
];

type TableProps = { rows: Row[]; interval: Interval; picked: MetricId; cur: Currency; rate: number; early: boolean };

/** The range as rows (latest first), in the chart's interval: every number the chart and tooltip show. */
function Table({ rows: days, interval, picked, cur, rate, early }: TableProps) {
  const rows = [...bucket(days, interval)].reverse();
  const total = merge(days);
  const cell = (r: Row, id: MetricId) => {
    const m = METRICS.find((x) => x.id === id)!;
    const v = m.of(r);
    const cls = [id === picked ? s.colOn : "", id === "profit" && v !== null ? (v < 0 ? s.neg : s.pos) : ""].filter(Boolean).join(" ");
    return (
      <td key={id} className={cls || undefined}>
        {v === null || (v === 0 && m.kind === "money" && id !== "profit") ? "—" : fmt(v, m.kind, cur, true)}
      </td>
    );
  };
  return (
    <div className={s.tableWrap}>
      <table className={s.table}>
        <thead>
          <tr>
            <th>{interval === "week" ? "Week" : interval === "total" ? "Up to" : "Day"}</th>
            {COLS.map((c) => (
              <th key={c.id} className={c.id === picked ? s.colOn : undefined}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.from + r.to} className={r.spend === null && r.to < SPEND_SINCE ? s.rowOut : undefined}>
              <td>{interval === "total" ? longDay(r.to) : span(r.from, r.to)}</td>
              {COLS.map((c) => cell(r, c.id))}
            </tr>
          ))}
        </tbody>
        {interval !== "total" && (
          <tfoot>
            <tr>
              <td>Total</td>
              {COLS.map((c) => cell(total, c.id))}
            </tr>
          </tfoot>
        )}
      </table>
      <p className={s.foot}>
        {early && `Ad spend, profit and ROAS count from ${SINCE_LABEL}, when the ads moved here from ClickFunnels. `}
        {cur === "USD" ? `Dollars at the ECB rate: €1 = $${(1 / rate).toFixed(2)}.` : `Dollar sales in euros at the ECB rate: $1 = €${rate.toFixed(2)}.`}
      </p>
    </div>
  );
}
