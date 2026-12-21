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

/**
 * Saatsiz kayıt, firma bağlantısı ve taslak işareti. SQLite NOT NULL kısıtını sonradan
 * kaldıramadığı için tablo yeniden kurulur; eski satırlar olduğu gibi kopyalanır.
 */
const V2 = `
CREATE TABLE appointments_v2 (
  id TEXT PRIMARY KEY NOT NULL, date TEXT NOT NULL,
  start_minutes INTEGER, duration_minutes INTEGER,
  text TEXT NOT NULL, search_text TEXT NOT NULL,
  phone TEXT, address TEXT, price REAL,
  status TEXT NOT NULL DEFAULT 'planned',
  firm_id TEXT, is_draft INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
INSERT INTO appointments_v2 (id, date, start_minutes, duration_minutes, text, search_text, phone, address, price,
  status, firm_id, is_draft, created_at, updated_at, deleted_at)
  SELECT id, date, start_minutes, duration_minutes, text, search_text, phone, address, price,
  status, NULL, 0, created_at, updated_at, deleted_at FROM appointments;
DROP TABLE appointments;
ALTER TABLE appointments_v2 RENAME TO appointments;
CREATE INDEX idx_appointments_date ON appointments(date);
CREATE INDEX idx_appointments_firm ON appointments(firm_id);
CREATE TABLE firms (
  id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, search_text TEXT NOT NULL,
  phone TEXT, address TEXT, note TEXT,
  monthly INTEGER NOT NULL DEFAULT 1, last_visit_hint TEXT, waiting_since TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT);
PRAGMA user_version = 2;
`;

const STEPS = [V1, V2];
export const LATEST_VERSION = STEPS.length;

/**
 * Tabloları kurar. Sürüm PRAGMA user_version ile izlenir; tekrar çağrılabilir.
 * `target` yalnızca testler içindir (eski sürüm bir veritabanı kurmak için).
 */
export async function migrate(db: SqlDriver, target = LATEST_VERSION): Promise<void> {
  const rows = await db.all<{ user_version: number }>('PRAGMA user_version');
  let version = rows[0]?.user_version ?? 0;
  while (version < target) {
    const sql = STEPS[version];
    await db.transaction(() => db.exec(sql));
    version += 1;
  }
}
