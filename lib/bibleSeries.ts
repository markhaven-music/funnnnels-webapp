import { addDays, dayIn, instantAt } from "@/lib/tz";

// One class per New York calendar day. Keep the original three lessons a week
// apart and the real 11 am / noon handoff, even across daylight-saving changes.
const NY = "America/New_York";
export type BibleSeries = {
  start: number; second: number; third: number; early: number; open: number; close: number; listed: boolean;
};

export function bibleSeries(start: number, listed = false): BibleSeries {
  const first = dayIn(start, NY);
  const at = (day: number, hour: number) => instantAt(addDays(first, day), hour, NY);
  return { start, listed, second: at(7, 10), third: at(14, 10), early: at(20, 11), open: at(20, 12), close: at(27, 0) };
}

export const opensAt = (s: BibleSeries) => s.listed ? s.early : s.open;
export const canBuy = (s: BibleSeries, now: number) => now >= opensAt(s) && now < s.close;
export const episodeAt = (s: BibleSeries, now: number) => now >= opensAt(s) ? 4 : now >= s.third ? 3 : now >= s.second ? 2 : 1;
export const formatDay = (ms: number) => new Date(ms).toLocaleDateString("en-US", { timeZone: NY, month: "long", day: "numeric" });
