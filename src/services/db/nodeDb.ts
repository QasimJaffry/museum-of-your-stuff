import type { SqlDb, SqlValue } from './types';

/**
 * A SqlDb backed by Node's built-in SQLite. Used by the tests, the eval
 * runner and scripts. Never bundled into the app: nothing under app/ or the
 * features imports it.
 */
interface NodeStatement {
  run(...params: SqlValue[]): { changes: number | bigint };
  all(...params: SqlValue[]): unknown[];
  get(...params: SqlValue[]): unknown;
}
interface NodeDatabase {
  exec(sql: string): void;
  prepare(sql: string): NodeStatement;
}

export function nodeDb(path = ':memory:'): SqlDb {
  // Loaded lazily and by a computed name so Metro never tries to resolve it.
  const moduleName = 'node:sqlite';
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- a static import would make Metro bundle node:sqlite
  const { DatabaseSync } = require(moduleName) as {
    DatabaseSync: new (path: string) => NodeDatabase;
  };
  const database = new DatabaseSync(path);
  let inTransaction = false;
  return {
    execAsync: async (sql) => database.exec(sql),
    runAsync: async (sql, params = []) => ({
      changes: Number(database.prepare(sql).run(...params).changes),
    }),
    getAllAsync: async <T>(sql: string, params: SqlValue[] = []) =>
      database
        .prepare(sql)
        .all(...params)
        .map((row) => ({ ...(row as object) })) as T[],
    getFirstAsync: async <T>(sql: string, params: SqlValue[] = []) => {
      const row = database.prepare(sql).get(...params);
      return row === undefined ? null : ({ ...(row as object) } as T);
    },
    withTransactionAsync: async (task) => {
      // expo-sqlite does not nest transactions; fail loudly here if code tries to.
      if (inTransaction) throw new Error('Nested transaction.');
      inTransaction = true;
      database.exec('BEGIN');
      try {
        await task();
        database.exec('COMMIT');
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      } finally {
        inTransaction = false;
      }
    },
  };
}
