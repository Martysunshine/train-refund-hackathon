/**
 * Helpers for back-office route handlers. Not a route (no route.ts), private folder-style name.
 * Every handler checks the admin session; state-changing ones also check the origin and
 * answer form POSTs with a 303 redirect so the back office works without JavaScript.
 */
import { isAdmin } from "@/lib/admin/auth";
import { claimsConfig, type ClaimsConfig } from "@/lib/claims/config";
import type { OpResult } from "@/lib/claims/operations";
import { isSameOrigin, json } from "@/lib/http/guards";
import { type Db, withDb } from "@/lib/pipeline/db";
import { errorCode, pipelineLog } from "@/lib/pipeline/log";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

/** 303 See Other to a same-site path (relative Location; never carries passenger data). */
export function seeOther(path: string): Response {
  return new Response(null, { status: 303, headers: { Location: path, "Cache-Control": "no-store" } });
}

/** Origin + session check for state-changing admin routes. Returns a response to send, or null to proceed. */
export async function guardPost(request: Request): Promise<Response | null> {
  if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
  if (!(await isAdmin())) return json({ error: "unauthorized" }, 401);
  return null;
}

/** Only short, known-safe codes go into redirect URLs. */
export function safeCode(code: string): string {
  return /^[a-z0-9_]{1,40}$/.test(code) ? code : "failed";
}

export async function readForm(request: Request): Promise<FormData | null> {
  try {
    return await request.formData();
  } catch {
    return null;
  }
}

export function formString(form: FormData | null, name: string): string {
  const v = form?.get(name);
  return typeof v === "string" ? v : "";
}

export type ParamsCtx = { params: Promise<{ id: string }> };

/**
 * Shared flow for claim actions: guard, validate id, run the operation in one DB
 * connection, then 303 back to the claim (or the payouts page) with ?done= or ?error=.
 */
export async function claimAction(
  request: Request,
  ctx: ParamsCtx,
  done: string,
  run: (args: { db: Db; cfg: ClaimsConfig; id: string; form: FormData | null }) => Promise<OpResult>,
): Promise<Response> {
  const blocked = await guardPost(request);
  if (blocked) return blocked;
  const { id } = await ctx.params;
  if (!isUuid(id)) return json({ error: "not_found" }, 404);
  const form = await readForm(request);
  const back = formString(form, "return") === "payouts" ? "/admin/payouts" : `/admin/claims/${id}`;
  const cfg = claimsConfig();
  if (!cfg) return seeOther(`${back}?error=service_off`);
  let result: OpResult;
  try {
    result = await withDb(cfg.databaseUrl, (db) => run({ db, cfg, id, form }));
  } catch (error) {
    pipelineLog("admin_action_failed", { claimId: id, code: `${done}:${errorCode(error)}` });
    result = { ok: false, error: "failed" };
  }
  if (result.ok) {
    pipelineLog("admin_action", { claimId: id, code: done });
    return seeOther(`${back}?done=${done}`);
  }
  return seeOther(`${back}?error=${safeCode(result.error)}`);
}
