import { createClaudeAgent } from "@/lib/agent/claude";
import { claimsConfig, mailerFor } from "@/lib/claims/config";
import { handleInboundEmail } from "@/lib/claims/inbound";
import { fetchReceivedEmail, verifySvixSignature } from "@/lib/email/inbound";
import { json } from "@/lib/http/guards";
import { withDb } from "@/lib/pipeline/db";
import { errorCode, pipelineLog } from "@/lib/pipeline/log";

export const dynamic = "force-dynamic";

/**
 * Resend inbound webhook (event "email.received"). Verified with the Svix signature over the
 * raw body; the email itself is fetched from Resend's API, never trusted from the webhook.
 */
export async function POST(request: Request) {
  const cfg = claimsConfig();
  if (!cfg || !cfg.resendWebhookSecret || !cfg.resendApiKey) return json({ error: "disabled" }, 404);
  const rawBody = await request.text();
  const valid = await verifySvixSignature({
    secret: cfg.resendWebhookSecret,
    id: request.headers.get("svix-id"),
    timestamp: request.headers.get("svix-timestamp"),
    signatureHeader: request.headers.get("svix-signature"),
    rawBody,
    nowMs: Date.now(),
  });
  if (!valid) return json({ error: "invalid_signature" }, 401);

  let event: { type?: string; data?: { email_id?: string } };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return json({ error: "invalid" }, 400);
  }
  if (event.type !== "email.received" || !event.data?.email_id) return json({ ok: true, ignored: true });

  try {
    const email = await fetchReceivedEmail(cfg.resendApiKey, event.data.email_id);
    const outcome = await withDb(cfg.databaseUrl, (db) =>
      handleInboundEmail(db, cfg, email, {
        agent: cfg.anthropicApiKey ? createClaudeAgent(cfg.anthropicApiKey) : undefined,
        mailer: mailerFor(cfg),
        now: () => new Date(),
      }),
    );
    pipelineLog("inbound_processed", { code: outcome });
    return json({ ok: true, outcome });
  } catch (error) {
    pipelineLog("inbound_failed", { code: errorCode(error) });
    // 5xx makes Resend retry; the stored record deduplicates on retry.
    return json({ error: "unavailable" }, 503);
  }
}
