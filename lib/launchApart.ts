// The dashboard's home and funnel cards count one of two things, picked with their "Launches + Black Friday" switch
// (owner, 2026-12-29: "permettimi di includere lanci e black friday con un toggle"):
//
//   "everyday"    (off, the default) how the funnels do day to day: without the MIDI DRUMS BIBLE launch ("dovremmo
//                 escludere sales del lancio bible dalla dashboard se no mi confondo", 2026-12-22) and without what the
//                 Black Friday ads brought (lib/bfEra.ts bfFor). Orders, visitors and ads all go together, so revenue,
//                 conversion, AOV, ROAS and profit are about the same sales.
//   "everything"  (on) both counted in every number.
//
// Either way the launch's own numbers are in dashboard → Launches (lib/funnelLaunchDefs.ts) and on its card, Black
// Friday's in dashboard → Black Friday; Orders and Analytics always count everything. Safe to import in the browser.
export type Scope = "everyday" | "everything";
export const isScope = (x: unknown): x is Scope => x === "everyday" || x === "everything";

export const APART = {
  /** The funnel's slug (lib/bibleCounts.ts BIBLE_FUNNEL). */
  slug: "midi-drums-bible",
  name: "MIDI DRUMS BIBLE",
  /** Every ad campaign of the launch has this in its name (the underscore: older music campaigns say "Bible" too). */
  campaign: "BIBLE_",
};

export const isApartCampaign = (name: string) => name.toUpperCase().includes(APART.campaign);
