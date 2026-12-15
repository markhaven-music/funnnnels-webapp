import { NextResponse } from "next/server";
import { listConversations, supportConfigured } from "@/lib/support";
import { getOverview } from "@/lib/supportOverview";
import { needsOwner } from "@/lib/supportAgent";

export const runtime = "nodejs";

// Dashboard → Support: the conversations (lib/support.ts) and `needsYou`, the
// ones waiting on the owner (lib/supportAgent.ts needsOwner: escalations he
// hasn't answered, and emails the agent didn't take). ?count=1 gives only
// that count, for the sidebar badge (`unread` kept as the key the sidebar reads).
async function needing() {
  const [conversations, overview] = await Promise.all([listConversations(), getOverview()]);
  const spam = new Set(overview.items.filter((i) => i.priority === "ignore").map((i) => i.customer));
  return { conversations, needsYou: [...(await needsOwner(conversations, spam))] };
}

export async function GET(req: Request) {
  if (new URL(req.url).searchParams.get("count") === "1") {
    try {
      return NextResponse.json({ unread: (await needing()).needsYou.length });
    } catch {
      return NextResponse.json({ unread: 0 });
    }
  }
  const { conversations, needsYou } = await needing();
  return NextResponse.json({ configured: supportConfigured(), conversations, needsYou });
}
