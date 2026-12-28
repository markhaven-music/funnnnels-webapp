import { createHmac, timingSafeEqual } from "node:crypto";
import { EG_EMAILS, emailTime, type EgEmail } from "@/app/(funnels)/midi-drums-bible/evergreen-emails";
import { EVERGREEN, dayOf, nyAt, personalLaunch, personalWords, type EgClaims, type Personal } from "@/app/(funnels)/midi-drums-bible/evergreen";
import { supabase } from "@/lib/supabase";

// The server side of the MIDI DRUMS BIBLE evergreen launch (app/(funnels)/midi-drums-bible/evergreen.ts):
//   - who gets it: every contact who joins the list from BIBLE_EVERGREEN_SINCE on, subscribed, not a buyer of the
//     pack. Everyone who was on the list before (the December launch) is never enrolled.
//   - their clock: one row in bible_evergreen (db/bible-evergreen.sql), times from personalLaunch().
//   - their emails: evergreen-emails.ts, sent by lib/outbox.ts at their own times; a buyer gets no more.
//   - their deadline: a signed token (?eg= in every link of those emails) that the pages read and the checkout
//     trusts (lib/bibleGate.ts), plus the row itself when the buyer types the address the emails went to.
//
// Off until switched on. BIBLE_EVERGREEN: "on" sends, "dry" enrolls and reports without sending, anything else is
// off. BIBLE_EVERGREEN_SINCE (ISO time): the contacts who joined from then on get it; set it to the go-live moment.

export type EgMode = "off" | "dry" | "on";
export const egMode = (): EgMode => {
  const v = process.env.BIBLE_EVERGREEN;
  return v === "on" || v === "dry" ? v : "off";
};
export const egSince = (): string | null => {
  const s = process.env.BIBLE_EVERGREEN_SINCE;
  return s && !Number.isNaN(Date.parse(s)) ? new Date(s).toISOString() : null;
};

// ─── the token ──────────────────────────────────────────────────────

function key(): Buffer {
  const secret = process.env.ACCOUNT_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("ACCOUNT_SECRET (or SUPABASE_SERVICE_ROLE_KEY) is not set");
  return createHmac("sha256", secret).update("bible-evergreen-v1").digest();
}

/** The token for one person: their email and their two times, signed. Pages read it, the checkout checks it. */
export function signEg(email: string, p: Pick<Personal, "opens" | "closes">): string {
  const claims: EgClaims = { e: email.trim().toLowerCase(), o: Math.floor(p.opens / 1000), x: Math.floor(p.closes / 1000) };
  const body = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return `${body}.${createHmac("sha256", key()).update(body).digest("base64url").slice(0, 32)}`;
}

/** A token's claims, or null when it isn't ours or was changed. Says nothing about whether the window is open. */
export function readEg(token: unknown): { email: string; opens: number; closes: number } | null {
  if (typeof token !== "string" || token.length > 600) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const want = Buffer.from(createHmac("sha256", key()).update(body).digest("base64url").slice(0, 32));
  const got = Buffer.from(sig);
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  try {
    const c = JSON.parse(Buffer.from(body, "base64url").toString()) as EgClaims;
    if (typeof c.e !== "string" || typeof c.o !== "number" || typeof c.x !== "number") return null;
    return { email: c.e, opens: c.o * 1000, closes: c.x * 1000 };
  } catch {
    return null;
  }
}

/** Every link to our launch pages in an email gets the person's token (the sample downloads need none). */
export function withToken(body: string, token: string): string {
  return body.replace(/\((https:\/\/m\.thegrind\.studio\/(?:midi-drums-bible|free\/bible)[^\s)#]*)(#[^\s)]*)?\)/g, (_, url: string, hash = "") => {
    const sep = url.includes("?") ? "&" : "?";
    return `(${url}${sep}eg=${encodeURIComponent(token)}${hash})`;
  });
}

// ─── the rows ───────────────────────────────────────────────────────

export type EgRow = {
  email: string;
  joined_at: string;
  day0: string;
  opens_at: string;
  closes_at: string;
  next_step: number;
  next_at: string;
  status: "active" | "bought" | "done" | "left";
};

export const personalOf = (r: Pick<EgRow, "joined_at" | "day0" | "opens_at" | "closes_at">): Personal => ({
  joined: Date.parse(r.joined_at),
  day0: Date.parse(r.day0),
  opens: Date.parse(r.opens_at),
  closes: Date.parse(r.closes_at),
});

/** The time of one email for one person. */
export const stepTime = (e: Pick<EgEmail, "day" | "at">, day0: number) => emailTime(e, dayOf(day0), nyAt);

/** The row for a new person: their launch from the moment they joined, the first email due at day 0. */
export function newRow(email: string, joinedAt: number): Omit<EgRow, "status"> {
  const p = personalLaunch(joinedAt);
  return {
    email: email.trim().toLowerCase(),
    joined_at: new Date(p.joined).toISOString(),
    day0: new Date(p.day0).toISOString(),
    opens_at: new Date(p.opens).toISOString(),
    closes_at: new Date(p.closes).toISOString(),
    next_step: 0,
    next_at: new Date(stepTime(EG_EMAILS[0], p.day0)).toISOString(),
  };
}

/** Enroll the contacts who joined since the go-live: returns how many were added. */
export async function enrollNew(limit = 200, dryRun = false): Promise<number> {
  const since = egSince();
  if (!since) return 0;
  const db = supabase();
  const { data, error } = await db.rpc("bible_evergreen_candidates", { p_since: since, lim: limit });
  if (error) throw error;
  const rows = ((data ?? []) as { email: string; created_at: string }[]).map((c) => ({ ...newRow(c.email, Date.parse(c.created_at)), status: "active" as const }));
  if (!rows.length || dryRun) return rows.length;
  const { error: insErr } = await db.from("bible_evergreen").upsert(rows, { onConflict: "email", ignoreDuplicates: true });
  if (insErr) throw insErr;
  return rows.length;
}

/** This person's launch, if the emails' address is in it. */
export async function egRowOf(email: string): Promise<EgRow | null> {
  const { data, error } = await supabase().from("bible_evergreen").select("*").eq("email", email.trim().toLowerCase()).maybeSingle();
  if (error) throw error;
  return (data as EgRow | null) ?? null;
}

/**
 * Whether this order may be paid by the evergreen rules at `now`: the token from the browser is ours and its window
 * is open (with the grace for a payment already going), or the address typed at checkout has an open window.
 * Off: never.
 */
export async function egSaleOpen(o: { token: string | undefined; email?: string | null; now: number }): Promise<boolean> {
  if (egMode() === "off") return false;
  const open = (p: { opens: number; closes: number }) => o.now >= p.opens && o.now < p.closes + EVERGREEN.graceMs;
  const t = readEg(o.token);
  if (t && open(t)) return true;
  if (!o.email) return false;
  try {
    const r = await egRowOf(o.email);
    return Boolean(r && open(personalOf(r)));
  } catch {
    return false;
  }
}

/** The words an email fills for this person. */
export const egVars = (r: Pick<EgRow, "joined_at" | "day0" | "opens_at" | "closes_at">) => personalWords(personalOf(r));
