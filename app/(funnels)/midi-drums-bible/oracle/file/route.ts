import { presignedDownload, r2Configured } from "@/lib/r2";
import { beatOf, objectOf, readPass } from "../access";

export const runtime = "nodejs";

// /midi-drums-bible/oracle/file?t=<pass>&b=<style>-<beat>&f=<file number>|mp3
// One MIDI file of the pack (or a beat's MP3 preview) for whoever holds an ORACLE pass (../access.ts): a redirect
// to the file in the private R2 bucket, signed for 10 minutes. Never cached: the link inside expires.
export async function GET(req: Request) {
  const url = new URL(req.url);
  if (!readPass(url.searchParams.get("t"))) {
    return new Response("This link has expired. Open ORACLE again from your account or your download email.", { status: 403 });
  }
  const beat = beatOf(url.searchParams.get("b") ?? "");
  const f = url.searchParams.get("f") ?? "";
  const file = beat && (f === "mp3" ? objectOf(beat, "mp3") : /^\d{1,2}$/.test(f) ? objectOf(beat, Number(f)) : null);
  if (!file) return new Response("No such file.", { status: 404 });
  if (!r2Configured()) return new Response("Files are not available right now.", { status: 503 });
  return new Response(null, {
    status: 302,
    headers: { Location: presignedDownload(file.key, file.name, 600), "Cache-Control": "private, no-store" },
  });
}
