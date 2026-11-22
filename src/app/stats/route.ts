import { getFeatures, readEnv } from "@/lib/config/env";
import { withDatabase } from "@/lib/db/database";
import { isAuthorised } from "@/lib/stats/auth";
import { loadStats } from "@/lib/stats/load";
import { renderStatsPage } from "@/lib/stats/page";

export const dynamic = "force-dynamic";

const PRIVATE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };

/** Live stats behind HTTP Basic Auth (any username, password STATS_PASSWORD). Totals only. */
export async function GET(request: Request) {
  const env = readEnv();
  if (!env.STATS_PASSWORD || !getFeatures(env).analytics) {
    return new Response("Not found", { status: 404, headers: PRIVATE });
  }
  if (!(await isAuthorised(request.headers.get("authorization"), env.STATS_PASSWORD))) {
    return new Response("Login required", {
      status: 401,
      headers: { ...PRIVATE, "WWW-Authenticate": 'Basic realm="BahnRefund stats", charset="UTF-8"' },
    });
  }
  try {
    const stats = await withDatabase(env, (db) => loadStats(db));
    return new Response(renderStatsPage(stats), {
      headers: { ...PRIVATE, "Content-Type": "text/html; charset=utf-8" },
    });
  } catch {
    return new Response("Stats are unavailable right now.", { status: 503, headers: PRIVATE });
  }
}
