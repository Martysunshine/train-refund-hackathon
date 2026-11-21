import { readEnv, getFeatures } from "@/lib/config/env";
import type { Db } from "./db";
import { withDb } from "./db";
import { runDispatch, type DispatchReport } from "./dispatcher";
import { liveStubProvider } from "./providers/live-stub";
import { createMockProvider } from "./providers/mock";
import type { ClaimProvider } from "./providers/types";

/** Provider registry. Only the mock provider exists until a documented intake is authorized. */
export function providerRegistry(db: Db): (id: string) => ClaimProvider {
  const mock = createMockProvider(db);
  return (id) => (id === "mock" ? mock : liveStubProvider);
}

export interface PipelineConfig {
  databaseUrl: string;
  sendingEnabled: boolean;
}

/** Pipeline configuration, or null when the demo pipeline is switched off. */
export function pipelineConfig(): PipelineConfig | null {
  const env = readEnv();
  const features = getFeatures(env);
  if (!features.demoPipeline || !env.DATABASE_URL) return null;
  return { databaseUrl: env.DATABASE_URL, sendingEnabled: features.submissionEnabled };
}

let workerCounter = 0;
export function workerId(): string {
  workerCounter += 1;
  return `w-${crypto.randomUUID().slice(0, 8)}-${workerCounter}`;
}

export async function dispatchOnce(config: PipelineConfig, claimId?: string): Promise<DispatchReport> {
  return withDb(config.databaseUrl, (db) =>
    runDispatch(db, providerRegistry(db), {
      now: () => new Date(),
      workerId: workerId(),
      sendingEnabled: config.sendingEnabled,
      claimId,
    }),
  );
}
