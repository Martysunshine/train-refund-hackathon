import { berlinToday } from "@/lib/rules/dates";
import type { Db, Queryable } from "./db";
import { canonicalJson, isStatusTokenFormat, newStatusToken, sha256 } from "./crypto";
import {
  AUTHORITY_TEXT_VERSION,
  buildDemoPayload,
  type DemoClaimInput,
  type DemoPayload,
  evaluateDemoJourney,
  fingerprintSource,
  PAYLOAD_VERSION,
} from "./demo";
import type { AgentPayload } from "@/lib/claims/types";
import { pipelineLog } from "./log";
import type { ClaimState } from "./states";

export const STATUS_TOKEN_TTL_DAYS = 30;

/**
 * Conditional state transition. Succeeds only if the claim is currently in one of
 * `from`; records an event in the same transaction.
 */
export async function transition(
  tx: Queryable,
  claimId: string,
  from: ClaimState[],
  to: ClaimState,
  code: string,
  now: Date,
  externalRef?: string,
): Promise<boolean> {
  const placeholders = from.map((_, i) => `$${i + 5}`).join(", ");
  const { rows } = await tx.query<{ previous: ClaimState }>(
    `UPDATE claims c SET state = $2, updated_at = $3, external_ref = COALESCE($4, c.external_ref)
     FROM (SELECT id, state AS previous FROM claims WHERE id = $1 FOR UPDATE) p
     WHERE c.id = p.id AND c.state IN (${placeholders})
     RETURNING p.previous`,
    [claimId, to, now, externalRef ?? null, ...from],
  );
  const previous = rows[0]?.previous;
  if (!previous) return false;
  await tx.query("INSERT INTO claim_events (claim_id, from_state, to_state, code, at) VALUES ($1, $2, $3, $4, $5)", [
    claimId,
    previous,
    to,
    code,
    now,
  ]);
  pipelineLog("claim_transition", { claimId, from: previous, to, code });
  return true;
}

export type CreateClaimResult =
  | { ok: true; claimId: string; statusToken: string; repeated: boolean }
  | { ok: false; error: "not_eligible"; resultKind: string; reason: string }
  | { ok: false; error: "duplicate_claim" }
  | { ok: false; error: "link_revoked" };

interface CreateOptions {
  now: Date;
  providerId: string;
  today?: string;
}

/**
 * Store a reviewed, authorized claim and its first outbox attempt in one transaction.
 * A repeat of the same submission key returns the same claim with a fresh status link.
 * A different submission for the same passenger, journey and claim type is refused.
 */
