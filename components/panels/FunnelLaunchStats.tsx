"use client";

import type { FunnelLaunchStats, LaunchEmailStat } from "@/lib/funnelLaunches";
import type { FunnelLaunchDef } from "@/lib/funnelLaunchDefs";
import { TIME_ZONE } from "@/lib/tz";
import c from "./launches.module.css";

// Dashboard → Launches → a code funnel's launch (lib/funnelLaunches.ts), in the
// order of docs/design.md rule 6: did it make money (and what is happening
// now), how that number is made, where people stopped, then the emails and the
// orders ("xkè la tab launches non è piu chiara", 2026-12-24).

export type LaunchLoad = { data: FunnelLaunchStats | null; error: string | null };
type Tone = "good" | "warn" | "bad" | "idle";

const HOUR = 3600_000;
const eur = (n: number) => {
  const v = Math.abs(n);
  return `${n < 0 ? "−" : ""}€${v >= 100 ? Math.round(v).toLocaleString("en-US") : v.toFixed(2).replace(/\.00$/, "")}`;
};
const pct = (part: number, of: number) => (!of ? "—" : !part ? "0%" : `${((part / of) * 100).toFixed(part / of >= 0.1 ? 0 : 1)}%`);
const count = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
const SIGN: Record<string, string> = { eur: "€", usd: "$", gbp: "£", chf: "CHF " };

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: TIME_ZONE, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { timeZone: TIME_ZONE, day: "numeric", month: "short" });
const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

/** 80 hours → "3 days", 20 hours → "20 hours". */
function span(ms: number) {
  const h = Math.max(1, Math.floor(ms / HOUR));
  return h >= 48 ? `${Math.floor(h / 24)} days` : count(h, "hour");
}

const phaseOf = (def: FunnelLaunchDef, now: number) => (now < Date.parse(def.start) ? "upcoming" : now < Date.parse(def.ends) ? "live" : "ended");

function PhaseBadge({ def }: { def: FunnelLaunchDef }) {
  const now = Date.now();
  const phase = phaseOf(def, now);
  if (phase === "live") return <span className={`${c.badge} ${c.b_good}`}>Live · {span(Date.parse(def.ends) - now)} left</span>;
  if (phase === "upcoming") return <span className={`${c.badge} ${c.b_warn}`}>Opens in {span(Date.parse(def.start) - now)}</span>;
  return <span className={`${c.badge} ${c.b_idle}`}>Ended {day(def.ends)}</span>;
}

/** Is it making money, and is it still selling? */
function verdict(d: FunnelLaunchStats, now: number): { tone: Tone; badge: string } {
  if (d.phase === "upcoming") return { tone: "idle", badge: "Not open yet" };
  if (d.orders === 0) return d.phase === "live" ? { tone: "warn", badge: "No sale yet" } : { tone: "bad", badge: "No sales" };
  if (d.profit <= 0) return { tone: "bad", badge: d.phase === "live" ? "Losing money" : "Lost money" };
  if (d.phase === "ended") return { tone: "good", badge: "Made money" };
  const quiet = now - Date.parse(d.lastSaleAt ?? d.def.start);
  return quiet >= 48 * HOUR ? { tone: "warn", badge: `No sale for ${span(quiet)}` } : { tone: "good", badge: "Selling" };
}

/** What to call d.profit: without Meta's answer the ads aren't in it. */
const made = (d: FunnelLaunchStats) => (d.ads === null ? "before ads" : "profit");

/** What a launch made, as a card to pick it from. */
export function LaunchCard({ def, load, on, onPick }: { def: FunnelLaunchDef; load?: LaunchLoad; on: boolean; onPick: () => void }) {
  const d = load?.data;
  return (
    <button type="button" className={`${c.pick} ${on ? c.pickOn : ""}`} aria-pressed={on} onClick={onPick}>
      <span className={c.pickHead}>
        <span className={c.pickName}>{def.name}</span>
        <PhaseBadge def={def} />
      </span>
      <span className={c.pickMoney}>{d ? eur(d.profit) : load?.error ? "—" : "…"}</span>
      <span className={c.pickSub}>
        {d ? `${made(d)} · ${count(d.orders, "sale")} · ${count(d.steps[0]?.people ?? 0, "visitor")}` : load?.error ? "couldn't read it" : "reading"}
      </span>
      <span className={c.pickSub}>
        {day(def.start)} to {day(def.ends)} · {def.priceNote}
      </span>
    </button>
  );
}

