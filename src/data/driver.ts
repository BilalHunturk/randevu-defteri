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

/**
 * İşlemleri (transaction) sıraya sokar: biri bitmeden diğeri başlamaz.
 *
 * SQLite iç içe işlem kabul etmez. İki kayıt aynı ana denk gelirse (örneğin bir
 * düğmeye art arda hızlı basılınca) ikincisi "cannot start a transaction within a
 * transaction" hatası verir ve hatanın geri alması birincinin yazdıklarını da siler.
 */
export function serializeTransactions(driver: SqlDriver): SqlDriver {
  let tail: Promise<void> = Promise.resolve();
  return {
    exec: (sql) => driver.exec(sql),
    run: (sql, params) => driver.run(sql, params),
    all: (sql, params) => driver.all(sql, params),
    transaction(fn) {
      const result = tail.then(() => driver.transaction(fn));
      // Başarısız bir işlem sıradakileri engellemesin.
      tail = result.catch(() => {});
      return result;
    },
  };
}