export async function createDemoClaim(db: Db, input: DemoClaimInput, opts: CreateOptions): Promise<CreateClaimResult> {
  const evaluated = evaluateDemoJourney(input, opts.today ?? berlinToday(opts.now));
  if (evaluated.kind !== "eligible_estimate") {
    return { ok: false, error: "not_eligible", resultKind: evaluated.kind, reason: evaluated.reason };
  }

  const payload = buildDemoPayload(input, evaluated);
  const payloadHash = await sha256(canonicalJson(payload));
  const fingerprint = await sha256(fingerprintSource(input));
  const submissionKeyHash = await sha256(`submission:${input.submissionKey}`);
  const statusToken = newStatusToken();
  const tokenHash = await sha256(statusToken);
  const expiresAt = new Date(opts.now.getTime() + STATUS_TOKEN_TTL_DAYS * 86_400_000);
  const claimId = crypto.randomUUID();
  const authority = {
    accepted: true,
    textVersion: AUTHORITY_TEXT_VERSION,
    acceptedAt: opts.now.toISOString(),
    recipient: opts.providerId,
    payloadHash,
  };

  return db.transaction(async (tx) => {
    const inserted = await tx.query<{ id: string }>(
      `INSERT INTO claims (id, fingerprint, submission_key_hash, provider, is_synthetic, rules_version, payload_version,
         payload, payload_hash, authority, state, status_token_hash, status_token_expires_at, created_at, updated_at)
       VALUES ($1, $2, $3, $4, true, $5, $6, $7, $8, $9, 'queued', $10, $11, $12, $12)
       ON CONFLICT DO NOTHING
       RETURNING id`,
      [
        claimId,
        fingerprint,
        submissionKeyHash,
        opts.providerId,
        evaluated.rulesVersion,
        PAYLOAD_VERSION,
        JSON.stringify(payload),
        payloadHash,
        JSON.stringify(authority),
        tokenHash,
        expiresAt,
        opts.now,
      ],
    );

    if (inserted.rows.length === 0) {
      // Same submission key → idempotent repeat: rotate the status link of the existing claim.
      const existing = await tx.query<{ id: string; revoked: boolean; payload_hash: string }>(
        `SELECT id, status_token_revoked_at IS NOT NULL AS revoked, payload_hash FROM claims WHERE submission_key_hash = $1 FOR UPDATE`,
        [submissionKeyHash],
      );
      const row = existing.rows[0];
      if (!row) {
        pipelineLog("claim_duplicate_refused");
        return { ok: false as const, error: "duplicate_claim" as const };
      }
      // A repeat must carry exactly the payload the passenger authorized.
      if (row.payload_hash !== payloadHash) {
        pipelineLog("claim_repeat_payload_mismatch", { claimId: row.id });
        return { ok: false as const, error: "duplicate_claim" as const };
      }
      if (row.revoked) return { ok: false as const, error: "link_revoked" as const };
      await tx.query(
        "UPDATE claims SET status_token_hash = $2, status_token_expires_at = $3, updated_at = $4 WHERE id = $1",
        [row.id, tokenHash, expiresAt, opts.now],
      );
      pipelineLog("claim_repeat_submission", { claimId: row.id });
      return { ok: true as const, claimId: row.id, statusToken, repeated: true };
    }

    await tx.query("INSERT INTO claim_events (claim_id, from_state, to_state, code, at) VALUES ($1, NULL, 'reviewed', 'passenger_authorized', $2)", [
      claimId,
      opts.now,
    ]);
    await tx.query("INSERT INTO claim_events (claim_id, from_state, to_state, code, at) VALUES ($1, 'reviewed', 'queued', 'outbox_enqueued', $2)", [
      claimId,
      opts.now,
    ]);
    await tx.query(
      `INSERT INTO outbox (id, claim_id, attempt_key, state, next_attempt_at, created_at, updated_at)
       VALUES ($1, $2, $3, 'pending', $4, $4, $4)`,
      [crypto.randomUUID(), claimId, `${claimId}.1`, opts.now],
    );
    pipelineLog("claim_created", { claimId, provider: opts.providerId });
    return { ok: true as const, claimId, statusToken, repeated: false };
  });
}

export interface ClaimEventView {
  to: ClaimState;
  code: string;
  at: string;
}

export interface SettlementView {
  decidedCents: number | null;
  receivedCents: number | null;
  feeCents: number | null;
  payoutCents: number | null;
  paidOutAt: string | null;
}

export interface ClaimStatusView {
  state: ClaimState;
  /** "demo" (synthetic) or "agent" (claims service). */
  kind: "demo" | "agent";
  reference: string | null;
  feeBps: number | null;
  settlement: SettlementView | null;
  synthetic: boolean;
  provider: string;
  externalRef: string | null;
  createdAt: string;
  linkExpiresAt: string;
  canCancel: boolean;
  events: ClaimEventView[];
  payload: DemoPayload | AgentPayload;
}

export type TokenLookup = { ok: true; claimId: string } | { ok: false; error: "not_found" | "expired" | "revoked" };

/** Resolve a status token. Tokens are compared by hash only. */
export async function resolveStatusToken(db: Queryable, token: string, now: Date): Promise<TokenLookup> {
  if (!isStatusTokenFormat(token)) return { ok: false, error: "not_found" };
  const { rows } = await db.query<{ id: string; expires: Date | string; revoked: Date | string | null }>(
    "SELECT id, status_token_expires_at AS expires, status_token_revoked_at AS revoked FROM claims WHERE status_token_hash = $1",
    [await sha256(token)],
  );
  const row = rows[0];
  if (!row) return { ok: false, error: "not_found" };
  if (row.revoked) return { ok: false, error: "revoked" };
  if (new Date(row.expires).getTime() <= now.getTime()) return { ok: false, error: "expired" };
  return { ok: true, claimId: row.id };
}

