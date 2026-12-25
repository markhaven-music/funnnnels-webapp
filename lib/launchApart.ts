// The MIDI DRUMS BIBLE launch is left out of the dashboard's home and funnel numbers (owner, 2026-12-22: "dovremmo
// escludere sales del lancio bible dalla dashboard se no mi confondo"): a week of €297 orders sold by email hides how
// the funnels do day to day. Its orders, visitors and ads all go together, so revenue, conversion, AOV, ROAS and
// profit stay about the same funnels. Its own numbers are in dashboard → Launches
// (lib/funnelLaunchDefs.ts) and on its card (Funnels, under Launches); Orders and Analytics still count everything. Safe to import in the browser.
export const APART = {
  /** The funnel's slug (lib/bibleCounts.ts BIBLE_FUNNEL). */
  slug: "midi-drums-bible",
  name: "MIDI DRUMS BIBLE",
  /** Every ad campaign of the launch has this in its name (the underscore: older music campaigns say "Bible" too). */
  campaign: "BIBLE_",
};

export const isApartCampaign = (name: string) => name.toUpperCase().includes(APART.campaign);
