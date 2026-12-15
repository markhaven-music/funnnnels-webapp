import { presignedDownload, r2Configured } from "@/lib/r2";
import { beatOf, objectOf } from "../oracle/access";

export const runtime = "nodejs";

// /midi-drums-bible/listen?b=<style>-<beat>
// The MP3 preview of one beat of the pack, for anyone: the sales page's style boxes open their 40 beats to hear
// (../StyleWall.tsx). Only the preview leaves this way, never a MIDI file (those are ORACLE's, for buyers:
// ../oracle/file/route.ts). A redirect to the file in the private R2 bucket, signed for 10 minutes; never cached,
// the link inside expires.
export async function GET(req: Request) {
  const beat = beatOf(new URL(req.url).searchParams.get("b") ?? "");
  const file = beat && objectOf(beat, "mp3");
  if (!file) return new Response("No such beat.", { status: 404 });
  if (!r2Configured()) return new Response("Previews are not available right now.", { status: 503 });
  return new Response(null, {
    status: 302,
    headers: { Location: presignedDownload(file.key, file.name, 600), "Cache-Control": "private, no-store" },
  });
}
