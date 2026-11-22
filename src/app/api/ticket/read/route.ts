import { createClaudeAgent, describeAgentError } from "@/lib/agent/claude";
import { SAMPLE_EXTRACTION } from "@/lib/agent/fake";
import { demoReaderOn, readEnv } from "@/lib/config/env";
import { createRateLimiter, isSameOrigin, json, withinIpLimit } from "@/lib/http/guards";
import { MAX_TICKET_BYTES, sniffTicketType } from "@/lib/ticket/file";

export const dynamic = "force-dynamic";

// Each call costs money: keep it tight per client.
const allow = createRateLimiter(8, 10 * 60_000);

/**
 * Read an uploaded ticket and return the fields found on it.
 * Nothing is stored: the file lives only in this request's memory.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
  const env = readEnv();
  const apiKey = env.ANTHROPIC_API_KEY;
  const demo = demoReaderOn(env);
  if (!apiKey && !demo) return json({ error: "unavailable" }, 503);
  if (!withinIpLimit(allow, request)) return json({ error: "rate_limited" }, 429);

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

  // Local testing only: sample data, the picture is not read. The response says so.
  if (demo) return json({ extraction: SAMPLE_EXTRACTION, demo: true });

  try {
    const extraction = await createClaudeAgent(apiKey!).extractTicket({ bytes, mediaType });
    return json({ extraction });
  } catch (error) {
    // Why it failed (HTTP status and error type from Anthropic), never what the ticket said.
    console.info(JSON.stringify({ event: "ticket_read_failed", ...describeAgentError(error) }));
    return json({ error: "read_failed" }, 502);
  }
}
