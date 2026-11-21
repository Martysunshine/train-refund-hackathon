/**
 * DB's replies. Matched to a claim by the per-claim reply address or the reference in the
 * subject/body, stored sealed, read by the agent and applied conservatively:
 *  - approved (authenticated DB sender, high confidence, amount given) → claim "approved";
 *  - acknowledgement → stays "submitted";
 *  - anything else (rejection, questions, unknown sender, low confidence) → "needs_review".
 * No money moves here: payment is recorded by a person from the bank statement.
 */
import type { AgentModel, ReplyClassification } from "@/lib/agent/model";
import { bareAddress, type InboundEmail, isTrustedDbSender } from "@/lib/email/inbound";
import type { Mailer } from "@/lib/email/guard";
import { splitFee } from "@/lib/money/fee";
import { transition } from "@/lib/pipeline/claims";
import type { Db } from "@/lib/pipeline/db";
import { pipelineLog } from "@/lib/pipeline/log";
import { parseFareToCents } from "@/lib/rules/parse-fare";
import type { ClaimsConfig } from "./config";
import { recordInbound } from "./messages";
import { notifyPassenger } from "./notify";
import { loadAgentClaim, setReviewReason, storeFile } from "./store";

export type InboundOutcome = "duplicate" | "unmatched" | "recorded" | "approved" | "needs_review";

async function matchClaim(db: Db, email: InboundEmail, inboundDomain?: string): Promise<string | null> {
  if (inboundDomain) {
    for (const to of email.to) {
      const addr = bareAddress(to);
      const m = /^c-([a-z0-9]{12})@(.+)$/.exec(addr);
      if (m && m[2] === inboundDomain.toLowerCase()) {
        const { rows } = await db.query<{ id: string }>("SELECT id FROM claims WHERE reply_token = $1 AND kind = 'agent'", [m[1]]);
        if (rows[0]) return rows[0].id;
      }
    }
  }
  const ref = /\bBR-[A-HJ-NP-Z2-9]{6}\b/.exec(`${email.subject}\n${email.text}`)?.[0];
  if (ref) {
    const { rows } = await db.query<{ id: string }>("SELECT id FROM claims WHERE reference = $1 AND kind = 'agent'", [ref]);
    if (rows[0]) return rows[0].id;
  }
  return null;
}

export async function handleInboundEmail(
  db: Db,
  cfg: ClaimsConfig,
  email: InboundEmail,
  deps: { agent?: AgentModel; mailer: Mailer; now: () => Date },
): Promise<InboundOutcome> {
  const now = deps.now();
  const claimId = await matchClaim(db, email, cfg.inboundDomain);

  let classification: ReplyClassification | { error: string } | undefined;
  if (claimId && deps.agent) {
    try {
      classification = await deps.agent.classifyReply({ subject: email.subject, text: email.text });
    } catch {
      classification = { error: "classification_failed" };
    }
  }

  const stored = await recordInbound(db, cfg.encryptionKey, {
    claimId,
    providerMessageId: email.providerMessageId,
    from: email.from,
    to: email.to.join(", "),
    subject: email.subject,
    text: email.text,
    classification: classification ?? null,
    now,
  });
  if (stored.duplicate) return "duplicate";
  if (!claimId) {
    pipelineLog("inbound_unmatched");
    return "unmatched";
  }
  for (const a of email.attachments) {
    await storeFile(db, cfg.encryptionKey, claimId, { kind: "inbound", filename: a.filename, mediaType: a.contentType, bytes: a.content }, now);
  }

  const claim = await loadAgentClaim(db, claimId);
  if (!claim) return "recorded";
  const trusted = isTrustedDbSender(email.from) && email.authenticated;
  const c = classification && !("error" in classification) ? classification : undefined;

  if (c && trusted && c.confidence === "high" && c.kind === "acknowledgement") {
    pipelineLog("inbound_acknowledged", { claimId });
    return "recorded";
  }

  if (c && trusted && c.confidence === "high" && c.kind === "approved" && c.amount) {
    const amount = parseFareToCents(c.amount);
    if (amount.ok && amount.cents > 0) {
      const approved = await db.transaction(async (tx) => {
        const ok = await transition(tx, claimId, ["submitted", "needs_review"], "approved", "db_approved", now);
        if (ok) {
          await tx.query("UPDATE settlements SET decided_cents = $2, updated_at = $3 WHERE claim_id = $1", [claimId, amount.cents, now]);
          await setReviewReason(tx, claimId, null, now);
        }
        return ok;
      });
      if (approved) {
        const split = splitFee(amount.cents, claim.feeBps);
        await notifyPassenger(db, cfg, deps.mailer, claim, { kind: "approved", grossCents: amount.cents, feeCents: split.feeCents, payoutCents: split.payoutCents }, now);
        return "approved";
      }
      return "recorded";
    }
  }

  // Everything else needs a person: rejections, questions, unknown senders, unclear replies.
  const reason = !trusted ? "reply_unverified_sender" : c ? `db_reply_${c.kind}` : "db_reply_unclassified";
  await db.transaction(async (tx) => {
    const ok = await transition(tx, claimId, ["submitted", "approved"], "needs_review", reason, now);
    if (ok || claim.state === "needs_review") await setReviewReason(tx, claimId, reason, now);
  });
  return "needs_review";
}
