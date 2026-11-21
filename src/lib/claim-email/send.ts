/**
 * Send the claim email to the passenger. Framework-free so it is tested directly.
 *
 * Order matters: rules first (no email for anything but an eligible estimate), then the
 * per-address limit (reserved atomically), then the attachment, then the send. A reservation
 * is released when the provider definitely did not take the email, so the passenger can retry.
 */
import type { Queryable } from "@/lib/db/client";
import { releaseSend, reserveSend } from "@/lib/db/contacts";
import type { Mailer } from "@/lib/email/guard";
import { EmailRejectedError } from "@/lib/email/transport";
import { composeClaimEmail } from "./compose";
import { buildClaimPdf } from "./pdf";
import { type ClaimEmailRequest, evaluateRequest } from "./request";

export type ClaimEmailOutcome =
  | { ok: true; delivered: boolean; sandboxed: boolean }
  | { ok: false; error: "not_eligible" | "address_limit" | "send_failed" | "send_uncertain" };

export interface ClaimEmailDeps {
  db: Queryable;
  mailer: Mailer;
  now: Date;
  today: string;
  from: string;
  siteHost: string;
  /** Builds the attachment; replaceable in tests. */
  buildPdf?: typeof buildClaimPdf;
}

export async function sendClaimEmail(req: ClaimEmailRequest, deps: ClaimEmailDeps): Promise<ClaimEmailOutcome> {
  const { result, journey } = evaluateRequest(req, deps.today);
  if (result.kind !== "eligible_estimate") return { ok: false, error: "not_eligible" };

  if (!(await reserveSend(deps.db, req.email, req.locale, deps.now, deps.today))) {
    return { ok: false, error: "address_limit" };
  }

  const input = {
    locale: req.locale,
    result,
    journeyDate: req.journeyDate,
    disruption: req.disruption,
    delay: req.delay,
    journey,
    siteHost: deps.siteHost,
  };

  let pdf: Uint8Array;
  try {
    pdf = await (deps.buildPdf ?? buildClaimPdf)(input);
  } catch {
    await releaseSend(deps.db, req.email);
    return { ok: false, error: "send_failed" };
  }

  const mail = composeClaimEmail(input);
  try {
    const sent = await deps.mailer.send(
      {
        to: req.email.trim().toLowerCase(),
        from: deps.from,
        subject: mail.subject,
        text: mail.text,
        attachments: [{ filename: mail.attachmentName, contentType: "application/pdf", content: pdf }],
      },
      `claim-${crypto.randomUUID()}`,
    );
    return { ok: true, delivered: sent.delivered, sandboxed: sent.sandboxed };
  } catch (error) {
    if (error instanceof EmailRejectedError) {
      await releaseSend(deps.db, req.email);
      return { ok: false, error: "send_failed" };
    }
    // Timeout or 5xx: the email may have gone out. Keep the reservation so it is not sent twice.
    return { ok: false, error: "send_uncertain" };
  }
}
