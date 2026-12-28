// The MIDI DRUMS BIBLE evergreen launch (owner 2026-12-28: "voglio che questo lancio diventi evergreen e ogni vendita
// deve vedere lo stesso identico lancio, però ogni persona vede il suo lancio"): the December launch replayed for
// every new subscriber on their own clock, with their own deadline (Deadline Funnel style).
//
// One person's launch, counted from the moment they joined the list:
//   day 0      the first 11 AM New York at least START_AFTER_HOURS after joining: video 1
//   day 7      12 PM New York: the pack opens for them (as it did at noon New York on Dec 21)
//   day 14     midnight New York (the end of day 13): their launch week is over and the pack is off sale for them
// So "tonight at midnight New York", the line of the December emails, stays true for everyone.
//
// Client-safe: plain date maths, no secrets. The signed token and the database are in lib/bibleEvergreen.ts.
// The emails are ./evergreen-emails.ts.

export const EVERGREEN = {
  /** The first email waits a little, so a free pack's own download and backup emails come first. */
  startAfterHours: 20,
  /** Days from video 1 to the opening (the December launch: 20, compressed). */
  prelaunchDays: 7,
  /** Days the pack is on sale for one person (the December launch week: Dec 21 noon to Dec 28 midnight). */
  launchDays: 7,
  /** The time of day of the daily emails, New York (the December emails went out at 10 or 11 AM New York). */
  emailHour: 11,
  /** The opening, New York (12 PM, as on Dec 21). */
  openHour: 12,
  /** A buyer already paying when their deadline passes gets this long to finish (lib/bibleGate.ts uses the same). */
  graceMs: 15 * 60_000,
} as const;

const NY = "America/New_York";
const H = 3_600_000;
const D = 86_400_000;

type Ymd = { y: number; m: number; d: number };

const partsFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: NY, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
});

/** The wall clock in New York at `t`. */
export function nyParts(t: number): Ymd & { h: number; min: number } {
  const p = Object.fromEntries(partsFmt.formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour % 24, min: +p.minute };
}

/** New York's offset from UTC at `t`, in minutes (-300 in winter, -240 in summer). */
function offsetMin(t: number): number {
  const p = nyParts(t);
  return (Date.UTC(p.y, p.m - 1, p.d, p.h, p.min) - Math.floor(t / 60_000) * 60_000) / 60_000;
}

/** The instant of `h:min` New York time on the calendar day `day` + `addDays` (DST-safe). */
export function nyAt(day: Ymd, addDays: number, h: number, min = 0): number {
  const wall = Date.UTC(day.y, day.m - 1, day.d + addDays, h, min);
  let t = wall - offsetMin(wall) * 60_000;
  t = wall - offsetMin(t) * 60_000;
  return t;
}

export type Personal = {
  /** When they joined the list (their contact's created_at). */
  joined: number;
  /** Video 1, 11 AM New York. */
  day0: number;
  /** The pack opens for them. */
  opens: number;
  /** Their deadline: the pack is off sale for them from here (plus graceMs for a payment already going). */
  closes: number;
};

/** The New York calendar day of day 0 for someone who joined at `joined`. */
export function dayZero(joined: number): Ymd {
  const earliest = joined + EVERGREEN.startAfterHours * H;
  const p = nyParts(earliest);
  const day = { y: p.y, m: p.m, d: p.d };
  if (nyAt(day, 0, EVERGREEN.emailHour) >= earliest) return day;
  const next = new Date(Date.UTC(p.y, p.m - 1, p.d + 1));
  return { y: next.getUTCFullYear(), m: next.getUTCMonth() + 1, d: next.getUTCDate() };
}

/** One person's launch, from the moment they joined. */
export function personalLaunch(joined: number): Personal {
  const day = dayZero(joined);
  return {
    joined,
    day0: nyAt(day, 0, EVERGREEN.emailHour),
    opens: nyAt(day, EVERGREEN.prelaunchDays, EVERGREEN.openHour),
    closes: nyAt(day, EVERGREEN.prelaunchDays + EVERGREEN.launchDays, 0),
  };
}

/** The calendar day of day 0, back from its instant. */
export const dayOf = (day0: number): Ymd => {
  const p = nyParts(day0);
  return { y: p.y, m: p.m, d: p.d };
};

export type EgPhase = "before" | "open" | "closed";

/** Where one person's launch is at `now`: before the opening, on sale, or over. */
export function egPhase(p: Pick<Personal, "opens" | "closes">, now: number): EgPhase {
  if (now < p.opens) return "before";
  if (now < p.closes) return "open";
  return "closed";
}

const dateFmt = new Intl.DateTimeFormat("en-US", { timeZone: NY, weekday: "long", month: "long", day: "numeric" });
const shortFmt = new Intl.DateTimeFormat("en-US", { timeZone: NY, month: "long", day: "numeric" });
const weekdayFmt = new Intl.DateTimeFormat("en-US", { timeZone: NY, weekday: "long" });

/** "Monday, January 11". */
export const nyDate = (t: number) => dateFmt.format(new Date(t));
/** "January 11". */
export const nyShort = (t: number) => shortFmt.format(new Date(t));
export const nyWeekday = (t: number) => weekdayFmt.format(new Date(t));

/**
 * The words the emails and pages fill in. The deadline is midnight New York, so its day is the one that ends then
 * (as "December 27 at midnight New York" meant the end of December 27).
 */
export function personalWords(p: Pick<Personal, "opens" | "closes">): Record<string, string> {
  const lastDay = p.closes - 60_000;
  return {
    open_date: nyDate(p.opens),
    open_weekday: nyWeekday(p.opens),
    close_date: nyDate(lastDay),
    close_short: nyShort(lastDay),
    close_weekday: nyWeekday(lastDay),
  };
}

// ─── the token in the emails' links ─────────────────────────────────
// Every link of an evergreen email carries ?eg=<token> (lib/bibleEvergreen.ts signs it). The pages read its times
// to show this person's countdown and button; the checkout trusts only its signature. Here only the reading, for
// the pages: anyone can read a token, nobody can make one.

export const EG_PARAM = "eg";
/** The browser keeps the token here (readable: the page needs it; signed: the checkout checks it). */
export const EG_COOKIE = "fv_bible_eg";

export type EgClaims = { e: string; o: number; x: number };

/** What a token says, without checking its signature (pages only). */
export function peekEg(token: string | null | undefined): Pick<Personal, "opens" | "closes"> | null {
  if (!token || token.length > 600) return null;
  const [body] = token.split(".");
  try {
    const json = typeof atob === "function" ? atob(body.replace(/-/g, "+").replace(/_/g, "/")) : Buffer.from(body, "base64url").toString();
    const c = JSON.parse(json) as EgClaims;
    if (typeof c.o !== "number" || typeof c.x !== "number") return null;
    return { opens: c.o * 1000, closes: c.x * 1000 };
  } catch {
    return null;
  }
}

/** Days are D long, for the tests and the timeline. */
export const DAY_MS = D;

/** The days the free videos open on, counted from day 0 (the days of their emails in ./evergreen-emails.ts). */
export const VIDEO_DAYS: Record<number, number> = { 1: 0, 2: 2, 3: 4 };

/** When video `n` opens for a person whose pack opens at `opens` (video 4's voice names Dec 27: never shown). */
export function videoOpens(n: number, opens: number): number | null {
  const day = VIDEO_DAYS[n];
  if (day === undefined) return null;
  return nyAt(dayOf(opens), day - EVERGREEN.prelaunchDays, EVERGREEN.emailHour);
}
