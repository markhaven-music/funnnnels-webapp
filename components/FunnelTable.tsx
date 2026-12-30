"use client";

import Link from "next/link";
import { dayLabel, fromEur, money, moneyExact, type Currency } from "@/components/HomeCharts";
import { FunnelThumb } from "@/components/FunnelThumb";
import { I } from "@/components/icons";
import type { Analytics } from "@/lib/analytics";
import type { StoredFunnel } from "@/lib/blocks";
import type { FunnelAds, FunnelSpend } from "@/lib/funnelSpend";
import { APART } from "@/lib/launchApart";
import s from "./funnelTable.module.css";

// Dashboard home: which funnel makes the money. One row per funnel, the most profitable first, over the range picked
// at the top of the page, so the rows and the sentence up there are about the same days (the cards in Funnels count
// the last 28 days). Under the funnels: the ads that belong to none of them, what the switch leaves out, and in one
// line the funnels that neither sold nor had ads.
//
// Profit is the revenue less the payment fees and the ads; ROAS is that revenue after fees over the ads, like the
// chart's. While Meta hasn't answered there is no profit yet, never a number that changes a second later; when it can't,
// the column is the revenue after fees and says so.

type Props = {
  a: Analytics;
  /** null while it loads. */
  spend: FunnelSpend | null;
  /** The funnels of the dashboard, for the pictures and the links. */
  funnels: StoredFunnel[];
  cur: Currency;
  /** "this month", "in the last 28 days". */
  phrase: string;
  onFunnels: () => void;
  onFreePacks: () => void;
  onBlackFriday: () => void;
  onLaunches: () => void;
};

type Row = FunnelAds & { slug: string; name: string; card?: StoredFunnel; profit: number | null; cvr: number | null };

const n0 = (n: number) => n.toLocaleString("en-US");

