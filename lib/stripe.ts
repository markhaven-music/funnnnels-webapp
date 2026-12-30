import Stripe from "stripe";

// Server-side Stripe client. Created on first use so pages still build and
// render without keys; the checkout shows "payments not connected" instead.
let client: Stripe | null = null;

export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY);
}

export function stripe(): Stripe {
  if (client) return client;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  client = new Stripe(key);
  return client;
}

/**
 * A Stripe call that waits its turn: when Stripe says "too many requests" (searches: 20 a second for the whole
 * account) it's asked again after 0.4 s, 0.8 s, 1.6 s… The Stripe client itself never asks again after that answer.
 */
export async function patiently<T>(ask: () => Promise<T>, tries = 6): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await ask();
    } catch (err) {
      if ((err as { statusCode?: number }).statusCode !== 429 || i >= tries) throw err;
      await new Promise((r) => setTimeout(r, 400 * 2 ** (i - 1) * (0.75 + Math.random() / 2)));
    }
  }
}
