import { isSameOrigin, json, readJson } from "@/lib/http/guards";
import { attemptKeyFor } from "@/lib/pipeline/claims";
import { createMockProvider } from "@/lib/pipeline/providers/mock";
import { type TokenParams, withClaimToken } from "@/lib/pipeline/route-helpers";

export const dynamic = "force-dynamic";

const DECISIONS = ["approved", "rejected", "paid"] as const;
type Decision = (typeof DECISIONS)[number];

/**
 * Demo only: make the mock provider decide on a synthetic claim. The claim state
 * changes only when the next refresh reads the provider status (as with a real provider).
 */
export async function POST(request: Request, ctx: TokenParams) {
  if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
  let decision: Decision;
  try {
    const body = (await readJson(request, 256)) as { decision?: unknown };
    if (!DECISIONS.includes(body?.decision as Decision)) return json({ error: "invalid" }, 400);
    decision = body.decision as Decision;
  } catch {
    return json({ error: "invalid" }, 400);
  }
  return withClaimToken(ctx, async ({ db, claimId }) => {
    const { rows } = await db.query<{ provider: string; is_synthetic: boolean }>(
      "SELECT provider, is_synthetic FROM claims WHERE id = $1",
      [claimId],
    );
    if (rows[0]?.provider !== "mock" || !rows[0].is_synthetic) return json({ error: "not_available" }, 409);
    const key = await attemptKeyFor(db, claimId);
    if (!key) return json({ error: "not_submitted" }, 409);
    const ok = await createMockProvider(db).simulateDecision(key, decision);
    return ok ? json({ ok: true }) : json({ error: "not_allowed" }, 409);
  });
}
