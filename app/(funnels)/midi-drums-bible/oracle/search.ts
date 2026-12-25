import data from "./beats.json";
import { fit, type Feeling } from "./feelings";
const STYLES = data.styles;
const BEATS = data.beats as [number, number, number, number, number][];
export type Row = { style: number; n: number; bpm: number; bars: number; mode: "same" | "half" | "double"; d: number; w: number };
/** The beats for this speed and feeling, best first: the feeling's own styles first, then the nearest speed. */
export function find(bpm: number, feeling: Feeling | null, only: number | null): Row[] {
  const rows: Row[] = [];
  for (const [style, n, b, bars] of BEATS) {
    if (only !== null && style !== only) continue;
    const w = feeling ? fit(STYLES[style].name, feeling) : 1;
    if (!w) continue;
    const opts: [number, Row["mode"]][] = [
      [Math.abs(b - bpm), "same"],
      [Math.abs(b - bpm / 2) + 1, "half"],
      [Math.abs(b - bpm * 2) + 1, "double"],
    ];
    const [d, mode] = opts.reduce((a, c) => (c[0] < a[0] ? c : a));
    rows.push({ style, n, bpm: b, bars, mode, d, w });
  }
  // The tightest speed window that still gives a real choice.
  let pick: Row[] = [];
  for (const tol of [3, 6, 10, 20, 400]) {
    pick = rows.filter((r) => r.d <= tol);
    if (pick.length >= 8) break;
  }
  pick.sort((a, b) => b.w - a.w || a.d - b.d || a.style - b.style || a.n - b.n);
  // At most 3 beats of one style in the first ones, so the list shows the choice; the rest follow.
  const seen = new Map<number, number>();
  const first: Row[] = [];
  const rest: Row[] = [];
  for (const r of pick) {
    const k = seen.get(r.style) ?? 0;
    seen.set(r.style, k + 1);
    (k < 3 ? first : rest).push(r);
  }
  return [...first, ...rest];
}
