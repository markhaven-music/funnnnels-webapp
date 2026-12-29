import { NextResponse } from "next/server";
import { launchLink, launchNow } from "@/app/free/bible/launch";
import { INVITE_COOKIE, invitationFor, readInvite } from "@/lib/bibleInvites";

// Exchange the invitation before any analytics or media scripts load. Never
// accept an arbitrary return URL or forward a token to the next page.
const allowed = /^\/(?:free\/bible\/(?:[1-4]|notify)|midi-drums-bible(?:\/order|#(?:oracle|psalms|swing|get|faq))?)$/;

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const token = params.get("i");
  const id = readInvite(token);
  const access = id ? await invitationFor(id).catch(() => null) : null;
  const to = params.get("to") ?? "";
  const [path, anchor] = (access && allowed.test(to) ? to : "/midi-drums-bible").split("#");
  const destination = launchLink(path, Object.fromEntries(params));
  const ended = id && !access ? (destination.includes("?") ? "&" : "?") + "ended=1" : "";
  const location = destination + ended + (anchor ? "#" + anchor : "");
  const res = new NextResponse(null, { status: 303, headers: {
    location, "cache-control": "private, no-store", "referrer-policy": "no-referrer",
  } });
  if (access && token) res.cookies.set(INVITE_COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/",
    maxAge: Math.ceil((access.series.close - launchNow()) / 1000),
  });
  return res;
}
