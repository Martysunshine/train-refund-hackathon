/**
 * Back-office operations. Money moves only here, triggered by a person:
 * record a DB payment seen on the bank statement, export payouts as a SEPA file, mark paid out.
 */
import { SITE } from "@/config/site";
import type { Mailer } from "@/lib/email/guard";
import { splitFee } from "@/lib/money/fee";
import { checkIban } from "@/lib/money/iban";
import { buildSepaXml, payoutRemittance, type SepaPayment } from "@/lib/money/sepa";
import { cancelClaim, transition } from "@/lib/pipeline/claims";
import type { Db } from "@/lib/pipeline/db";
import type { ClaimState } from "@/lib/pipeline/states";
import type { ClaimsConfig } from "./config";
import { notifyPassenger } from "./notify";
import { type PrepareDeps, queueForSending } from "./prepare";
import { loadAgentClaim, openPassenger, setReviewReason } from "./store";

export type OpResult = { ok: true } | { ok: false; error: string };

const fail = (error: string): OpResult => ({ ok: false, error });

async function hasBeenSent(db: Db, claimId: string): Promise<boolean> {
  const { rows } = await db.query("SELECT 1 FROM outbox WHERE claim_id = $1 AND state = 'done'", [claimId]);
  return rows.length > 0;
}

/** Reviewed and fine: send to DB (first time) or return to waiting for DB (already sent). */
export async function approveReview(db: Db, deps: PrepareDeps, claimId: string): Promise<OpResult> {
  const claim = await loadAgentClaim(db, claimId);
  if (!claim || claim.state !== "needs_review") return fail("not_in_review");
  const now = deps.now();
  if (await hasBeenSent(db, claimId)) {
    const ok = await db.transaction(async (tx) => {
      const moved = await transition(tx, claimId, ["needs_review"], "submitted", "operator_back_to_waiting", now);
      if (moved) await setReviewReason(tx, claimId, null, now);
      return moved;
    });
    return ok ? { ok: true } : fail("state_changed");
  }
  const sealed = await openPassenger(deps.cfg.encryptionKey, claim);
  const outcome = await queueForSending(db, claimId, claim.payload, sealed, deps, ["needs_review"]);
  return outcome === "queued" ? { ok: true } : fail("state_changed");
}

/** DB granted compensation (seen in a letter, portal or email that the agent could not apply). */
export async function recordDecision(
  db: Db,
  cfg: ClaimsConfig,
  mailer: Mailer,
  claimId: string,
  decision: { approved: true; amountCents: number } | { approved: false; note: string },
  now: Date,
): Promise<OpResult> {
  const claim = await loadAgentClaim(db, claimId);
  if (!claim) return fail("not_found");
  const from: ClaimState[] = ["submitted", "needs_review", "approved"];
  if (decision.approved) {
    if (!Number.isSafeInteger(decision.amountCents) || decision.amountCents <= 0) return fail("invalid_amount");
    const ok = await db.transaction(async (tx) => {
      const moved = claim.state === "approved" || (await transition(tx, claimId, from, "approved", "operator_approved", now));
      if (moved) {
        await tx.query("UPDATE settlements SET decided_cents = $2, updated_at = $3 WHERE claim_id = $1", [claimId, decision.amountCents, now]);
        await setReviewReason(tx, claimId, null, now);
      }
      return moved;
    });
    if (!ok) return fail("state_changed");
    const split = splitFee(decision.amountCents, claim.feeBps);
    await notifyPassenger(db, cfg, mailer, claim, { kind: "approved", grossCents: decision.amountCents, feeCents: split.feeCents, payoutCents: split.payoutCents }, now);
    return { ok: true };
  }
  const ok = await db.transaction(async (tx) => {
    const moved = await transition(tx, claimId, [...from, "received"], "rejected", "operator_rejected", now);
    if (moved) await setReviewReason(tx, claimId, null, now);
    return moved;
  });
  if (!ok) return fail("state_changed");
  await notifyPassenger(db, cfg, mailer, claim, { kind: "rejected", note: decision.note.slice(0, 1000) }, now);
  return { ok: true };
}

/** DB's money arrived on our account (amount from the bank statement). */
export async function recordPayment(
  db: Db,
  cfg: ClaimsConfig,
  mailer: Mailer,
  claimId: string,
  receivedCents: number,
  now: Date,
): Promise<OpResult> {
  if (!Number.isSafeInteger(receivedCents) || receivedCents <= 0) return fail("invalid_amount");
  const claim = await loadAgentClaim(db, claimId);
  if (!claim) return fail("not_found");
  const split = splitFee(receivedCents, claim.feeBps);
  const ok = await db.transaction(async (tx) => {
    const moved = await transition(tx, claimId, ["submitted", "approved", "needs_review"], "paid", "operator_payment_received", now);
    if (!moved) return false;
    await tx.query(
      `UPDATE settlements SET received_cents = $2, fee_cents = $3, payout_cents = $4, received_at = $5, updated_at = $5
       WHERE claim_id = $1`,
      [claimId, receivedCents, split.feeCents, split.payoutCents, now],
    );
    await setReviewReason(tx, claimId, null, now);
    return true;
  });
  if (!ok) return fail("state_changed");
  await notifyPassenger(db, cfg, mailer, claim, { kind: "paid", receivedCents, feeCents: split.feeCents, payoutCents: split.payoutCents }, now);
  return { ok: true };
}

