"use client";

import { useEffect, useMemo, useState } from "react";
import { FunnelTable } from "@/components/FunnelTable";
import { CURRENCIES, dayLabel, fromEur, money, moneyExact, Performance, SYMBOL, type Currency } from "@/components/HomeCharts";
import { NewFunnelTile } from "@/components/NewFunnelTile";
import { ScopeSwitch } from "@/components/ScopeSwitch";
import type { Analytics } from "@/lib/analytics";
import { RangePicker, useRange } from "@/components/RangePicker";
import { previousName, RANGE_LABEL, rangePhrase, type Range } from "@/lib/range";
import type { StoredFunnel } from "@/lib/blocks";
import type { FunnelSpend } from "@/lib/funnelSpend";
import { insights, type Insight } from "@/lib/insights";
import type { Scope } from "@/lib/launchApart";
import s from "./home.module.css";

// The dashboard's first screen, one question after the other, all over the range picked at the top:
//   1. How much did I make?       a sentence, then the numbers and the chart side by side (components/HomeCharts.tsx)
//   2. Which funnel makes it?     one row per funnel, by profit (components/FunnelTable.tsx)
//   3. Where do visitors leave?   visit → sale, and what stands out (lib/insights.ts)
// One filter row (the range, the currency, launches and Black Friday in or out) scopes everything. The funnels' cards
// with their pictures, the launches and the free packs are in Funnels.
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
    { label: "Saw the landing", n: t.v },
    { label: "Opened the order page", n: t.o },
    { label: "Started the checkout", n: t.c },
    { label: "Paid", n: t.p },
  ];
  // The part of each step that went on to the next one; the lowest is where to work first.
  const on = steps.map((x, i) => (i > 0 && steps[i - 1].n ? x.n / steps[i - 1].n : null));
  const leak = on.reduce<number | null>((w, v, i) => (v !== null && (w === null || v < on[w]!) ? i : w), null);
  return (
    <ol className={s.steps}>
      {steps.map((step, i) => (
        <li key={step.label} className={s.step}>
          <span className={s.stepName}>{step.label}</span>
          <span className={s.stepTrack} aria-hidden>
            <i style={{ width: `${(step.n / t.v) * 100}%` }} />
          </span>
          <b className={s.stepValue}>{step.n.toLocaleString("en-US")}</b>
          <span className={`${s.stepRate} ${i === leak ? s.bad : ""}`}>{on[i] === null ? "" : `${(on[i]! * 100).toFixed(0)}% go on`}</span>
        </li>
      ))}
    </ol>
  );
}

/** The card's title: how many buy, and where most leave. */
function stepsTitle(a: Analytics) {
  const v = a.funnels.reduce((n, f) => n + f.total.visitors, 0);
  const p = a.funnels.reduce((n, f) => n + f.total.ratedOrders, 0);
  return v ? `${((p / v) * 100).toFixed(1)}% of visitors buy` : "From visit to sale";
}

