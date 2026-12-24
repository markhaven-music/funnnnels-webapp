import { LAUNCH } from "@/app/free/bible/launch";
import { APART } from "@/lib/launchApart";

// The code funnels' launches dashboard → Launches shows (stats: lib/funnelLaunches.ts).
// Plain data: the client panel imports it too.
// A NEW LAUNCH GOES IN THIS LIST, or the tab doesn't know it exists (the MIDI DRUMS BIBLE was missing for its first
// three days: "nn c'è il lancio midi drum bible", 2026-12-24).

export type FunnelLaunchDef = {
  id: string;
  name: string;
  funnel: string; // the funnel the emails link to and the visitors land on
  start: string; // ISO: the first people can buy
  ends: string; // ISO: the launch price (or the sale) ends, or at `cap` copies
  priceNote: string;
  /** What every email of the launch has in its body: how its broadcasts are found. */
  emailMatch: string;
  /** ISO: the first email before the opening; left out, the 7 days before `start`. */
  warmup?: string;
  /** What its ad campaigns have in their name; left out, the launch had no ads of its own. */
  adCampaign?: string;
  /** Its early-access list (launch_signups.launch). */
  list?: string;
  /** Copies at the launch price: every funnel that sells the product and the order item it is elsewhere (as the close job counts). */
  cap?: { copies: number; funnels: string[]; item: string };
};

export const FUNNEL_LAUNCHES: FunnelLaunchDef[] = [
  // The dates are the checkout's own (app/free/bible/launch.ts): the list gets in at `early`, everyone an hour later.
  {
    id: "midi-drums-bible",
    name: "MIDI DRUMS BIBLE",
    funnel: APART.slug,
    start: LAUNCH.early,
    ends: LAUNCH.close,
    priceNote: "€297 / $297, then off sale",
    emailMatch: "bible",
    warmup: "2026-12-01T00:00:00Z",
    adCampaign: APART.campaign,
    list: LAUNCH.key,
  },
  // TOP HITS: €27 / $27 until Sunday 22 Nov midnight Pacific or 100 copies, then 97
  // (app/(funnels)/top-hits-chords/funnel.ts `launch`, db/top-hits-launch-close.sql).
  {
    id: "top-hits",
    name: "TOP HITS MIDI Bundle",
    funnel: "top-hits-chords",
    start: "2026-11-16T08:00:00Z",
    ends: "2026-11-23T08:00:00Z",
    priceNote: "€27 / $27, then 97",
    emailMatch: "/top-hits-chords",
    cap: { copies: 100, funnels: ["top-hits-chords", "top-hits-midi-bundle"], item: "top-hits" },
  },
];

/** The launch the tab opens on: the one that began last. */
export const latestLaunch = (now = Date.now()): FunnelLaunchDef | null => {
  const byStart = [...FUNNEL_LAUNCHES].sort((a, b) => Date.parse(b.start) - Date.parse(a.start));
  return byStart.find((l) => Date.parse(l.start) <= now) ?? byStart[0] ?? null;
};
