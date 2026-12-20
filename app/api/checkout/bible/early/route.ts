import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { isEmail } from "@/lib/contacts";
import { EARLY_COOKIE, EARLY_FLAG, onTheList, signEarly } from "@/lib/bibleGate";
import { LAUNCH } from "@/app/free/bible/launch";

export const runtime = "nodejs";

// The MIDI DRUMS BIBLE early-access check: the visitor types the email they joined the list with;
// on the list → a signed cookie (lib/bibleGate.ts) lets this browser buy from 11 AM New York,
// 1 hour before everyone. Off the list → a plain answer, no cookie.
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  // Keep the link credential in the scheduled email only. This is its SHA-256 digest.
  const byLink = typeof b.key === "string" && b.key.length === 43 &&
    createHash("sha256").update(b.key).digest("hex") === "12d15ad0125e9ff6169bdbfc45a9f37e1625f9bc0a62fc8ed0c138347178d251";
  const email = byLink ? "list-link" : String(b.email ?? "").trim().toLowerCase();
  if (byLink) return letIn(email);
  if (!isEmail(email)) return NextResponse.json({ error: "That email doesn't look right." }, { status: 400 });
  try {
    if (!(await onTheList(email))) {
      return NextResponse.json({ error: "That email isn't on the early-access list. Everyone gets in at 12 PM New York." }, { status: 404 });
    }
  } catch (err) {
    console.error("bible early check failed", err);
    return NextResponse.json({ error: "We couldn't check the list just now. Try again in a minute." }, { status: 503 });
  }
  return letIn(email);
}

function letIn(email: string) {
  const res = NextResponse.json({ ok: true });
  const expires = new Date(LAUNCH.close);
  res.cookies.set(EARLY_COOKIE, signEarly(email), { httpOnly: true, secure: true, sameSite: "lax", path: "/", expires });
  res.cookies.set(EARLY_FLAG, "1", { secure: true, sameSite: "lax", path: "/", expires });
  return res;
}
