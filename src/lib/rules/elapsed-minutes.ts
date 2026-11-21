/** ISO 8601 timestamp with a full date, time and an explicit offset (or Z). */
const TIMESTAMP_WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})$/;

/**
 * Completed minutes between a scheduled and an actual arrival.
 * Both timestamps must carry full dates and offsets, so midnight and DST
 * transitions are handled by absolute time. Elapsed seconds are floored to
 * completed minutes; an early or on-time arrival returns 0.
 *
 *   2026-11-20T23:45:00+01:00 -> 2026-11-21T00:50:00+01:00 = 65
 */
export function completedDelayMinutes(scheduledIso: string, actualIso: string): number {
  if (!TIMESTAMP_WITH_OFFSET.test(scheduledIso) || !TIMESTAMP_WITH_OFFSET.test(actualIso)) {
    throw new RangeError("Timestamps need a full date, time and offset");
  }
  const scheduled = Date.parse(scheduledIso);
  const actual = Date.parse(actualIso);
  if (!Number.isFinite(scheduled) || !Number.isFinite(actual)) {
    throw new RangeError("Unparseable timestamp");
  }
  const elapsedMs = actual - scheduled;
  if (elapsedMs <= 0) return 0;
  return Math.floor(elapsedMs / 60_000);
}

export function isTimestampWithOffset(value: string): boolean {
  return TIMESTAMP_WITH_OFFSET.test(value) && Number.isFinite(Date.parse(value));
}
