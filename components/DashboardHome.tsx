"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { FunnelCard } from "@/components/FunnelCard";
import { CURRENCIES, dayLabel, fromEur, money, moneyExact, Performance, SYMBOL, type Currency } from "@/components/HomeCharts";
import { FunnelSection, isApart, isBlackFriday, isLaunch, isLeadMagnet, LeadMagnets } from "@/components/LeadMagnets";
import { NewFunnelTile } from "@/components/NewFunnelTile";
import { ScopeSwitch } from "@/components/ScopeSwitch";
import { I } from "@/components/icons";
import type { Analytics, Metrics } from "@/lib/analytics";
import { RangePicker, useRange } from "@/components/RangePicker";
import { previousName, rangePhrase, type Range } from "@/lib/range";
import type { FunnelStatus, StoredFunnel } from "@/lib/blocks";
import { insights, type Insight } from "@/lib/insights";
import { APART, type Scope } from "@/lib/launchApart";
import s from "./home.module.css";

// The dashboard's first screen. One filter row (the range, the currency, launches and Black Friday in or out)
// scopes everything under it: the performance card (tiles that sum up the
// range and pick what its one chart draws, components/HomeCharts.tsx), what
// stands out, where the revenue comes from, visit → sale, then the funnels.
// Everything comes from lib/analytics.ts and Meta (docs/design.md: real
// numbers only).

export const CURRENCY_KEY = "fv:home-currency";

// ─── Revenue by funnel, visit → sale ─────────────────────────────────────────

