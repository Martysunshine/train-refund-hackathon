-- D1 (SQLite) schema. Applied with `npm run d1:migrate`; Wrangler records what it has applied.
-- The same two tables exist for Postgres/PGlite in src/lib/db/migrations.ts (versions 1, 4 and 5);
-- keep both in step. Timestamps are ISO-8601 text in UTC and days are YYYY-MM-DD text, so plain
-- string comparison orders them correctly.

-- The only personal data the site keeps: the email address of someone who asked for the claim.
CREATE TABLE contacts (
  email TEXT PRIMARY KEY CHECK (email = lower(email) AND length(email) BETWEEN 6 AND 254),
  locale TEXT NOT NULL DEFAULT 'de' CHECK (locale IN ('de', 'en')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  last_sent_at TEXT,
  last_seen_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  sends_day TEXT,
  sends_on_day INTEGER NOT NULL DEFAULT 0,
  claims_sent INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX contacts_last_seen ON contacts (last_seen_at);

-- Daily totals per event name (visits, photo reads, claim emails sent). No identifiers.
CREATE TABLE funnel_counts (
  day TEXT NOT NULL,
  event TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, event)
);
