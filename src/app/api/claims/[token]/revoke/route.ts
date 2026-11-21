import { isSameOrigin, json } from "@/lib/http/guards";
import { revokeStatusLink } from "@/lib/pipeline/claims";
import { type TokenParams, withClaimToken } from "@/lib/pipeline/route-helpers";

export const dynamic = "force-dynamic";

/** Invalidate this status link. The claim itself is unaffected. */
export async function POST(request: Request, ctx: TokenParams) {
  if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
  return withClaimToken(ctx, async ({ db, claimId }) => {
    await revokeStatusLink(db, claimId, new Date());
    return json({ ok: true });
  });
}
