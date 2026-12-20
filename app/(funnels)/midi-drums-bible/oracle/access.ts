import { createHmac, timingSafeEqual } from "node:crypto";
import { getOrder } from "@/lib/orders";
import { BIBLE_RELEASE } from "../parts";
import { funnel, unlocked } from "../funnel";
import beatsJson from "./beats.json";
import filesJson from "./files.json";

// Who may open ORACLE and fetch its files (README.md):
//   - a buyer: ?order=<the order id> (the thank-you page, the receipt email and the account link it), checked with
//     Stripe or PayPal exactly as the download route checks it (succeeded, and the pack is in it);
//   - the owner before December 21: ?preview=<ORACLE_PREVIEW_KEY> (a Vercel env value; delete it to close the door).
// The page then hands the browser a signed pass (order + expiry). Every MIDI file and preview goes through
// ./file, which checks that pass and answers with a link to the file in the private R2 bucket valid for minutes.

const PASS_DAYS = 3;

function key(): Buffer {
  const secret = process.env.ACCOUNT_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("ACCOUNT_SECRET (or SUPABASE_SERVICE_ROLE_KEY) is not set");
  return createHmac("sha256", secret).update("grind-oracle-v1").digest();
}
const mac = (body: string) => createHmac("sha256", key()).update(body).digest();

export function passFor(order: string): string {
  const body = Buffer.from(JSON.stringify({ o: order, x: Date.now() + PASS_DAYS * 86_400_000 })).toString("base64url");
  return `${body}.${mac(body).toString("base64url")}`;
}

export function readPass(pass: unknown): string | null {
  if (typeof pass !== "string" || pass.length > 400) return null;
  const [body, sig] = pass.split(".");
  if (!body || !sig) return null;
  const want = mac(body);
  const got = Buffer.from(sig, "base64url");
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try {
    const c = JSON.parse(Buffer.from(body, "base64url").toString()) as { o: string; x: number };
    return typeof c.o === "string" && c.x > Date.now() ? c.o : null;
  } catch {
    return null;
  }
}

/** The pass for this visit, or null when it is not a buyer's or the owner's. */
export async function admit(order: string | undefined, preview: string | undefined): Promise<string | null> {
  const want = process.env.ORACLE_PREVIEW_KEY;
  if (preview && want && preview.length === want.length && timingSafeEqual(Buffer.from(preview), Buffer.from(want))) return passFor("preview");
  if (!order) return null;
  const o = await getOrder(order, funnel.slug);
  return o && o.status === "succeeded" && unlocked(o.items).includes("pack") ? passFor(o.id) : null;
}

// ── The pack's files ───────────────────────────────────────────────────────
// R2 holds the built pack's folders as they are on the drive, under this prefix (README.md, upload).
const R2 = BIBLE_RELEASE + "/pack";
const styles = beatsJson.styles;
const files = filesJson as Record<string, string[]>;

/** A beat by "<style index>-<number>": its folder name and style, or null. */
export function beatOf(id: string): { base: string; style: string } | null {
  const m = /^(\d{1,2})-(\d{1,2})$/.exec(id);
  if (!m) return null;
  const row = beatsJson.beats.find((b) => b[0] === Number(m[1]) && b[1] === Number(m[2]));
  if (!row) return null;
  const style = styles[row[0]].name;
  const base = `MDK2_${style.replace(/ /g, "")}_Beat${String(row[1]).padStart(2, "0")}_${row[2]}bpm`;
  return files[base] ? { base, style } : null;
}

/** The beat's MIDI files, as "<folder>/<what>" after "<beat> - ". */
export const filesOf = (base: string) => files[base] ?? [];

/** The R2 key and the file name of one of the beat's MIDI files (by its place in filesOf), or of its MP3 preview. */
export function objectOf(beat: { base: string; style: string }, file: number | "mp3"): { key: string; name: string } | null {
  if (file === "mp3") return { key: `${R2}/4. MP3 Previews/${beat.style}/${beat.base}.mp3`, name: `${beat.base}.mp3` };
  const p = files[beat.base]?.[file];
  if (!p) return null;
  const slash = p.lastIndexOf("/");
  const name = `${beat.base} - ${p.slice(slash + 1)}.mid`;
  return { key: `${R2}/1. Full Song Beats/${beat.style}/${beat.base}/${slash < 0 ? "" : p.slice(0, slash + 1)}${name}`, name };
}
