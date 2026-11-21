/**
 * Claim provider that files with DB by email (the passenger-sent EU form route, sent by us
 * as the passenger's representative). With LIVE_SUBMISSION off, the guard redirects the
 * email to the sandbox address or keeps it local; DB never receives it.
 */
import { type ClaimsConfig, mailerFor, replyAddress } from "@/lib/claims/config";
import { dbClaimEmail } from "@/lib/claims/documents";
import { sendRecorded } from "@/lib/claims/messages";
import { notifyPassenger } from "@/lib/claims/notify";
import { filesOfKind, loadAgentClaim, openPassenger } from "@/lib/claims/store";
import { EmailRejectedError } from "@/lib/email/transport";
import type { Mailer } from "@/lib/email/guard";
import type { Db } from "../db";
import type { ClaimProvider, StatusOutcome, SubmitOutcome } from "./types";

const extension = (mediaType: string) =>
  ({ "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" })[mediaType] ?? "bin";

export function createDbEmailProvider(db: Db, cfg: ClaimsConfig, mailer: Mailer = mailerFor(cfg), now: () => Date = () => new Date()): ClaimProvider {
  return {
    id: "db_email",
    recipientLabel: "DB Fernverkehr AG, Servicecenter Fahrgastrechte (E-Mail)",
    // The email provider deduplicates the same idempotency key for 24 hours.
    idempotentAttemptKey: true,

    async submit(req): Promise<SubmitOutcome> {
      const claimId = req.attemptKey.split(".")[0] ?? "";
      try {
        const claim = await loadAgentClaim(db, claimId);
        if (!claim) return { kind: "failed", code: "claim_not_found" };
        const sealed = await openPassenger(cfg.encryptionKey, claim);
        const [euForm] = await filesOfKind(db, cfg.encryptionKey, claimId, "eu_form");
        const [authority] = await filesOfKind(db, cfg.encryptionKey, claimId, "authority");
        const [ticket] = await filesOfKind(db, cfg.encryptionKey, claimId, "ticket");
        if (!euForm || !authority || !ticket) return { kind: "failed", code: "documents_missing" };

        const content = dbClaimEmail({ payload: claim.payload, sealed, cfg, now: now() });
        await sendRecorded(db, cfg.encryptionKey, mailer, {
          claimId,
          purpose: "db_claim",
          idempotencyKey: req.attemptKey,
          now: now(),
          message: {
            to: cfg.dbClaimsEmail,
            from: cfg.emailFrom,
            replyTo: replyAddress(cfg, claim.replyToken),
            subject: content.subject,
            text: content.text,
            attachments: [
              { filename: euForm.filename, contentType: "application/pdf", content: euForm.bytes },
              { filename: authority.filename, contentType: "application/pdf", content: authority.bytes },
              {
                filename: `Fahrkarte-${claim.reference}.${extension(ticket.mediaType)}`,
                contentType: ticket.mediaType,
                content: ticket.bytes,
              },
            ],
          },
        });
        await notifyPassenger(db, cfg, mailer, claim, { kind: "submitted" }, now());
        return { kind: "accepted", providerRef: claim.reference };
      } catch (error) {
        if (error instanceof EmailRejectedError) return { kind: "failed", code: `email_${error.code}` };
        return { kind: "uncertain", code: "email_uncertain" };
      }
    },

    async getStatus(attemptKey): Promise<StatusOutcome> {
      const { rows } = await db.query<{ reference: string }>(
        `SELECT c.reference FROM claim_messages m JOIN claims c ON c.id = m.claim_id
         WHERE m.attempt_key = $1 AND m.direction = 'out'`,
        [attemptKey],
      );
      const row = rows[0];
      // "received" = our email was accepted for delivery. DB's decision arrives as an inbound reply.
      return row ? { found: true, providerRef: row.reference, status: "received" } : { found: false };
    },
  };
}
