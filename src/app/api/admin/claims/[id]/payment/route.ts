import { mailerFor } from "@/lib/claims/config";
import { recordPayment } from "@/lib/claims/operations";
import { parseFareToCents } from "@/lib/rules/parse-fare";
import { claimAction, formString, type ParamsCtx } from "../../../_shared";

export const dynamic = "force-dynamic";

/** DB's money arrived on our account (amount from the bank statement). */
export async function POST(request: Request, ctx: ParamsCtx) {
  return claimAction(request, ctx, "payment", async ({ db, cfg, id, form }) => {
    const amount = parseFareToCents(formString(form, "amount"));
    if (!amount.ok || amount.cents <= 0) return { ok: false, error: "invalid_amount" };
    return recordPayment(db, cfg, mailerFor(cfg), id, amount.cents, new Date());
  });
}
