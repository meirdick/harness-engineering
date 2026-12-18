import { DatabaseSync } from "node:sqlite";
import type { SqlAdapter } from "./fts-index.js";

/**
 * Node.js 22+ built-in `node:sqlite` synchronous adapter implementing `SqlAdapter`.
 * NOTE: `node:sqlite` enforces SQLITE_DQS=0 — always use single quotes for SQL string literals.
 */
export function createNodeSqliteAdapter(dbPath = ":memory:"): SqlAdapter & { close(): void } {
  const db = new DatabaseSync(dbPath);
  return {
    exec(sql: string, ...params: unknown[]) {
      if (params.length === 0) {
        db.exec(sql);
      } else {
        const stmt = db.prepare(sql);
        stmt.run(...(params as Array<null | number | bigint | string | Uint8Array>));
      }
    },
    query<T extends Record<string, unknown>>(sql: string, ...params: unknown[]): T[] {
      const stmt = db.prepare(sql);
      return stmt.all(...(params as Array<null | number | bigint | string | Uint8Array>)) as T[];
    },
    close() {
      db.close();
    },
  };
}
