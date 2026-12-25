import { createHash, createHmac, timingSafeEqual } from "node:crypto";

// Signing in to the dashboard (funnnnels.com): the password on /login becomes a signed cookie, read by proxy.ts on
// every request. One owner, one password (ADMIN_PASSWORD): no accounts table. The key mixes the password in, so
// changing it signs every browser out. It replaced the browser's own grey password box (Basic auth) on 2026-12-24
// ("possiamo avere un login normale?").

export const ADMIN_COOKIE = "fn_admin";
const DAYS = 90;
const RENEW_AFTER_DAYS = 1; // a browser in use gets a fresh 90 days, once a day at most

export const adminCookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: DAYS * 86_400,
} as const;

function mac(expires: string): Buffer {
  const secret = process.env.ACCOUNT_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("ACCOUNT_SECRET (or SUPABASE_SERVICE_ROLE_KEY) is not set");
  const key = createHmac("sha256", secret).update(`funnnnels-dashboard-v1:${process.env.ADMIN_PASSWORD ?? ""}`).digest();
  return createHmac("sha256", key).update(expires).digest();
}

/** The cookie's value: when it expires (ms), signed. */
export function newAdminSession(): string {
  const expires = String(Date.now() + DAYS * 86_400_000);
  return `${expires}.${mac(expires).toString("base64url")}`;
}

/** null: not signed in. `renew`: signed in, with a cookie old enough to replace. */
export function readAdminSession(value: string | undefined): { renew: boolean } | null {
  const [expires, sig] = (value ?? "").split(".");
  if (!/^\d{13}$/.test(expires) || !sig || !process.env.ADMIN_PASSWORD) return null;
  const got = Buffer.from(sig, "base64url");
  const want = mac(expires);
  if (got.length !== want.length || !timingSafeEqual(got, want)) return null;
  const left = Number(expires) - Date.now();
  return left > 0 ? { renew: left < (DAYS - RENEW_AFTER_DAYS) * 86_400_000 } : null;
}

export function isAdminPassword(given: unknown): boolean {
  const want = process.env.ADMIN_PASSWORD;
  if (!want || typeof given !== "string") return false;
  const hash = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(hash(given), hash(want));
}

/** Where to go after signing in: a path of this site, else the dashboard (never another site). */
export function safeNext(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/")) return "/";
  try {
    const url = new URL(next, "http://here");
    if (url.origin !== "http://here" || url.pathname === "/login" || url.pathname.startsWith("/api/")) return "/";
    // "/.//evil.com" comes back as "//evil.com", which a browser reads as another site
    return url.pathname.startsWith("//") ? "/" : url.pathname + url.search;
  } catch {
    return "/";
  }
}
