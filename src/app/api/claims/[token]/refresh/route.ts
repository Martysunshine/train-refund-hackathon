import { isSameOrigin, json } from "@/lib/http/guards";
import { runDispatch } from "@/lib/pipeline/dispatcher";
import { pipelineLog } from "@/lib/pipeline/log";
import { type TokenParams, viewResponse, withClaimToken } from "@/lib/pipeline/route-helpers";
import { claimsConfig } from "@/lib/claims/config";
import { prepareReceived, providerRegistry, workerId } from "@/lib/pipeline/service";

export const dynamic = "force-dynamic";

/**
 * Run one dispatcher pass for this claim (send, reconcile, sync provider status),
 * then return the status view. Lets the demo progress without a background cron.
 */
export async function POST(request: Request, ctx: TokenParams) {
  if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
  return withClaimToken(ctx, async ({ db, claimId, config }) => {
    try {
      const cfg = config.agent ? claimsConfig() : null;
      if (cfg && config.sendingEnabled) await prepareReceived(db, cfg, claimId);
      await runDispatch(db, providerRegistry(db, cfg), {
        now: () => new Date(),
        workerId: workerId(),
        sendingEnabled: config.sendingEnabled,
        claimId,
      });
    } catch {
      pipelineLog("refresh_dispatch_failed", { claimId });
    }
    return viewResponse(db, claimId);
  });
}
