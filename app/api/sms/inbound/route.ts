import { suppressPhone, validInbound, wantsStop } from "@/lib/launchSms";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (!req.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) return new Response(null, { status: 415 });
  const params = new URLSearchParams(await req.text());
  const fields = Object.fromEntries(params);
  if (params.size !== Object.keys(fields).length || !validInbound(fields, req.headers.get("x-twilio-signature"))) {
    return new Response(null, { status: 403 });
  }
  if (wantsStop(fields)) {
    if (!/^\+[1-9]\d{7,14}$/.test(fields.From)) return new Response(null, { status: 400 });
    try {
      await suppressPhone(fields.From);
    } catch {
      return new Response(null, { status: 503 });
    }
  }
  // The Messaging Service handles keyword responses, including HELP.
  return new Response("<Response/>", { headers: { "Content-Type": "text/xml" } });
}
