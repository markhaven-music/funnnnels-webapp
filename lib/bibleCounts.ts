import { LAUNCH } from "@/app/free/bible/launch";
import { supabase } from "@/lib/supabase";

// Live counters for the MIDI DRUMS BIBLE launch emails (Cymatics puts a real, moving number in
// every launch email: "16,172 producers are waiting"). A broadcast body can use
//   {bible_list}      people on the early-access list
//   {bible_comments}  comments under the launch videos
//   {bible_days}      days left until the pack comes out
//   {bible_buyers}    paid orders of the pack (funnel BIBLE_FUNNEL), for the cart-days emails
// They are filled when the email goes out, so the number is the real one at that moment.
// A line whose counter is still small (under MIN) is left out of the email: no "3 producers
// are waiting" lines, and never an invented number.

const MIN = 25;
/** The funnel slug the €297 checkout will record its orders under (page not built yet). */
export const BIBLE_FUNNEL = "midi-drums-bible";
const fmt = (n: number) => n.toLocaleString("en-US");

export const usesBibleCounts = (...texts: (string | null | undefined)[]) => texts.some((t) => t?.includes("{bible_"));

export async function bibleCounts(): Promise<Record<string, number>> {
  const db = supabase();
  const [list, comments, buyers] = await Promise.all([
    db.from("launch_signups").select("id", { count: "exact", head: true }).eq("launch", LAUNCH.key),
    db.from("bible_comments").select("id", { count: "exact", head: true }).eq("hidden", false),
    db.from("orders").select("id", { count: "exact", head: true }).eq("funnel", BIBLE_FUNNEL).eq("status", "succeeded").is("parent", null),
  ]);
  const days = Math.max(0, Math.ceil((new Date(LAUNCH.open).getTime() - Date.now()) / 86_400_000));
  return { bible_list: list.count ?? 0, bible_comments: comments.count ?? 0, bible_days: days, bible_buyers: buyers.count ?? 0 };
}

/** The body with every line whose counter is under MIN removed, and the vars to fill the rest. */
export function applyBibleCounts(body: string, counts: Record<string, number>): { body: string; vars: Record<string, string> } {
  const small = (k: string) => k !== "bible_days" && (counts[k] ?? 0) < MIN;
  const kept = body
    .split("\n\n")
    .filter((para) => ![...para.matchAll(/\{(bible_[a-z]+)\}/g)].some((m) => small(m[1])))
    .join("\n\n");
  const vars = Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, fmt(v)]));
  return { body: kept, vars };
}
