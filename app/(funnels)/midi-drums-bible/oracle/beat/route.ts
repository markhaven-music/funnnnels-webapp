import { beatOf, filesOf, readPass } from "../access";

export const runtime = "nodejs";

// /midi-drums-bible/oracle/beat?t=<pass>&b=<style>-<beat>: the beat's MIDI files, as "<folder>/<what>" (their
// number in this list is what ../file takes). For ORACLE pass holders only (../access.ts).
export async function GET(req: Request) {
  const url = new URL(req.url);
  if (!readPass(url.searchParams.get("t"))) return Response.json({ error: "expired" }, { status: 403 });
  const beat = beatOf(url.searchParams.get("b") ?? "");
  if (!beat) return Response.json({ error: "not found" }, { status: 404 });
  return Response.json({ base: beat.base, files: filesOf(beat.base) }, { headers: { "Cache-Control": "private, max-age=3600" } });
}
