import { createClaudeAgent } from "@/lib/agent/claude";
import { claimsConfig } from "@/lib/claims/config";
import { MAX_TICKET_BYTES, sniffTicketType } from "@/lib/claims/types";
import { clientKey, createRateLimiter, isSameOrigin, json } from "@/lib/http/guards";
import { pipelineLog } from "@/lib/pipeline/log";

export const dynamic = "force-dynamic";

// Each call costs money: keep it tight per client.
const allow = createRateLimiter(6, 10 * 60_000);

/**
 * Read an uploaded ticket and return the fields the agent found, to prefill the intake form.
 * Nothing is stored here; the ticket is uploaded again with the final submission.
 */
export async function POST(request: Request) {
  const cfg = claimsConfig();
  if (!cfg) return json({ error: "disabled" }, 404);
  if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
  if (!cfg.anthropicApiKey) return json({ available: false });
  if (!allow(clientKey(request))) return json({ error: "rate_limited" }, 429);

  let file: File | null = null;
  try {
    const form = await request.formData();
    const value = form.get("ticket");
    file = value instanceof File ? value : null;
  } catch {
    return json({ error: "invalid" }, 400);
  }
  if (!file || file.size === 0) return json({ error: "file_required" }, 400);
  if (file.size > MAX_TICKET_BYTES) return json({ error: "size" }, 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mediaType = sniffTicketType(bytes);
  if (!mediaType) return json({ error: "type" }, 415);

  try {
    const extraction = await createClaudeAgent(cfg.anthropicApiKey).extractTicket({ bytes, mediaType });
    return json({ available: true, extraction });
  } catch {
    pipelineLog("ticket_extract_failed");
    return json({ available: true, error: "read_failed" }, 200);
  }
}
