/**
 * Email addresses: the only personal data the site keeps. One row per address, no journey data.
 * The row also carries the send limit for the claim email, so the endpoint cannot be used to
 * flood an inbox: at most one email per address every MIN_GAP_MINUTES, MAX_PER_DAY per day.
 * An address is stored only when the passenger asks for the claim by email. Addresses not used
 * for RETENTION_MONTHS are deleted whenever a claim email is sent, so the retention limit holds
 * without a scheduled job.
 *
 * The SQL here runs unchanged on Postgres (PGlite) and on Cloudflare D1 (SQLite): no casts, no
 * interval arithmetic. Cutoffs are computed in JavaScript and passed as ISO-8601 UTC strings.
 */
import type { Queryable } from "./client";

export const MIN_GAP_MINUTES = 2;
export const MAX_PER_DAY = 5;
/** Stated in the privacy notice. */
export const RETENTION_MONTHS = 24;

export type ContactLocale = "de" | "en";

/** Lower-case and trim. Validation of the format happens at the request boundary. */
export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Reserve one claim email for this address. Atomic: two parallel requests cannot both pass.
 * Returns false when the address is inside the gap or has used today's allowance.
 */
export async function reserveSend(
  db: Queryable,
  email: string,
  locale: ContactLocale,
  now: Date,
  today: string,
): Promise<boolean> {
  const gapCutoff = new Date(now.getTime() - MIN_GAP_MINUTES * 60_000).toISOString();
  const r = await db.query(
    `INSERT INTO contacts (email, locale, last_sent_at, last_seen_at, sends_day, sends_on_day, claims_sent)
     VALUES ($1, $2, $3, $3, $4, 1, 1)
     ON CONFLICT (email) DO UPDATE SET
       locale = excluded.locale,
       last_sent_at = excluded.last_sent_at,
       last_seen_at = excluded.last_seen_at,
       sends_on_day = CASE WHEN contacts.sends_day = excluded.sends_day THEN contacts.sends_on_day + 1 ELSE 1 END,
       sends_day = excluded.sends_day,
       claims_sent = contacts.claims_sent + 1
     WHERE (contacts.last_sent_at IS NULL OR contacts.last_sent_at <= $5)
       AND (contacts.sends_day IS NULL OR contacts.sends_day <> $4 OR contacts.sends_on_day < $6)
     RETURNING email`,
    [normaliseEmail(email), locale, now.toISOString(), today, gapCutoff, MAX_PER_DAY],
  );
  return r.rows.length === 1;
}

/** Undo a reservation when the provider definitely did not take the email, so the passenger can retry. */
export async function releaseSend(db: Queryable, email: string): Promise<void> {
  await db.query(
    `UPDATE contacts SET last_sent_at = NULL,
       sends_on_day = CASE WHEN sends_on_day > 0 THEN sends_on_day - 1 ELSE 0 END,
       claims_sent = CASE WHEN claims_sent > 0 THEN claims_sent - 1 ELSE 0 END
     WHERE email = $1`,
    [normaliseEmail(email)],
  );
}

/** Delete addresses not used for RETENTION_MONTHS. Returns how many were deleted. */
export async function purgeOldContacts(db: Queryable, now = new Date()): Promise<number> {
  const cutoff = new Date(now);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - RETENTION_MONTHS);
  const r = await db.query(`DELETE FROM contacts WHERE last_seen_at < $1`, [cutoff.toISOString()]);
  return r.rowCount;
}
