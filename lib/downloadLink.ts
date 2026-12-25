import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// Big zips reach the buyer through Vercel's CDN, not through a function
// (2026-12-25). From 2026-12-08 every zip streamed through the download route
// itself (lib/catalog.ts deliver), so it came from our own domain. But a
// function keeps what storage sends it until the buyer's connection takes it:
// on Christmas morning a Jazz buyer started four downloads within 30 seconds
// (the 1 GB bonuses among them), they shared one instance, and it ran out of
// memory and was killed with all four still running (the same error once on
// 2026-12-15).
//
// Now the route checks the order and answers a redirect to its own address with
// ?dl=<this token>; proxy.ts reads the token and rewrites the request to the
// storage link inside it, so Vercel's CDN fetches the file and passes it on,
// Range requests included, while the browser still shows our domain. The token
// is the storage link encrypted (AES-256-GCM), so nobody sees or edits the
// storage address, and proxy.ts only follows links to our storage hosts.

/** How long a download link works: long enough to resume a 2 GB zip on a slow line. */
export const LINK_SECONDS = 12 * 60 * 60;

function key(): Buffer | null {
  const secret = process.env.DOWNLOAD_LINK_SECRET || process.env.R2_SECRET_ACCESS_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  return secret ? createHash("sha256").update(`funnnnels-download-link:${secret}`).digest() : null;
}

const b64url = (b: Buffer) => b.toString("base64url");

/** The token for a storage link, or null when no secret is set (the caller then streams as before). */
export function sealLink(link: string, seconds = LINK_SECONDS): string | null {
  const k = key();
  if (!k) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", k, iv);
  const body = Buffer.concat([cipher.update(JSON.stringify({ u: link, e: Math.floor(Date.now() / 1000) + seconds }), "utf8"), cipher.final()]);
  return b64url(Buffer.concat([iv, cipher.getAuthTag(), body]));
}

/** Hosts a token may point at: R2's S3 address and our Supabase project's storage. */
function allowedHost(host: string): boolean {
  if (host.endsWith(".r2.cloudflarestorage.com")) return true;
  const supa = process.env.NEXT_PUBLIC_SUPABASE_URL;
  try {
    return Boolean(supa) && host === new URL(supa!).host;
  } catch {
    return false;
  }
}

/** The storage link inside a token, or null if it is forged, edited, expired or points elsewhere. */
export function openLink(token: string): string | null {
  const k = key();
  if (!k || !/^[A-Za-z0-9_-]{40,4000}$/.test(token)) return null;
  try {
    const raw = Buffer.from(token, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", k, raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    const json = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
    const { u, e } = JSON.parse(json) as { u?: unknown; e?: unknown };
    if (typeof u !== "string" || typeof e !== "number" || e < Date.now() / 1000) return null;
    const url = new URL(u);
    return url.protocol === "https:" && allowedHost(url.host) ? u : null;
  } catch {
    return null;
  }
}
