import { Client } from "pg";
import { MIGRATIONS } from "./migrations";

/**
 * Minimal database interface shared by node-postgres (production, Neon/Postgres) and
 * PGlite (tests and zero-setup local runs). One connection per request: Cloudflare
 * Workers forbid reusing a connection across requests.
 */
export interface Queryable {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
}

export interface Db extends Queryable {
  transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>;
}

// ---------- node-postgres ----------

function pgDb(client: Client): Db {
  const query: Queryable["query"] = async (sql, params) => {
    const r = await client.query(sql, params as unknown[] | undefined);
    return { rows: r.rows, rowCount: r.rowCount ?? r.rows.length };
  };
  let inTx = false;
  return {
    query,
    async transaction(fn) {
      if (inTx) throw new Error("Nested transactions are not supported");
      inTx = true;
      await client.query("BEGIN");
      try {
        const result = await fn({ query });
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      } finally {
        inTx = false;
      }
    },
  };
}

// ---------- PGlite ----------

interface PGliteLike {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[]; affectedRows?: number }>;
  transaction<T>(fn: (tx: { query: PGliteLike["query"] }) => Promise<T>): Promise<T>;
  exec(sql: string): Promise<unknown>;
  waitReady?: Promise<void>;
}

/** Wrap a PGlite instance (also used directly by tests). */
export function pgliteDb(pg: PGliteLike): Db {
  const wrap =
    (q: PGliteLike["query"]): Queryable["query"] =>
    async (sql, params) => {
      const r = await q(sql, params);
      return { rows: r.rows as never[], rowCount: r.affectedRows ?? r.rows.length };
    };
  return {
    query: wrap(pg.query.bind(pg)),
    transaction: (fn) => pg.transaction((tx) => fn({ query: wrap(tx.query.bind(tx)) })),
  };
}

const PGLITE_PREFIX = "pglite:";
const globalForPglite = globalThis as unknown as { __trainrefundPglite?: Map<string, Promise<Db>> };

async function openPglite(url: string): Promise<Db> {
  const target = url.slice(PGLITE_PREFIX.length) || "memory";
  globalForPglite.__trainrefundPglite ??= new Map();
  const cache = globalForPglite.__trainrefundPglite;
  let db = cache.get(target);
  if (!db) {
    db = (async () => {
      // Hidden from bundlers: PGlite is a local/dev-only dependency and must never be
      // bundled into the Cloudflare Worker.
      const specifier = "@electric-sql/pglite";
      const mod = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ specifier)) as {
        PGlite: new (dataDir?: string) => PGliteLike;
      };
      if (target !== "memory") {
        const fsSpecifier = "node:fs/promises";
        const fs = (await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ fsSpecifier)) as {
          mkdir(path: string, opts: { recursive: boolean }): Promise<unknown>;
        };
        await fs.mkdir(target, { recursive: true });
      }
      const pg = new mod.PGlite(target === "memory" ? undefined : target);
      await pg.waitReady;
      const wrapped = pgliteDb(pg);
      await runMigrations(wrapped); // local convenience: always migrated
      return wrapped;
    })();
    cache.set(target, db);
    // Do not keep a failed open around; the next request retries.
    db.catch(() => cache.delete(target));
  }
  return db;
}

// ---------- Entry points ----------

/**
 * Run `fn` with a database connection for DATABASE_URL and release it afterwards.
 * `postgres://…` uses node-postgres; `pglite:memory` or `pglite:./.data/pglite` uses PGlite.
 */
export async function withDb<T>(url: string, fn: (db: Db) => Promise<T>): Promise<T> {
  if (url.startsWith(PGLITE_PREFIX)) return fn(await openPglite(url));
  const client = new Client({ connectionString: url, connectionTimeoutMillis: 8_000 });
  await client.connect();
  try {
    return await fn(pgDb(client));
  } finally {
    await client.end().catch(() => undefined);
  }
}

/** Apply pending migrations in order. Idempotent. */
export async function runMigrations(db: Db): Promise<number[]> {
  await db.query(
    "CREATE TABLE IF NOT EXISTS schema_migrations (version integer PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())",
  );
  const done = new Set(
    (await db.query<{ version: number }>("SELECT version FROM schema_migrations")).rows.map((r) => Number(r.version)),
  );
  const applied: number[] = [];
  for (const m of MIGRATIONS) {
    if (done.has(m.version)) continue;
    await db.transaction(async (tx) => {
      for (const statement of m.statements) await tx.query(statement);
      await tx.query("INSERT INTO schema_migrations (version) VALUES ($1)", [m.version]);
    });
    applied.push(m.version);
  }
  return applied;
}

export function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: string }).code === "23505";
}
