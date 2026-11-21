import { claimsConfig } from "@/lib/claims/config";
import { exportPayouts } from "@/lib/claims/operations";
import { withDb } from "@/lib/pipeline/db";
import { errorCode, pipelineLog } from "@/lib/pipeline/log";
import { guardPost, safeCode, seeOther } from "../../_shared";

export const dynamic = "force-dynamic";

/** SEPA credit-transfer file for every paid claim not yet exported, as a download. */
export async function POST(request: Request) {
  const blocked = await guardPost(request);
  if (blocked) return blocked;
  const cfg = claimsConfig();
  if (!cfg) return seeOther("/admin/payouts?error=service_off");

  let result: Awaited<ReturnType<typeof exportPayouts>>;
  try {
    result = await withDb(cfg.databaseUrl, (db) => exportPayouts(db, cfg, new Date()));
  } catch (error) {
    pipelineLog("admin_export_failed", { code: errorCode(error) });
    return seeOther("/admin/payouts?error=failed");
  }
  if ("error" in result) return seeOther(`/admin/payouts?error=${safeCode(result.error)}`);

  pipelineLog("admin_payouts_exported", { count: result.count });
  const filename = `${result.batchId.replace(/[^A-Za-z0-9_-]/g, "")}.xml`;
  return new Response(result.xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
