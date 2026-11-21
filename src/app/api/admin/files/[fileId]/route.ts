import { isAdmin } from "@/lib/admin/auth";
import { claimsConfig } from "@/lib/claims/config";
import { readFile } from "@/lib/claims/store";
import { json } from "@/lib/http/guards";
import { withDb } from "@/lib/pipeline/db";
import { errorCode, pipelineLog } from "@/lib/pipeline/log";
import { isUuid } from "../../_shared";

export const dynamic = "force-dynamic";

const SAFE_TYPES = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp", "text/plain", "message/rfc822"]);

function contentDisposition(filename: string): string {
  const ascii = filename.replace(/[^A-Za-z0-9._ -]/g, "_").slice(0, 120) || "file";
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename.slice(0, 120))}`;
}

/** Decrypted claim file (ticket, EU form, authority, inbound attachment) as a download. */
export async function GET(_request: Request, ctx: { params: Promise<{ fileId: string }> }) {
  if (!(await isAdmin())) return json({ error: "unauthorized" }, 401);
  const { fileId } = await ctx.params;
  if (!isUuid(fileId)) return json({ error: "not_found" }, 404);
  const cfg = claimsConfig();
  if (!cfg) return json({ error: "service_off" }, 503);

  let file: Awaited<ReturnType<typeof readFile>>;
  try {
    file = await withDb(cfg.databaseUrl, (db) => readFile(db, cfg.encryptionKey, fileId));
  } catch (error) {
    pipelineLog("admin_file_failed", { code: errorCode(error) });
    return json({ error: "unavailable" }, 500);
  }
  if (!file) return json({ error: "not_found" }, 404);

  const type = SAFE_TYPES.has(file.mediaType) ? file.mediaType : "application/octet-stream";
  return new Response(new Uint8Array(file.bytes), {
    status: 200,
    headers: {
      "Content-Type": type,
      "Content-Disposition": contentDisposition(file.filename),
      "Content-Length": String(file.bytes.byteLength),
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
