/**
 * What the site stores, at a glance: visits per day and the email addresses.
 *   npm run stats                 (last 30 days, totals)
 *   npm run stats -- --days 90
 *   npm run stats -- --export     (all addresses as CSV on stdout)
 * Reads DATABASE_URL from the environment or .env.local.
 */
import { withDb } from "../src/lib/db/client";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Put it in .env.local or the environment.");
  process.exit(1);
}

const args = process.argv.slice(2);
const daysArg = args.indexOf("--days");
const days = daysArg >= 0 ? Math.max(1, Number(args[daysArg + 1]) || 30) : 30;

await withDb(url, async (db) => {
  if (args.includes("--export")) {
    const rows = await db.query<{ email: string; locale: string; created_at: Date | string; claims_sent: number }>(
      "SELECT email, locale, created_at, claims_sent FROM contacts ORDER BY created_at",
    );
    console.log("email,locale,created_at,claims_sent");
    for (const r of rows.rows) {
      console.log([r.email, r.locale, new Date(r.created_at).toISOString(), r.claims_sent].join(","));
    }
    return;
  }

  const visits = await db.query<{ day: string; visits: number; sent: number }>(
    `SELECT to_char(day, 'YYYY-MM-DD') AS day,
            COALESCE(SUM(count) FILTER (WHERE event = 'visit'), 0)::int AS visits,
            COALESCE(SUM(count) FILTER (WHERE event = 'claim_email_sent'), 0)::int AS sent
     FROM funnel_counts WHERE day >= CURRENT_DATE - $1::int
     GROUP BY day ORDER BY day`,
    [days],
  );
  const totals = await db.query<{ addresses: number; new_addresses: number; claims: number }>(
    `SELECT COUNT(*)::int AS addresses,
            (COUNT(*) FILTER (WHERE created_at >= now() - make_interval(days => $1)))::int AS new_addresses,
            COALESCE(SUM(claims_sent), 0)::int AS claims
     FROM contacts`,
    [days],
  );

  console.log(`Last ${days} days\n`);
  console.log("day         visits  claim emails");
  for (const r of visits.rows) console.log(`${r.day}  ${String(r.visits).padStart(6)}  ${String(r.sent).padStart(12)}`);
  if (visits.rows.length === 0) console.log("(no visits recorded; is ANALYTICS_ENABLED=true?)");
  const t = totals.rows[0];
  console.log(`\nEmail addresses stored: ${t?.addresses ?? 0} (${t?.new_addresses ?? 0} new in this period)`);
  console.log(`Claim emails sent, all time: ${t?.claims ?? 0}`);
});
process.exit(0);
