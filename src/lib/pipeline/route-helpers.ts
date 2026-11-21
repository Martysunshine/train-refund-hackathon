import { json } from "@/lib/http/guards";
import { type ClaimStatusView, getClaimView, resolveStatusToken } from "./claims";
import { type Db, withDb } from "./db";
import { errorCode, pipelineLog } from "./log";
import { type PipelineConfig, pipelineConfig } from "./service";

export type TokenParams = { params: Promise<{ token: string }> };

/**
 * Resolve the pipeline config and status token, then run `fn` for that claim.
 * Unknown, expired and revoked links all answer 404 with a reason code only.
 */
export async function withClaimToken(
  ctx: TokenParams,
  fn: (args: { db: Db; claimId: string; config: PipelineConfig }) => Promise<Response>,
): Promise<Response> {
  const config = pipelineConfig();
  if (!config) return json({ error: "disabled" }, 404);
  const { token } = await ctx.params;
  try {
    return await withDb(config.databaseUrl, async (db) => {
      const resolved = await resolveStatusToken(db, token, new Date());
      if (!resolved.ok) return json({ error: resolved.error }, 404);
      return fn({ db, claimId: resolved.claimId, config });
    });
  } catch (error) {
    pipelineLog("status_request_failed", { code: errorCode(error) });
    return json({ error: "unavailable" }, 503);
  }
}

export async function viewResponse(db: Db, claimId: string): Promise<Response> {
  const view: ClaimStatusView | null = await getClaimView(db, claimId);
  return view ? json(view) : json({ error: "not_found" }, 404);
}
