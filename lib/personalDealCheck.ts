import { createHash } from "node:crypto";
import type { Product } from "@/lib/funnels";
import type { Launch } from "@/lib/launch";
import { dealByCode, dealLive } from "@/lib/personalDeals";

// The checkout's side of lib/personalDeals.ts: the personal price for the order whose variant is the deal's code,
// only for the deal's funnel, the deal's email and before `until`. Server only (node:crypto).

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

/**
 * The product priced for this order. An order without a deal code gets `f` as it is. One with a code gets the
 * personal price (as an early-bird launch ending at `until`, so lib/funnels.ts orderAmount charges it), or an error
 * to show when the code is used past its date or with another email.
 */
export function withPersonalDeal<P extends Product | undefined>(f: P, variant: unknown, email: string, now = Date.now()): { f: P; error?: string } {
  const d = dealByCode(variant);
  if (!f || !d || f.slug !== d.funnel || f.kind !== "code") return { f };
  if (!dealLive(d, now)) return { f, error: "This personal price has expired. Reply to our support email and we'll help." };
  if (sha256(email.trim().toLowerCase()) !== d.emailSha256) {
    return { f, error: "This price is reserved for the email address it was sent to. Please enter that email." };
  }
  const launch: Launch = { id: d.code, waitlistAt: "2026-01-01T00:00:00Z", cartOpenAt: "2026-01-01T00:00:00Z", earlyBirdEndAt: d.until, early: d.price, waitlistTag: "" };
  return { f: { ...f, launch } };
}
