import { createClaudeAgent } from "@/lib/agent/claude";
import { readEnv } from "@/lib/config/env";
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
  const apiKey = readEnv().ANTHROPIC_API_KEY;
  if (!apiKey) return json({ error: "unavailable" }, 503);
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

  try {
    const extraction = await createClaudeAgent(apiKey).extractTicket({ bytes, mediaType });
    return json({ extraction });
  } catch {
    console.info(JSON.stringify({ event: "ticket_read_failed" }));
    return json({ error: "read_failed" }, 502);
  }
}
