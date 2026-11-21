/**
 * Release gate.
 *   npm run check:release                  (checks the code and .env.local)
 *   SITE_ENV=production SITE_URL=https://… npm run check:release
 * Fails on anything that must not reach the public site.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { hasPlaceholder, SITE } from "../src/config/site";
import { TEMPLATE_PATH, TEMPLATE_SHA256 } from "../src/lib/eu-form/template";

const problems: string[] = [];
const warnings: string[] = [];

for (const [key, value] of Object.entries(SITE.operator)) {
  if (typeof value === "string" && hasPlaceholder(value)) problems.push(`src/config/site.ts: operator.${key} is still a placeholder`);
}

const pdfPath = `public${TEMPLATE_PATH}`;
if (!existsSync(pdfPath)) problems.push(`${pdfPath} is missing`);
else if (createHash("sha256").update(readFileSync(pdfPath)).digest("hex") !== TEMPLATE_SHA256)
  problems.push(`${pdfPath} does not match TEMPLATE_SHA256`);

const env = process.env;
const production = env.SITE_ENV === "production";
if (production) {
  if (!env.SITE_URL?.startsWith("https://")) problems.push("SITE_URL must be the canonical https:// origin in production");
  // Production data lives in Cloudflare D1 (wrangler.jsonc), or in Postgres when DATABASE_URL is a real URL.
  const wrangler = existsSync("wrangler.jsonc") ? readFileSync("wrangler.jsonc", "utf8") : "";
  const usesD1 = /"DB_BACKEND"\s*:\s*"d1"/.test(wrangler) && /"d1_databases"\s*:/.test(wrangler);
  const hasPostgres = Boolean(env.DATABASE_URL) && !env.DATABASE_URL!.startsWith("pglite:");
  if (!usesD1 && !hasPostgres)
    problems.push("No production database: add the D1 binding to wrangler.jsonc (DB_BACKEND=d1) or set DATABASE_URL to a Postgres URL");
  if (usesD1 && !existsSync("migrations/d1/0001_init.sql")) problems.push("migrations/d1/0001_init.sql is missing");
  if (!env.RESEND_API_KEY) problems.push("RESEND_API_KEY is missing: the claim email cannot be sent");
  if (env.EMAIL_LIVE !== "true") problems.push("EMAIL_LIVE is not 'true': passengers would not receive their claim email");
  if (env.SANDBOX_EMAIL) warnings.push("SANDBOX_EMAIL is set; it has no effect while EMAIL_LIVE=true");
  if (!env.ANTHROPIC_API_KEY) problems.push("ANTHROPIC_API_KEY is missing: the ticket photo button would be hidden");
  if (env.TICKET_READER) problems.push("TICKET_READER is for local testing only: remove it from the public site");
  if (env.ANALYTICS_ENABLED !== "true") warnings.push("ANALYTICS_ENABLED is not 'true': visits are not counted");
} else {
  warnings.push("SITE_ENV is not 'production': this deployment stays out of search results (noindex). Set it only on the public domain.");
  if (env.EMAIL_LIVE === "true") warnings.push("EMAIL_LIVE=true outside production: test runs will email real addresses");
}
if (env.BT_SCHLUESSEL)
  warnings.push("Delay lookup enabled: confirm bahnhoftafel.de terms allow your use and keep the source attribution visible");

for (const w of warnings) console.log(`WARN ${w}`);
for (const p of problems) console.log(`FAIL ${p}`);
console.log(problems.length === 0 ? "\nRelease checks passed." : `\n${problems.length} blocking problem(s).`);
process.exit(problems.length === 0 ? 0 : 1);