export function FunnelLaunchDetail({ load, other }: { load?: LaunchLoad; other: FunnelLaunchStats | null }) {
  const d = load?.data;
  if (!d) return load?.error ? <p className={c.error}>{load.error}</p> : <p className="page-sub">Reading the launch…</p>;

  const now = Date.now();
  const v = verdict(d, now);
  const { def } = d;

  // The step where the smallest share goes on.
  const rates = d.steps.slice(1).map((s, i) => ({ i: i + 1, rate: d.steps[i].people ? s.people / d.steps[i].people : null }));
  const weakest = rates.filter((r) => r.rate !== null).sort((a, b) => a.rate! - b.rate!)[0]?.i ?? null;
  const top = Math.max(1, ...d.steps.map((s) => s.people));
  const otherRate = (i: number) => (other && other.steps[i - 1]?.people ? pct(other.steps[i].people, other.steps[i - 1].people) : null);
  const maxDay = Math.max(1, ...d.days.map((x) => x.revenue));
  const before = d.emails.filter((e) => e.when === "before");
  const own = d.emails.filter((e) => e.when === "launch");
  const after = d.emails.filter((e) => e.when === "after");
  const visitors = d.steps[0]?.people ?? 0;

  return (
    <>
      {load.error && <p className={c.error}>These numbers may be old, the last read failed: {load.error}</p>}

      <section className={`${c.verdict} ${c[`v_${v.tone}`]}`}>
        <span className={`${c.badge} ${c[`b_${v.tone}`]}`}>{v.badge}</span>
        <h2 className={c.verdictLine}>
          {d.phase === "upcoming" ? `${def.name} opens ${when(def.start)}` : `${eur(d.profit)} ${made(d)} from ${count(d.orders, "sale")}`}
        </h2>
        <p className={c.verdictSub}>
          {d.lastSaleAt && `Last sale ${when(d.lastSaleAt)}. `}
          {d.phase === "live" && `The sale closes ${when(def.ends)}. `}
          {d.phase === "ended" && `It ran from ${when(def.start)} to ${when(def.ends)}. `}
          {d.nextEmail && `Next email ${when(d.nextEmail.at)}: “${d.nextEmail.subject}”.`}
          {d.phase === "live" && !d.nextEmail && "No email is scheduled before it closes."}
          {d.later.orders > 0 && ` After it closed the funnel sold ${count(d.later.orders, "more copy", "more copies")}, ${eur(d.later.revenue)}.`}
        </p>
        <div className={c.sum}>
          <Part label="Revenue" value={eur(d.revenue)} note={d.orders ? `${eur(d.revenue / Math.max(1, d.buyers))} per buyer` : "no orders"} />
          <Part
            sign="−"
            label="Card and PayPal fees"
            value={eur(d.fees)}
            note={d.feesUnknown ? `${count(d.feesUnknown, "sale")} with the fee not known` : d.revenue ? `${pct(d.fees, d.revenue)} of revenue` : ""}
          />
          <Part sign="−" label="Meta ads" value={d.ads === null ? "?" : eur(d.ads)} note={d.ads === null ? (d.adsError ?? "Meta didn't answer") : def.adCampaign ? "to fill the list" : "no ads of its own"} />
          <Part sign="=" label={d.ads === null ? "Before ads" : "Profit"} value={eur(d.profit)} note="before tax" tone={d.orders === 0 ? undefined : d.profit > 0 ? "good" : "bad"} />
        </div>
      </section>

      <div className={c.two}>
        <section className={c.panel}>
          <h3 className={c.h2big}>
            {weakest !== null && visitors > 0
              ? `The weak point: ${d.steps[weakest - 1].people - d.steps[weakest].people} of ${d.steps[weakest - 1].people} ${STOPPED[d.steps[weakest].page] ?? "went no further"}`
              : "Where people stop"}
          </h3>
          <div className={c.steps}>
            {d.steps.map((s, i) => (
              <div key={s.page} className={`${c.step} ${i === weakest ? c.stepWeak : ""}`}>
                <span className={c.stepHead}>
                  <span>{s.label}</span>
                  <b>{s.people.toLocaleString("en-US")}</b>
                </span>
                <span className={c.stepTrack}>
                  <span className={c.stepFill} style={{ width: `${(s.people / top) * 100}%` }} />
                </span>
                {i > 0 && (
                  <span className={c.stepNote}>
                    {pct(s.people, d.steps[i - 1].people)} of the step before
                    {otherRate(i) && other ? ` (${other.def.name}: ${otherRate(i)})` : ""}
                  </span>
                )}
              </div>
            ))}
          </div>
          {d.sources && d.sources.length > 0 && (
            <p className={c.note}>
              They came from{" "}
              {d.sources
                .slice(0, 4)
                .map((s) => `${s.source.toLowerCase() === "email" ? "email" : s.source} (${s.visitors})`)
                .join(", ")}
              .
            </p>
          )}
        </section>

        <section className={c.panel}>
          <h3 className={c.h2big}>{d.phase === "upcoming" ? "Sales per day" : `Sales per day: ${count(d.days.filter((x) => x.orders > 0).length, "day")} of ${d.days.length} sold`}</h3>
          {d.days.length === 0 ? (
            <p className={c.sub}>The sale hasn&rsquo;t opened.</p>
          ) : (
            <div className={c.columns} style={{ gridTemplateColumns: `repeat(${d.days.length}, minmax(0, 1fr))` }}>
              {d.days.map((x) => (
                <div key={x.day} className={c.column} title={`${dayLabel(x.day)}: ${count(x.orders, "sale")}, ${eur(x.revenue)}`}>
                  <span className={c.columnValue}>{x.revenue ? eur(x.revenue) : "0"}</span>
                  <span className={c.columnTrack}>
                    <span className={c.columnFill} style={{ height: `${(x.revenue / maxDay) * 100}%` }} />
                  </span>
                  <span className={c.columnLabel}>
                    {dayLabel(x.day).split(" ")[0].replace(",", "")}
                    <br />
                    {Number(x.day.slice(8))}
                  </span>
                </div>
              ))}
            </div>
          )}
          <p className={c.note}>Revenue, upsells included. Polish days.</p>
        </section>
      </div>

      <div className={c.stats}>
        <Stat label="Visitors who bought" value={pct(d.buyers, visitors)} sub={other && other.steps[0]?.people ? `${other.def.name}: ${pct(other.buyers, other.steps[0].people)}` : `${d.buyers} of ${visitors}`} />
        {d.list && <Stat label="Early-access list" value={d.list.people} sub={`${d.list.bought} of them bought`} />}
        {d.copies !== null && def.cap && <Stat label="Copies at the launch price" value={`${d.copies} of ${def.cap.copies}`} sub="add-ons in other funnels included" />}
        {d.sells.upsells && <Stat label="Upsells taken" value={d.upsells} sub={d.orders ? `after ${count(d.orders, "order")}` : undefined} />}
        {d.sells.addOns && <Stat label="Orders with an add-on" value={d.addOns} sub={d.orders ? `${pct(d.addOns, d.orders)} of orders` : undefined} />}
        <Stat label="Emails while it sold" value={d.emailTotals.out} sub={`${pct(d.emailTotals.clickers, d.emailTotals.sent)} of ${d.emailTotals.sent.toLocaleString("en-US")} clicked`} />
      </div>

      <section className={c.panel}>
        <h3 className={c.h2big}>Which emails sold</h3>
        <p className={c.sub}>A sale counts for the last email the buyer clicked, from the same address, in the 5 days before paying.</p>
        {own.length ? <Emails list={own} /> : <p className={c.sub}>No emails yet.</p>}
        {before.length > 0 && (
          <details className={c.more}>
            <summary>Before the opening: {count(before.length, "email")}</summary>
            <Emails list={before} />
          </details>
        )}
        {after.length > 0 && (
          <details className={c.more}>
            <summary>After the launch: {count(after.length, "newsletter")} with a link to it</summary>
            <Emails list={after} />
          </details>
        )}
      </section>

      <section className={c.panel}>
        <h3 className={c.h2big}>Every sale</h3>
        {d.sales.length === 0 ? (
          <p className={c.sub}>None yet.</p>
        ) : (
          <div className={c.table} style={{ marginTop: 12 }}>
            {d.sales.map((o) => (
              <div key={o.id} className={`${c.tr} ${c.trOrder}`}>
                <span className={c.mono}>{when(o.at)}</span>
                <span className={c.subject}>
                  {o.what}
                  <span className={c.mono}>
                    {" "}
                    · {o.provider === "paypal" ? "PayPal" : "card"}
                    {o.country ? ` · ${o.country}` : ""} · {o.credit ?? "no email click found"}
                  </span>
                </span>
                <span className={`${c.num} ${c.amount}`}>
                  {SIGN[o.currency] ?? ""}
                  {o.amount}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

/** "14 of 16 …", for the step they didn't reach. */
const STOPPED: Record<string, string> = {
  order: "saw the page and never opened the order page",
  checkout: "opened the order page and never reached the payment",
  paid: "reached the payment and didn't pay",
};

function Emails({ list }: { list: LaunchEmailStat[] }) {
  return (
    <div className={c.table} style={{ marginTop: 12 }}>
      <div className={`${c.tr} ${c.th}`}>
        <span>When</span>
        <span>Subject</span>
        <span className={c.num}>Sent to</span>
        <span className={c.num}>Clicked</span>
        <span className={c.num}>Sales</span>
      </div>
      {list.map((e) => {
        const went = e.state === "out" || e.state === "stopped";
        return (
          <div key={e.id} className={`${c.tr} ${c.trEmail} ${went ? "" : c.trLater}`}>
            <span className={c.mono}>{e.at ? when(e.at) : "—"}</span>
            <span className={c.subject}>
              {e.subject}
              {e.state === "stopped" && <span className={c.mono}> · stopped halfway</span>}
              {e.state === "draft" && <span className={c.mono}> · draft, won&rsquo;t go out</span>}
            </span>
            <span data-label="Sent to" className={`${c.num} ${c.mono}`}>{went ? e.sent.toLocaleString("en-US") : e.state === "scheduled" ? "scheduled" : ""}</span>
            <span data-label="Clicked" className={`${c.num} ${c.mono}`}>{went ? `${e.clickers} · ${pct(e.clickers, e.sent)}` : ""}</span>
            <span data-label="Sales" className={`${c.num} ${e.orders ? c.sold : c.mono}`}>{went ? (e.orders ? `${e.orders} · ${eur(e.revenue)}` : "0") : ""}</span>
          </div>
        );
      })}
    </div>
  );
}

function Part({ sign, label, value, note, tone }: { sign?: string; label: string; value: string; note?: string; tone?: "good" | "bad" }) {
  return (
    <div className={c.part}>
      <span className={c.partLabel}>
        {sign && <span className={c.partSign}>{sign}</span>} {label}
      </span>
      <span className={`${c.partValue} ${tone ? c[`t_${tone}`] : ""}`}>{value}</span>
      {note && <span className={c.partNote}>{note}</span>}
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className={c.stat}>
      <div className={c.partLabel}>{label}</div>
      <div className={c.statValue}>{value}</div>
      {sub && <div className={c.statSub}>{sub}</div>}
    </div>
  );
}
