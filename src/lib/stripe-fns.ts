import { createServerFn } from "@tanstack/react-start";
import { getCookie } from "@tanstack/start-server-core";
import { queryOne } from "~/db.server";
import { verifyToken, COOKIE_NAME } from "~/lib/auth.server";
import {
  createCheckoutSession,
  createCustomerPortalSession,
  stripeConfigured,
} from "~/lib/stripe";

// ---- helpers ----

async function getUserId(): Promise<string> {
  const token = getCookie(COOKIE_NAME);
  if (!token) throw new Error("Unauthorized");
  const user = await verifyToken(token);
  if (!user) throw new Error("Unauthorized");
  return user.id;
}

async function getAuthUser() {
  const token = getCookie(COOKIE_NAME);
  if (!token) throw new Error("Unauthorized");
  const user = await verifyToken(token);
  if (!user) throw new Error("Unauthorized");
  return user;
}

// ---- Price IDs ----
// These are placeholder IDs — replace with real Stripe Price IDs after creating
// products in the Stripe dashboard.
export const PRICE_MONTHLY =
  process.env.STRIPE_PRICE_MONTHLY || "price_monthly_placeholder";
export const PRICE_ANNUAL =
  process.env.STRIPE_PRICE_ANNUAL || "price_annual_placeholder";

// ---- check if Stripe is configured (public, no auth needed) ----

export const getStripeStatusFn = createServerFn({ method: "GET" }).handler(
  async () => {
    return { configured: stripeConfigured() };
  },
);

// ---- create checkout session ----

export const createCheckoutFn = createServerFn({ method: "POST" })
  .validator(
    (d: unknown) => d as { priceId: string; tier: "monthly" | "annual" },
  )
  .handler(async ({ data }) => {
    if (!stripeConfigured()) {
      return { error: "Stripe is not configured yet. Please try again later." };
    }

    const user = await getAuthUser();
    const priceId = data.priceId;
    const tier = data.tier;

    if (!priceId || !tier) {
      return { error: "Invalid subscription selection." };
    }

    try {
      const session = await createCheckoutSession({
        userId: user.id,
        email: user.email,
        priceId,
        tier,
      });

      return { url: session.url };
    } catch (err: any) {
      console.error("[stripe] checkout error:", err.message);
      return {
        error:
          "Could not start checkout. Please try again or contact support.",
      };
    }
  });

// ---- create customer portal session ----

export const createPortalFn = createServerFn({ method: "POST" }).handler(
  async () => {
    if (!stripeConfigured()) {
      return { error: "Stripe is not configured yet." };
    }

    const userId = await getUserId();

    const userRow = queryOne<{ stripe_customer_id: string | null }>(
      "SELECT stripe_customer_id FROM users WHERE id = ?",
      [userId],
    );

    if (!userRow?.stripe_customer_id) {
      return { error: "No subscription found." };
    }

    try {
      const session = await createCustomerPortalSession(
        userRow.stripe_customer_id,
      );
      return { url: session.url };
    } catch (err: any) {
      console.error("[stripe] portal error:", err.message);
      return {
        error:
          "Could not open subscription management. Please try again.",
      };
    }
  },
);

// ---- get subscription info ----

export const getSubscriptionInfoFn = createServerFn({ method: "GET" }).handler(
  async () => {
    const userId = await getUserId();
    const row = queryOne<{
      subscription_tier: string;
      stripe_customer_id: string | null;
    }>(
      "SELECT subscription_tier, stripe_customer_id FROM users WHERE id = ?",
      [userId],
    );

    return {
      tier: row?.subscription_tier ?? "free",
      hasStripeCustomer: !!row?.stripe_customer_id,
      stripeConfigured: stripeConfigured(),
    };
  },
);
