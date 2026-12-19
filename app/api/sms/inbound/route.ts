import { supabase } from "@/lib/supabase";
import { twilioSignatureOk } from "@/lib/sms";

export const runtime = "nodejs";

// Twilio's incoming-message webhook for the Messaging Service (set it to https://funnnnels.com/api/sms/inbound).
// Twilio already answers STOP / HELP and blocks the number itself (Advanced Opt-Out); this keeps our own record
// in sms_optouts so lib/launchSms.ts never even tries, and START (or UNSTOP) takes the number back.
const STOP = new Set(["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT", "OPTOUT", "REVOKE"]);
const START = new Set(["START", "UNSTOP", "YES"]);

export async function POST(req: Request) {
  const params = Object.fromEntries(new URLSearchParams(await req.text())) as Record<string, string>;
  const proto = req.headers.get("x-forwarded-proto") ?? "https";
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const url = `${proto}://${host}${new URL(req.url).pathname}`;
  if (!twilioSignatureOk(url, params, req.headers.get("x-twilio-signature"))) return new Response("Forbidden", { status: 403 });
  const phone = params.From;
  const word = (params.Body ?? "").trim().toUpperCase();
  if (phone && STOP.has(word)) await supabase().from("sms_optouts").upsert({ phone, keyword: word });
  else if (phone && START.has(word)) await supabase().from("sms_optouts").delete().eq("phone", phone);
  // Empty TwiML: Twilio's own opt-out reply is the only answer the person gets.
  return new Response("<Response></Response>", { headers: { "Content-Type": "text/xml" } });
}
