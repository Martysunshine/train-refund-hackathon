/**
 * The one way the app opens its database:
 *  - production on Cloudflare: the D1 binding "DB" (DB_BACKEND=d1, set in wrangler.jsonc);
 *  - local runs and tests: DATABASE_URL (PGlite, or Postgres).
 * Server only.
 */
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { ServerEnv } from "@/lib/config/env";
import type { Db } from "./client";
import { withDb } from "./client";
import { type D1Like, d1Db } from "./d1";

export async function withDatabase<T>(env: ServerEnv, fn: (db: Db) => Promise<T>): Promise<T> {
  if (env.DB_BACKEND === "d1") {
    const { env: bindings } = await getCloudflareContext({ async: true });
    const d1 = (bindings as unknown as { DB?: D1Like }).DB;
    if (!d1) throw new Error("DB_BACKEND=d1 but the D1 binding DB is missing");
    return fn(d1Db(d1));
  }
  if (env.DATABASE_URL) return withDb(env.DATABASE_URL, fn);
  throw new Error("No database configured");
}
