import { after } from "next/server";
import { clientKey, createRateLimiter, isSameOrigin, json, readJson } from "@/lib/http/guards";
import { createDemoClaim } from "@/lib/pipeline/claims";
import { withDb } from "@/lib/pipeline/db";
import { demoClaimSchema } from "@/lib/pipeline/demo";
import { errorCode, pipelineLog } from "@/lib/pipeline/log";
import { dispatchOnce, pipelineConfig } from "@/lib/pipeline/service";

export const dynamic = "force-dynamic";

const allow = createRateLimiter(20, 60_000);

/**
 * POST a reviewed, authorized (synthetic) claim. Writes claim + outbox in one
 * transaction and schedules a dispatcher pass after the response.
 */
export async function POST(request: Request) {
  const config = pipelineConfig();
  if (!config?.demo) return json({ error: "disabled" }, 404);
  if (!config.sendingEnabled) return json({ error: "submissions_paused" }, 503);
  if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
  if (!allow(clientKey(request))) return json({ error: "rate_limited" }, 429);

  let parsed;
  try {
    parsed = demoClaimSchema.safeParse(await readJson(request));
  } catch {
    return json({ error: "invalid" }, 400);
  }
  if (!parsed.success) return json({ error: "invalid" }, 400);

  try {
    const result = await withDb(config.databaseUrl, (db) =>
      createDemoClaim(db, parsed.data, { now: new Date(), providerId: "mock" }),
    );
    if (!result.ok) {
      const status = result.error === "not_eligible" ? 422 : 409;
      return json(result, status);
    }
    after(async () => {
      try {
        await dispatchOnce(config, result.claimId);
      } catch {
        pipelineLog("dispatch_after_failed", { claimId: result.claimId });
      }
    });
    return json({ ok: true, statusToken: result.statusToken, repeated: result.repeated }, result.repeated ? 200 : 201);
  } catch (error) {
    pipelineLog("claim_create_failed", { code: errorCode(error) });
    return json({ error: "unavailable" }, 503);
  }
}
