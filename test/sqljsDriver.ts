import initSqlJs from 'sql.js';

import type { SqlDriver, SqlParam } from '../src/data/driver';

/** Bellekte, her çağrıda boş bir SQLite veritabanı (yalnızca testler için). */
export async function createTestDriver(): Promise<SqlDriver> {
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  return {
    async exec(sql) {
      db.run(sql);
    },
    async run(sql, params = []) {
      db.run(sql, params);
    },
    async all<T>(sql: string, params: SqlParam[] = []) {
      const stmt = db.prepare(sql);
      try {
        stmt.bind(params);
        const rows: T[] = [];
        while (stmt.step()) rows.push(stmt.getAsObject() as T);
        return rows;
      } finally {
        stmt.free();
      }
    },
    async transaction(fn) {
      db.run('BEGIN');
      try {
        await fn();
        db.run('COMMIT');
      } catch (e) {
        db.run('ROLLBACK');
        throw e;
      }
    },
  };
}
