import { clockGif, emailClock } from "@/lib/emailClock";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The countdown image in the launch emails (lib/emailClock.ts), at m.thegrind.studio/api/checkout/countdown?c=bible:
// the brand domain forwards /api/checkout/* here. Never cached, so every open is drawn with the time left then.
export async function GET(req: Request) {
  const clock = emailClock(new URL(req.url).searchParams.get("c") ?? "");
  if (!clock) return new Response("Unknown countdown", { status: 404, headers: { "cache-control": "no-store" } });
  const gif = clockGif(Date.parse(clock.close) - Date.now(), clock.cohort);
  return new Response(new Uint8Array(gif), {
    headers: {
      "content-type": "image/gif",
      "content-length": String(gif.length),
      "cache-control": "no-store, no-cache, must-revalidate, private, max-age=0",
      expires: "0",
    },
  });
}
