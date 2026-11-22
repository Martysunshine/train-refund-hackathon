-- Hourly totals per event name, for the live stats page. Hours are Berlin time written as
-- "YYYY-MM-DD HH", so plain string comparison orders them. No identifiers, like funnel_counts.
-- The Postgres twin is migration 6 in src/lib/db/migrations.ts.
CREATE TABLE funnel_hourly (
  hour TEXT NOT NULL,
  event TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (hour, event)
);
