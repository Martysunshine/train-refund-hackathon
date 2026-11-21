import { SITE } from "@/config/site";
import { feeBps, getFeatures, readEnv, type ServerEnv } from "@/lib/config/env";
import { type Mailer, createMailer } from "@/lib/email/guard";
import { EU_FORM_EMAIL } from "@/lib/routes/official-links";

export interface ClaimsConfig {
  databaseUrl: string;
  encryptionKey: string;
  feeBps: number;
  live: boolean;
  dbClaimsEmail: string;
  emailFrom: string;
  /** Domain whose mail Resend receives; reply addresses are c-<token>@<domain>. */
  inboundDomain?: string;
  resendApiKey?: string;
  resendWebhookSecret?: string;
  anthropicApiKey?: string;
  lookupKey?: string;
  sandboxEmail?: string;
  sendingEnabled: boolean;
  siteUrl: string;
  payout: { iban?: string; bic?: string; holder: string };
  operator: { name: string; street: string; postalCode: string; city: string; country: string; email: string };
}

/** Claims-service configuration, or null when the service is switched off. */
export function claimsConfig(env: ServerEnv = readEnv()): ClaimsConfig | null {
  const f = getFeatures(env);
  if (!f.agentIntake || !env.DATABASE_URL || !env.DATA_ENCRYPTION_KEY) return null;
  const o = SITE.operator;
  return {
    databaseUrl: env.DATABASE_URL,
    encryptionKey: env.DATA_ENCRYPTION_KEY,
    feeBps: feeBps(env),
    live: f.liveSubmission,
    dbClaimsEmail: env.DB_CLAIMS_EMAIL ?? EU_FORM_EMAIL.recipient,
    emailFrom: env.EMAIL_FROM ?? `${SITE.name} <claims@bahnrefund.com>`,
    inboundDomain: env.INBOUND_DOMAIN,
    resendApiKey: env.RESEND_API_KEY,
    resendWebhookSecret: env.RESEND_WEBHOOK_SECRET,
    anthropicApiKey: env.ANTHROPIC_API_KEY,
    lookupKey: env.BT_SCHLUESSEL,
    sandboxEmail: env.SANDBOX_EMAIL,
    sendingEnabled: f.submissionEnabled,
    siteUrl: (env.SITE_URL ?? "http://localhost:3000").replace(/\/+$/, ""),
    payout: { iban: env.PAYOUT_IBAN, bic: env.PAYOUT_BIC, holder: env.PAYOUT_ACCOUNT_HOLDER ?? o.name },
    operator: { name: o.name, street: o.street, postalCode: o.postalCode, city: o.city, country: o.country, email: o.email },
  };
}

export function mailerFor(cfg: ClaimsConfig): Mailer {
  return createMailer({ live: cfg.live, sandboxEmail: cfg.sandboxEmail, resendApiKey: cfg.resendApiKey });
}

export function replyAddress(cfg: ClaimsConfig, replyToken: string): string | undefined {
  return cfg.inboundDomain ? `c-${replyToken}@${cfg.inboundDomain}` : undefined;
}
