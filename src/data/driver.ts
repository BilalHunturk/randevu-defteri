export type SqlParam = string | number | null;

/**
 * Depoların ihtiyaç duyduğu en küçük SQLite arayüzü. Telefonda expo-sqlite,
 * testlerde sql.js bu arayüzü uygular.
 */
export interface SqlDriver {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlParam[]): Promise<void>;
  all<T>(sql: string, params?: SqlParam[]): Promise<T[]>;
  transaction(fn: () => Promise<void>): Promise<void>;
}
