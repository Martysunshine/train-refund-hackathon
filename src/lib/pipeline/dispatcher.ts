import type { Db } from "./db";
import { transition } from "./claims";
import { pipelineLog } from "./log";
import type { ClaimProvider, SubmitOutcome } from "./providers/types";
import type { ClaimState } from "./states";

export interface DispatchOptions {
  now: () => Date;
  workerId: string;
  /** Kill switch. When false nothing is sent; reconciliation and status sync still run. */
  sendingEnabled: boolean;
  /** Restrict the run to one claim (status-page refresh). */
  claimId?: string;
  limit?: number;
  leaseMs?: number;
  submitTimeoutMs?: number;
}

export interface DispatchReport {
  expired: number;
  reconciled: number;
  sent: number;
  synced: number;
}

interface OutboxRow {
  id: string;
  claim_id: string;
  attempt_key: string;
  send_count: number;
}

type ProviderFor = (providerId: string) => ClaimProvider;

const claimFilter = (claimId: string | undefined, param: number) => (claimId ? `AND claim_id = $${param}` : "");

/**
 * One dispatcher pass:
 *  1. expired leases → needs_reconciliation (the worker may have sent before dying);
 *  2. reconcile uncertain attempts against provider status before any resend;
 *  3. lease ready attempts atomically (FOR UPDATE SKIP LOCKED) and send them;
 *  4. sync verified provider decisions (approved, rejected, paid).
 * Every write is conditional on the expected state and lease owner, so repeat clicks,
 * concurrent workers and retries cannot send the same claim twice.
 */
