import { readEnv } from "@/lib/config/env";
import { json } from "@/lib/http/guards";
import { sha256 } from "@/lib/pipeline/crypto";
import { pipelineLog } from "@/lib/pipeline/log";
import { dispatchOnce, pipelineConfig } from "@/lib/pipeline/service";

export const dynamic = "force-dynamic";

/** Constant-time comparison of two hex digests. */
function equalDigest(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Batch dispatcher pass for an external scheduler (e.g. a Cloudflare Cron Trigger or
 * a manual curl). Requires `Authorization: Bearer <DISPATCH_SECRET>`.
 */
export async function POST(request: Request) {
  const secret = readEnv().DISPATCH_SECRET;
  const config = pipelineConfig();
  if (!secret || !config) return json({ error: "disabled" }, 404);
  const provided = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!equalDigest(await sha256(provided), await sha256(secret))) return json({ error: "unauthorized" }, 401);
  try {
    const report = await dispatchOnce(config);
    pipelineLog("dispatch_batch", { count: report.sent });
    return json({ ok: true, report });
  } catch {
    return json({ error: "unavailable" }, 503);
  }
}
