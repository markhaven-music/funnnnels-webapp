import { NextResponse } from "next/server";
import { getAnalytics, SalesUnavailable } from "@/lib/analytics";
import { isEra } from "@/lib/bfEra";
import { isScope } from "@/lib/launchApart";
import { rangeParam } from "@/lib/range";

export const runtime = "nodejs";

// Dashboard → Analytics, ?range= one of lib/range.ts RANGES, ?era= regular | bf | all (lib/bfEra.ts;
// left out: all). Behind ADMIN_PASSWORD like every non-public route (proxy.ts).
export async function GET(req: Request) {
  const era = new URL(req.url).searchParams.get("era");
  // &scope= everyday | everything, in place of the era: without or with the launches and Black Friday (lib/launchApart.ts).
  const scope = new URL(req.url).searchParams.get("scope");
  try {
    return NextResponse.json(await getAnalytics(rangeParam(req.url), { era: isEra(era) ? era : "all", scope: isScope(scope) ? scope : undefined }), { headers: { "cache-control": "no-store" } });
  } catch (err) {
    // Not every order loaded: no numbers rather than wrong ones.
    if (err instanceof SalesUnavailable) return NextResponse.json({ error: err.message }, { status: 503, headers: { "cache-control": "no-store" } });
    throw err;
  }
}