function Insights({ list }: { list: Insight[] }) {
  return (
    <div className={`${s.card} ${s.insights}`}>
      <div className={s.cardHead}>
        <h2 className={s.title}>What stands out</h2>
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

// ─── Main component ───────────────────────────────────────────────────────────

type Props = {
  funnels: StoredFunnel[];
  /** The last 28 days for this side of the switch, loaded by Dashboard (null while it loads), and when (ms). */
  analytics: Analytics | null;
  analyticsAt: number | null;
  /** The same 28 days' ad spend per funnel (null while it loads). */
  spend: FunnelSpend | null;
  /** Those 28 days didn't load whole: said, with "Try again". */
  failed: boolean;
  onRetry: () => void;
  /** With or without the launches and Black Friday (lib/launchApart.ts). */
  scope: Scope;
  onScope: (x: Scope) => void;
  /** Opens dashboard → Black Friday, where it has its own numbers. */
  onBlackFriday: () => void;
  /** Opens dashboard → Launches, where the BIBLE launch has its own numbers. */
  onLaunches: () => void;
  onFunnels: () => void;
  onFreePacks: () => void;
};

export function DashboardHome({ funnels, analytics, analyticsAt, spend, failed, onRetry, scope, onScope, onBlackFriday, onLaunches, onFunnels, onFreePacks }: Props) {
  const [range, setRange] = useRange();
  // What was loaded, per range and side of the switch.
  const key = `${scope}:${range}` as const;
  const [loaded, setLoaded] = useState<Partial<Record<`${Scope}:${Range}`, Analytics>>>({});
  const current = loaded[key] ?? (range === "28d" ? analytics : null);
  // When what's on screen was loaded, for the chart's Refresh.
  const [loadedAt, setLoadedAt] = useState<Partial<Record<`${Scope}:${Range}`, number>>>({});
  const [refreshing, setRefreshing] = useState(false);
  const [refreshed, setRefreshed] = useState(false);
  /** How many times Refresh brought new numbers. */
  const [round, setRound] = useState(0);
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
        setRound((n) => n + 1);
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
  // What each funnel's ads cost over the same range: the 28 days' come with the page too. Asked for once the totals are
  // in (both read every order from Stripe), and again after each Refresh; until the answer the last one stays.
  const [spendOf, setSpendOf] = useState<Partial<Record<`${Scope}:${Range}`, { round: number; data: FunnelSpend }>>>({});
  const ownSpend = spendOf[key]?.data ?? (range === "28d" ? spend : null);
  // Dimmed while another range loads: its funnels keep their own ads too.
  const [shownSpend, setShownSpend] = useState<FunnelSpend | null>(null);
  useEffect(() => {
    if (current && ownSpend) setShownSpend(ownSpend);
  }, [current, ownSpend]);
  const spendDue = !!current && spendOf[key]?.round !== round && !(range === "28d" && round === 0);
  useEffect(() => {
    if (!spendDue) return;
    let gone = false;
    const put = (data: FunnelSpend) => !gone && setSpendOf((m) => ({ ...m, [key]: { round, data } }));
    fetch(`/api/analytics/funnel-spend?range=${range}&scope=${scope}`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<FunnelSpend>) : null))
      .then((x) => put(x ?? { connected: false, reason: "it didn't load, try Refresh" }))
      .catch(() => put({ connected: false, reason: "it didn't load, try Refresh" }));
    return () => {
      gone = true;
    };
  }, [spendDue, key, range, scope, round]);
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

  const phrase = rangePhrase(data?.range ?? range);
  const eur = (n: number) => (data ? money(fromEur(n, cur, data.usdToEur), cur) : "");
  const leftOut = (data?.blackFriday?.revenue ?? 0) + (data?.apart?.total.revenue ?? 0);

  return (
    <main className="main home">
      <Performance
        a={data}
        cur={cur}
        periodName={previousName(data?.range ?? range)}
        phrase={phrase}
        failed={notLoaded}
        onRefresh={refresh}
        refreshing={refreshing}
        updatedAt={at}
      >
        {/* The range, the currency, launches and Black Friday in or out: they scope every number of the page */}
        <div className={s.filters}>
          <RangePicker value={range} onChange={setRange} />
          <div className="tabs" role="group" aria-label="Currency">
            {CURRENCIES.map((c) => (
              <button
                key={c}
                type="button"
                className={`tab ${cur === c ? "active" : ""}`}
                aria-pressed={cur === c}
                title={data ? (c === "USD" ? `€1 = $${(1 / data.usdToEur).toFixed(2)}, ECB rate` : `$1 = €${data.usdToEur.toFixed(2)}, ECB rate`) : undefined}
                onClick={() => pickCurrency(c)}
              >
                {SYMBOL[c]} {c}
              </button>
            ))}
          </div>
          <ScopeSwitch value={scope} onChange={onScope} leftOut={scope === "everyday" && leftOut > 0 ? eur(leftOut) : undefined} />
          {data?.trackingSince && data.since && data.since < data.trackingSince && (
            <span className={s.note}>Visitors are counted since {dayLabel(data.trackingSince, { day: "numeric", month: "short" })}</span>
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
        {/* While another range loads, the last one stays, dimmed. */}
        {!current && shown && !notLoaded && <div className={s.loadingBar} role="status" aria-label={`Loading ${RANGE_LABEL[range]}`} />}
      </Performance>

      {data && (
        <div className={!current && shown ? s.stale : undefined}>
          <FunnelTable
            a={data}
            spend={current ? ownSpend : shownSpend}
            funnels={funnels}
            cur={cur}
            phrase={phrase}
            onFunnels={onFunnels}
            onFreePacks={onFreePacks}
            onBlackFriday={onBlackFriday}
            onLaunches={onLaunches}
          />
          <div className={s.pair}>
            <div className={s.card}>
              <div className={s.cardHead}>
                <h2 className={s.title}>{stepsTitle(data)}</h2>
              </div>
              <Steps a={data} />
            </div>
            {notes.length > 0 && <Insights list={notes} />}
          </div>
        </div>
      )}
      {funnels.length === 0 && (
        <div className="funnels funnels--empty">
          <NewFunnelTile prominent />
        </div>
      )}
    </main>
  );
}
