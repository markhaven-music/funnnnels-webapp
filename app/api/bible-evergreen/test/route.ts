import { NextResponse } from "next/server";
import { EG_EMAILS } from "@/app/(funnels)/midi-drums-bible/evergreen-emails";
import { applyBibleCounts, bibleCounts } from "@/lib/bibleCounts";
import { newRow, personalOf, signEg, withToken, egVars } from "@/lib/bibleEvergreen";
import { isEmail } from "@/lib/contacts";
import { CLICK_ORIGIN, letter } from "@/lib/mail";
import { sendEmail } from "@/lib/ses";

export const runtime = "nodejs";

// The MIDI DRUMS BIBLE evergreen emails as one subscriber would get them, to one test address (admin only: proxy.ts).
// POST { to, step?: "<email id>" | "all", phase?: "open" }. The person "joined" just now. With phase "open" their
// launch week is shifted to have started an hour ago, so the links open the sales page and the checkout as for a
// subscriber on sale (the test address's own window: no one else's). Nothing is recorded, nobody else is emailed.
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const to = typeof b.to === "string" ? b.to.trim().toLowerCase() : "";
  if (!isEmail(to)) return NextResponse.json({ error: "Type a valid email." }, { status: 400 });
  const steps = b.step && b.step !== "all" ? EG_EMAILS.filter((e) => e.id === b.step) : EG_EMAILS;
  if (!steps.length) return NextResponse.json({ error: `No email "${b.step}". Ids: ${EG_EMAILS.map((e) => e.id).join(", ")}` }, { status: 400 });
  const row = newRow(to, Date.now());
  let p = personalOf(row);
  if (b.phase === "open") {
    const shift = p.opens - (Date.now() - 3_600_000);
    p = { joined: p.joined - shift, day0: p.day0 - shift, opens: p.opens - shift, closes: p.closes - shift };
  }
  const iso = (t: number) => new Date(t).toISOString();
  const r = { ...row, joined_at: iso(p.joined), day0: iso(p.day0), opens_at: iso(p.opens), closes_at: iso(p.closes) };
  const token = signEg(to, p);
  const counts = await bibleCounts();
  const sent: string[] = [];
  try {
    for (const step of steps) {
      const filled = applyBibleCounts(withToken(step.body, token), counts);
      const vars = { ...filled.vars, ...egVars(r) };
      const clock = { src: `${CLICK_ORIGIN}/api/checkout/countdown?c=eg&t=${encodeURIComponent(token)}`, words: `Sales close ${vars.close_date} at midnight, New York time.` };
      const email = letter({ to: { email: to, name: null }, subject: `[Test ${step.id}] ${step.subject}`, preheader: step.preheader, body: filled.body, vars, clock });
      const out = await sendEmail(email);
      if ("skipped" in out) throw new Error(out.skipped);
      sent.push(step.id);
    }
    return NextResponse.json({ ok: true, sent, opens: iso(p.opens), closes: iso(p.closes) });
  } catch (err) {
    return NextResponse.json({ error: String((err as Error).message ?? err).slice(0, 300), sent }, { status: 502 });
  }
}