export function FunnelTable({ a, spend, funnels, cur, phrase, onFunnels, onFreePacks, onBlackFriday, onLaunches }: Props) {
  const c = (v: number) => money(fromEur(v, cur, a.usdToEur), cur);
  const cx = (v: number) => moneyExact(fromEur(v, cur, a.usdToEur), cur);
  const ads = spend?.connected ? spend : null;
  // Meta bills in the account's currency; the revenue is in euros already.
  const k = ads?.currency === "USD" ? a.usdToEur : 1;
  const row = (slug: string, name: string, total: Analytics["funnels"][number]["total"], ad: FunnelAds | undefined): Row => {
    const card = funnels.find((f) => f.id === slug);
    const v = ad ? { ...ad, spend: ad.spend * k } : { spend: 0, visitors: total.visitors, revenue: total.revenue, net: total.net, orders: total.orders };
    // Orders from before the visitors were counted would make the conversion too good.
    return { ...v, slug, name: card?.name ?? name, card, profit: ad ? v.net - v.spend : null, cvr: total.visitors ? total.ratedOrders / total.visitors : null };
  };
  const all = a.funnels.map((f) => row(f.slug, f.name, f.total, ads?.byFunnel[f.slug]));
  const rows = all.filter((r) => r.orders > 0 || r.spend > 0).sort((x, y) => (y.profit ?? y.net) - (x.profit ?? x.net) || y.visitors - x.visitors);
  const idle = all.filter((r) => !rows.includes(r) && r.visitors > 0).sort((x, y) => y.visitors - x.visitors);
  // The ads moved here from ClickFunnels on that day: before it there is no spend to take off.
  const late = ads && a.since !== ads.since && ads.since <= ads.until && rows.length ? dayLabel(ads.since, { day: "numeric", month: "long" }) : "";
  const max = Math.max(...rows.map((r) => Math.abs(r.profit ?? r.net)), 1);
  const best = rows[0];
  const bestMakes = best && (best.profit ?? best.net) > 0;
  const launch = a.apart && a.apart.total.orders > 0 ? row(APART.slug, APART.name, a.apart.total, ads?.apart) : null;
  const bf = a.blackFriday && a.blackFriday.orders > 0 ? a.blackFriday : null;
  const free = ads ? ads.leadMagnets * k : 0;
  const lost = ads ? ads.unplaced * k : 0;

  const numbers = (r: Row) => (
    <>
      <td className={s.profit}>
        {spend ? <Money value={r.profit ?? r.net} max={max} text={c(r.profit ?? r.net)} /> : "…"}
      </td>
      <td className={r.spend && r.net / r.spend < 1 ? s.bad : undefined}>{r.spend ? `${(r.net / r.spend).toFixed(2)}×` : spend ? "—" : "…"}</td>
      <td>{r.revenue ? c(r.revenue) : "—"}</td>
      <td>{r.spend ? c(r.spend) : spend ? "—" : "…"}</td>
      <td>{r.orders || "—"}</td>
      <td>{r.orders ? cx(r.revenue / r.orders) : "—"}</td>
      <td>{n0(r.visitors)}</td>
      <td>{r.cvr === null ? "—" : `${(r.cvr * 100).toFixed(1)}%`}</td>
    </>
  );
  const small = (r: Row) =>
    [`${n0(r.orders)} order${r.orders === 1 ? "" : "s"}`, `${n0(r.visitors)} visitors`, r.spend ? `${c(r.spend)} of ads, ${(r.net / r.spend).toFixed(2)}×` : ""].filter(Boolean).join(" · ");

  return (
    <section className={s.card}>
      <div className={s.head}>
        <div>
          <h2 className={s.title}>{!rows.length ? `No sales ${phrase}` : !spend ? "Which funnel earns the most" : bestMakes ? `${best.name} earns the most` : `No funnel made money ${phrase}`}</h2>
          <p className={s.sub}>
            {ads ? `Profit is what's left after fees and ads${late ? `, counted since ${late}` : ""}` : spend ? `Ad spend isn't loading, so this is before the ads: ${spend.connected ? "" : spend.reason}` : "Asking Meta what the ads cost…"}
          </p>
        </div>
        <button type="button" className={s.more} onClick={onFunnels}>
          All funnels and free packs
        </button>
      </div>

      {rows.length > 0 && (
        <table className={s.table}>
          <thead>
            <tr>
              <th>Funnel</th>
              <th>{ads || !spend ? "Profit" : "After fees"}</th>
              <th title="Revenue after fees ÷ ad spend">ROAS</th>
              <th>Revenue</th>
              <th>Ads</th>
              <th>Orders</th>
              <th title="Average order: revenue ÷ orders, upsells included">AOV</th>
              <th>Visitors</th>
              <th title="Orders ÷ visitors">Conversion</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.slug}>
                <td>
                  <Name r={r} small={small(r)} />
                </td>
                {numbers(r)}
              </tr>
            ))}
            {free >= 1 && (
              <tr className={s.quiet}>
                <td>
                  <button type="button" className={s.link} onClick={onFreePacks}>
                    Ads for the free packs
                  </button>
                </td>
                <td className={s.profit}>
                  <Money value={-free} max={max} text={c(-free)} />
                </td>
                <td colSpan={7} />
              </tr>
            )}
            {lost >= 1 && (
              <tr className={s.quiet}>
                <td title="No visit was recorded from these ads, so no funnel can be named.">Ads with no recorded visit</td>
                <td className={s.profit}>
                  <Money value={-lost} max={max} text={c(-lost)} />
                </td>
                <td colSpan={7} />
              </tr>
            )}
          </tbody>
          {(launch || bf) && (
            <tbody className={s.out}>
              <tr>
                <th colSpan={9}>Left out of every number above</th>
              </tr>
              {launch && (
                <tr>
                  <td>
                    <Name r={launch} small={small(launch)} onClick={onLaunches} />
                  </td>
                  {numbers(launch)}
                </tr>
              )}
              {bf && (
                <tr>
                  <td>
                    <button type="button" className={s.link} onClick={onBlackFriday}>
                      Black Friday
                    </button>
                    <span className={s.small}>
                      {bf.orders} order{bf.orders === 1 ? "" : "s"} · {c(bf.revenue)}
                    </span>
                  </td>
                  <td className={s.profit}>—</td>
                  <td>—</td>
                  <td>{c(bf.revenue)}</td>
                  <td>—</td>
                  <td>{bf.orders}</td>
                  <td>{cx(bf.revenue / bf.orders)}</td>
                  <td>—</td>
                  <td>—</td>
                </tr>
              )}
            </tbody>
          )}
        </table>
      )}
      {idle.length > 0 && (
        <p className={s.idle}>
          Visitors but no sale:{" "}
          {idle.map((r, i) => (
            <span key={r.slug}>
              {i > 0 && ", "}
              {r.card ? <Link href={`/funnels/${r.slug}`}>{r.name}</Link> : r.name} ({n0(r.visitors)})
            </span>
          ))}
        </p>
      )}
    </section>
  );
}

function Name({ r, small, onClick }: { r: Row; small: string; onClick?: () => void }) {
  const inner = (
    <>
      <span className={s.thumb}>
        {r.card?.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={r.card.image} alt="" loading="lazy" />
        ) : r.card ? (
          <FunnelThumb palette={r.card.palette} />
        ) : (
          <I.bag size={18} />
        )}
      </span>
      <span className={s.nameText}>
        {r.name}
        <span className={s.small}>{small}</span>
      </span>
    </>
  );
  if (onClick)
    return (
      <button type="button" className={`${s.name} ${s.nameKey}`} onClick={onClick}>
        {inner}
      </button>
    );
  return r.card ? (
    <Link href={`/funnels/${r.slug}`} className={`${s.name} ${s.nameKey}`}>
      {inner}
    </Link>
  ) : (
    <span className={s.name}>{inner}</span>
  );
}

/** A sum with its bar: green what was made, red what was lost. */
function Money({ value, max, text }: { value: number; max: number; text: string }) {
  const tone = value > 0.5 ? s.good : value < -0.5 ? s.bad : "";
  return (
    <span className={s.money}>
      <b className={tone}>{text}</b>
      <span className={s.track} aria-hidden>
        <i className={tone} style={{ width: tone ? `max(2px, ${Math.min(100, (Math.abs(value) / max) * 100)}%)` : 0 }} />
      </span>
    </span>
  );
}
