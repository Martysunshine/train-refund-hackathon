import type { Queryable } from "@/lib/db/client";
import { berlinToday } from "@/lib/rules/dates";
import type { FunnelEvent } from "./events";

/** The Berlin hour of `now` as "YYYY-MM-DD HH" (24-hour clock), the key of funnel_hourly. */
export function berlinHour(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}`;
}

/**
 * Add 1 to the event's total for the Berlin day and for the Berlin hour. Names only, no
 * identifiers. Callers treat this as best effort: a failed count never affects the passenger.
 */
export async function countEvent(db: Queryable, event: FunnelEvent, now: Date = new Date()): Promise<void> {
  await db.query(
    `INSERT INTO funnel_counts (day, event, count) VALUES ($1, $2, 1)
     ON CONFLICT (day, event) DO UPDATE SET count = funnel_counts.count + 1`,
    [berlinToday(now), event],
  );
  await db.query(
    `INSERT INTO funnel_hourly (hour, event, count) VALUES ($1, $2, 1)
     ON CONFLICT (hour, event) DO UPDATE SET count = funnel_hourly.count + 1`,
    [berlinHour(now), event],
  );
}
