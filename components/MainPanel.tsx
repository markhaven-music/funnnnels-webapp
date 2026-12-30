"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { I } from "@/components/icons";
import { FunnelCard } from "@/components/FunnelCard";
import { FunnelSection, isApart, isBlackFriday, isLaunch, isLeadMagnet, LeadMagnets } from "@/components/LeadMagnets";
import { NewFunnelTile } from "@/components/NewFunnelTile";
import { ScopeSwitch } from "@/components/ScopeSwitch";
import type { FunnelStatus, StoredFunnel } from "@/lib/blocks";
import type { FunnelSpend } from "@/lib/funnelSpend";
import type { Scope } from "@/lib/launchApart";
import s from "./home.module.css";

type TabKey = "all" | FunnelStatus;
const TABS: TabKey[] = ["all", "live", "test", "draft"];

type Props = {
  funnels: StoredFunnel[];
  spend?: FunnelSpend | null;
  /** The cards still show the other side of the switch. */
  stale?: boolean;
  /** With or without the launches and Black Friday (lib/launchApart.ts). */
  scope: Scope;
  onScope: (x: Scope) => void;
};

const eur = (n: number) =>
  new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n);

// The whole Meta bill over the cards' ad days, and the part no card carries:
// free packs (their own card under Lead magnets) and ads nobody visited from.
function SpendLine({ spend }: { spend: FunnelSpend }) {
  if (!spend.connected) return <p className="funnels-spend-note">Ad spend isn&apos;t loading: {spend.reason}</p>;
  const onFunnels = Object.values(spend.byFunnel).reduce((s, f) => s + f.spend, 0);
  const total = onFunnels + spend.leadMagnets + spend.unplaced;
  if (total === 0) return <span />;
  const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <p className="funnels-spend-note">
      Meta ads since {day(spend.since)}: <b>{eur(total)}</b>
      {total - onFunnels >= 1 && <>, {eur(onFunnels)} on these funnels</>}
      {spend.leadMagnets >= 1 && <>, {eur(spend.leadMagnets)} on the free packs</>}
      {spend.unplaced >= 1 && <>, {eur(spend.unplaced)} on ads with no recorded visit</>}
    </p>
  );
}

export function MainPanel({ funnels: all, spend, stale, scope, onScope }: Props) {
  const [tab, setTab] = useState<TabKey>("all");
  // The lead magnets (free packs) have their own section under the funnels that sell.
  const funnels = useMemo(() => all.filter((f) => !isApart(f)), [all]);
  const magnets = useMemo(() => all.filter(isLeadMagnet), [all]);
  // The Black Friday copies at 9.99 (lib/blackFriday.ts) too.
  const blackFriday = useMemo(() => all.filter(isBlackFriday), [all]);
  // The one that earns the most first.
  const filtered = useMemo(
    () => (tab === "all" ? funnels : funnels.filter((f) => f.status === tab)).toSorted((x, y) => (y.profitValue ?? 0) - (x.profitValue ?? 0)),
    [tab, funnels],
  );
  const shownMagnets = tab === "all" ? magnets : magnets.filter((f) => f.status === tab);

  const counts = useMemo(() => {
    const c = { live: 0, draft: 0, test: 0 };
    for (const f of funnels) c[f.status] += 1;
    return c;
  }, [funnels]);

  const empty = funnels.length === 0;

  return (
    <main className="main">
      <div className="page-head">
        <div>
          <h1 className="page-title">
            {empty ? "Welcome to funnnnels." : "Your funnels"}
          </h1>
          <p className="page-sub">
            {empty ? (
              <>Build your first funnel by describing it in plain English.</>
            ) : (
              <>
                <span className="mono">
                  {funnels.length} funnel{funnels.length === 1 ? "" : "s"}
                </span>
                {", the numbers are the last 28 days"}
                {counts.draft > 0 && (
                  <>
                    {" · "}
                    <span className="mono">{counts.draft} draft</span>
                  </>
                )}
                {counts.test > 0 && (
                  <>
                    {" · "}
                    <span className="mono" style={{ color: "var(--amber)" }}>
                      {counts.test} in test
                    </span>
                  </>
                )}
              </>
            )}
          </p>
        </div>
        <div className="cta-group">
          <Link href="/funnels/new" className="btn primary">
            <I.sparkles size={14} /> New with AI
          </Link>
        </div>
      </div>

      {!empty && (
        <div className="section-head">
          {spend ? <SpendLine spend={spend} /> : <span />}
          <div className={s.headTools}>
            <ScopeSwitch value={scope} onChange={onScope} />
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
          </div>
        </div>
      )}

      <div className={`${empty ? "funnels funnels--empty" : "funnels"} ${stale ? s.stale : ""}`}>
        {filtered.map((f) => (
          <FunnelCard key={f.id} f={f} />
        ))}
        <NewFunnelTile prominent={empty} />
      </div>
      <FunnelSection title="Launches · not in the totals" funnels={all.filter((f) => isLaunch(f) && (tab === "all" || f.status === tab))} />
      <FunnelSection title="Black Friday" funnels={tab === "all" ? blackFriday : blackFriday.filter((f) => f.status === tab)} />
      <LeadMagnets funnels={shownMagnets} />
    </main>
  );
}