export async function runDispatch(db: Db, providerFor: ProviderFor, opts: DispatchOptions): Promise<DispatchReport> {
  const report: DispatchReport = { expired: 0, reconciled: 0, sent: 0, synced: 0 };
  const limit = opts.limit ?? 10;
  const leaseMs = opts.leaseMs ?? 30_000;

  // 1. Expired leases.
  await db.transaction(async (tx) => {
    const now = opts.now();
    const params: unknown[] = [now];
    if (opts.claimId) params.push(opts.claimId);
    const { rows } = await tx.query<OutboxRow>(
      `SELECT id, claim_id, attempt_key, send_count FROM outbox
       WHERE state = 'leased' AND lease_expires_at < $1 ${claimFilter(opts.claimId, 2)}
       ORDER BY created_at LIMIT ${limit} FOR UPDATE SKIP LOCKED`,
      params,
    );
    for (const row of rows) {
      await tx.query(
        "UPDATE outbox SET state = 'reconcile', lease_owner = NULL, lease_expires_at = NULL, updated_at = $2 WHERE id = $1",
        [row.id, now],
      );
      await transition(tx, row.claim_id, ["sending"], "needs_reconciliation", "lease_expired", now);
      report.expired += 1;
    }
  });

  // 2. Reconcile uncertain attempts (read-only provider call, conditional write).
  {
    const params: unknown[] = [];
    if (opts.claimId) params.push(opts.claimId);
    const { rows } = await db.query<OutboxRow & { provider: string }>(
      `SELECT o.id, o.claim_id, o.attempt_key, o.send_count, c.provider FROM outbox o JOIN claims c ON c.id = o.claim_id
       WHERE o.state = 'reconcile' ${opts.claimId ? "AND o.claim_id = $1" : ""}
       ORDER BY o.created_at LIMIT ${limit}`,
      params,
    );
    for (const row of rows) {
      const status = await providerFor(row.provider).getStatus(row.attempt_key);
      if ("error" in status) continue; // try again on the next pass
      await db.transaction(async (tx) => {
        const now = opts.now();
        if (status.found) {
          const done = await tx.query(
            "UPDATE outbox SET state = 'done', updated_at = $2 WHERE id = $1 AND state = 'reconcile'",
            [row.id, now],
          );
          if (done.rowCount === 1) {
            await transition(tx, row.claim_id, ["needs_reconciliation"], "submitted", "reconciled_received", now, status.providerRef);
          }
        } else {
          // Provider confirms nothing was received: resend the same attempt key.
          const requeued = await tx.query(
            "UPDATE outbox SET state = 'pending', next_attempt_at = $2, updated_at = $2 WHERE id = $1 AND state = 'reconcile'",
            [row.id, now],
          );
          if (requeued.rowCount === 1) {
            await transition(tx, row.claim_id, ["needs_reconciliation"], "queued", "reconciled_not_received", now);
          }
        }
      });
      report.reconciled += 1;
    }
  }

  // 3. Lease and send.
  if (opts.sendingEnabled) {
    const leased = await db.transaction(async (tx) => {
      const now = opts.now();
      const params: unknown[] = [now];
      if (opts.claimId) params.push(opts.claimId);
      const { rows } = await tx.query<OutboxRow>(
        `SELECT id, claim_id, attempt_key, send_count FROM outbox
         WHERE state = 'pending' AND next_attempt_at <= $1 ${claimFilter(opts.claimId, 2)}
         ORDER BY created_at LIMIT ${limit} FOR UPDATE SKIP LOCKED`,
        params,
      );
      const taken: (OutboxRow & { provider: string; payload: unknown; payload_hash: string })[] = [];
      for (const row of rows) {
        const moved = await transition(tx, row.claim_id, ["queued"], "sending", "worker_leased", now);
        if (!moved) {
          // Claim was cancelled (or otherwise moved) after enqueue: never send it.
          await tx.query("UPDATE outbox SET state = 'cancelled', updated_at = $2 WHERE id = $1", [row.id, now]);
          continue;
        }
        await tx.query(
          `UPDATE outbox SET state = 'leased', lease_owner = $2, lease_expires_at = $3, send_count = send_count + 1, updated_at = $4
           WHERE id = $1`,
          [row.id, opts.workerId, new Date(now.getTime() + leaseMs), now],
        );
        const claim = await tx.query<{ provider: string; payload: unknown; payload_hash: string }>(
          "SELECT provider, payload, payload_hash FROM claims WHERE id = $1",
          [row.claim_id],
        );
        taken.push({ ...row, send_count: row.send_count + 1, ...claim.rows[0]! });
      }
      return taken;
    });

    for (const item of leased) {
      const outcome = await submitWithTimeout(providerFor(item.provider), item, opts.submitTimeoutMs ?? 15_000);
      await db.transaction(async (tx) => {
        const now = opts.now();
        const nextOutbox = outcome.kind === "accepted" ? "done" : outcome.kind === "failed" ? "failed" : "reconcile";
        const fenced = await tx.query(
          `UPDATE outbox SET state = $3, lease_owner = NULL, lease_expires_at = NULL, last_error = $4, updated_at = $5
           WHERE id = $1 AND state = 'leased' AND lease_owner = $2`,
          [item.id, opts.workerId, nextOutbox, outcome.kind === "accepted" ? null : outcome.code, now],
        );
        if (fenced.rowCount !== 1) {
          // Lease lost (expired and taken over). The other path reconciles with the provider.
          pipelineLog("dispatch_lease_lost", { claimId: item.claim_id });
          return;
        }
        if (outcome.kind === "accepted") {
          await transition(tx, item.claim_id, ["sending"], "submitted", "provider_receipt", now, outcome.providerRef);
        } else if (outcome.kind === "failed") {
          await transition(tx, item.claim_id, ["sending"], "failed", outcome.code, now);
        } else {
          await transition(tx, item.claim_id, ["sending"], "needs_reconciliation", outcome.code, now);
        }
      });
      report.sent += 1;
    }
  }

  // 4. Sync verified provider decisions.
  {
    const params: unknown[] = [];
    if (opts.claimId) params.push(opts.claimId);
    const { rows } = await db.query<{ claim_id: string; attempt_key: string; provider: string; state: ClaimState }>(
      `SELECT o.claim_id, o.attempt_key, c.provider, c.state FROM outbox o JOIN claims c ON c.id = o.claim_id
       WHERE o.state = 'done' AND c.state IN ('submitted', 'approved') ${opts.claimId ? "AND o.claim_id = $1" : ""}
       ORDER BY c.updated_at LIMIT ${limit}`,
      params,
    );
    for (const row of rows) {
      const status = await providerFor(row.provider).getStatus(row.attempt_key);
      if ("error" in status || !status.found || status.status === "received") continue;
      await db.transaction(async (tx) => {
        const now = opts.now();
        if (status.status === "rejected") {
          if (await transition(tx, row.claim_id, ["submitted", "approved"], "rejected", "provider_rejected", now)) report.synced += 1;
          return;
        }
        if (await transition(tx, row.claim_id, ["submitted"], "approved", "provider_approved", now)) report.synced += 1;
        if (status.status === "paid") {
          if (await transition(tx, row.claim_id, ["approved"], "paid", "provider_paid", now)) report.synced += 1;
        }
      });
    }
  }

  return report;
}

async function submitWithTimeout(
  provider: ClaimProvider,
  item: OutboxRow & { payload: unknown; payload_hash: string },
  timeoutMs: number,
): Promise<SubmitOutcome> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<SubmitOutcome>((resolve) => {
    timer = setTimeout(() => resolve({ kind: "uncertain", code: "dispatch_timeout" }), timeoutMs);
  });
  try {
    const payload = typeof item.payload === "string" ? JSON.parse(item.payload) : item.payload;
    return await Promise.race([
      provider.submit({ attemptKey: item.attempt_key, sendCount: item.send_count, payload, payloadHash: item.payload_hash }),
      timeout,
    ]);
  } catch {
    // A thrown error after the request may have left the client is not proof of non-delivery.
    return { kind: "uncertain", code: "dispatch_error" };
  } finally {
    clearTimeout(timer);
  }
}
