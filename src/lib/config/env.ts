/**
 * Server-side configuration. Read at request time from process.env, which OpenNext
 * populates from Worker variables and secrets, and Next.js from .env.local in dev.
 * Never import this module from a client component.
 */
export interface ServerEnv {
  DATABASE_URL?: string;
  DEMO_MODE?: string;
  SUBMISSION_ENABLED?: string;
  DISPATCH_SECRET?: string;
  BT_SCHLUESSEL?: string;
  ANALYTICS_ENABLED?: string;
  SITE_ENV?: string;
  SITE_URL?: string;
  // Claims service (we file on the passenger's behalf)
  AGENT_INTAKE?: string;
  LIVE_SUBMISSION?: string;
  DATA_ENCRYPTION_KEY?: string;
  FEE_BPS?: string;
  ANTHROPIC_API_KEY?: string;
  RESEND_API_KEY?: string;
  RESEND_WEBHOOK_SECRET?: string;
  EMAIL_FROM?: string;
  INBOUND_DOMAIN?: string;
  SANDBOX_EMAIL?: string;
  DB_CLAIMS_EMAIL?: string;
  PAYOUT_IBAN?: string;
  PAYOUT_BIC?: string;
  PAYOUT_ACCOUNT_HOLDER?: string;
  ADMIN_PASSWORD?: string;
  SESSION_SECRET?: string;
}

const KEYS: (keyof ServerEnv)[] = [
  "DATABASE_URL",
  "DEMO_MODE",
  "SUBMISSION_ENABLED",
  "DISPATCH_SECRET",
  "BT_SCHLUESSEL",
  "ANALYTICS_ENABLED",
  "SITE_ENV",
  "SITE_URL",
  "AGENT_INTAKE",
  "LIVE_SUBMISSION",
  "DATA_ENCRYPTION_KEY",
  "FEE_BPS",
  "ANTHROPIC_API_KEY",
  "RESEND_API_KEY",
  "RESEND_WEBHOOK_SECRET",
  "EMAIL_FROM",
  "INBOUND_DOMAIN",
  "SANDBOX_EMAIL",
  "DB_CLAIMS_EMAIL",
  "PAYOUT_IBAN",
  "PAYOUT_BIC",
  "PAYOUT_ACCOUNT_HOLDER",
  "ADMIN_PASSWORD",
  "SESSION_SECRET",
];

export function readEnv(): ServerEnv {
  const env: ServerEnv = {};
  for (const key of KEYS) {
    const value = process.env[key];
    if (typeof value === "string" && value.trim() !== "") env[key] = value.trim();
  }
  return env;
}

export interface Features {
  /** Optional archive delay lookup (bahnhoftafel.de). */
  delayLookup: boolean;
  /** Demo of the authorized submission pipeline against the mock provider. */
  demoPipeline: boolean;
  /** Kill switch: when false, nothing is dispatched and no new claim is accepted. */
  submissionEnabled: boolean;
  /** Aggregate funnel counters (needs a database and legal sign-off). */
  analytics: boolean;
  /** Production site: allow indexing. Staging and local stay out of search results. */
  indexable: boolean;
  /** Claims service: passengers mandate us to file with DB (needs database and encryption key). */
  agentIntake: boolean;
  /** Claim emails really go to DB. Off: everything is redirected to SANDBOX_EMAIL or only stored. */
  liveSubmission: boolean;
  /** Ticket and reply reading with Claude. */
  aiReading: boolean;
  /** Real email sending through Resend. */
  emailSending: boolean;
}

export function getFeatures(env: ServerEnv = readEnv()): Features {
  const hasDb = Boolean(env.DATABASE_URL);
  return {
    delayLookup: Boolean(env.BT_SCHLUESSEL),
    demoPipeline: hasDb && env.DEMO_MODE === "true",
    submissionEnabled: env.SUBMISSION_ENABLED !== "false",
    analytics: hasDb && env.ANALYTICS_ENABLED === "true",
    indexable: env.SITE_ENV === "production",
    agentIntake: hasDb && Boolean(env.DATA_ENCRYPTION_KEY) && env.AGENT_INTAKE !== "false",
    liveSubmission: env.LIVE_SUBMISSION === "true",
    aiReading: Boolean(env.ANTHROPIC_API_KEY),
    emailSending: Boolean(env.RESEND_API_KEY),
  };
}

/** Commission in basis points (2000 = 20 %). */
export function feeBps(env: ServerEnv = readEnv()): number {
  const value = Number(env.FEE_BPS ?? 2000);
  return Number.isInteger(value) && value >= 0 && value <= 5000 ? value : 2000;
}

/** Feature flags safe to pass to client components. */
export interface ClientFeatures {
  delayLookup: boolean;
  demoPipeline: boolean;
  analytics: boolean;
  agentIntake: boolean;
  aiReading: boolean;
  feeBps: number;
}

export function clientFeatures(features: Features = getFeatures(), env: ServerEnv = readEnv()): ClientFeatures {
  return {
    delayLookup: features.delayLookup,
    demoPipeline: features.demoPipeline && features.submissionEnabled,
    analytics: features.analytics,
    agentIntake: features.agentIntake && features.submissionEnabled,
    aiReading: features.aiReading,
    feeBps: feeBps(env),
  };
}

export function siteUrl(env: ServerEnv = readEnv()): string {
  return (env.SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}
