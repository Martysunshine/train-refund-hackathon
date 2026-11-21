import { type TokenParams, viewResponse, withClaimToken } from "@/lib/pipeline/route-helpers";

export const dynamic = "force-dynamic";

/** Private status of one claim. Shows only states the pipeline or provider confirmed. */
export async function GET(_request: Request, ctx: TokenParams) {
  return withClaimToken(ctx, ({ db, claimId }) => viewResponse(db, claimId));
}