export interface PayoutExport {
  batchId: string;
  xml: string;
  count: number;
  totalCents: number;
}

/** SEPA file for every paid claim not yet exported. Marks them exported (not yet paid out). */
export async function exportPayouts(db: Db, cfg: ClaimsConfig, now: Date): Promise<PayoutExport | { error: string }> {
  if (!cfg.payout.iban) return { error: "payout_account_missing" };
  const debtorIban = checkIban(cfg.payout.iban);
  if (!debtorIban.ok) return { error: "payout_account_invalid" };

  const { rows } = await db.query<{ claim_id: string; payout_cents: number }>(
    `SELECT s.claim_id, s.payout_cents FROM settlements s JOIN claims c ON c.id = s.claim_id
     WHERE c.state = 'paid' AND s.payout_exported_at IS NULL AND s.payout_cents > 0 ORDER BY s.received_at`,
  );
  if (rows.length === 0) return { error: "nothing_to_export" };

  const batchId = `BR-PAY-${now.toISOString().slice(0, 10).replaceAll("-", "")}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
  const payments: SepaPayment[] = [];
  for (const r of rows) {
    const claim = await loadAgentClaim(db, r.claim_id);
    if (!claim) continue;
    const sealed = await openPassenger(cfg.encryptionKey, claim);
    payments.push({
      endToEndId: claim.reference,
      amountCents: Number(r.payout_cents),
      creditorName: sealed.passenger.accountHolder,
      creditorIban: sealed.passenger.iban,
      creditorBic: sealed.passenger.bic,
      remittance: payoutRemittance(claim.reference, claim.payload.journey.date, claim.payload.journey.train),
    });
  }
  const xml = buildSepaXml({
    messageId: batchId,
    createdAt: now,
    executionDate: now.toISOString().slice(0, 10),
    debtor: { name: cfg.payout.holder || SITE.name, iban: debtorIban.iban, bic: cfg.payout.bic },
    payments,
  });
  await db.transaction(async (tx) => {
    for (const p of payments) {
      await tx.query(
        `UPDATE settlements s SET payout_batch = $2, payout_exported_at = $3, updated_at = $3
         FROM claims c WHERE c.id = s.claim_id AND c.reference = $1 AND s.payout_exported_at IS NULL`,
        [p.endToEndId, batchId, now],
      );
    }
  });
  return { batchId, xml, count: payments.length, totalCents: payments.reduce((n, p) => n + p.amountCents, 0) };
}

/** The bank executed the transfer: the passenger has their money. */
export async function markPaidOut(db: Db, cfg: ClaimsConfig, mailer: Mailer, claimId: string, now: Date): Promise<OpResult> {
  const claim = await loadAgentClaim(db, claimId);
  if (!claim) return fail("not_found");
  const { rows } = await db.query<{ payout_cents: number; payout_exported_at: Date | null }>(
    "SELECT payout_cents, payout_exported_at FROM settlements WHERE claim_id = $1",
    [claimId],
  );
  const s = rows[0];
  if (!s?.payout_exported_at) return fail("not_exported");
  const ok = await db.transaction(async (tx) => {
    const moved = await transition(tx, claimId, ["paid"], "paid_out", "operator_paid_out", now);
    if (moved) await tx.query("UPDATE settlements SET paid_out_at = $2, updated_at = $2 WHERE claim_id = $1", [claimId, now]);
    return moved;
  });
  if (!ok) return fail("state_changed");
  await notifyPassenger(db, cfg, mailer, claim, { kind: "paidOut", payoutCents: Number(s.payout_cents) }, now);
  return { ok: true };
}

/** Withdraw a claim that has not been sent (passenger asked, or it cannot be filed). */
export async function cancelAgentClaim(db: Db, claimId: string, now: Date): Promise<OpResult> {
  const claim = await loadAgentClaim(db, claimId);
  if (!claim) return fail("not_found");
  if (claim.state === "queued") return (await cancelClaim(db, claimId, now)) ? { ok: true } : fail("state_changed");
  const ok = await db.transaction((tx) => transition(tx, claimId, ["received", "needs_review"], "cancelled", "operator_cancelled", now));
  return ok ? { ok: true } : fail("state_changed");
}
