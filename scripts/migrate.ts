/**
 * Apply database migrations to DATABASE_URL.
 *   npm run db:migrate
 * Postgres (Neon etc.): run once per environment before deploying code that needs a new table.
 * PGlite (pglite:…): migrates automatically on first use; running this is optional.
 */
import { runMigrations, withDb } from "../src/lib/db/client";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Put it in .env.local or the environment.");
  process.exit(1);
}

const target = url.startsWith("pglite:") ? url : url.replace(/\/\/[^@]*@/, "//***@");
const applied = await withDb(url, (db) => runMigrations(db));
console.log(applied.length > 0 ? `Applied migrations ${applied.join(", ")} to ${target}` : `Schema is up to date (${target})`);
process.exit(0);
