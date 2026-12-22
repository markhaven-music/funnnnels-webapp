"use client";

import { useEffect, useMemo, useState } from "react";
import { Brand } from "@/components/Brand";
import { DashboardHome } from "@/components/DashboardHome";
import { MainPanel } from "@/components/MainPanel";
import { Sidebar } from "@/components/Sidebar";
import { TopBar } from "@/components/TopBar";
import { ABTestsPanel } from "@/components/panels/ABTestsPanel";
import { AnalyticsPanel } from "@/components/panels/AnalyticsPanel";
import { AutomationsPanel } from "@/components/panels/AutomationsPanel";
import { BlackFridayPanel } from "@/components/panels/BlackFridayPanel";
import { BlogPanel } from "@/components/panels/BlogPanel";
import { ClickFunnelsPanel } from "@/components/panels/ClickFunnelsPanel";
import { BroadcastsPanel } from "@/components/panels/BroadcastsPanel";
import { BrandKitPanel } from "@/components/panels/BrandKitPanel";
import { ContactsPanel } from "@/components/panels/ContactsPanel";
import { DomainsPanel } from "@/components/panels/DomainsPanel";
import { EmailInsightsPanel } from "@/components/panels/EmailInsightsPanel";
import { FreePacksPanel } from "@/components/panels/FreePacksPanel";
import { isApart } from "@/components/LeadMagnets";
import { IntegrationsPanel } from "@/components/panels/IntegrationsPanel";
import { LandingPagesPanel } from "@/components/panels/LandingPagesPanel";
import { LaunchesPanel } from "@/components/panels/LaunchesPanel";
import { LivePanel } from "@/components/panels/LivePanel";
import { LtvPanel } from "@/components/panels/LtvPanel";
import { OrdersPanel } from "@/components/panels/OrdersPanel";
import { ProductsPanel } from "@/components/panels/ProductsPanel";
import { SettingsPanel } from "@/components/panels/SettingsPanel";
import { ShopPanel } from "@/components/panels/ShopPanel";
import { SupportPanel } from "@/components/panels/SupportPanel";
import { NAV } from "@/lib/data";
import type { Analytics, Metrics } from "@/lib/analytics";
import type { StoredFunnel } from "@/lib/blocks";
import { withStats } from "@/lib/codeFunnels";
import type { FunnelSpend } from "@/lib/funnelSpend";

const NAV_LABELS: Record<string, string> = Object.fromEntries(
  NAV.flatMap((s) => s.items.map((it) => [it.id, it.label])),
);

type Props = { funnels: StoredFunnel[] };

// The cards' visits, CVR and revenue, and the home's charts until another
// range is picked: the last 28 days from dashboard → Analytics, without the
// Black Friday window (lib/bfEra.ts: it has its own dashboard, BlackFridayPanel).
const CARD_RANGE = "28d";

export function Dashboard({ funnels: rows }: Props) {
  const [activeNav, setActiveNav] = useState<string>("home");
  // Phones: the sidebar is a drawer opened from the top bar.
  const [navOpen, setNavOpen] = useState(false);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  // Conversations with unread email in dashboard → Support, for the sidebar.
  const [supportUnread, setSupportUnread] = useState(0);
  useEffect(() => {
    const check = () =>
      fetch("/api/support?count=1", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => j && setSupportUnread(j.unread ?? 0))
        .catch(() => {});
    check();
    const t = setInterval(check, 120_000);
    return () => clearInterval(t);
  }, []);
  // ?nav=analytics (from a funnel map) opens that panel.
  useEffect(() => {
    const nav = new URLSearchParams(window.location.search).get("nav");
    if (nav && nav in NAV_LABELS) setActiveNav(nav);
  }, []);
  useEffect(() => {
    fetch(`/api/analytics?range=${CARD_RANGE}&era=all&core=1`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<Analytics>) : null))
      .then((a) => a && setAnalytics(a))
      .catch(() => {});
  }, []);
  // The cards' ad spend, cost per visitor, ROAS and net profit (lib/funnelSpend.ts).
  const [spend, setSpend] = useState<FunnelSpend | null>(null);
  useEffect(() => {
    fetch(`/api/analytics/funnel-spend?range=${CARD_RANGE}&era=all&core=1`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<FunnelSpend>) : null))
      .then((s) => s && setSpend(s))
      .catch(() => {});
  }, []);
  const funnels = useMemo(() => {
    const stats: Record<string, Metrics> = Object.fromEntries([...(analytics?.funnels ?? []), ...(analytics?.apart ? [analytics.apart] : [])].map((f) => [f.slug, f.total]));
    // Totals with Black Friday, averages without (lib/analytics.ts Analytics.core).
    const core: Record<string, Metrics> = Object.fromEntries((analytics?.funnels ?? []).flatMap((f) => (f.core ? [[f.slug, f.core]] : [])));
    return withStats(rows, stats, CARD_RANGE, spend, core);
  }, [rows, analytics, spend]);
  const topBarLabel = NAV_LABELS[activeNav] ?? "Dashboard";
  const trail = activeNav === "email-insights" ? [{ label: "Email" }, { label: topBarLabel }] : [{ label: topBarLabel }];

  return (
    <div className="app">
      <Brand />
      <Sidebar
        funnelCount={funnels.filter((f) => !isApart(f)).length}
        supportUnread={supportUnread}
        abRunning={analytics?.tests.filter((t) => !t.ended).length ?? 0}
        active={activeNav}
        open={navOpen}
        onNav={(id) => {
          setActiveNav(id);
          setNavOpen(false);
        }}
      />
      {navOpen && <div className="nav-scrim" onClick={() => setNavOpen(false)} aria-hidden="true" />}
      <TopBar trail={trail} onMenu={() => setNavOpen((o) => !o)} menuOpen={navOpen} />
      {activeNav === "home"         && <DashboardHome funnels={funnels} analytics={analytics} onBlackFriday={() => setActiveNav("black-friday")} onAnalytics={() => setActiveNav("analytics")} />}
      {activeNav === "black-friday" && <BlackFridayPanel />}
      {activeNav === "funnels"      && <MainPanel funnels={funnels} spend={spend} />}
      {activeNav === "products"     && <ProductsPanel />}
      {activeNav === "launches"     && <LaunchesPanel />}
      {activeNav === "pages"        && <LandingPagesPanel funnels={funnels} />}
      {activeNav === "ab"           && <ABTestsPanel funnels={funnels} />}
      {activeNav === "live"         && <LivePanel />}
      {activeNav === "shop"         && <ShopPanel />}
      {activeNav === "orders"       && <OrdersPanel />}
      {activeNav === "free-packs"   && <FreePacksPanel />}
      {activeNav === "blog"         && <BlogPanel />}
      {activeNav === "clickfunnels" && <ClickFunnelsPanel />}
      {activeNav === "support"      && <SupportPanel onUnread={setSupportUnread} />}
      {activeNav === "contacts"     && <ContactsPanel />}
      {activeNav === "email-insights" && <EmailInsightsPanel analytics={analytics} />}
      {activeNav === "broadcasts"   && <BroadcastsPanel />}
      {activeNav === "automations"  && <AutomationsPanel />}
      {activeNav === "analytics"    && <AnalyticsPanel />}
      {activeNav === "ltv"          && <LtvPanel />}
      {activeNav === "brand"        && <BrandKitPanel />}
      {activeNav === "integrations" && <IntegrationsPanel />}
      {activeNav === "domains"      && <DomainsPanel />}
      {activeNav === "settings"     && <SettingsPanel />}
    </div>
  );
}
