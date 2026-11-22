/**
 * What the site stores, at a glance: visits per day and the email addresses.
 *   npm run stats                 local or Postgres database (DATABASE_URL from .env.local)
 *   npm run stats:prod            production: the Cloudflare D1 database (needs `npx wrangler login`)
 *   add --days 90 for a longer period, --export for all addresses as CSV (totals at the end)
 * In PowerShell, pass options after the script name: npx tsx scripts/stats.ts --d1 --export
 */
import { execSync } from "node:child_process";
import { withDb } from "../src/lib/db/client";

const args = process.argv.slice(2);
const useD1 = args.includes("--d1");
const daysArg = args.indexOf("--days");
const days = daysArg >= 0 ? Math.max(1, Math.floor(Number(args[daysArg + 1])) || 30) : 30;
const since = new Date(Date.now() - days * 86_400_000);
const sinceDay = since.toISOString().slice(0, 10);
const sinceIso = since.toISOString();

type Row = Record<string, unknown>;

/** Runs one read-only query. The SQL below is valid on Postgres and on SQLite (D1). */
async function query(sql: string): Promise<Row[]> {
  if (useD1) {
    // No quote characters other than single quotes appear in our SQL, so double quotes are safe in any shell.
    const out = execSync(`npx wrangler d1 execute DB --remote --json --command "${sql.replace(/\s+/g, " ")}"`, {
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    });
    const parsed = JSON.parse(out.slice(out.indexOf("["))) as { results?: Row[] }[];
    return parsed[0]?.results ?? [];
  }
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set. Put it in .env.local, or use `npm run stats:prod` for production.");
    process.exit(1);
  }
  return withDb(url, async (db) => (await db.query<Row>(sql)).rows);
}

const n = (v: unknown) => Number(v ?? 0);

if (args.includes("--export")) {
  const rows = await query("SELECT email, locale, created_at, claims_sent FROM contacts ORDER BY created_at");
  console.log("email,locale,created_at,claims_sent");
  for (const r of rows) console.log([r.email, r.locale, new Date(String(r.created_at)).toISOString(), n(r.claims_sent)].join(","));
  // The totals go to stderr: they show in the terminal but stay out of a CSV file made with `> file.csv`.
  const claims = rows.reduce((sum, r) => sum + n(r.claims_sent), 0);
  console.error(`\nTotal: ${rows.length} email addresses, ${claims} claim emails sent`);
  process.exit(0);
}

const visits = await query(
  `SELECT CAST(day AS TEXT) AS day,
          SUM(CASE WHEN event = 'visit' THEN count ELSE 0 END) AS visits,
          SUM(CASE WHEN event = 'claim_email_sent' THEN count ELSE 0 END) AS sent
   FROM funnel_counts WHERE day >= '${sinceDay}' GROUP BY day ORDER BY day`,
);
const allTime =
  (
    await query(
      `SELECT SUM(CASE WHEN event = 'visit' THEN count ELSE 0 END) AS visits,
              SUM(CASE WHEN event = 'claim_email_sent' THEN count ELSE 0 END) AS sent
       FROM funnel_counts`,
    )
  )[0] ?? {};
const totals =
  (
    await query(
      `SELECT COUNT(*) AS addresses,
              SUM(CASE WHEN created_at >= '${sinceIso}' THEN 1 ELSE 0 END) AS new_addresses,
              COALESCE(SUM(claims_sent), 0) AS claims
       FROM contacts`,
    )
  )[0] ?? {};

console.log(`Last ${days} days (${useD1 ? "production D1" : "local/Postgres"})\n`);
console.log("day         visits  claim emails");
for (const r of visits) console.log(`${String(r.day).slice(0, 10)}  ${String(n(r.visits)).padStart(6)}  ${String(n(r.sent)).padStart(12)}`);
if (visits.length === 0) console.log("(no visits recorded; is ANALYTICS_ENABLED=true?)");
const periodVisits = visits.reduce((sum, r) => sum + n(r.visits), 0);
const periodSent = visits.reduce((sum, r) => sum + n(r.sent), 0);
console.log("-".repeat(32));
console.log(`total       ${String(periodVisits).padStart(6)}  ${String(periodSent).padStart(12)}`);

console.log("\nAll time");
console.log(`  Visits:            ${n(allTime.visits)}`);
console.log(`  Claim emails sent: ${n(totals.claims)}`);
console.log(`  Email addresses:   ${n(totals.addresses)} (${n(totals.new_addresses)} new in the last ${days} days)`);
console.log("\nVisits count page loads, not people: one person opening the site twice counts twice.");
process.exit(0);