const iso = (v: Date | string) => new Date(v).toISOString();

export async function getClaimView(db: Queryable, claimId: string): Promise<ClaimStatusView | null> {
  const { rows } = await db.query<{
    state: ClaimState;
    is_synthetic: boolean;
    provider: string;
    external_ref: string | null;
    created_at: Date | string;
    status_token_expires_at: Date | string;
    payload: DemoPayload | AgentPayload | string;
    kind: "demo" | "agent";
    reference: string | null;
    fee_bps: number | null;
  }>(
    `SELECT state, is_synthetic, provider, external_ref, created_at, status_token_expires_at, payload, kind, reference, fee_bps
     FROM claims WHERE id = $1`,
    [claimId],
  );
  const row = rows[0];
  if (!row) return null;
  const events = await db.query<{ to_state: ClaimState; code: string; at: Date | string }>(
    "SELECT to_state, code, at FROM claim_events WHERE claim_id = $1 ORDER BY id",
    [claimId],
  );
  let settlement: SettlementView | null = null;
  if (row.kind === "agent") {
    const s = (
      await db.query<{
        decided_cents: number | null;
        received_cents: number | null;
        fee_cents: number | null;
        payout_cents: number | null;
        paid_out_at: Date | string | null;
      }>("SELECT decided_cents, received_cents, fee_cents, payout_cents, paid_out_at FROM settlements WHERE claim_id = $1", [claimId])
    ).rows[0];
    const n = (v: number | null | undefined) => (v === null || v === undefined ? null : Number(v));
    settlement = {
      decidedCents: n(s?.decided_cents),
      receivedCents: n(s?.received_cents),
      feeCents: n(s?.fee_cents),
      payoutCents: n(s?.payout_cents),
      paidOutAt: s?.paid_out_at ? iso(s.paid_out_at) : null,
    };
  }
  return {
    state: row.state,
    kind: row.kind,
    reference: row.reference,
    feeBps: row.fee_bps === null ? null : Number(row.fee_bps),
    settlement,
    synthetic: row.is_synthetic,
    provider: row.provider,
    externalRef: row.external_ref,
    createdAt: iso(row.created_at),
    linkExpiresAt: iso(row.status_token_expires_at),
    canCancel: row.state === "queued",
    events: events.rows.map((e) => ({ to: e.to_state, code: e.code, at: iso(e.at) })),
    payload: typeof row.payload === "string" ? (JSON.parse(row.payload) as DemoPayload | AgentPayload) : row.payload,
  };
}

/** Passenger withdraws before dispatch. Fails once a worker has started sending. */
export async function cancelClaim(db: Db, claimId: string, now: Date): Promise<boolean> {
  return db.transaction(async (tx) => {
    // Lock order everywhere: outbox row first, then claim row (as the dispatcher does),
    // so a cancel racing a lease cannot deadlock.
    await tx.query("SELECT id FROM outbox WHERE claim_id = $1 AND state = 'pending' FOR UPDATE", [claimId]);
    const moved = await transition(tx, claimId, ["queued"], "cancelled", "cancelled_by_passenger", now);
    if (moved) {
      await tx.query(
        "UPDATE outbox SET state = 'cancelled', updated_at = $2 WHERE claim_id = $1 AND state = 'pending'",
        [claimId, now],
      );
    }
    return moved;
  });
}

export async function revokeStatusLink(db: Queryable, claimId: string, now: Date): Promise<void> {
  await db.query(
    "UPDATE claims SET status_token_revoked_at = $2, updated_at = $2 WHERE id = $1 AND status_token_revoked_at IS NULL",
    [claimId, now],
  );
  pipelineLog("status_link_revoked", { claimId });
}

export async function attemptKeyFor(db: Queryable, claimId: string): Promise<string | null> {
  const { rows } = await db.query<{ attempt_key: string }>(
    "SELECT attempt_key FROM outbox WHERE claim_id = $1 AND state = 'done' ORDER BY created_at DESC LIMIT 1",
    [claimId],
  );
  return rows[0]?.attempt_key ?? null;
}
