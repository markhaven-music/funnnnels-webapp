import { createHmac, timingSafeEqual } from "node:crypto";
import { LAUNCH } from "@/app/free/bible/launch";
import { SMS_CONSENT, SMS_LIST } from "@/app/free/bible/smsConsent";
import { biblePhone } from "@/lib/biblePhone";
import { supabase } from "@/lib/supabase";

const link = "https://m.thegrind.studio/midi-drums-bible?utm_source=sms";
const H = 3_600_000;
export const alerts = [
  {
    step: "open", start: Date.parse(LAUNCH.early), end: Date.parse(LAUNCH.open),
    body: "Grind Studio: MIDI DRUMS BIBLE is open. Enter your list email at " + link + " Reply STOP to opt out.",
  },
  {
    step: "last-day", start: Date.parse(LAUNCH.close) - 12 * H, end: Date.parse(LAUNCH.close) - 8 * H,
    body: "Grind Studio: MIDI DRUMS BIBLE closes at midnight New York tonight. " + link + " Reply STOP to opt out.",
  },
] as const;

const BUCKET = "bible-launch-sms";
const storage = () => supabase().storage.from(BUCKET);
const pathFor = (phone: string) => {
  const secret = process.env.SMS_LEDGER_SECRET;
  if (!secret) throw new Error("Missing SMS ledger secret");
  return createHmac("sha256", secret).update(phone).digest("hex") + ".json";
};

// Service-only private storage. No email, phone or message content in keys, objects or logs.
// Non-overwriting uploads are the lock across cron retries, deploys and concurrent workers.
async function record(key: string, status: string, replace = false) {
  const result = await storage().upload(key, Buffer.from(JSON.stringify({ status, at: new Date().toISOString() })), {
    contentType: "application/json", cacheControl: "0", upsert: replace,
  });
  if (!result.error) return true;
  if (!replace && String(result.error.statusCode) === "409") return false;
  throw new Error("SMS ledger write failed");
}

async function present(folder: string, name: string) {
  // A HEAD 400 can also be an auth failure. Require a successful listing.
  const { data, error } = await storage().list(folder, { search: name, limit: 1 });
  if (error || !data) throw new Error("SMS ledger read failed");
  return data.length > 0;
}

export const inboundUrl = "https://funnnnels.com/api/sms/inbound";
export function validInbound(fields: Record<string, string>, signature: string | null) {
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!token || !signature || !fields.AccountSid || !fields.MessagingServiceSid ||
      fields.AccountSid !== process.env.TWILIO_ACCOUNT_SID ||
      fields.MessagingServiceSid !== process.env.TWILIO_MESSAGING_SERVICE_SID) return false;
  const data = inboundUrl + Object.keys(fields).sort().map((key) => key + fields[key]).join("");
  const want = createHmac("sha1", token).update(data).digest();
  const got = Buffer.from(signature, "base64");
  return want.length === got.length && timingSafeEqual(want, got);
}

export async function suppressPhone(phone: string) {
  // STOP wins for the rest of this launch. START at the carrier alone is not a new signup.
  await record("stops/" + pathFor(phone), "stopped");
}

export function wantsStop(fields: Record<string, string>) {
  return fields.OptOutType === "STOP" || /^(stop|stopall|unsubscribe|cancel|end|quit|revoke|optout|opt out)$/i.test(fields.Body?.trim() || "");
}

