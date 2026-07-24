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

export interface Task {
  id: string;
  user_id: string;
  title: string;
  notes: string | null;
  priority: string;
  status: string;
  due_date: string | null;
  estimated_minutes: number | null;
  room_id: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Room {
  id: string;
  user_id: string;
  name: string;
}

// ---- get tasks ----

export const getTasksFn = createServerFn({ method: "GET" }).handler(async () => {
  const userId = await getUserId();
  const tasks = queryAll<Task>(
    "SELECT * FROM tasks WHERE user_id = ? ORDER BY sort_order ASC, created_at DESC",
    [userId],
  );
  return tasks;
});

// ---- create task ----

export const createTaskFn = createServerFn({ method: "POST" })
  .validator((d: unknown) => d as {
    title: string;
    priority?: string;
    room_id?: string | null;
    estimated_minutes?: number | null;
  })
  .handler(async ({ data }) => {
    const userId = await getUserId();
    const tier = await getUserTier();

    // free tier limit
    if (tier === "free") {
      const row = queryOne<{ cnt: number }>(
        "SELECT COUNT(*) as cnt FROM tasks WHERE user_id = ?",
        [userId],
      );
      if ((row?.cnt ?? 0) >= 15) {
        return { error: "Free tier limit reached (15 tasks). Upgrade to add more." };
      }
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const title = data.title.trim();
    const priority = data.priority ?? "medium";

    // get max sort_order
    const maxRow = queryOne<{ m: number }>(
      "SELECT COALESCE(MAX(sort_order), -1) as m FROM tasks WHERE user_id = ?",
      [userId],
    );
    const sortOrder = (maxRow?.m ?? -1) + 1;

    executeInsert(
      `INSERT INTO tasks (id, user_id, title, priority, status, room_id, estimated_minutes, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'todo', ?, ?, ?, ?, ?)`,
      [id, userId, title, priority, data.room_id ?? null, data.estimated_minutes ?? null, sortOrder, now, now],
    );

    const task = queryOne<Task>("SELECT * FROM tasks WHERE id = ?", [id]);
    return { task };
  });

// ---- update task ----

export const updateTaskFn = createServerFn({ method: "PATCH" })
  .validator((d: unknown) => d as {
    id: string;
    title?: string;
    notes?: string;
    priority?: string;
    status?: string;
    estimated_minutes?: number | null;
    room_id?: string | null;
  })
  .handler(async ({ data }) => {
    const userId = await getUserId();

    const existing = queryOne<Task>("SELECT * FROM tasks WHERE id = ? AND user_id = ?", [data.id, userId]);
    if (!existing) return { error: "Task not found" };

    const updates: string[] = [];
    const values: unknown[] = [];

    if (data.title !== undefined) {
      updates.push("title = ?");
      values.push(data.title.trim());
    }
    if (data.notes !== undefined) {
      updates.push("notes = ?");
      values.push(data.notes);
    }
    if (data.priority !== undefined) {
      updates.push("priority = ?");
      values.push(data.priority);
    }
    if (data.status !== undefined) {
      updates.push("status = ?");
      values.push(data.status);
    }
    if (data.estimated_minutes !== undefined) {
      updates.push("estimated_minutes = ?");
      values.push(data.estimated_minutes);
    }
    if (data.room_id !== undefined) {
      updates.push("room_id = ?");
      values.push(data.room_id);
    }

    if (updates.length === 0) return { task: existing };

    updates.push("updated_at = ?");
    values.push(new Date().toISOString());
    values.push(data.id);
    values.push(userId);

    execute(
      `UPDATE tasks SET ${updates.join(", ")} WHERE id = ? AND user_id = ?`,
      values,
    );

    const task = queryOne<Task>("SELECT * FROM tasks WHERE id = ?", [data.id]);
    return { task };
  });

// ---- delete task ----

export const deleteTaskFn = createServerFn({ method: "DELETE" })
  .validator((d: unknown) => d as { id: string })
  .handler(async ({ data }) => {
    const userId = await getUserId();
    const existing = queryOne<Task>("SELECT * FROM tasks WHERE id = ? AND user_id = ?", [data.id, userId]);
    if (!existing) return { error: "Task not found" };

    execute("DELETE FROM tasks WHERE id = ? AND user_id = ?", [data.id, userId]);
    return { success: true };
  });

// ---- brain dump ----

export const brainDumpFn = createServerFn({ method: "POST" })
  .validator((d: unknown) => d as { titles: string[] })
  .handler(async ({ data }) => {
    const userId = await getUserId();
    const tier = await getUserTier();
    const titles = data.titles.map((t) => t.trim()).filter((t) => t.length > 0);
    if (titles.length === 0) return { tasks: [] };

    // count existing
    const row = queryOne<{ cnt: number }>(
      "SELECT COUNT(*) as cnt FROM tasks WHERE user_id = ?",
      [userId],
    );
    const currentCount = row?.cnt ?? 0;

    // get max sort_order
    const maxRow = queryOne<{ m: number }>(
      "SELECT COALESCE(MAX(sort_order), -1) as m FROM tasks WHERE user_id = ?",
      [userId],
    );
    let sortOrder = (maxRow?.m ?? -1) + 1;

    const now = new Date().toISOString();
    const created: Task[] = [];

    for (const title of titles) {
      if (tier === "free" && currentCount + created.length >= 15) break;
      const id = crypto.randomUUID();
      executeInsert(
        `INSERT INTO tasks (id, user_id, title, priority, status, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, 'medium', 'todo', ?, ?, ?)`,
        [id, userId, title, sortOrder, now, now],
      );
      const task = queryOne<Task>("SELECT * FROM tasks WHERE id = ?", [id]);
      if (task) created.push(task);
      sortOrder++;
    }

    return { tasks: created };
  });

// ---- reorder tasks ----

export const reorderTasksFn = createServerFn({ method: "POST" })
  .validator((d: unknown) => d as { orderedIds: string[] })
  .handler(async ({ data }) => {
    const userId = await getUserId();
    for (let i = 0; i < data.orderedIds.length; i++) {
      execute("UPDATE tasks SET sort_order = ?, updated_at = ? WHERE id = ? AND user_id = ?", [
        i,
        new Date().toISOString(),
        data.orderedIds[i],
        userId,
      ]);
    }
    return { success: true };
  });

// ---- get rooms for dropdown ----

export const getRoomsFn = createServerFn({ method: "GET" }).handler(async () => {
  const userId = await getUserId();
  const rooms = queryAll<Room>(
    "SELECT id, user_id, name FROM rooms WHERE user_id = ? ORDER BY name ASC",
    [userId],
  );
  return rooms;
});

// ---- get tier info ----

export const getUserTierFn = createServerFn({ method: "GET" }).handler(async () => {
  const tier = await getUserTier();
  const row = queryOne<{ cnt: number }>(
    "SELECT COUNT(*) as cnt FROM tasks WHERE user_id = ?",
    [await getUserId()],
  );
  return { tier, taskCount: row?.cnt ?? 0 };
});
