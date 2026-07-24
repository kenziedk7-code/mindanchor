import Stripe from "stripe";

let _stripe: Stripe | null = null;

export function getStripe(): Stripe {
  if (!_stripe) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) {
      throw new Error("STRIPE_SECRET_KEY is not configured");
    }
    _stripe = new Stripe(key, {
      apiVersion: "2023-10-16" as any, // latest stable at integration time
    });
  }
  return _stripe;
}

export function stripeConfigured(): boolean {
  return !!process.env.STRIPE_SECRET_KEY;
}

const BASE_URL =
  process.env.NODE_ENV === "production"
    ? process.env.BASE_URL || "https://mindanchor.app"
    : process.env.BASE_URL || "http://localhost:3000";

export interface CreateCheckoutOptions {
  userId: string;
  email: string;
  priceId: string;
  tier: "monthly" | "annual";
}

export async function createCheckoutSession(opts: CreateCheckoutOptions) {
  const stripe = getStripe();

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer_email: opts.email,
    line_items: [
      {
        price: opts.priceId,
        quantity: 1,
      },
    ],
    metadata: {
      userId: opts.userId,
      tier: opts.tier,
    },
    success_url: `${BASE_URL}/app?checkout=success`,
    cancel_url: `${BASE_URL}/pricing?checkout=cancelled`,
    allow_promotion_codes: true,
    billing_address_collection: "auto",
  });

  return session;
}

export async function createCustomerPortalSession(customerId: string) {
  const stripe = getStripe();

  const session = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: `${BASE_URL}/app/settings`,
  });

  return session;
}

export function verifyWebhookSignature({
  body,
  signature,
}: {
  body: string;
  signature: string;
}): Stripe.Event {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    throw new Error("STRIPE_WEBHOOK_SECRET is not configured");
  }

  const stripe = getStripe();
  return stripe.webhooks.constructEvent(body, signature, secret);
}
