import { approveReview } from "@/lib/claims/operations";
import { prepareDeps } from "@/lib/pipeline/service";
import { claimAction, type ParamsCtx } from "../../../_shared";

export const dynamic = "force-dynamic";

/** Reviewed and fine: send to DB, or back to waiting if it was already sent. */
export async function POST(request: Request, ctx: ParamsCtx) {
  return claimAction(request, ctx, "approved", ({ db, cfg, id }) => approveReview(db, prepareDeps(cfg), id));
}
