import type { SqlDriver } from './driver';

const V1 = `
CREATE TABLE appointments (
  id TEXT PRIMARY KEY NOT NULL, date TEXT NOT NULL,
  start_minutes INTEGER NOT NULL, duration_minutes INTEGER NOT NULL,
  text TEXT NOT NULL, search_text TEXT NOT NULL,
  phone TEXT, address TEXT, price REAL,
  status TEXT NOT NULL DEFAULT 'planned',
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
CREATE INDEX idx_appointments_date ON appointments(date);
CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
PRAGMA user_version = 1;
`;

/** Tabloları kurar. Sürüm PRAGMA user_version ile izlenir; tekrar çağrılabilir. */
export async function migrate(db: SqlDriver): Promise<void> {
  const rows = await db.all<{ user_version: number }>('PRAGMA user_version');
  const version = rows[0]?.user_version ?? 0;
  if (version < 1) {
    await db.transaction(() => db.exec(V1));
  }
}
