import { mailerFor } from "@/lib/claims/config";
import { recordDecision } from "@/lib/claims/operations";
import { parseFareToCents } from "@/lib/rules/parse-fare";
import { claimAction, formString, type ParamsCtx } from "../../../_shared";

export const dynamic = "force-dynamic";

/** Record DB's decision: approved with an amount, or rejected with a note for the passenger. */
export async function POST(request: Request, ctx: ParamsCtx) {
  return claimAction(request, ctx, "decision", async ({ db, cfg, id, form }) => {
    const outcome = formString(form, "outcome");
    if (outcome === "approved") {
      const amount = parseFareToCents(formString(form, "amount"));
      if (!amount.ok || amount.cents <= 0) return { ok: false, error: "invalid_amount" };
      return recordDecision(db, cfg, mailerFor(cfg), id, { approved: true, amountCents: amount.cents }, new Date());
    }
    if (outcome === "rejected") {
      const note = formString(form, "note").trim();
      if (!note) return { ok: false, error: "note_required" };
      return recordDecision(db, cfg, mailerFor(cfg), id, { approved: false, note }, new Date());
    }
    return { ok: false, error: "invalid_outcome" };
  });
}
