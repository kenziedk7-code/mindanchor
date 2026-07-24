import { Database } from "bun:sqlite";

const DB_PATH = `${import.meta.dir}/../.data/mindanchor.db`;

let _db: Database | null = null;
let _migrated = false;

function ensureDir() {
  const dir = `${import.meta.dir}/../.data`;
  Bun.spawnSync({
    cmd: ["mkdir", "-p", dir],
    stdout: "ignore",
    stderr: "ignore",
  });
}

export function getDb(): Database {
  if (!_db) {
    ensureDir();
    _db = new Database(DB_PATH);
    _db.exec("PRAGMA journal_mode=WAL");
    _db.exec("PRAGMA foreign_keys=ON");
    if (!_migrated) {
      _migrated = true;
      runMigrations(_db);
    }
  }
  return _db;
}

function runMigrations(db: Database) {
  const existing = db
    .prepare("SELECT name FROM _migrations WHERE name = 'v1'")
    .get() as { name: string } | null;
  if (existing) return;

  db.exec(`
    CREATE TABLE IF NOT EXISTS _migrations (
      name TEXT PRIMARY KEY,
      run_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL DEFAULT '',
      subscription_tier TEXT NOT NULL DEFAULT 'free',
      stripe_customer_id TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      notes TEXT,
      priority TEXT NOT NULL DEFAULT 'medium',
      status TEXT NOT NULL DEFAULT 'todo',
      due_date TEXT,
      estimated_minutes INTEGER,
      room_id TEXT REFERENCES rooms(id) ON DELETE SET NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS timer_presets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      duration_secs INTEGER NOT NULL,
      color TEXT NOT NULL DEFAULT 'indigo',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS timer_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      preset_id TEXT REFERENCES timer_presets(id) ON DELETE SET NULL,
      task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
      duration_secs INTEGER NOT NULL,
      actual_secs INTEGER,
      completed INTEGER NOT NULL DEFAULT 0,
      started_at TEXT NOT NULL DEFAULT (datetime('now')),
      ended_at TEXT
    );

    CREATE TABLE IF NOT EXISTS rooms (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      latitude REAL,
      longitude REAL,
      radius_meters INTEGER NOT NULL DEFAULT 15,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS room_reminders (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      message TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      last_triggered_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_tasks_user_id ON tasks(user_id);
    CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(user_id, status);
    CREATE INDEX IF NOT EXISTS idx_timer_presets_user_id ON timer_presets(user_id);
    CREATE INDEX IF NOT EXISTS idx_timer_sessions_user_id ON timer_sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_rooms_user_id ON rooms(user_id);
    CREATE INDEX IF NOT EXISTS idx_room_reminders_room_id ON room_reminders(room_id);
    CREATE INDEX IF NOT EXISTS idx_room_reminders_user_id ON room_reminders(user_id);
  `);

  db.exec("INSERT INTO _migrations (name) VALUES ('v1')");
  console.log("[migrate] Database schema v1 applied.");
}

export function queryAll<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
): T[] {
  const db = getDb();
  const stmt = db.prepare(sql);
  return stmt.all(...params) as T[];
}

export function queryOne<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
): T | null {
  const db = getDb();
  const stmt = db.prepare(sql);
  return (stmt.get(...params) as T) ?? null;
}

export function execute(sql: string, params: unknown[] = []): number {
  const db = getDb();
  const stmt = db.prepare(sql);
  const result = stmt.run(...params);
  return result.changes;
}

export function executeInsert(sql: string, params: unknown[] = []): number {
  const db = getDb();
  const stmt = db.prepare(sql);
  const result = stmt.run(...params);
  return Number(result.lastInsertRowid);
}
