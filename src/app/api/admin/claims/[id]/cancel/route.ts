import { cancelAgentClaim } from "@/lib/claims/operations";
import { claimAction, type ParamsCtx } from "../../../_shared";

export const dynamic = "force-dynamic";

/** Withdraw a claim that has not been sent to DB. */
export async function POST(request: Request, ctx: ParamsCtx) {
  return claimAction(request, ctx, "cancelled", ({ db, id }) => cancelAgentClaim(db, id, new Date()));
}
