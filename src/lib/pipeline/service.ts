import { createClaudeAgent } from "@/lib/agent/claude";
import { claimsConfig, type ClaimsConfig, mailerFor } from "@/lib/claims/config";
import { type PrepareDeps, prepareAgentClaim } from "@/lib/claims/prepare";
import { getFeatures, readEnv } from "@/lib/config/env";
import { lookupRun } from "@/lib/lookup/bahnhoftafel";
import { berlinToday } from "@/lib/rules/dates";
import type { Db } from "./db";
import { withDb } from "./db";
import { type DispatchReport, runDispatch } from "./dispatcher";
import { pipelineLog } from "./log";
import { createDbEmailProvider } from "./providers/db-email";
import { liveStubProvider } from "./providers/live-stub";
import { createMockProvider } from "./providers/mock";
import type { ClaimProvider } from "./providers/types";

/** Provider registry: mock (demo), db_email (claims service), live stub (refuses). */
export function providerRegistry(db: Db, cfg: ClaimsConfig | null = claimsConfig()): (id: string) => ClaimProvider {
  const mock = createMockProvider(db);
  const dbEmail = cfg ? createDbEmailProvider(db, cfg, mailerFor(cfg)) : undefined;
  return (id) => (id === "mock" ? mock : id === "db_email" && dbEmail ? dbEmail : liveStubProvider);
}

export interface PipelineConfig {
  databaseUrl: string;
  sendingEnabled: boolean;
  /** Synthetic demo (/demo/einreichen) is on. */
  demo: boolean;
  /** Claims service is on. */
  agent: boolean;
}

/** Pipeline configuration, or null when neither the demo nor the claims service is on. */
export function pipelineConfig(): PipelineConfig | null {
  const env = readEnv();
  const features = getFeatures(env);
  if (!env.DATABASE_URL || !(features.demoPipeline || features.agentIntake)) return null;
  return {
    databaseUrl: env.DATABASE_URL,
    sendingEnabled: features.submissionEnabled,
    demo: features.demoPipeline,
    agent: features.agentIntake,
  };
}

export function prepareDeps(cfg: ClaimsConfig): PrepareDeps {
  return {
    cfg,
    agent: cfg.anthropicApiKey ? createClaudeAgent(cfg.anthropicApiKey) : undefined,
    lookup: cfg.lookupKey
      ? (train, date) => lookupRun(train, date, { apiKey: cfg.lookupKey, today: berlinToday() })
      : undefined,
    now: () => new Date(),
  };
}

let workerCounter = 0;
export function workerId(): string {
  workerCounter += 1;
  return `w-${crypto.randomUUID().slice(0, 8)}-${workerCounter}`;
}

/** Let the agent prepare received mandates (all, or one claim). */
export async function prepareReceived(db: Db, cfg: ClaimsConfig, claimId?: string, limit = 5): Promise<number> {
  const { rows } = await db.query<{ id: string }>(
    claimId
      ? "SELECT id FROM claims WHERE id = $1 AND kind = 'agent' AND state = 'received'"
      : `SELECT id FROM claims WHERE kind = 'agent' AND state = 'received' ORDER BY created_at LIMIT ${limit}`,
    claimId ? [claimId] : [],
  );
  const deps = prepareDeps(cfg);
  for (const r of rows) {
    try {
      await prepareAgentClaim(db, r.id, deps);
    } catch {
      pipelineLog("agent_prepare_failed", { claimId: r.id });
    }
  }
  return rows.length;
}

/** One full pass: prepare received mandates, then send, reconcile and sync. */
export async function dispatchOnce(config: PipelineConfig, claimId?: string): Promise<DispatchReport> {
  return withDb(config.databaseUrl, async (db) => {
    const cfg = config.agent ? claimsConfig() : null;
    if (cfg && config.sendingEnabled) await prepareReceived(db, cfg, claimId);
    return runDispatch(db, providerRegistry(db, cfg), {
      now: () => new Date(),
      workerId: workerId(),
      sendingEnabled: config.sendingEnabled,
      claimId,
    });
  });
}
