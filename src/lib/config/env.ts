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
}

export function getFeatures(env: ServerEnv = readEnv()): Features {
  const hasDb = Boolean(env.DATABASE_URL);
  return {
    delayLookup: Boolean(env.BT_SCHLUESSEL),
    demoPipeline: hasDb && env.DEMO_MODE === "true",
    submissionEnabled: env.SUBMISSION_ENABLED !== "false",
    analytics: hasDb && env.ANALYTICS_ENABLED === "true",
    indexable: env.SITE_ENV === "production",
  };
}

/** Feature flags safe to pass to client components. */
export type ClientFeatures = Pick<Features, "delayLookup" | "demoPipeline" | "analytics">;

export function clientFeatures(features: Features = getFeatures()): ClientFeatures {
  return {
    delayLookup: features.delayLookup,
    demoPipeline: features.demoPipeline && features.submissionEnabled,
    analytics: features.analytics,
  };
}

export function siteUrl(env: ServerEnv = readEnv()): string {
  return (env.SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}
