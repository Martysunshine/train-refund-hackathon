/**
 * Live/sandbox guard. With LIVE_SUBMISSION off, no email reaches its real recipient:
 * it is redirected to SANDBOX_EMAIL (subject marked) or, without a sandbox address,
 * only stored. This applies to DB and passenger emails alike, so local tests with made-up
 * addresses never send real mail and DB never receives a test claim.
 */
import { type EmailTransport, logTransport, type OutboundEmail, resendTransport } from "./transport";

export interface MailerConfig {
  live: boolean;
  sandboxEmail?: string;
  resendApiKey?: string;
}

export interface RoutedEmail {
  message: OutboundEmail;
  /** Redirected to the sandbox address or kept local. */
  sandboxed: boolean;
  /** False: stored only, nothing sent. */
  deliver: boolean;
}

export function routeEmail(message: OutboundEmail, cfg: Pick<MailerConfig, "live" | "sandboxEmail">): RoutedEmail {
  if (cfg.live) return { message, sandboxed: false, deliver: true };
  if (cfg.sandboxEmail) {
    return {
      message: { ...message, to: cfg.sandboxEmail, subject: `[SANDBOX → ${message.to}] ${message.subject}` },
      sandboxed: true,
      deliver: true,
    };
  }
  return { message, sandboxed: true, deliver: false };
}

export interface SendResult {
  providerMessageId: string;
  sandboxed: boolean;
  delivered: boolean;
  transport: EmailTransport["name"];
  /** What actually went out (after the guard). */
  sent: OutboundEmail;
}

export interface Mailer {
  send(message: OutboundEmail, idempotencyKey: string): Promise<SendResult>;
}

export function createMailer(cfg: MailerConfig, transports?: { resend?: EmailTransport; log?: EmailTransport }): Mailer {
  const log = transports?.log ?? logTransport();
  const resend = transports?.resend ?? (cfg.resendApiKey ? resendTransport(cfg.resendApiKey) : undefined);
  return {
    async send(message, idempotencyKey) {
      const routed = routeEmail(message, cfg);
      const transport = routed.deliver && resend ? resend : log;
      const { providerMessageId } = await transport.send(routed.message, idempotencyKey);
      return {
        providerMessageId,
        sandboxed: routed.sandboxed,
        delivered: transport.name !== "log",
        transport: transport.name,
        sent: routed.message,
      };
    },
  };
}
