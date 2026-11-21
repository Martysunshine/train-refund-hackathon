import { after } from "next/server";
import { claimsConfig, mailerFor } from "@/lib/claims/config";
import { createAgentClaim } from "@/lib/claims/intake";
import { notifyPassenger } from "@/lib/claims/notify";
import { loadAgentClaim } from "@/lib/claims/store";
import { intakeSchema, MAX_TICKET_BYTES, sniffTicketType } from "@/lib/claims/types";
import { clientKey, createRateLimiter, isSameOrigin, json } from "@/lib/http/guards";
import { withDb } from "@/lib/pipeline/db";
import { errorCode, pipelineLog } from "@/lib/pipeline/log";
import { dispatchOnce, pipelineConfig } from "@/lib/pipeline/service";

export const dynamic = "force-dynamic";

const allow = createRateLimiter(10, 10 * 60_000);

/**
 * Passenger mandate: multipart with "data" (JSON, see intakeSchema) and "ticket" (file).
 * Stores the claim, then — after the response — confirms by email and lets the agent prepare and send.
 */
export async function POST(request: Request) {
  const cfg = claimsConfig();
  const pipeline = pipelineConfig();
  if (!cfg || !pipeline) return json({ error: "disabled" }, 404);
  if (!cfg.sendingEnabled) return json({ error: "paused" }, 503);
  if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
  if (!allow(clientKey(request))) return json({ error: "rate_limited" }, 429);

  let data: unknown;
  let file: File | null = null;
  try {
    const form = await request.formData();
    const raw = form.get("data");
    data = typeof raw === "string" && raw.length < 20_000 ? JSON.parse(raw) : null;
    const value = form.get("ticket");
    file = value instanceof File ? value : null;
  } catch {
    return json({ error: "invalid" }, 400);
  }
  const parsed = intakeSchema.safeParse(data);
  if (!parsed.success) {
    return json({ error: "invalid", fields: parsed.error.issues.map((i) => ({ field: String(i.path.at(-1) ?? ""), code: "invalid" })) }, 400);
  }
  if (!file || file.size === 0) return json({ error: "invalid", fields: [{ field: "ticket", code: "required" }] }, 400);
  if (file.size > MAX_TICKET_BYTES) return json({ error: "invalid", fields: [{ field: "ticket", code: "size" }] }, 400);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mediaType = sniffTicketType(bytes);
  if (!mediaType) return json({ error: "invalid", fields: [{ field: "ticket", code: "type" }] }, 400);

  try {
    const result = await withDb(cfg.databaseUrl, (db) =>
      createAgentClaim(db, cfg, parsed.data, { filename: file.name || "ticket", mediaType, bytes }, { now: new Date() }),
    );
    if (!result.ok) {
      const status = result.error === "invalid" ? 400 : result.error === "not_eligible" ? 422 : 409;
      return json(result, status);
    }
    if (!result.repeated) {
      after(async () => {
        try {
          await withDb(cfg.databaseUrl, async (db) => {
            const claim = await loadAgentClaim(db, result.claimId);
            if (claim) await notifyPassenger(db, cfg, mailerFor(cfg), claim, { kind: "received" }, new Date());
          });
          await dispatchOnce(pipeline, result.claimId);
        } catch (error) {
          pipelineLog("intake_after_failed", { claimId: result.claimId, code: errorCode(error) });
        }
      });
    }
    return json({ ok: true, statusToken: result.statusToken, reference: result.reference }, result.repeated ? 200 : 201);
  } catch (error) {
    pipelineLog("intake_failed", { code: errorCode(error) });
    return json({ error: "unavailable" }, 503);
  }
}
