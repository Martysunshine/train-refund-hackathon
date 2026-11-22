import { getFeatures, readEnv } from "@/lib/config/env";
import { withDatabase } from "@/lib/db/database";
import { loadStats } from "@/lib/stats/load";
import { renderStatsPage } from "@/lib/stats/page";

export const dynamic = "force-dynamic";

const HEADERS = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };

/** Public live stats. Totals only: no email address or other personal data ever reaches this page. */
export async function GET() {
  const env = readEnv();
  if (!getFeatures(env).analytics) return new Response("Not found", { status: 404, headers: HEADERS });
  try {
    const stats = await withDatabase(env, (db) => loadStats(db));
    return new Response(renderStatsPage(stats), {
      headers: { ...HEADERS, "Content-Type": "text/html; charset=utf-8" },
    });
  } catch {
    return new Response("Stats are unavailable right now.", { status: 503, headers: HEADERS });
  }
}
