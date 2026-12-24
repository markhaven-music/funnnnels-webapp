import { NextResponse } from "next/server";
import { ADMIN_COOKIE, adminCookie, isAdminPassword, newAdminSession } from "@/lib/adminSession";

// The dashboard's sign-in (app/login): POST { password } → the session cookie; DELETE → signed out.

// Wrong passwords per address, counted in this server instance's memory: enough to slow down guessing.
const MAX_WRONG = 10;
const WINDOW_MS = 10 * 60_000;
const wrong = new Map<string, { count: number; until: number }>();

export async function POST(req: Request) {
  if (!process.env.ADMIN_PASSWORD) return NextResponse.json({ error: "off" }, { status: 503 });

  const ip = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
  const now = Date.now();
  for (const [k, v] of wrong) if (v.until < now) wrong.delete(k);
  const tries = wrong.get(ip);
  if (tries && tries.count >= MAX_WRONG) return NextResponse.json({ error: "wait" }, { status: 429 });

  const body = await req.json().catch(() => null);
  if (!isAdminPassword(body?.password)) {
    wrong.set(ip, { count: (tries?.count ?? 0) + 1, until: now + WINDOW_MS });
    await new Promise((r) => setTimeout(r, 500));
    return NextResponse.json({ error: "wrong" }, { status: 401 });
  }

  wrong.delete(ip);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, newAdminSession(), adminCookie);
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, "", { ...adminCookie, maxAge: 0 });
  return res;
}
