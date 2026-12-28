import { createHmac, timingSafeEqual } from "node:crypto";
import { LAUNCH, launchNow, testNow } from "@/app/free/bible/launch";
import { funnel } from "@/app/(funnels)/midi-drums-bible/funnel";
import { supabase } from "@/lib/supabase";
import { egSaleOpen } from "@/lib/bibleEvergreen";
export { EG_COOKIE } from "@/app/(funnels)/midi-drums-bible/evergreen";

// The MIDI DRUMS BIBLE launch rules, checked on the server (the Cymatics model, owner 2026-11-29):
//   before LAUNCH.early   nobody buys: the page is the launch teaser
//   early → open          only the early-access list (launch_signups) buys: 1 hour head start
//   open → close          everyone, the Collector Box while the first 10 last
//   after close           the pack is off sale (owner 2026-12-15: "dopo il pack viene tolto e inizia evergreen solo
//                         per nuovi acquisti"), except for a person inside their own evergreen launch week
//                         (lib/bibleEvergreen.ts: their signed token, or the address their emails went to)
// The list proves itself by typing its email once (/api/checkout/bible/early): a signed cookie then
// lets that browser through, on the order page and in the checkout APIs.

export type BiblePhase = "before" | "early" | "open" | "closed";

export function biblePhase(now = launchNow()): BiblePhase {
  if (now < Date.parse(LAUNCH.early)) return "before";
  if (now < Date.parse(LAUNCH.open)) return "early";
  if (now < Date.parse(LAUNCH.close)) return "open";
  return "closed";
}

const CLOSE_GRACE_MS = 15 * 60_000;

export const EARLY_COOKIE = "fv_bible_early"; // httpOnly, signed: what the server trusts
export const EARLY_FLAG = "fv_bible_list"; // readable by the page, only to pick what to show

function key(): Buffer {
  const secret = process.env.ACCOUNT_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("ACCOUNT_SECRET (or SUPABASE_SERVICE_ROLE_KEY) is not set");
  return createHmac("sha256", secret).update("bible-early-v1").digest();
}
const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");

export function signEarly(email: string): string {
  const body = b64(JSON.stringify({ e: email, x: Date.parse(LAUNCH.close) }));
  return `${body}.${b64(createHmac("sha256", key()).update(body).digest())}`;
}

export function verifyEarly(token: string | undefined | null): boolean {
  if (!token || token.length > 400) return false;
  const [body, sig] = token.split(".");
  if (!body || !sig) return false;
  const want = createHmac("sha256", key()).update(body).digest();
  const got = Buffer.from(sig, "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want)) return false;
  try {
    const c = JSON.parse(Buffer.from(body, "base64url").toString());
    return typeof c.x === "number" && c.x > Date.now();
  } catch {
    return false;
  }
}

/** Is this email on the early-access list? */
export async function onTheList(email: string): Promise<boolean> {
  const { count, error } = await supabase()
    .from("launch_signups")
    .select("id", { count: "exact", head: true })
    .eq("launch", LAUNCH.key)
    .eq("email", email.trim().toLowerCase());
  if (error) throw error;
  return (count ?? 0) > 0;
}

/** Collector Boxes paid so far. */
export async function boxesSold(): Promise<number> {
  const { count, error } = await supabase()
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("funnel", funnel.slug)
    .eq("status", "succeeded")
    .filter("items", "cs", JSON.stringify(["box"])) // items is jsonb
    .abortSignal(AbortSignal.timeout(3500));
  if (error) throw error;
  if (count === null || !Number.isSafeInteger(count) || count < 0) throw new Error("Cannot verify the Collector Box count");
  return count;
}

/** Can the box still be sold at `now`? (launch week and fewer than boxCap paid) */
export async function boxOpen(now = launchNow()): Promise<boolean> {
  const phase = biblePhase(now);
  if (phase === "closed" || phase === "before" || funnel.boxCap <= 0) return false;
  try {
    return (await boxesSold()) < funnel.boxCap;
  } catch {
    // The optional USB must not block a digital sale or look in stock on an unknown count.
    console.warn("MIDI DRUMS BIBLE: inventory unavailable, leaving out the Collector Box");
    return false;
  }
}

type Refusal = { error: string; unavailableBump?: "box" };

/**
 * The checkout APIs' rule for this funnel: null when the order may go ahead, otherwise the error to show.
 * `early` is the request's signed cookie; `bumps` the add-on ids picked.
 */
export async function bibleCheckoutError(o: { now: number; early: string | undefined; bumps: readonly string[]; eg?: string; email?: string }): Promise<Refusal | null> {
  const now = testNow() ?? o.now; // a test clock (launch.ts) wins over the request's
  const phase = biblePhase(now);
  // Off sale when the launch week is over (a buyer already paying at midnight gets 15 minutes), except inside one's
  // own evergreen launch week (lib/bibleEvergreen.ts).
  if (now >= Date.parse(LAUNCH.close) + CLOSE_GRACE_MS) {
    if (!(await egSaleOpen({ token: o.eg, email: o.email, now }))) return { error: "The launch week is over. The MIDI DRUMS BIBLE is off sale." };
    if (o.bumps.includes("box")) return { error: "The Collector Box is unavailable. Untick it to continue with the digital pack.", unavailableBump: "box" };
    return null;
  }
  if (phase === "before") return { error: "The MIDI DRUMS BIBLE comes out on December 21 at 12 PM New York." };
  if (phase === "early" && !verifyEarly(o.early)) return { error: "Right now only the early-access list can get in. Everyone gets in at 12 PM New York." };
  if (o.bumps.includes("box") && !(await boxOpen(now))) {
    // Keep an actionable message for carts opened before a rollout as well.
    return { error: "The Collector Box is unavailable. Untick it to continue with the digital pack.", unavailableBump: "box" };
  }
  return null;
}
