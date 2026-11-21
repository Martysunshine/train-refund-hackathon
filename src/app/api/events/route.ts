import { readEnv, getFeatures } from "@/lib/config/env";
import { isFunnelEvent } from "@/lib/analytics/events";
import { clientKey, createRateLimiter, isSameOrigin, json, readJson } from "@/lib/http/guards";
import { withDb } from "@/lib/pipeline/db";
import { berlinToday } from "@/lib/rules/dates";

export const dynamic = "force-dynamic";

const allow = createRateLimiter(60, 60_000);

/**
 * Aggregate funnel counter. Accepts only an event name from a fixed list and adds 1
 * to that day's total. No identifiers, no values, no cookies. Off unless ANALYTICS_ENABLED=true.
 */
export async function POST(request: Request) {
  const env = readEnv();
  if (!getFeatures(env).analytics || !env.DATABASE_URL) return new Response(null, { status: 204 });
  if (!isSameOrigin(request) || !allow(clientKey(request))) return new Response(null, { status: 204 });
  let event: unknown;
  try {
    event = ((await readJson(request, 256)) as { event?: unknown })?.event;
  } catch {
    return json({ error: "invalid" }, 400);
  }
  if (!isFunnelEvent(event)) return json({ error: "invalid" }, 400);
  try {
    await withDb(env.DATABASE_URL, (db) =>
      db.query(
        `INSERT INTO funnel_counts (day, event, count) VALUES ($1, $2, 1)
         ON CONFLICT (day, event) DO UPDATE SET count = funnel_counts.count + 1`,
        [berlinToday(), event],
      ),
    );
  } catch {
    // Counting is best effort and never affects the passenger.
  }
  return new Response(null, { status: 204 });
}
