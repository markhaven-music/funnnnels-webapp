import { runSupportAgent } from "@/lib/supportAgent";

export const runtime = "nodejs";
export const maxDuration = 60;

// The support agent (lib/supportAgent.ts), called every 5 minutes by Supabase
// pg_cron (db/support-agent.sql) with `Authorization: Bearer $CRON_SECRET`.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Unauthorized", { status: 401 });
  try {
    const report = await runSupportAgent({ budgetMs: 40_000 });
    if (report.handled.length) console.log("support agent", JSON.stringify(report));
    return Response.json(report);
  } catch (err) {
    console.error("support agent run failed", err);
    return Response.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
