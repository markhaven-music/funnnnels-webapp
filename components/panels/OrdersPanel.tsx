"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { RangePicker, useRange } from "@/components/RangePicker";
import { previousName, rangePhrase, rangeSpan } from "@/lib/range";
import type { OrderRow } from "@/lib/sales";
import e from "./email.module.css";
import { OrderDrawer, money } from "./OrderDetail";

// Dashboard → Orders: every paid order (lib/sales.ts), newest first, with
// whether its receipt email went out. A row opens everything about that
// order (OrderDetail.tsx). One-click upsells sit inside the order they were
// added to (orders.parent): one row per buyer's purchase, with its total.

const DAY = 86_400_000;

function totals(orders: OrderRow[], from = 0, until = Infinity) {
  const o = orders.filter((x) => {
    const t = Date.parse(x.createdAt);
    return t >= from && t < until;
  });
  const sum = (c: string) => o.filter((x) => x.currency === c).reduce((n, x) => n + x.amountCents, 0);
  const mains = o.filter((x) => !x.offer);
  return {
    orders: mains.length,
    upsells: o.length - mains.length,
    eur: sum("eur"),
    usd: sum("usd"),
    bumps: mains.filter((x) => x.items.length > 1).length,
  };
}

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const COLS = { gridTemplateColumns: "110px minmax(0,1.6fr) minmax(0,1.3fr) 90px 70px 60px 110px" };

function receipt(o: OrderRow): { label: string; cls: string; title?: string } {
  if (o.emailSentAt) return { label: "sent", cls: e.chip_sent };
  if (o.emailError) return { label: "not sent", cls: e.chip_failed, title: o.emailError };
  if (!o.email) return { label: "no email", cls: "" };
  // The job gives up on receipts older than 3 days (lib/outbox.ts).
  if (Date.now() - Date.parse(o.createdAt) > 3 * DAY) return { label: "—", cls: "", title: "Before receipt emails existed" };
  return { label: "queued", cls: e.chip_scheduled };
}

type Group = OrderRow & { upsells: OrderRow[]; totalCents: number };

function group(orders: OrderRow[]): Group[] {
  const ids = new Set(orders.map((o) => o.id));
  const kids = new Map<string, OrderRow[]>();
  for (const o of orders) {
    if (!o.offer || !o.parent || !ids.has(o.parent)) continue;
    kids.set(o.parent, [...(kids.get(o.parent) ?? []), o]);
  }
  return orders
    .filter((o) => !(o.offer && o.parent && ids.has(o.parent)))
    .map((o) => {
      // Oldest first under the order; one in another currency keeps its own amount.
      const upsells = (kids.get(o.id) ?? []).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      const totalCents = upsells.filter((u) => u.currency === o.currency).reduce((n, u) => n + u.amountCents, o.amountCents);
      return { ...o, upsells, totalCents };
    });
}

