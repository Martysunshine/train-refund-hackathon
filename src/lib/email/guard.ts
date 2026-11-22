/**
 * Live/sandbox guard. With EMAIL_LIVE off, no email reaches its real recipient:
 * it is redirected to SANDBOX_EMAIL (subject marked) or, without a sandbox address,
 * not sent at all. Local runs and tests with made-up addresses therefore never mail anyone.
 */
import { EmailAccountError, type EmailTransport, logTransport, type OutboundEmail, resendTransport } from "./transport";

export interface MailerConfig {
  live: boolean;
  sandboxEmail?: string;
  resendApiKey?: string;
  /**
   * A second Resend account, used only when the first cannot send (quota used up, key refused).
   * Its sender must be on a domain verified in that account, e.g. a subdomain.
   */
  fallback?: { resendApiKey: string; from: string };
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

export function createMailer(
  cfg: MailerConfig,
  transports?: { resend?: EmailTransport; fallback?: EmailTransport; log?: EmailTransport },
): Mailer {
  const log = transports?.log ?? logTransport();
  const resend = transports?.resend ?? (cfg.resendApiKey ? resendTransport(cfg.resendApiKey) : undefined);
  const fallback =
    transports?.fallback ?? (cfg.fallback ? resendTransport(cfg.fallback.resendApiKey) : undefined);
  return {
    async send(message, idempotencyKey) {
      const routed = routeEmail(message, cfg);
      const transport = routed.deliver && resend ? resend : log;
      let sent = routed.message;
      let providerMessageId: string;
      try {
        ({ providerMessageId } = await transport.send(sent, idempotencyKey));
      } catch (error) {
        if (!(error instanceof EmailAccountError) || !fallback || !cfg.fallback || transport === log) throw error;
        // The reason only, never an address: visible in `wrangler tail`.
        console.info(JSON.stringify({ event: "email_fallback_account", reason: error.code }));
        sent = { ...sent, from: cfg.fallback.from };
        ({ providerMessageId } = await fallback.send(sent, idempotencyKey));
      }
      return {
        providerMessageId,
        sandboxed: routed.sandboxed,
        delivered: transport.name !== "log",
        transport: transport.name,
        sent,
      };
    },
  };
}
