import { CLOCKS, clockGif } from "@/lib/emailClock";
import { readEg } from "@/lib/bibleEvergreen";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The countdown image in the launch emails (lib/emailClock.ts), at m.thegrind.studio/api/checkout/countdown?c=bible:
// the brand domain forwards /api/checkout/* here. Never cached, so every open is drawn with the time left then.
// ?c=eg&t=<token>: the MIDI DRUMS BIBLE evergreen launch, to this reader's own deadline (lib/bibleEvergreen.ts).
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const c = q.get("c") ?? "";
  const close = c === "eg" ? readEg(q.get("t"))?.closes : CLOCKS[c] ? Date.parse(CLOCKS[c].close) : undefined;
  if (close === undefined) return new Response("Unknown countdown", { status: 404, headers: { "cache-control": "no-store" } });
  const gif = clockGif(close - Date.now());
  return new Response(new Uint8Array(gif), {
    headers: {
      "content-type": "image/gif",
      "content-length": String(gif.length),
      "cache-control": "no-store, no-cache, must-revalidate, private, max-age=0",
      expires: "0",
    },
  });
}
