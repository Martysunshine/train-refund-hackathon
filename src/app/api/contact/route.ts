import { z } from "zod";
import { getFeatures, readEnv } from "@/lib/config/env";
import { withDb } from "@/lib/db/client";
import { saveContact } from "@/lib/db/contacts";
import { clientKey, createRateLimiter, isSameOrigin, json, readJson } from "@/lib/http/guards";

export const dynamic = "force-dynamic";

const allow = createRateLimiter(20, 10 * 60_000);

const schema = z.object({ email: z.email().max(254), locale: z.enum(["de", "en"]), website: z.string().max(200).optional() }).strict();

/**
 * Remember the email address the passenger entered on the first screen.
 * Best effort: the calculator never waits for it and never fails because of it.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return json({ error: "forbidden" }, 403);
  const env = readEnv();
  if (!getFeatures(env).claimEmail || !env.DATABASE_URL) return new Response(null, { status: 204 });
  if (!allow(clientKey(request))) return new Response(null, { status: 204 });

  let body: unknown;
  try {
    body = await readJson(request, 1_024);
  } catch {
    return json({ error: "invalid" }, 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return json({ error: "invalid" }, 400);
  if (parsed.data.website) return new Response(null, { status: 204 });

  const { email, locale } = parsed.data;
  try {
    await withDb(env.DATABASE_URL, (db) => saveContact(db, email, locale));
  } catch {
    console.info(JSON.stringify({ event: "contact_save_failed" }));
  }
  return new Response(null, { status: 204 });
}
