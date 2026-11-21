const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Accepts "9:05", "09:05", "0905", "9.05" and returns "09:05", or null. */
export function normaliseTime(raw: string): string | null {
  const value = raw.trim().replace(".", ":");
  if (value === "") return null;
  const compact = /^(\d{1,2})(\d{2})$/.exec(value);
  const parts = compact ? [compact[1], compact[2]] : value.split(":");
  if (parts.length !== 2) return null;
  const [h, m] = parts as [string, string];
  if (!/^\d{1,2}$/.test(h) || !/^\d{2}$/.test(m)) return null;
  const result = `${h.padStart(2, "0")}:${m}`;
  return HHMM.test(result) ? result : null;
}
