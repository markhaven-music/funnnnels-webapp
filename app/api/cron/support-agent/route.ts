import { runSupportAgent } from "@/lib/supportAgent";
import { getThread, reply } from "@/lib/support";
import { isEmail } from "@/lib/contacts";

export const runtime = "nodejs";
export const maxDuration = 60;

// The support agent (lib/supportAgent.ts), called every 5 minutes by Supabase
// pg_cron (db/support-agent.sql) with `Authorization: Bearer $CRON_SECRET`.
//
// ?send_draft=<customer email>&len=<draft length>: sends that conversation's saved draft (support_threads.draft,
// the reply the owner already approved) and nothing else; `len` must match, so a draft changed since it was
// approved is not sent. Same secret, so it can be fired from SQL with pg_net (the secret stays in Vault).
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  const q = new URL(req.url).searchParams;
  const c = q.get("send_draft");
  if (c !== null) {
    if (!isEmail(c)) return Response.json({ error: "bad address" }, { status: 400 });
    const draft = (await getThread(c)).draft?.trim();
    if (!draft) return Response.json({ error: "no draft" }, { status: 404 });
    if (String(draft.length) !== q.get("len")) return Response.json({ error: "draft changed", len: draft.length }, { status: 409 });
    try {
      const message = await reply(c, draft);
      return Response.json({ sent: true, to: c, id: message.id });
    } catch (err) {
      console.error("support draft send failed", err);
      return Response.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
    }
  }
  try {
    const report = await runSupportAgent({ budgetMs: 40_000 });
    if (report.handled.length) console.log("support agent", JSON.stringify(report));
    return Response.json(report);
  } catch (err) {
    console.error("support agent run failed", err);
    return Response.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
