import { createServerFn } from "@tanstack/react-start";
import { getCookie } from "@tanstack/start-server-core";
import { queryAll, queryOne, execute, executeInsert } from "~/db.server";
import { verifyToken, COOKIE_NAME } from "~/lib/auth.server";

// ---- helpers ----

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

// ---- types ----

export interface Room {
  id: string;
  user_id: string;
  name: string;
  latitude: number | null;
  longitude: number | null;
  radius_meters: number;
  created_at: string;
  updated_at: string;
  reminder_count?: number;
}

export interface RoomReminder {
  id: string;
  room_id: string;
  user_id: string;
  message: string;
  enabled: number;
  last_triggered_at: string | null;
  created_at: string;
  updated_at: string;
}

// ---- list rooms ----

export const listRoomsFn = createServerFn({ method: "GET" }).handler(async () => {
  const userId = await getUserId();
  const rooms = queryAll<Room>(
    `SELECT r.*, 
      (SELECT COUNT(*) FROM room_reminders WHERE room_id = r.id) as reminder_count
     FROM rooms r 
     WHERE r.user_id = ? 
     ORDER BY r.created_at ASC`,
    [userId],
  );
  return rooms;
});

// ---- get room count ----

export const getRoomCountFn = createServerFn({ method: "GET" }).handler(async () => {
  const userId = await getUserId();
  const row = queryOne<{ cnt: number }>(
    "SELECT COUNT(*) as cnt FROM rooms WHERE user_id = ?",
    [userId],
  );
  return row?.cnt ?? 0;
});

// ---- create room ----

