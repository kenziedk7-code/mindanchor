// Stripe webhook handler.
// This is imported by serve.ts for raw body access (needed for signature verification).
// TanStack Start's createServerFn parses the body before we can verify it,
// so we handle webhooks at the HTTP server level in serve.ts.
//
// The serve.ts intercepts POST /api/stripe/webhook and calls handleWebhook directly.

import { execute } from "~/db.server";
import { verifyWebhookSignature, stripeConfigured } from "~/lib/stripe";

export async function handleWebhook(
  body: string,
  signature: string,
): Promise<{ status: number; body: object }> {
  if (!stripeConfigured()) {
    return { status: 503, body: { error: "Stripe not configured" } };
  }

  let event;
  try {
    event = verifyWebhookSignature({ body, signature });
  } catch (err: any) {
    console.error("[stripe] webhook signature verification failed:", err.message);
    return { status: 400, body: { error: "Invalid signature" } };
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        const userId = session.metadata?.userId;
        const tier = session.metadata?.tier;
        const customerId =
          typeof session.customer === "string" ? session.customer : null;

        if (userId && tier) {
          execute(
            "UPDATE users SET subscription_tier = ?, stripe_customer_id = ?, updated_at = datetime('now') WHERE id = ?",
            [tier, customerId, userId],
          );
          console.log(
            `[stripe] Upgraded user ${userId} to ${tier}, customer: ${customerId}`,
          );
        }
        break;
      }

      case "customer.subscription.deleted": {
        const sub = event.data.object;
        const customerId =
          typeof sub.customer === "string" ? sub.customer : null;

        if (customerId) {
          const updated = execute(
            "UPDATE users SET subscription_tier = 'free', updated_at = datetime('now') WHERE stripe_customer_id = ? AND subscription_tier != 'free'",
            [customerId],
          );
          if (updated > 0) {
            console.log(
              `[stripe] Reverted subscription for customer ${customerId} to free`,
            );
          }
        }
        break;
      }

      case "customer.subscription.updated": {
        const sub = event.data.object;
        console.log(
          `[stripe] Subscription updated: ${sub.id}, status: ${sub.status}`,
        );
        break;
      }

      default:
        console.log(`[stripe] Unhandled event type: ${event.type}`);
    }
  } catch (err: any) {
    console.error("[stripe] webhook handler error:", err.message);
    return { status: 500, body: { error: "Internal error" } };
  }

  return { status: 200, body: { received: true } };
}
