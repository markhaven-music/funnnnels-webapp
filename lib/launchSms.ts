import { LAUNCH, launchNow } from "@/app/free/bible/launch";
import { sendSms, smsConfigured, smsSegments } from "@/lib/sms";
import { supabase } from "@/lib/supabase";

// The MIDI DRUMS BIBLE launch texts (owner 2026-12-19: "we are modeling our launch after cymatics ... we need to
// setup the sms texts"). Cymatics promises its early-access list "only 3 text messages leading up to" a release;
// our sign-up box says the same ("3 messages at most", CONSENT_TEXT). Who gets them: launch_signups rows with
// sms_consent and a phone, minus sms_optouts (STOP replies, /api/sms/inbound), minus buyers for the last-day text.
//
// Run by the email job every minute (app/api/cron/email). Each text goes to each number once: a row in launch_sms
// (unique launch + step + phone) is claimed before the send. A text only goes inside its window, so a late
// switch-on never sends the launch text on day 3.
//
// Switches (env):
//   SMS_LAUNCH  off (default) | dry (counts who would get what, sends nothing) | on
//   SMS_NANP    on once the US toll-free number is verified: +1 numbers (US and Canada) wait until then, because
//               US carriers block texts from unverified and pending toll-free numbers (Twilio error 30032, billed).

const BASE = "https://m.thegrind.studio/midi-drums-bible";
const H = 3_600_000;

export type LaunchText = { step: string; at: string; windowMs: number; on: boolean; skipBuyers: boolean; body: string };

export const LAUNCH_TEXTS: LaunchText[] = [
  {
    // Spare: the third message the consent allows. Off, so the list gets 2 texts unless the owner wants this one.
    step: "reminder",
    at: "2026-12-20T22:00:00Z", // Sunday 5 PM New York
    windowMs: 3 * H,
    on: false,
    skipBuyers: false,
    body: "Grind Studio: MIDI DRUMS BIBLE opens tomorrow. You get in at 11 AM New York, 1 hour before everyone. We text you the link. Reply STOP to opt out",
  },
  {
    step: "open",
    at: LAUNCH.early, // Monday 11 AM New York: the list's hour starts
    windowMs: 1 * H, // the head start is 1 hour; after it the text would be wrong
    on: true,
    skipBuyers: false,
    body: `Grind Studio: MIDI DRUMS BIBLE is open for you, 1 hour before everyone. Get in: ${BASE}?k=${LAUNCH.earlyKey}&utm_source=sms Reply STOP to opt out`,
  },
  {
    step: "last-day",
    at: "2026-12-27T17:00:00Z", // Sunday Dec 27, 12 PM New York: 12 hours before LAUNCH.close
    windowMs: 4 * H,
    on: true,
    skipBuyers: true,
    body: `Grind Studio: last day. MIDI DRUMS BIBLE and its 4 bonuses come off sale tonight at midnight New York. ${BASE}?utm_source=sms Reply STOP to opt out`,
  },
];

export type LaunchSmsReport = { mode: string; step?: string; sent: number; failed: number; waitingNanp: number; skipped: number; notes: string[] };

const isNanp = (phone: string) => phone.startsWith("+1");

export async function runLaunchSms({ dryRun = false, now = launchNow(), budgetMs = 20_000 } = {}): Promise<LaunchSmsReport> {
  const mode = process.env.SMS_LAUNCH || "off";
  const report: LaunchSmsReport = { mode, sent: 0, failed: 0, waitingNanp: 0, skipped: 0, notes: [] };
  if (mode === "off") return report;
  const due = LAUNCH_TEXTS.find((t) => t.on && now >= Date.parse(t.at) && now < Date.parse(t.at) + t.windowMs);
  if (!due) return report;
  report.step = due.step;
  const dry = dryRun || mode !== "on";
  if (!dry && !smsConfigured()) {
    report.notes.push("Twilio is not set up (TWILIO_*): nothing sent");
    return report;
  }
  const started = Date.now();
  const db = supabase();
  const [signups, optouts, done, buyers] = await Promise.all([
    db.from("launch_signups").select("email, phone").eq("launch", LAUNCH.key).eq("sms_consent", true).not("phone", "is", null),
    db.from("sms_optouts").select("phone"),
    db.from("launch_sms").select("phone").eq("launch", LAUNCH.key).eq("step", due.step),
    due.skipBuyers
      ? db.from("orders").select("email").eq("funnel", "midi-drums-bible").eq("status", "succeeded")
      : Promise.resolve({ data: [] as { email: string | null }[], error: null }),
  ]);
  for (const r of [signups, optouts, done, buyers]) if (r.error) throw r.error;
  const stop = new Set((optouts.data ?? []).map((r: { phone: string }) => r.phone));
  const already = new Set((done.data ?? []).map((r: { phone: string }) => r.phone));
  const bought = new Set((buyers.data ?? []).map((r: { email: string | null }) => (r.email ?? "").toLowerCase()));
  const nanpOk = process.env.SMS_NANP === "on";
  const seen = new Set<string>();
  for (const s of signups.data ?? []) {
    const phone = String(s.phone);
    if (seen.has(phone) || already.has(phone)) continue;
    seen.add(phone);
    if (stop.has(phone) || bought.has(String(s.email).toLowerCase())) { report.skipped++; continue; }
    if (isNanp(phone) && !nanpOk) { report.waitingNanp++; continue; }
    if (dry) { report.sent++; continue; }
    if (Date.now() - started > budgetMs) { report.notes.push("time budget used up, the next run goes on"); break; }
    // Claim first: two overlapping runs can't both text the same number.
    const claim = await db.from("launch_sms").insert({ launch: LAUNCH.key, step: due.step, phone, email: s.email, status: "sending" }).select("id").maybeSingle();
    if (claim.error || !claim.data) { report.skipped++; continue; }
    const res = await sendSms(phone, due.body).catch((err) => ({ failed: String(err) }) as const);
    if ("id" in res) {
      report.sent++;
      await db.from("launch_sms").update({ status: "sent", provider_id: res.id, sent_at: new Date().toISOString() }).eq("id", claim.data.id);
    } else {
      const why = "failed" in res ? res.failed : res.skipped;
      if ("failed" in res) report.failed++; else report.skipped++;
      await db.from("launch_sms").update({ status: "failed" in res ? "failed" : "skipped", error: why.slice(0, 300) }).eq("id", claim.data.id);
    }
  }
  if (dry) report.notes.push(`dry run: ${due.step}, ${smsSegments(due.body)} segment(s) a text`);
  return report;
}
