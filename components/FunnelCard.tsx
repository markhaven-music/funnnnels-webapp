import Link from "next/link";
import { FunnelThumb } from "@/components/FunnelThumb";
import type { StoredFunnel } from "@/lib/blocks";

// One funnel in Funnels: its first page, what it made, then the few numbers that explain it. What the numbers cover
// (the last 28 days) is said once above the cards.

export function FunnelCard({ f }: { f: StoredFunnel }) {
  const n = f.stats;
  const cells = n && [
    ["Revenue", n.revenue],
    ...(f.ads ? [["Ads", f.ads.spend]] : []),
    ["Orders", n.orders],
    ["AOV", n.aov],
    ["Visitors", n.visitors],
    ["Conversion", n.cvr],
  ];
  const body = (
    <>
      <div className="thumb">
        {f.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="funnel-thumb-img" src={f.image} alt="" loading="lazy" />
        ) : (
          <FunnelThumb palette={f.palette} />
        )}
      </div>
      <div className="body">
        <div className="row1">
          <div className="name">{f.name}</div>
          {f.status !== "live" && <span className={`status ${f.status}`}>{f.status}</span>}
        </div>
        {n && cells ? (
          <>
            <div className="funnel-lead">
              <div>
                <b className={f.ads ? `profit-${f.ads.profitTone}` : undefined}>{f.ads ? f.ads.profit : n.revenue}</b>
                <span>{f.ads ? "profit" : "revenue"}</span>
              </div>
              {f.ads && f.ads.roas !== "—" && (
                <p>
                  <span title="Revenue after fees ÷ ad spend">ROAS {f.ads.roas}</span>
                  <span title="Ad spend ÷ landing visitors">{f.ads.cpc} a visitor</span>
                </p>
              )}
            </div>
            <dl className={`funnel-cells ${f.ads ? "" : "funnel-cells--four"}`}>
              {cells.slice(f.ads ? 0 : 1).map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : (
          <p className="funnel-none">{f.views !== "—" ? `${f.views} visits, ${f.cvr} buy` : "Open it for its pages and numbers"}</p>
        )}
      </div>
    </>
  );
  // The funnel's map: its pages, their live links and numbers (app/funnels/[id]).
  return (
    <Link href={`/funnels/${f.id}`} className="funnel">
      {body}
    </Link>
  );
}
