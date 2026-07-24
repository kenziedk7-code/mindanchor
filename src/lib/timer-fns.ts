import { createServerFn } from "@tanstack/react-start";
import { getCookie } from "@tanstack/start-server-core";
import { queryAll, queryOne, execute, executeInsert } from "~/db.server";
import { verifyToken, COOKIE_NAME } from "~/lib/auth.server";

async function getUserId(): Promise<string> {
  const token = getCookie(COOKIE_NAME);
  if (!token) throw new Error("Unauthorized");
  const user = await verifyToken(token);
  if (!user) throw new Error("Unauthorized");
  return user.id;
}

async function getUserTier(): Promise<string> {
  const token = getCookie(COOKIE_NAME);
  if (!token) throw new Error("Unauthorized");
  const user = await verifyToken(token);
  if (!user) throw new Error("Unauthorized");
  const row = queryOne<{ subscription_tier: string }>(
    "SELECT subscription_tier FROM users WHERE id = ?",
    [user.id],
  );
  return row?.subscription_tier ?? "free";
}

export interface TimerPreset {
  id: string;
  user_id: string;
  label: string;
  duration_secs: number;
  color: string;
  created_at: string;
}

export interface TimerSession {
  id: string;
  user_id: string;
  preset_id: string | null;
  task_id: string | null;
  duration_secs: number;
  actual_secs: number | null;
  completed: number;
  started_at: string;
  ended_at: string | null;
}

// ---- list presets ----

export const listPresets = createServerFn({ method: "GET" }).handler(async () => {
  const userId = await getUserId();
  const presets = queryAll<TimerPreset>(
    "SELECT * FROM timer_presets WHERE user_id = ? ORDER BY created_at ASC",
    [userId],
  );
  return presets;
});

// ---- get preset count ----

export const getPresetCount = createServerFn({ method: "GET" }).handler(async () => {
  const userId = await getUserId();
  const row = queryOne<{ cnt: number }>(
    "SELECT COUNT(*) as cnt FROM timer_presets WHERE user_id = ?",
    [userId],
  );
  return row?.cnt ?? 0;
});

// ---- create preset ----

export const createPreset = createServerFn({ method: "POST" })
  .validator(
    (d: unknown) =>
      d as { label: string; durationSecs: number; color: string },
  )
  .handler(async ({ data }) => {
    const userId = await getUserId();
    const tier = await getUserTier();

    // Free tier limit: max 3 presets
    if (tier === "free") {
      const row = queryOne<{ cnt: number }>(
        "SELECT COUNT(*) as cnt FROM timer_presets WHERE user_id = ?",
        [userId],
      );
      if ((row?.cnt ?? 0) >= 3) {
        return { error: "Free tier limit reached (3 presets). Upgrade to add more." };
      }
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const label = data.label.trim();
    const durationSecs = Math.max(1, Math.floor(data.durationSecs));
    const color = data.color || "indigo";

    executeInsert(
      `INSERT INTO timer_presets (id, user_id, label, duration_secs, color, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, userId, label, durationSecs, color, now],
    );

    const preset = queryOne<TimerPreset>(
      "SELECT * FROM timer_presets WHERE id = ?",
      [id],
    );
    return { preset };
  });

// ---- delete preset ----

export const deletePreset = createServerFn({ method: "DELETE" })
  .validator((d: unknown) => d as { id: string })
  .handler(async ({ data }) => {
    const userId = await getUserId();
    const existing = queryOne<TimerPreset>(
      "SELECT * FROM timer_presets WHERE id = ? AND user_id = ?",
      [data.id, userId],
    );
    if (!existing) return { error: "Preset not found" };

    execute("DELETE FROM timer_presets WHERE id = ? AND user_id = ?", [
      data.id,
      userId,
    ]);
    return { success: true };
  });

// ---- get active session ----

export const getActiveSession = createServerFn({ method: "GET" }).handler(
  async () => {
    const userId = await getUserId();
    const session = queryOne<TimerSession>(
      "SELECT * FROM timer_sessions WHERE user_id = ? AND completed = 0 ORDER BY started_at DESC LIMIT 1",
      [userId],
    );
    return session;
  },
);

// ---- start session ----

export const startSession = createServerFn({ method: "POST" })
  .validator(
    (d: unknown) =>
      d as { presetId: string | null; durationSecs: number },
  )
  .handler(async ({ data }) => {
    const userId = await getUserId();
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    executeInsert(
      `INSERT INTO timer_sessions (id, user_id, preset_id, duration_secs, completed, started_at)
       VALUES (?, ?, ?, ?, 0, ?)`,
      [id, userId, data.presetId, data.durationSecs, now],
    );

    const session = queryOne<TimerSession>(
      "SELECT * FROM timer_sessions WHERE id = ?",
      [id],
    );
    return { session };
  });

// ---- complete session ----

export const completeSession = createServerFn({ method: "POST" })
  .validator((d: unknown) => d as { id: string; actualSecs: number })
  .handler(async ({ data }) => {
    const userId = await getUserId();
    const now = new Date().toISOString();

    execute(
      `UPDATE timer_sessions
       SET completed = 1, actual_secs = ?, ended_at = ?
       WHERE id = ? AND user_id = ?`,
      [data.actualSecs, now, data.id, userId],
    );

    return { success: true };
  });