export const createRoomFn = createServerFn({ method: "POST" })
  .validator(
    (d: unknown) =>
      d as {
        name: string;
        latitude?: number | null;
        longitude?: number | null;
        radiusMeters?: number;
      },
  )
  .handler(async ({ data }) => {
    const userId = await getUserId();
    const tier = await getUserTier();

    // Free tier limit: max 3 rooms
    if (tier === "free") {
      const row = queryOne<{ cnt: number }>(
        "SELECT COUNT(*) as cnt FROM rooms WHERE user_id = ?",
        [userId],
      );
      if ((row?.cnt ?? 0) >= 3) {
        return {
          error: "Free tier limit reached (3 rooms). Upgrade to add more.",
        };
      }
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const name = data.name.trim();
    const radiusMeters = Math.max(5, Math.min(50, data.radiusMeters ?? 15));

    executeInsert(
      `INSERT INTO rooms (id, user_id, name, latitude, longitude, radius_meters, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        userId,
        name,
        data.latitude ?? null,
        data.longitude ?? null,
        radiusMeters,
        now,
        now,
      ],
    );

    const room = queryOne<Room>("SELECT * FROM rooms WHERE id = ?", [id]);
    return { room: { ...room, reminder_count: 0 } };
  });

// ---- update room ----

export const updateRoomFn = createServerFn({ method: "PATCH" })
  .validator(
    (d: unknown) =>
      d as {
        id: string;
        name?: string;
        latitude?: number | null;
        longitude?: number | null;
        radiusMeters?: number;
      },
  )
  .handler(async ({ data }) => {
    const userId = await getUserId();

    const existing = queryOne<Room>(
      "SELECT * FROM rooms WHERE id = ? AND user_id = ?",
      [data.id, userId],
    );
    if (!existing) return { error: "Room not found" };

    const updates: string[] = [];
    const values: unknown[] = [];

    if (data.name !== undefined) {
      updates.push("name = ?");
      values.push(data.name.trim());
    }
    if (data.latitude !== undefined) {
      updates.push("latitude = ?");
      values.push(data.latitude);
    }
    if (data.longitude !== undefined) {
      updates.push("longitude = ?");
      values.push(data.longitude);
    }
    if (data.radiusMeters !== undefined) {
      updates.push("radius_meters = ?");
      values.push(Math.max(5, Math.min(50, data.radiusMeters)));
    }

    if (updates.length === 0) return { room: existing };

    updates.push("updated_at = ?");
    values.push(new Date().toISOString());
    values.push(data.id);
    values.push(userId);

    execute(
      `UPDATE rooms SET ${updates.join(", ")} WHERE id = ? AND user_id = ?`,
      values,
    );

    const room = queryOne<Room>("SELECT * FROM rooms WHERE id = ?", [data.id]);
    return { room };
  });

// ---- delete room ----

export const deleteRoomFn = createServerFn({ method: "DELETE" })
  .validator((d: unknown) => d as { id: string })
  .handler(async ({ data }) => {
    const userId = await getUserId();
    const existing = queryOne<Room>(
      "SELECT * FROM rooms WHERE id = ? AND user_id = ?",
      [data.id, userId],
    );
    if (!existing) return { error: "Room not found" };

    execute("DELETE FROM rooms WHERE id = ? AND user_id = ?", [
      data.id,
      userId,
    ]);
    return { success: true };
  });

// ---- list reminders ----

export const listRemindersFn = createServerFn({ method: "GET" })
  .validator((d: unknown) => d as { roomId: string })
  .handler(async ({ data }) => {
    const userId = await getUserId();

    // verify room belongs to user
    const room = queryOne<Room>(
      "SELECT * FROM rooms WHERE id = ? AND user_id = ?",
      [data.roomId, userId],
    );
    if (!room) return [];

    const reminders = queryAll<RoomReminder>(
      "SELECT * FROM room_reminders WHERE room_id = ? AND user_id = ? ORDER BY created_at ASC",
      [data.roomId, userId],
    );
    return reminders;
  });

// ---- create reminder ----

export const createReminderFn = createServerFn({ method: "POST" })
  .validator((d: unknown) => d as { roomId: string; message: string })
  .handler(async ({ data }) => {
    const userId = await getUserId();

    // verify room belongs to user
    const room = queryOne<Room>(
      "SELECT * FROM rooms WHERE id = ? AND user_id = ?",
      [data.roomId, userId],
    );
    if (!room) return { error: "Room not found" };

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const message = data.message.trim();

    executeInsert(
      `INSERT INTO room_reminders (id, room_id, user_id, message, enabled, created_at, updated_at)
       VALUES (?, ?, ?, ?, 1, ?, ?)`,
      [id, data.roomId, userId, message, now, now],
    );

    const reminder = queryOne<RoomReminder>(
      "SELECT * FROM room_reminders WHERE id = ?",
      [id],
    );
    return { reminder };
  });

// ---- update reminder ----

export const updateReminderFn = createServerFn({ method: "PATCH" })
  .validator(
    (d: unknown) =>
      d as {
        id: string;
        message?: string;
        enabled?: boolean;
      },
  )
  .handler(async ({ data }) => {
    const userId = await getUserId();

    const existing = queryOne<RoomReminder>(
      "SELECT * FROM room_reminders WHERE id = ? AND user_id = ?",
      [data.id, userId],
    );
    if (!existing) return { error: "Reminder not found" };

    const updates: string[] = [];
    const values: unknown[] = [];

    if (data.message !== undefined) {
      updates.push("message = ?");
      values.push(data.message.trim());
    }
    if (data.enabled !== undefined) {
      updates.push("enabled = ?");
      values.push(data.enabled ? 1 : 0);
    }

    if (updates.length === 0) return { reminder: existing };

    updates.push("updated_at = ?");
    values.push(new Date().toISOString());
    values.push(data.id);
    values.push(userId);

    execute(
      `UPDATE room_reminders SET ${updates.join(", ")} WHERE id = ? AND user_id = ?`,
      values,
    );

    const reminder = queryOne<RoomReminder>(
      "SELECT * FROM room_reminders WHERE id = ?",
      [data.id],
    );
    return { reminder };
  });

// ---- delete reminder ----

export const deleteReminderFn = createServerFn({ method: "DELETE" })
  .validator((d: unknown) => d as { id: string })
  .handler(async ({ data }) => {
    const userId = await getUserId();
    const existing = queryOne<RoomReminder>(
      "SELECT * FROM room_reminders WHERE id = ? AND user_id = ?",
      [data.id, userId],
    );
    if (!existing) return { error: "Reminder not found" };

    execute("DELETE FROM room_reminders WHERE id = ? AND user_id = ?", [
      data.id,
      userId,
    ]);
    return { success: true };
  });

// ---- acknowledge reminder ----

export const acknowledgeReminderFn = createServerFn({ method: "POST" })
  .validator((d: unknown) => d as { id: string })
  .handler(async ({ data }) => {
    const userId = await getUserId();
    const now = new Date().toISOString();

    execute(
      "UPDATE room_reminders SET last_triggered_at = ? WHERE id = ? AND user_id = ?",
      [now, data.id, userId],
    );
    return { success: true };
  });
