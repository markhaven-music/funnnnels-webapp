import { createHmac, timingSafeEqual } from "node:crypto";

// Text messages through Twilio (Messages API over fetch, no SDK, like lib/ses.ts).
// Sends through a Messaging Service, so Twilio picks the right sender per country (the US toll-free number,
// the "GrindStudio" alphanumeric ID where a country allows it) and handles STOP / HELP / START by itself
// (Advanced Opt-Out): a number that replied STOP is refused by Twilio (error 21610) even if we try.
//
// Env: TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_MESSAGING_SERVICE_SID.
// Off production (next dev, previews) no text reaches a real person: it goes to SMS_TEST_TO, or nowhere.

const PRODUCTION = process.env.VERCEL_ENV === "production";

export function smsConfigured(): boolean {
  return Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_MESSAGING_SERVICE_SID);
}

export type SmsSent = { id: string; to: string } | { skipped: string } | { failed: string; code?: number };

export async function sendSms(to: string, body: string): Promise<SmsSent> {
  if (!smsConfigured()) return { skipped: "Twilio is not set up (TWILIO_*)" };
  let dest = to;
  if (!PRODUCTION) {
    const test = process.env.SMS_TEST_TO;
    if (!test) return { skipped: `not production and SMS_TEST_TO unset (would go to ${to})` };
    dest = test;
  }
  const sid = process.env.TWILIO_ACCOUNT_SID!;
  const auth = Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64");
  const form = new URLSearchParams({ To: dest, MessagingServiceSid: process.env.TWILIO_MESSAGING_SERVICE_SID!, Body: body });
  const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
  });
  const d = (await r.json().catch(() => ({}))) as { sid?: string; code?: number; message?: string };
  if (!r.ok || !d.sid) return { failed: d.message || `Twilio HTTP ${r.status}`, code: d.code };
  return { id: d.sid, to: dest };
}

/** Twilio's X-Twilio-Signature on a webhook: base64 HMAC-SHA1 of the full URL + every POST param, sorted by name. */
export function twilioSignatureOk(url: string, params: Record<string, string>, signature: string | null): boolean {
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!token || !signature) return false;
  const data = url + Object.keys(params).sort().map((k) => k + params[k]).join("");
  const want = createHmac("sha1", token).update(data).digest();
  const got = Buffer.from(signature, "base64");
  return got.length === want.length && timingSafeEqual(got, want);
}

/** GSM-7 segments a body costs (160 chars, 153 each when split); anything outside GSM-7 falls to 70/67. */
export function smsSegments(body: string): number {
  const gsm = /^[@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&'()*+,\-./0-9:;<=>?¡A-ZÄÖÑÜ§¿a-zäöñüà^{}\\[~\]|€]*$/.test(body);
  const one = gsm ? 160 : 70, many = gsm ? 153 : 67;
  return body.length <= one ? 1 : Math.ceil(body.length / many);
}
