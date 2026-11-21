import { isSameOrigin, json } from "@/lib/http/guards";
import { cancelClaim } from "@/lib/pipeline/claims";
import { type TokenParams, viewResponse, withClaimToken } from "@/lib/pipeline/route-helpers";

export const dynamic = "force-dynamic";

/** Passenger withdraws a queued claim before dispatch. */
export async function POST(request: Request, ctx: TokenParams) {
  if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
  return withClaimToken(ctx, async ({ db, claimId }) => {
    const cancelled = await cancelClaim(db, claimId, new Date());
    if (!cancelled) return json({ error: "not_cancellable" }, 409);
    return viewResponse(db, claimId);
  });
}
