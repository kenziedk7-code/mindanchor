import { createServerFn } from "@tanstack/react-start";
import { getCookie } from "@tanstack/start-server-core";
import { queryOne } from "~/db.server";
import { verifyToken, COOKIE_NAME } from "~/lib/auth.server";

// ---- helpers ----

async function getUserId(): Promise<string> {
  const token = getCookie(COOKIE_NAME);
  if (!token) throw new Error("Unauthorized");
  const user = await verifyToken(token);
  if (!user) throw new Error("Unauthorized");
  return user.id;
}

// ---- get subscription info ----

export const getSubscriptionInfoFn = createServerFn({ method: "GET" }).handler(
  async () => {
    const userId = await getUserId();
    const row = queryOne<{
      subscription_tier: string;
    }>(
      "SELECT subscription_tier FROM users WHERE id = ?",
      [userId],
    );

    return {
      tier: row?.subscription_tier ?? "free",
    };
  },
);
