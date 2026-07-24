// Production server for the built site. The TanStack Start build emits a portable
// fetch handler (dist/server/server.js) plus static client assets (dist/client);
// this wraps them in a Bun server on port 3000 — static files first, SSR for the
// rest. Run `bun run build` before starting. Restart it with `bun run publish`.
//
// Starting a new instance supersedes the old one: it frees the port no matter
// which user owns the current server (provisioning starts it as `engine`; a team
// member's `bun run publish` runs as their own user), so publish never collides
// with an already-running server. Every sandbox user has passwordless sudo, so
// the takeover works across user boundaries.
import handler from "./dist/server/server.js";

// Pinned, NOT read from the environment. The published preview URL
// (<label>.<PUBLIC_SITE_DOMAIN>) is reverse-proxied to 0.0.0.0:3000 inside the
// sandbox, so the default site MUST bind there. Bun auto-loads .env files, so
// honouring process.env.PORT/HOST would let a stray env var or a .env in the site
// dir silently move the site off :3000 (or onto loopback) and break the public URL.
const PORT = 3000;
const HOST = "0.0.0.0";
const CLIENT_DIR = `${import.meta.dir}/dist/client`;

// Free PORT regardless of which user owns the current listener. lsof runs under
// sudo so it can see (and the kill can signal) a process owned by another user;
// the loop waits for the socket to actually release before we bind.
const freePort =
  `for _ in $(seq 1 25); do ` +
  `pids=$(lsof -t -iTCP:${String(PORT)} -sTCP:LISTEN 2>/dev/null || true); ` +
  `if [ -z "$pids" ]; then exit 0; fi; ` +
  `kill $pids 2>/dev/null || true; sleep 0.2; ` +
  `done`;

// Lazy-loaded Stripe instance for webhook processing
let _stripePromise: Promise<any> | null = null;
function getStripe() {
  if (!_stripePromise) {
    _stripePromise = import("stripe").then((m) => {
      const key = process.env.STRIPE_SECRET_KEY;
      if (!key) throw new Error("STRIPE_SECRET_KEY missing");
      return new m.default(key);
    });
  }
  return _stripePromise;
}

async function handleStripeWebhook(req: Request): Promise<Response> {
  const signature = req.headers.get("stripe-signature");
  if (!signature) {
    return new Response(JSON.stringify({ error: "Missing stripe-signature" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return new Response(JSON.stringify({ error: "Webhook not configured" }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    });
  }

  let body: string;
  try {
    body = await req.text();
  } catch {
    return new Response(JSON.stringify({ error: "Bad request" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  let event;
  try {
    const stripe = await getStripe();
    event = stripe.webhooks.constructEvent(body, signature, webhookSecret);
  } catch (err: any) {
    console.error("[stripe] signature verification failed:", err.message);
    return new Response(JSON.stringify({ error: "Invalid signature" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Process webhook events — uses the same SQLite DB as the app
  try {
    const { getDb } = await import("./dist/server/server.js").then((m: any) => {
      // The SSR bundle doesn't export getDb directly, so we handle DB via a
      // standalone approach using the same db.server module.
      // We import db operations through the built server since it bundles everything.
      return {};
    }).catch(() => ({}));

    // Direct SQLite access for webhook processing
    const { Database } = await import("bun:sqlite");
    const dbPath = `${import.meta.dir}/.data/mindanchor.db`;
    const db = new Database(dbPath);

    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        const userId = session.metadata?.userId;
        const tier = session.metadata?.tier;
        const customerId =
          typeof session.customer === "string" ? session.customer : null;

        if (userId && tier) {
          db.run(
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
          const result = db.run(
            "UPDATE users SET subscription_tier = 'free', updated_at = datetime('now') WHERE stripe_customer_id = ? AND subscription_tier != 'free'",
            [customerId],
          );
          if (result.changes > 0) {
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

    db.close();
  } catch (err: any) {
    console.error("[stripe] webhook processing error:", err.message);
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  return new Response(JSON.stringify({ received: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

// Take over the port, re-freeing and retrying if another publish grabbed it in the
// gap between freeing and binding (last publish wins). Bun.serve throws EADDRINUSE
// synchronously, so without this a raced publish would die while the shell already
// reported success.
for (let attempt = 1; ; attempt++) {
  await Bun.$`sudo sh -c ${freePort}`.quiet().nothrow();
  try {
    Bun.serve({
      port: PORT,
      hostname: HOST,
      async fetch(req) {
        const { pathname } = new URL(req.url);

        // Stripe webhook — handle before SSR for raw body access
        if (pathname === "/api/stripe/webhook" && req.method === "POST") {
          return handleStripeWebhook(req);
        }

        // Static files
        if (pathname !== "/") {
          const file = Bun.file(CLIENT_DIR + pathname);
          if (await file.exists()) return new Response(file);
        }

        // SSR handler
        return (
          handler as { fetch: (r: Request) => Response | Promise<Response> }
        ).fetch(req);
      },
    });
    break;
  } catch (err) {
    if (attempt >= 10) throw err;
    await Bun.sleep(200);
  }
}

console.log(`team-site serving on http://${HOST}:${String(PORT)}`);
