/**
 * Cloudflare D1 (SQLite) behind the same `Db` interface as Postgres and PGlite.
 *
 * The app's queries are written once with Postgres-style placeholders ($1, $2 …) in SQL that is
 * valid for both engines (no casts, no interval arithmetic: cutoffs are computed in JavaScript).
 * This adapter turns each $n into a positional "?" and orders the values to match, which every
 * SQLite engine accepts, including D1.
 *
 * D1 has no interactive transactions. Nothing in the app needs one (migrations run through
 * `wrangler d1 migrations apply`).
 */
import type { Db } from "./client";

/** The part of the D1 binding the app uses. */
export interface D1Like {
  prepare(sql: string): {
    bind(...values: unknown[]): {
      all(): Promise<{ results?: unknown[]; meta?: { changes?: number } }>;
    };
  };
}

/** "… $2 … $1 … $2" with [a, b] becomes "… ? … ? … ?" with [b, a, b]. */
export function toPositional(sql: string, params: readonly unknown[] = []): { sql: string; values: unknown[] } {
  const values: unknown[] = [];
  const out = sql.replace(/\$(\d+)/g, (_match, n: string) => {
    const index = Number(n) - 1;
    if (index < 0 || index >= params.length) throw new RangeError(`SQL uses $${n} but only ${params.length} value(s) were given`);
    values.push(params[index]);
    return "?";
  });
  return { sql: out, values };
}

export function d1Db(d1: D1Like): Db {
  return {
    async query<T = Record<string, unknown>>(sql: string, params?: unknown[]) {
      const { sql: positional, values } = toPositional(sql, params);
      const result = await d1.prepare(positional).bind(...values).all();
      const rows = (result.results ?? []) as T[];
      return { rows, rowCount: rows.length > 0 ? rows.length : (result.meta?.changes ?? 0) };
    },
    async transaction() {
      throw new Error("D1 does not support interactive transactions");
    },
  };
}
