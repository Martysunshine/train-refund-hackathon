import { mailerFor } from "@/lib/claims/config";
import { markPaidOut } from "@/lib/claims/operations";
import { claimAction, type ParamsCtx } from "../../../_shared";

export const dynamic = "force-dynamic";

/** The bank executed the SEPA transfer: the passenger has their money. */
export async function POST(request: Request, ctx: ParamsCtx) {
  return claimAction(request, ctx, "paid_out", ({ db, cfg, id }) => markPaidOut(db, cfg, mailerFor(cfg), id, new Date()));
}