export function FunnelRevenue({ a, cur }: { a: Analytics; cur: Currency }) {
  const c = (v: number) => money(fromEur(v, cur, a.usdToEur), cur);
  const cx = (v: number) => moneyExact(fromEur(v, cur, a.usdToEur), cur);
  const rows = a.funnels.filter((f) => f.total.revenue > 0 || f.total.visitors > 0).sort((x, y) => y.total.revenue - x.total.revenue);
  const max = Math.max(...rows.map((f) => f.total.revenue), 0);
  if (!rows.length) return <div className={s.empty}>No visitors or sales in this range yet.</div>;
  return (
    <div className={s.hbars}>
      {rows.map((f) => (
        <div key={f.slug} className={s.hrow}>
          <div className={s.hname}>
            <span>{f.name}</span>
            <span className={s.hmeta}>
              {f.total.orders} order{f.total.orders === 1 ? "" : "s"} · {f.total.visitors.toLocaleString("en-US")} visitors
              {f.total.revenue > 0 && ` · ${c(f.total.net)} net`}
              {f.total.orders > 0 && ` · AOV ${cx(f.total.revenue / f.total.orders)}`}
            </span>
          </div>
          <div className={s.htrack}>
            <span className={s.hbar} style={{ width: `${max ? (f.total.revenue / max) * 100 : 0}%` }} />
            <span className={s.hval}>{c(f.total.revenue)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

export function Steps({ a }: { a: Analytics }) {
  const t = a.funnels.reduce(
    (n, { total: m }) => ({ v: n.v + m.visitors, o: n.o + m.orderViews, c: n.c + m.checkouts, p: n.p + m.ratedOrders }),
    { v: 0, o: 0, c: 0, p: 0 },
  );
  if (!t.v) return <div className={s.empty}>No visitors counted in this range yet.</div>;
  const steps = [
    { label: "Landing visitors", n: t.v },
    { label: "Order page", n: t.o },
    { label: "Checkout started", n: t.c },
    { label: "Paid", n: t.p },
  ];
  return (
    <div className={s.hbars}>
      {steps.map((step, i) => (
        <div key={step.label} className={s.hrow}>
          <div className={s.hname}>
            <span>{step.label}</span>
            {i > 0 && (
              <span className={s.hmeta}>
                {steps[i - 1].n ? `${((step.n / steps[i - 1].n) * 100).toFixed(0)}% of the step before` : "—"}
              </span>
            )}
          </div>
          <div className={s.htrack}>
            <span className={`${s.hbar} ${s.hbarSteps}`} style={{ width: `${(step.n / t.v) * 100}%` }} />
            <span className={s.hval}>{step.n.toLocaleString("en-US")}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function Insights({ list }: { list: Insight[] }) {
  return (
    <div className={`${s.card} ${s.insights}`}>
      <div className={s.cardHead}>
        <div className={s.title}>
          <I.sparkles size={13} /> Insights
        </div>
        <div className={s.sub}>from your numbers</div>
      </div>
      <ul className={s.list}>
        {list.map((it) => (
          <li key={it.text} className={s[it.tone]}>
            <span className={s.mark} aria-hidden>{it.tone === "up" ? "▲" : it.tone === "down" ? "▼" : "●"}</span>
            <span>{it.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ─── Greeting ─────────────────────────────────────────────────────────────────

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

// ─── Main component ───────────────────────────────────────────────────────────

type TabKey = "all" | FunnelStatus;
const TABS: TabKey[] = ["all", "live", "test", "draft"];

type Props = {
  funnels: StoredFunnel[];
  /** The funnel cards still show the other side of the switch. */
  stale?: boolean;
  /** The last 28 days for this side of the switch, loaded by Dashboard (null while it loads), and when (ms). */
  analytics: Analytics | null;
  analyticsAt: number | null;
  /** Those 28 days didn't load whole: said, with "Try again". */
  failed: boolean;
  onRetry: () => void;
  /** With or without the launches and Black Friday (lib/launchApart.ts). */
  scope: Scope;
  onScope: (x: Scope) => void;
  /** Opens dashboard → Black Friday, where it has its own numbers. */
  onBlackFriday?: () => void;
  /** Opens dashboard → Launches, where the BIBLE launch has its own numbers. */
  onLaunches?: () => void;
};

export function DashboardHome({ funnels: all, stale, analytics, analyticsAt, failed, onRetry, scope, onScope, onBlackFriday, onLaunches }: Props) {
  const [tab, setTab] = useState<TabKey>("all");
  // The lead magnets (free packs) have their own section under the funnels that sell.
  const funnels = useMemo(() => all.filter((f) => !isApart(f)), [all]);
  const magnets = useMemo(() => all.filter(isLeadMagnet), [all]);
  // The Black Friday copies at 9.99 (lib/blackFriday.ts) too.
  const blackFriday = useMemo(() => all.filter(isBlackFriday), [all]);
  const [range, setRange] = useRange();
  // What was loaded, per range and side of the switch.
  const key = `${scope}:${range}` as const;
  const [loaded, setLoaded] = useState<Partial<Record<`${Scope}:${Range}`, Analytics>>>({});
  const current = loaded[key] ?? (range === "28d" ? analytics : null);
  // When what's on screen was loaded, for the chart's Refresh.
  const [loadedAt, setLoadedAt] = useState<Partial<Record<`${Scope}:${Range}`, number>>>({});
  const [refreshing, setRefreshing] = useState(false);
  const [refreshed, setRefreshed] = useState(false);
  // The range and side whose last load failed: the numbers on screen stay, and it's said.
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const refresh = () => {
    setRefreshing(true);
    setFailedKey(null);
    fetch(`/api/analytics?range=${range}&scope=${scope}`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<Analytics>) : null))
      .then((a) => {
        if (!a) return setFailedKey(key);
        // The other ranges (and the switch's other side) are as old: they load again when picked.
        setLoaded({ [key]: a });
        setRefreshed(true);
        setLoadedAt({ [key]: Date.now() });
      })
      .catch(() => setFailedKey(key))
      .finally(() => setRefreshing(false));
  };
  // While another range loads, the last one stays on screen, dimmed.
  const [shown, setShown] = useState<Analytics | null>(analytics);
  useEffect(() => {
    if (current) setShown(current);
  }, [current]);
  useEffect(() => {
    // 28 days comes with the page (Dashboard), until a refresh makes it as old as the rest.
    if (loaded[key] || (range === "28d" && !refreshed)) return;
    fetch(`/api/analytics?range=${range}&scope=${scope}`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<Analytics>) : null))
      .then((a) => {
        if (!a) return setFailedKey(key);
        setFailedKey(null);
        setLoaded((l) => ({ ...l, [key]: a }));
        setLoadedAt((l) => ({ ...l, [key]: Date.now() }));
      })
      .catch(() => setFailedKey(key));
  }, [key, range, scope, loaded, refreshed]);
  const data = current ?? shown;
  const at = current ? (loadedAt[key] ?? (range === "28d" ? analyticsAt : null)) : null;
  const notLoaded = !refreshing && (failedKey === key || (range === "28d" && failed));
  const retry = () => {
    if (failed) onRetry();
    if (failedKey === key) refresh();
  };

  // Euros or dollars for every number on the page; remembered in this browser.
  const [cur, setCur] = useState<Currency>("EUR");
  useEffect(() => {
    try {
      const saved = localStorage.getItem(CURRENCY_KEY);
      if (saved === "EUR" || saved === "USD") setCur(saved);
    } catch {
      // private window: euros
    }
  }, []);
  const pickCurrency = (c: Currency) => {
    setCur(c);
    try {
      localStorage.setItem(CURRENCY_KEY, c);
    } catch {
      // not remembered, still switched
    }
  };

  const notes = useMemo(
    () => (data ? insights(data, Date.now(), (n) => moneyExact(fromEur(n, cur, data.usdToEur), cur)) : []),
    [data, cur],
  );

  const filtered = useMemo(() => {
    // Most net profit first (net revenue for a funnel without ads); nothing counted yet last.
    const list = tab === "all" ? funnels : funnels.filter((f) => f.status === tab);
    return [...list].sort((x, y) => (y.profitValue ?? -Infinity) - (x.profitValue ?? -Infinity));
  }, [tab, funnels]);
  const shownMagnets = tab === "all" ? magnets : magnets.filter((f) => f.status === tab);

  const counts = useMemo(() => {
    const c = { live: 0, draft: 0, test: 0 };
    for (const f of funnels) c[f.status] += 1;
    return c;
  }, [funnels]);

  return (
    <main className="main home">
      {/* Header */}
      <div className="page-head">
        <div>
          <h1 className="page-title">{greeting()}.</h1>
          <p className="page-sub">
            {funnels.length > 0 ? (
              <>
                <span className="mono">{funnels.length} funnel{funnels.length === 1 ? "" : "s"}</span>
                {counts.live > 0 && (
                  <> · <span className="mono" style={{ color: "var(--mint)" }}>{counts.live} live</span></>
                )}
                {counts.draft > 0 && (
                  <> · <span className="mono">{counts.draft} draft</span></>
                )}
              </>
            ) : (
              "Build your first funnel by describing it in plain English."
            )}
          </p>
        </div>
        <div className="cta-group">
          <Link href="/funnels/new" className="btn primary">
            <I.sparkles size={14} /> New with AI
          </Link>
        </div>
      </div>

      {/* The range, the currency, launches and Black Friday in or out: they scope every number below */}
      <div className={s.filters}>
        <RangePicker value={range} onChange={setRange} />
        <div className="tabs" role="group" aria-label="Currency">
          {CURRENCIES.map((c) => (
            <button key={c} type="button" className={`tab ${cur === c ? "active" : ""}`} aria-pressed={cur === c} onClick={() => pickCurrency(c)}>
              {SYMBOL[c]} {c}
            </button>
          ))}
        </div>
        <ScopeSwitch value={scope} onChange={onScope} />
        {data && (
          <span className={s.note}>
            {cur === "USD" ? `€1 = $${(1 / data.usdToEur).toFixed(2)}` : `$1 = €${data.usdToEur.toFixed(2)}`} · ECB rate
          </span>
        )}
        {data?.trackingSince && data.since && data.since < data.trackingSince && (
          <span className={s.note}>Visitors counted since {dayLabel(data.trackingSince, { day: "numeric", month: "short" })}</span>
        )}
        {/* The switch off: what the numbers below leave out, each with its own dashboard. */}
        {data?.blackFriday && data.blackFriday.orders > 0 && (
          <button type="button" className={s.bfNote} onClick={onBlackFriday}>
            Black Friday left out: {data.blackFriday.orders} order{data.blackFriday.orders === 1 ? "" : "s"}, {money(fromEur(data.blackFriday.revenue, cur, data.usdToEur), cur)} · see Black Friday →
          </button>
        )}
        {data?.apart && data.apart.total.orders > 0 && (
          <button type="button" className={s.bfNote} onClick={onLaunches}>
            {APART.name} launch left out: {data.apart.total.orders} order{data.apart.total.orders === 1 ? "" : "s"}, {money(fromEur(data.apart.total.revenue, cur, data.usdToEur), cur)} · see Launches →
          </button>
        )}
        {data && !data.sources.stripe && <span className={s.warn}>Stripe isn&apos;t connected on this server: card sales are missing.</span>}
      </div>

      {notLoaded && (
        <div className={s.notLoaded} role="alert">
          <span>
            {current && at
              ? `Not every order loaded just now, so these are still the numbers from ${new Date(at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}.`
              : "Not every order loaded, so there are no totals here rather than wrong ones."}
          </span>
          <button type="button" onClick={retry}>
            Try again
          </button>
        </div>
      )}
      {current?.errors.map((e) => (
        <div key={e} className={s.notLoaded}>
          Couldn&apos;t read {e}
        </div>
      ))}

      <div className={!current && shown ? s.stale : undefined}>
        <Performance
          a={data}
          cur={cur}
          periodName={data ? previousName(data.range) : "period"}
          onRefresh={refresh}
          refreshing={refreshing}
          updatedAt={at}
        />

        {data && (
          <div className={s.below}>
            {notes.length > 0 && <Insights list={notes} />}
            <div className={s.card}>
              <div className={s.cardHead}>
                <div className={s.title}>Revenue by funnel</div>
                <div className={s.sub}>{data.range === "all" ? "all time" : rangePhrase(data.range).replace(/^in /, "")}</div>
              </div>
              <FunnelRevenue a={data} cur={cur} />
            </div>
            <div className={s.card}>
              <div className={s.cardHead}>
                <div className={s.title}>From visit to sale</div>
                <div className={s.sub}>all funnels</div>
              </div>
              <Steps a={data} />
            </div>
          </div>
        )}
      </div>

      {/* Funnels section */}
      <div className="section-head">
        <div className="section-title">
          Your funnels
          <span className="count">{filtered.length} of {funnels.length}</span>
        </div>
        {funnels.length > 0 && (
          <div className="tabs">
            {TABS.map((t) => (
              <button
                key={t}
                type="button"
                className={`tab ${tab === t ? "active" : ""}`}
                onClick={() => setTab(t)}
              >
                {t}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className={`${funnels.length === 0 ? "funnels funnels--empty" : "funnels"} ${stale ? s.stale : ""}`}>
        {/* "New with AI" is at the top; the tile only when there's no funnel yet. */}
        {funnels.length === 0 && <NewFunnelTile prominent />}
        {filtered.map((f) => (
          <FunnelCard key={f.id} f={f} />
        ))}
      </div>
      <FunnelSection title="Launches · not in the totals" funnels={all.filter((f) => isLaunch(f) && (tab === "all" || f.status === tab))} />
      <FunnelSection title="Black Friday" funnels={tab === "all" ? blackFriday : blackFriday.filter((f) => f.status === tab)} />
      <LeadMagnets funnels={shownMagnets} />
    </main>
  );
}
