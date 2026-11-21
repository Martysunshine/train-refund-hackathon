import { readEnv } from "@/lib/config/env";
import { clientKey, createRateLimiter, isSameOrigin, json, readJson } from "@/lib/http/guards";
import { lookupRun } from "@/lib/lookup/bahnhoftafel";
import { berlinToday } from "@/lib/rules/dates";

export const dynamic = "force-dynamic";

const allow = createRateLimiter(10, 60_000);

/**
 * POST { train, date } → recorded arrivals for one long-distance train.
 * Train and date travel in the body, never in the URL. Nothing is logged or stored.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
  const env = readEnv();
  if (!env.BT_SCHLUESSEL) return json({ error: "disabled" }, 503);
  if (!allow(clientKey(request))) return json({ error: "rate_limited" }, 429);

  let body: unknown;
  try {
    body = await readJson(request, 1_024);
  } catch {
    return json({ error: "invalid" }, 400);
  }
  const train = typeof (body as { train?: unknown })?.train === "string" ? (body as { train: string }).train : "";
  const date = typeof (body as { date?: unknown })?.date === "string" ? (body as { date: string }).date : "";

  const result = await lookupRun(train, date, { apiKey: env.BT_SCHLUESSEL, today: berlinToday() });
  if (result.ok) return json(result.run);
  const status = { invalid: 400, not_found: 404, rate_limited: 429, unavailable: 502, disabled: 503 }[result.error];
  return json({ error: result.error }, status);
}
