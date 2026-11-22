import { berlinHour } from "@/lib/analytics/count";
import type { Queryable } from "@/lib/db/client";
import { berlinToday } from "@/lib/rules/dates";

export interface HourRow {
  /** Berlin hour "YYYY-MM-DD HH". */
  hour: string;
  visits: number;
  newUsers: number;
  claims: number;
}

export interface DayRow {
  day: string;
  visits: number;
  newUsers: number;
  claims: number;
}

export interface Stats {
  generatedAt: Date;
  totals: { visits: number; users: number; claims: number; visitsToday: number; usersToday: number };
  /** The last 24 Berlin hours, oldest first, ending with the current hour. */
  hours: HourRow[];
  /** The last 14 Berlin days, newest first. */
  days: DayRow[];
  /** The first hour with hourly visit data (hourly counting started later than daily). */
  hourlySince: string | null;
}

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const num = (v: unknown) => Number(v ?? 0) || 0;

/** Aggregate numbers for the stats page. No email address ever leaves this function. */
export async function loadStats(db: Queryable, now: Date = new Date()): Promise<Stats> {
  const hourKeys = Array.from({ length: 24 }, (_, i) => berlinHour(new Date(now.getTime() - (23 - i) * HOUR_MS)));
  const dayKeys = Array.from({ length: 14 }, (_, i) => berlinToday(new Date(now.getTime() - i * DAY_MS)));
  // Around a clock change two instants can share an hour or day key: keep each key once.
  const hours = [...new Set(hourKeys)];
  const days = [...new Set(dayKeys)];

  const [hourly, daily, contacts, firstHour] = await Promise.all([
    db.query<{ hour: string; event: string; count: unknown }>(
      `SELECT hour, event, count FROM funnel_hourly
       WHERE hour >= $1 AND event IN ('visit', 'claim_email_sent')`,
      [hours[0]],
    ),
    db.query<{ day: string; event: string; count: unknown }>(
      `SELECT CAST(day AS TEXT) AS day, event, count FROM funnel_counts WHERE event IN ('visit', 'claim_email_sent')`,
    ),
    db.query<{ created_at: unknown; claims_sent: unknown }>(`SELECT created_at, claims_sent FROM contacts`),
    db.query<{ hour: string | null }>(`SELECT MIN(hour) AS hour FROM funnel_hourly WHERE event = 'visit'`),
  ]);

  const byHour = new Map(hours.map((h) => [h, { hour: h, visits: 0, newUsers: 0, claims: 0 }]));
  for (const r of hourly.rows) {
    const row = byHour.get(r.hour);
    if (!row) continue;
    if (r.event === "visit") row.visits += num(r.count);
    else row.claims += num(r.count);
  }

  const byDay = new Map(days.map((d) => [d, { day: d, visits: 0, newUsers: 0, claims: 0 }]));
  let visits = 0;
  let claimsCounted = 0;
  for (const r of daily.rows) {
    const n = num(r.count);
    const row = byDay.get(r.day);
    if (r.event === "visit") {
      visits += n;
      if (row) row.visits += n;
    } else {
      claimsCounted += n;
      if (row) row.claims += n;
    }
  }

  let claimsSent = 0;
  for (const c of contacts.rows) {
    claimsSent += num(c.claims_sent);
    const created = new Date(c.created_at as string | Date);
    if (Number.isNaN(created.getTime())) continue;
    const hourRow = byHour.get(berlinHour(created));
    if (hourRow) hourRow.newUsers += 1;
    const dayRow = byDay.get(berlinToday(created));
    if (dayRow) dayRow.newUsers += 1;
  }

  const today = byDay.get(berlinToday(now));
  return {
    generatedAt: now,
    totals: {
      visits,
      users: contacts.rows.length,
      // Daily counts started after the first claims went out; the contacts table has them all.
      claims: Math.max(claimsSent, claimsCounted),
      visitsToday: today?.visits ?? 0,
      usersToday: today?.newUsers ?? 0,
    },
    hours: [...byHour.values()],
    days: [...byDay.values()],
    hourlySince: firstHour.rows[0]?.hour ?? null,
  };
}