export function OrdersPanel() {
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/orders", { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        setOrders((await r.json()).orders ?? []);
      })
      .catch((err) => setError(`Couldn't load the orders (${String(err)}).`))
      .finally(() => setLoading(false));
  }, []);

  // Orders keep their own range (all of them by default), not the home's.
  const [range, setRange] = useRange("all", "fv:orders-range");
  const span = useMemo(() => rangeSpan(range), [range]);
  const all = useMemo(() => totals(orders, span.from, span.until), [orders, span]);
  // The period before: as many days, right before (none for all time).
  const prev = useMemo(() => (span.from ? totals(orders, span.from - (span.until - span.from), span.from) : null), [orders, span]);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const inRange = group(orders).filter((o) => {
      const t = Date.parse(o.createdAt);
      return t >= span.from && t < span.until;
    });
    return needle ? inRange.filter((o) => [o.email, o.name, o.id, o.funnel, ...o.upsells.flatMap((u) => [u.id, u.offer])].some((v) => v?.toLowerCase().includes(needle))) : inRange;
  }, [orders, q, span]);

  const close = useCallback(() => setOpen(null), []);
  const step = useCallback(
    (dir: 1 | -1) =>
      setOpen((cur) => {
        const i = shown.findIndex((o) => o.id === cur);
        return shown[i + dir]?.id ?? cur;
      }),
    [shown],
  );

  const before = `previous ${previousName(range)}`;
  const stats = [
    { label: "ORDERS", value: String(all.orders), sub: prev ? `${prev.orders} the ${before}` : rangePhrase(range) },
    { label: "UPSELLS", value: String(all.upsells), sub: all.orders ? `${Math.round((all.upsells / all.orders) * 100)}% per order` : "—" },
    { label: "REVENUE · EUR", value: money(all.eur, "eur"), sub: prev ? `${money(prev.eur, "eur")} the ${before}` : rangePhrase(range) },
    { label: "REVENUE · USD", value: money(all.usd, "usd"), sub: prev ? `${money(prev.usd, "usd")} the ${before}` : rangePhrase(range) },
    { label: "ADD-ON TAKE RATE", value: all.orders ? `${Math.round((all.bumps / all.orders) * 100)}%` : "—", sub: `${all.bumps} of ${all.orders} orders` },
  ];

  return (
    <main className="main">
      <div className="page-head">
        <div>
          <h1 className="page-title">Orders</h1>
          <p className="page-sub">
            {loading ? "Loading…" : error || "Paid orders from Stripe and PayPal, recorded from the webhook, the PayPal return and the thank-you pages."}
          </p>
        </div>
      </div>

      <div className={e.stats}>
        {stats.map((s) => (
          <div key={s.label} className={e.stat}>
            <div className={e.statLabel}>{s.label}</div>
            <div className={e.statValue}>{s.value}</div>
            <div className={e.statSub}>{s.sub}</div>
          </div>
        ))}
      </div>

      <div className={e.toolbar}>
        <RangePicker value={range} onChange={setRange} />
        <input className={e.input} style={{ width: 280 }} placeholder="Search email, name, order id…" value={q} onChange={(ev) => setQ(ev.target.value)} />
        <span className={e.mono}>{shown.length} order{shown.length === 1 ? "" : "s"}</span>
      </div>

      {!loading && orders.length > 0 && shown.length === 0 && !q.trim() ? (
        <div className={e.empty}>
          <div>No orders {rangePhrase(range)}.</div>
        </div>
      ) : !loading && orders.length === 0 ? (
        <div className={e.empty}>
          <img className={e.emptyArt} src="/funnels/dashboard/orders.webp" width={112} height={112} alt="" />
          <div>No orders recorded yet.</div>
        </div>
      ) : (
        <div className={e.table}>
          <div className={e.head} style={COLS}>
            <span>WHEN</span>
            <span>BUYER</span>
            <span>PRODUCT</span>
            <span>AMOUNT</span>
            <span>PAID BY</span>
            <span>LANG</span>
            <span>RECEIPT</span>
          </div>
          {shown.slice(0, 500).map((o) => {
            // The receipt that went wrong, if any of them did.
            const r = [o, ...o.upsells].map(receipt).find((x) => x.label === "not sent") ?? receipt(o);
            return (
              <button key={o.id} type="button" className={e.rowButton} style={{ ...COLS, ...(open === o.id ? { background: "var(--bg-2)" } : null) }} onClick={() => setOpen(o.id)}>
                <span className={e.mono}>{when(o.createdAt)}</span>
                <span className={e.cell} title={o.id}>
                  <span className={e.strong}>{o.email ?? "—"}</span>
                  {o.name ? <span className={e.dim}> · {o.name}</span> : null}
                </span>
                <span style={{ minWidth: 0 }}>
                  <span className={e.cell} style={{ display: "block" }}>
                    {o.offer ? <span className={e.dim}>↳ upsell {o.offer}</span> : o.funnel}
                    {!o.offer && o.items.length > 1 ? <span className={e.dim}> + {o.items.length - 1} add-on{o.items.length > 2 ? "s" : ""}</span> : null}
                  </span>
                  {o.upsells.map((u) => (
                    <span key={u.id} className={`${e.cell} ${e.dim}`} style={{ display: "block", marginTop: 3 }}>
                      ↳ upsell {u.offer} · {money(u.amountCents, u.currency)}
                    </span>
                  ))}
                </span>
                <span className={e.strong}>{money(o.totalCents, o.currency)}</span>
                <span className={e.dim}>{o.provider === "paypal" ? "PayPal" : o.provider === "gift" ? "Gift card" : "Card"}</span>
                <span className={e.mono}>{o.lang}</span>
                <span className={`${e.chip} ${r.cls}`} title={r.title}>
                  {r.label}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {open ? <OrderDrawer id={open} onClose={close} onOpen={setOpen} onStep={step} /> : null}
    </main>
  );
}
