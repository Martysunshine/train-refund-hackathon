/**
 * Outbound email. One interface, two transports:
 *  - Resend (RESEND_API_KEY set): real delivery with an idempotency key per message;
 *  - Log: nothing leaves the server and nothing is kept.
 * Every message passes the live/sandbox guard first (see guard.ts).
 */
import { base64Encode } from "@/lib/encoding/base64";

export interface EmailAttachment {
  filename: string;
  contentType: string;
  content: Uint8Array;
}

export interface OutboundEmail {
  to: string;
  from: string;
  replyTo?: string;
  subject: string;
  text: string;
  attachments?: EmailAttachment[];
}

/** The provider definitely did not accept the message (bad address, invalid payload). */
export class EmailRejectedError extends Error {
  constructor(public readonly code: string) {
    super(`Email rejected: ${code}`);
    this.name = "EmailRejectedError";
  }
}

/**
 * The account cannot send right now: daily or monthly quota used up, key refused, or sender domain
 * not verified in that account. Nothing was sent, so another Resend account may send it instead.
 */
export class EmailAccountError extends EmailRejectedError {
  constructor(code: string) {
    super(code);
    this.name = "EmailAccountError";
  }
}

/** Timeout, 429 or 5xx: acceptance unknown. Safe to retry with the same idempotency key. */
export class EmailUncertainError extends Error {
  constructor(public readonly code: string) {
    super(`Email delivery uncertain: ${code}`);
    this.name = "EmailUncertainError";
  }
}

export interface EmailTransport {
  name: "resend" | "log";
  send(message: OutboundEmail, idempotencyKey: string): Promise<{ providerMessageId: string }>;
}

export function resendTransport(apiKey: string, fetchImpl: typeof fetch = fetch): EmailTransport {
  return {
    name: "resend",
    async send(message, idempotencyKey) {
      let response: Response;
      try {
        response = await fetchImpl("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            // Resend deduplicates repeats of the same key for 24 hours.
            "Idempotency-Key": idempotencyKey.slice(0, 256),
          },
          body: JSON.stringify({
            from: message.from,
            to: [message.to],
            reply_to: message.replyTo ? [message.replyTo] : undefined,
            subject: message.subject,
            text: message.text,
            attachments: message.attachments?.map((a) => ({
              filename: a.filename,
              content: base64Encode(a.content),
              content_type: a.contentType,
            })),
          }),
          signal: AbortSignal.timeout(20_000),
          redirect: "manual",
        });
      } catch {
        throw new EmailUncertainError("network");
      }
      if (response.ok) {
        const body = (await response.json().catch(() => ({}))) as { id?: unknown };
        if (typeof body.id !== "string") throw new EmailUncertainError("no_id");
        return { providerMessageId: body.id };
      }
      if (response.status === 429) {
        const body = (await response.json().catch(() => ({}))) as { name?: unknown };
        const name = typeof body.name === "string" ? body.name : "";
        if (name.endsWith("_quota_exceeded")) throw new EmailAccountError(name);
        throw new EmailUncertainError("http_429");
      }
      if (response.status === 401 || response.status === 403) throw new EmailAccountError(`http_${response.status}`);
      if (response.status >= 500) throw new EmailUncertainError(`http_${response.status}`);
      throw new EmailRejectedError(`http_${response.status}`);
    },
  };
}

export function logTransport(): EmailTransport {
  return {
    name: "log",
    async send() {
      return { providerMessageId: `local-${crypto.randomUUID()}` };
    },
  };
}
