import { countEvent } from "@/lib/analytics/count";
import { sendClaimEmail } from "@/lib/claim-email/send";
import { claimEmailRequestSchema } from "@/lib/claim-email/request";
import { emailFrom, getFeatures, readEnv, siteUrl } from "@/lib/config/env";
import { purgeOldContacts } from "@/lib/db/contacts";
import { withDatabase } from "@/lib/db/database";
import { createMailer } from "@/lib/email/guard";
import { createRateLimiter, isSameOrigin, json, readJson, withinIpLimit } from "@/lib/http/guards";
import { berlinToday } from "@/lib/rules/dates";

export const dynamic = "force-dynamic";

// Per isolate; the per-address limit in the database is the hard one.
const allow = createRateLimiter(6, 10 * 60_000);

/**
 * Email the passenger their claim (guide + German claim text + pre-filled EU form).
 * Nothing goes to Deutsche Bahn: the passenger sends it themselves. Stored: the address only.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
  const env = readEnv();
  if (!getFeatures(env).claimEmail) return json({ error: "unavailable" }, 503);
  if (!withinIpLimit(allow, request)) return json({ error: "rate_limited" }, 429);

  let body: unknown;
  try {
    body = await readJson(request, 8_192);
  } catch {
    return json({ error: "invalid" }, 400);
  }
  const parsed = claimEmailRequestSchema.safeParse(body);
  if (!parsed.success) return json({ error: "invalid" }, 400);
  // A filled honeypot means a bot: answer like a success, send nothing.
  if (parsed.data.website) return json({ ok: true, delivered: false, sandboxed: true });

  const now = new Date();
  const mailer = createMailer({
    live: env.EMAIL_LIVE === "true",
    sandboxEmail: env.SANDBOX_EMAIL,
    resendApiKey: env.RESEND_API_KEY,
    fallback:
      env.RESEND_FALLBACK_API_KEY && env.EMAIL_FROM_FALLBACK
        ? { resendApiKey: env.RESEND_FALLBACK_API_KEY, from: env.EMAIL_FROM_FALLBACK }
        : undefined,
  });

  try {
    const outcome = await withDatabase(env, async (db) => {
      const result = await sendClaimEmail(parsed.data, {
        db,
        mailer,
        now,
        today: berlinToday(now),
        from: emailFrom(env),
        siteHost: new URL(siteUrl(env)).host,
      });
      // Enforces the retention limit in the privacy notice without a scheduled job.
      await purgeOldContacts(db, now).catch(() => undefined);
      if (result.ok && getFeatures(env).analytics) {
        await countEvent(db, "claim_email_sent", now).catch(() => undefined);
      }
      return result;
    });
    if (outcome.ok) return json(outcome);
    const status = outcome.error === "not_eligible" ? 422 : outcome.error === "address_limit" ? 429 : 502;
    return json(outcome, status);
  } catch {
    console.info(JSON.stringify({ event: "claim_email_failed" }));
    return json({ ok: false, error: "send_failed" }, 502);
  }
}