async function send(phone: string, alert: typeof alerts[number]) {
  const sid = process.env.TWILIO_ACCOUNT_SID!;
  const auth = Buffer.from(sid + ":" + process.env.TWILIO_AUTH_TOKEN).toString("base64");
  const seconds = Math.floor((alert.end - Date.now()) / 1000);
  if (seconds < 10) return "expired";
  const res = await fetch("https://api.twilio.com/2010-04-01/Accounts/" + sid + "/Messages.json", {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(6000),
    headers: { Authorization: "Basic " + auth },
    body: new URLSearchParams({
      To: phone, MessagingServiceSid: process.env.TWILIO_MESSAGING_SERVICE_SID!, Body: alert.body,
      ValidityPeriod: String(Math.min(seconds, 300)),
    }),
  });
  const result = await res.json() as { sid?: string; code?: number; status?: string };
  if (result.code === 21610) await suppressPhone(phone);
  if (!res.ok || !result.sid || ["failed", "undelivered"].includes(result.status ?? "")) return "failed";
  return "accepted"; // Twilio acceptance. Delivery reports stay in the Messaging Service logs.
}

type OptIn = { email: string; phone: string };
export function candidates(list: OptIn[], buyers: Set<string>, countries: Set<string>) {
  const phones = new Map<string, boolean>();
  for (const row of list) {
    const phone = biblePhone(row.phone);
    if (!phone || phone.number !== row.phone || !countries.has(phone.country)) continue;
    const skip = buyers.has(row.email.toLowerCase()) || phones.get(phone.number) === false;
    phones.set(phone.number, !skip);
  }
  return [...phones].filter(([, ok]) => ok).map(([phone]) => phone);
}

export async function runLaunchSms(dryRun = false) {
  const mode = process.env.SMS_LAUNCH;
  if (mode !== "on" && mode !== "dry") return null;
  const start = Date.now();
  const due = alerts.find((a) => start >= a.start && start < a.end);
  if (!due) return null;
  const cap = Number(process.env.SMS_MAX_RECIPIENTS);
  const countries = new Set((process.env.SMS_COUNTRIES || "").split(",").map((x) => x.trim().toUpperCase()).filter(Boolean));
  if (!countries.size || !Number.isSafeInteger(cap) || cap <= 0 || !process.env.SMS_LEDGER_SECRET) return { blocked: "SMS configuration" };
  const dry = dryRun || mode !== "on" || process.env.VERCEL_ENV !== "production";
  if (!dry && (!/^AC[a-f\d]{32}$/i.test(process.env.TWILIO_ACCOUNT_SID || "") || !process.env.TWILIO_AUTH_TOKEN ||
      !/^MG[a-f\d]{32}$/i.test(process.env.TWILIO_MESSAGING_SERVICE_SID || ""))) return { blocked: "Twilio configuration" };
  const db = supabase();
  const [signup, orders] = await Promise.all([
    db.from("launch_signups").select("email,phone", { count: "exact" })
      .eq("launch", SMS_LIST).eq("sms_consent", true).eq("consent_text", SMS_CONSENT)
      .not("phone", "is", null).lt("created_at", LAUNCH.early).order("created_at").order("id"),
    db.from("orders").select("email", { count: "exact" }).eq("funnel", "midi-drums-bible").eq("status", "succeeded"),
  ]);
  if (signup.error || orders.error || signup.data.length !== signup.count || orders.data.length !== orders.count) {
    throw new Error("Incomplete SMS audience");
  }
  const buyers = new Set<string>(orders.data.map((x) => String(x.email).toLowerCase()));
  const phones = candidates(signup.data, buyers, countries);
  const report = { step: due.step, dry, eligible: 0, accepted: 0, failed: 0, skipped: 0 };
  for (const phone of phones.slice(0, cap)) {
    if (Date.now() - start > 15_000 || Date.now() >= due.end) break;
    const name = pathFor(phone);
    if (await present("stops", name) || await present(due.step, name)) { report.skipped++; continue; }
    report.eligible++;
    if (dry) continue;
    const key = due.step + "/" + name;
    if (!await record(key, "claimed")) { report.skipped++; continue; }
    // Never auto-retry a timeout. The provider may already have accepted the message.
    const status = await send(phone, due).catch(() => "unknown");
    if (status === "accepted") report.accepted++; else report.failed++;
    await record(key, status, true);
  }
  return report;
}
