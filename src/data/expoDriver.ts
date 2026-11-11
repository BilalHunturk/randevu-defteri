import * as SQLite from 'expo-sqlite';

import { serializeTransactions, type SqlDriver, type SqlParam } from './driver';

/** SqlDriver'ın telefondaki (expo-sqlite) uygulaması. */
export async function createExpoDriver(dbName: string): Promise<SqlDriver> {
  const db = await SQLite.openDatabaseAsync(dbName);
  return serializeTransactions({
    exec: (sql) => db.execAsync(sql),
    async run(sql, params: SqlParam[] = []) {
      await db.runAsync(sql, params);
    },
    all: <T>(sql: string, params: SqlParam[] = []) => db.getAllAsync<T>(sql, params),
    transaction: (fn) => db.withTransactionAsync(fn),
  });
}
