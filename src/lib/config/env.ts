/**
 * Server-side configuration. Read at request time from process.env, which OpenNext
 * populates from Worker variables and secrets, and Next.js from .env.local in dev.
 * Never import this module from a client component.
 */
import { SITE } from "@/config/site";

export interface ServerEnv {
  SITE_ENV?: string;
  SITE_URL?: string;
  /** Local runs and tests: pglite:… or a Postgres URL. Holds email addresses and visit counts. */
  DATABASE_URL?: string;
  /** "d1": production on Cloudflare, the D1 binding "DB" (set in wrangler.jsonc). Wins over DATABASE_URL. */
  DB_BACKEND?: string;
  /** Daily visit counter (needs a database). */
  ANALYTICS_ENABLED?: string;
  /** Optional bahnhoftafel.de archive lookup. */
  BT_SCHLUESSEL?: string;
  /** Reads ticket photos with Claude. Without it, only the by-hand path is offered. */
  ANTHROPIC_API_KEY?: string;
  /** "demo": local testing only. Uploads return fixed sample data instead of reading the picture. */
  TICKET_READER?: string;
  /** Sends the claim email through Resend. */
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
  /** Optional second Resend account, used when the first hits its quota or refuses the key. */
  RESEND_FALLBACK_API_KEY?: string;
  /** Sender for the second account, on a domain verified there (e.g. info@mail.bahnrefund.com). */
  EMAIL_FROM_FALLBACK?: string;
  /** "true": emails go to the address the passenger typed. Otherwise to SANDBOX_EMAIL or nowhere. */
  EMAIL_LIVE?: string;
  SANDBOX_EMAIL?: string;
}

const KEYS: (keyof ServerEnv)[] = [
  "SITE_ENV",
  "SITE_URL",
  "DATABASE_URL",
  "DB_BACKEND",
  "ANALYTICS_ENABLED",
  "BT_SCHLUESSEL",
  "ANTHROPIC_API_KEY",
  "TICKET_READER",
  "RESEND_API_KEY",
  "EMAIL_FROM",
  "RESEND_FALLBACK_API_KEY",
  "EMAIL_FROM_FALLBACK",
  "EMAIL_LIVE",
  "SANDBOX_EMAIL",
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
  /** Aggregate daily visit and funnel counters (needs a database). */
  analytics: boolean;
  /** Production site: allow indexing. Staging and local stay out of search results. */
  indexable: boolean;
  /** Ticket photos are read with Claude. */
  photoReading: boolean;
  /** The claim can be emailed: a database is configured for the address and the send limit. */
  claimEmail: boolean;
  /** Real email delivery through Resend is configured. */
  emailSending: boolean;
  /** Emails reach the passenger's own address (otherwise the sandbox address or nobody). */
  emailLive: boolean;
}

/**
 * The demo reader returns sample data for any upload, so people can try the upload on a machine
 * without an Anthropic key. It is ignored on the public site (SITE_ENV=production), and a real key wins.
 */
export function demoReaderOn(env: ServerEnv = readEnv()): boolean {
  return env.TICKET_READER === "demo" && env.SITE_ENV !== "production" && !env.ANTHROPIC_API_KEY;
}

export function getFeatures(env: ServerEnv = readEnv()): Features {
  const hasDb = Boolean(env.DATABASE_URL) || env.DB_BACKEND === "d1";
  return {
    delayLookup: Boolean(env.BT_SCHLUESSEL),
    analytics: hasDb && env.ANALYTICS_ENABLED === "true",
    indexable: env.SITE_ENV === "production",
    photoReading: Boolean(env.ANTHROPIC_API_KEY) || demoReaderOn(env),
    claimEmail: hasDb,
    emailSending: Boolean(env.RESEND_API_KEY),
    emailLive: env.EMAIL_LIVE === "true",
  };
}

/** Feature flags safe to pass to client components. */
export interface ClientFeatures {
  delayLookup: boolean;
  analytics: boolean;
  photoReading: boolean;
  claimEmail: boolean;
}

export function clientFeatures(features: Features = getFeatures()): ClientFeatures {
  return {
    delayLookup: features.delayLookup,
    analytics: features.analytics,
    photoReading: features.photoReading,
    claimEmail: features.claimEmail,
  };
}

export function siteUrl(env: ServerEnv = readEnv()): string {
  return (env.SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

export function emailFrom(env: ServerEnv = readEnv()): string {
  return env.EMAIL_FROM ?? `${SITE.name} <antrag@bahnrefund.com>`;
}
