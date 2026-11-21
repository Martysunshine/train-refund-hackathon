import { sendClaimEmail } from "@/lib/claim-email/send";
import { claimEmailRequestSchema } from "@/lib/claim-email/request";
import { emailFrom, getFeatures, readEnv, siteUrl } from "@/lib/config/env";
import { withDb } from "@/lib/db/client";
import { purgeOldContacts } from "@/lib/db/contacts";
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
  if (!getFeatures(env).claimEmail || !env.DATABASE_URL) return json({ error: "unavailable" }, 503);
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
  });

  try {
    const outcome = await withDb(env.DATABASE_URL, async (db) => {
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
        await db
          .query(
            `INSERT INTO funnel_counts (day, event, count) VALUES ($1, 'claim_email_sent', 1)
             ON CONFLICT (day, event) DO UPDATE SET count = funnel_counts.count + 1`,
            [berlinToday(now)],
          )
          .catch(() => undefined);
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
