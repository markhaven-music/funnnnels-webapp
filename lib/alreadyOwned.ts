import { ACCOUNT_URL } from "@/lib/account";
import { ownsFunnelProduct } from "@/lib/catalog";

/**
 * Nobody pays twice for what they already have (2026-12-11, a Jazz MIDI Pack paid
 * twice in 70 seconds: "Sì, sistemalo"). Asked by the order pages' card and PayPal
 * routes before anything is charged: the email already owns the funnel's product →
 * the message the order form shows (its URL becomes a link there), else null.
 * Preview deploys run test orders with the owner's own email, so they skip it.
 */
export async function alreadyOwnedError(email: string, funnel: { slug: string; product: string }): Promise<string | null> {
  if (process.env.VERCEL_ENV === "preview") return null;
  if (!(await ownsFunnelProduct(email, funnel.slug))) return null;
  return `The ${funnel.product} is already yours on this email, so we stopped this payment. Your files are waiting in your account: ${ACCOUNT_URL}`;
}
