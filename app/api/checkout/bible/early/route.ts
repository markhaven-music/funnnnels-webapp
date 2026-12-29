import { launchNow } from "@/app/free/bible/launch";
import { bibleAccess } from "@/lib/bibleGate";
import { EARLY_LIST } from "@/lib/bibleInvites";
import { supabase } from "@/lib/supabase";

// A deliberate one-click reservation for the invited address. Neither a
// December list credential nor a typed address grants access.
export async function POST(req: Request) {
  if (!req.headers.get("content-type")?.startsWith("application/json") ||
      (await req.json().catch(() => null))?.reserve !== true) {
    return Response.json({ error: "Open your personal invitation." }, { status: 410 });
  }
  const access = await bibleAccess();
  if (!access || launchNow() >= access.series.early) {
    return Response.json({ error: "Early registration has ended for this invitation." }, { status: 410 });
  }
  const { error } = await supabase().from("launch_signups").upsert({
    launch: EARLY_LIST, email: access.email, page: "/free/bible/notify", utm: {},
  }, { onConflict: "launch,email", ignoreDuplicates: true });
  return error
    ? Response.json({ error: "We couldn’t save your spot. Please try again." }, { status: 503 })
    : Response.json({ ok: true });
}
