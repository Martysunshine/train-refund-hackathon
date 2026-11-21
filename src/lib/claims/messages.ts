/**
 * Email records. Every outbound email (to DB or the passenger) and every inbound reply is
 * stored with its body sealed, so the back office shows the full thread.
 */
import type { Queryable } from "@/lib/pipeline/db";
import type { Mailer } from "@/lib/email/guard";
import type { OutboundEmail } from "@/lib/email/transport";
import { decryptBytes, encryptBytes } from "@/lib/security/crypto";

export type MessagePurpose = "db_claim" | "passenger_received" | "passenger_status" | "db_reply" | "inbound_unmatched";

/**
 * Send one email at most once: the idempotency key is the provider's dedupe key and
 * the unique key of the stored record. Returns false if it was already sent.
 */
export async function sendRecorded(
  db: Queryable,
  key: string,
  mailer: Mailer,
  args: { claimId: string; purpose: MessagePurpose; message: OutboundEmail; idempotencyKey: string; now: Date },
): Promise<{ sent: boolean; providerMessageId?: string }> {
  const existing = await db.query("SELECT 1 FROM claim_messages WHERE attempt_key = $1", [args.idempotencyKey]);
  if (existing.rows.length > 0) return { sent: false };
  const result = await mailer.send(args.message, args.idempotencyKey);
  await db.query(
    `INSERT INTO claim_messages (id, claim_id, direction, purpose, to_addr, from_addr, subject, body_enc, provider_message_id,
       attempt_key, sandboxed, created_at)
     VALUES ($1, $2, 'out', $3, $4, $5, $6, $7, $8, $9, $10, $11)
     ON CONFLICT DO NOTHING`,
    [
      crypto.randomUUID(),
      args.claimId,
      args.purpose,
      result.sent.to,
      result.sent.from,
      result.sent.subject.slice(0, 300),
      await encryptBytes(key, new TextEncoder().encode(result.sent.text)),
      result.providerMessageId,
      args.idempotencyKey,
      result.sandboxed,
      args.now,
    ],
  );
  return { sent: true, providerMessageId: result.providerMessageId };
}

export async function recordInbound(
  db: Queryable,
  key: string,
  args: {
    claimId: string | null;
    providerMessageId: string;
    from: string;
    to: string;
    subject: string;
    text: string;
    classification: unknown;
    now: Date;
  },
): Promise<{ id: string; duplicate: boolean }> {
  const id = crypto.randomUUID();
  const inserted = await db.query(
    `INSERT INTO claim_messages (id, claim_id, direction, purpose, to_addr, from_addr, subject, body_enc, provider_message_id,
       classification, created_at)
     VALUES ($1, $2, 'in', $3, $4, $5, $6, $7, $8, $9, $10)
     ON CONFLICT DO NOTHING`,
    [
      id,
      args.claimId,
      args.claimId ? "db_reply" : "inbound_unmatched",
      args.to.slice(0, 300),
      args.from.slice(0, 300),
      args.subject.slice(0, 300),
      await encryptBytes(key, new TextEncoder().encode(args.text)),
      args.providerMessageId,
      args.classification === undefined ? null : JSON.stringify(args.classification),
      args.now,
    ],
  );
  return { id, duplicate: inserted.rowCount === 0 };
}

export interface MessageView {
  id: string;
  direction: "out" | "in";
  purpose: MessagePurpose;
  to: string;
  from: string;
  subject: string;
  text: string;
  sandboxed: boolean;
  classification: unknown;
  createdAt: string;
}

export async function listMessages(db: Queryable, key: string, claimId: string | null): Promise<MessageView[]> {
  const { rows } = await db.query<{
    id: string;
    direction: "out" | "in";
    purpose: MessagePurpose;
    to_addr: string;
    from_addr: string;
    subject: string;
    body_enc: string;
    sandboxed: boolean;
    classification: unknown;
    created_at: Date | string;
  }>(
    claimId
      ? "SELECT * FROM claim_messages WHERE claim_id = $1 ORDER BY created_at"
      : "SELECT * FROM claim_messages WHERE claim_id IS NULL ORDER BY created_at DESC LIMIT 50",
    claimId ? [claimId] : [],
  );
  const out: MessageView[] = [];
  for (const r of rows) {
    out.push({
      id: r.id,
      direction: r.direction,
      purpose: r.purpose,
      to: r.to_addr,
      from: r.from_addr,
      subject: r.subject,
      text: new TextDecoder().decode(await decryptBytes(key, r.body_enc)),
      sandboxed: r.sandboxed,
      classification: typeof r.classification === "string" ? JSON.parse(r.classification) : r.classification,
      createdAt: new Date(r.created_at).toISOString(),
    });
  }
  return out;
}
