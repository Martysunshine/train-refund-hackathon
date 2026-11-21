/** Passenger emails in the passenger's language. Each is sent at most once (idempotency key). */
import { copyFor } from "@/lib/copy";
import type { MailContent } from "@/lib/copy/de-claims";
import { SITE } from "@/config/site";
import type { Mailer } from "@/lib/email/guard";
import { feePercentLabel } from "@/lib/money/fee";
import { maskIban } from "@/lib/money/iban";
import type { Queryable } from "@/lib/pipeline/db";
import { pipelineLog } from "@/lib/pipeline/log";
import type { ClaimsConfig } from "./config";
import { sendRecorded } from "./messages";
import type { AgentClaimRow } from "./store";
import { openPassenger } from "./store";

export type PassengerNotice =
  | { kind: "received" }
  | { kind: "submitted" }
  | { kind: "approved"; grossCents: number; feeCents: number; payoutCents: number }
  | { kind: "paid"; receivedCents: number; feeCents: number; payoutCents: number }
  | { kind: "paidOut"; payoutCents: number }
  | { kind: "rejected"; note: string };

export async function notifyPassenger(
  db: Queryable,
  cfg: ClaimsConfig,
  mailer: Mailer,
  claim: AgentClaimRow,
  notice: PassengerNotice,
  now: Date,
): Promise<void> {
  try {
    const sealed = await openPassenger(cfg.encryptionKey, claim);
    const t = copyFor(claim.locale).claims.emails;
    const statusUrl = `${cfg.siteUrl}/status/${sealed.statusToken}`;
    const checkUrl = `${cfg.siteUrl}/#rechner`;
    const pct = feePercentLabel(claim.feeBps);
    const base = { name: sealed.passenger.firstName, reference: claim.reference, statusUrl };
    let content: MailContent;
    switch (notice.kind) {
      case "received":
        content = t.received({ ...base, product: SITE.name, checkUrl });
        break;
      case "submitted":
        content = t.submitted(base);
        break;
      case "approved":
        content = t.approved({ ...base, ...notice, pct });
        break;
      case "paid":
        content = t.paid({ ...base, ...notice, pct });
        break;
      case "paidOut":
        content = t.paidOut({ ...base, payoutCents: notice.payoutCents, ibanMasked: maskIban(sealed.passenger.iban), checkUrl });
        break;
      case "rejected":
        content = t.rejected({ ...base, note: notice.note });
        break;
    }
    await sendRecorded(db, cfg.encryptionKey, mailer, {
      claimId: claim.id,
      purpose: notice.kind === "received" ? "passenger_received" : "passenger_status",
      idempotencyKey: `${claim.id}:passenger:${notice.kind}`,
      now,
      message: {
        to: sealed.passenger.email,
        from: cfg.emailFrom,
        subject: content.subject,
        text: `${content.text}\n\n${t.signature(SITE.name)}`,
      },
    });
  } catch {
    // A failed notification never blocks the claim; the status page shows the same information.
    pipelineLog("passenger_notice_failed", { claimId: claim.id, code: notice.kind });
  }
}
