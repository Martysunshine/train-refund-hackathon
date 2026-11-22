/**
 * Release gate. Run before every production deploy:
 *   npm run check:release
 * Fails on anything that must not reach the public site. It reads the production settings from
 * wrangler.jsonc (what is actually deployed), so nothing needs to be exported first. The two secret
 * keys live only on Cloudflare; this check cannot see them, so it reminds you to verify them.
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
// Left blank on purpose for the hackathon prototype: allowed, but it is not the usual legal minimum.
const blank = (["street", "postalCode", "city", "email"] as const).filter((k) => SITE.operator[k].trim() === "");
if (blank.length > 0) warnings.push(`Operator ${blank.join(", ")} are blank, so the Impressum, privacy notice and contact page show no postal address or email. Fine for a hackathon prototype; fill them in src/config/site.ts before any real launch.`);

const pdfPath = `public${TEMPLATE_PATH}`;
if (!existsSync(pdfPath)) problems.push(`${pdfPath} is missing`);
else if (createHash("sha256").update(readFileSync(pdfPath)).digest("hex") !== TEMPLATE_SHA256)
  problems.push(`${pdfPath} does not match TEMPLATE_SHA256`);

const wrangler = existsSync("wrangler.jsonc") ? readFileSync("wrangler.jsonc", "utf8") : "";
/** A setting as production will see it: the deployed wrangler.jsonc value, else this shell's environment. */
const deployed = (key: string): string | undefined =>
  new RegExp(`"${key}"\\s*:\\s*"([^"]*)"`).exec(wrangler)?.[1] ?? process.env[key];

if (deployed("SITE_ENV") !== "production") {
  warnings.push("SITE_ENV is not 'production': this deployment stays out of search results (noindex).");
} else {
  if (!deployed("SITE_URL")?.startsWith("https://")) problems.push("SITE_URL must be the canonical https:// origin in production");
  if (deployed("EMAIL_LIVE") !== "true") problems.push("EMAIL_LIVE is not 'true': passengers would not receive their claim email");
  if (deployed("ANALYTICS_ENABLED") !== "true") warnings.push("ANALYTICS_ENABLED is not 'true': visits are not counted");

  // Production data lives in Cloudflare D1 (wrangler.jsonc), or in Postgres when DATABASE_URL is a real URL.
  const usesD1 = /"DB_BACKEND"\s*:\s*"d1"/.test(wrangler) && /"d1_databases"\s*:/.test(wrangler);
  const hasPostgres = Boolean(process.env.DATABASE_URL) && !process.env.DATABASE_URL!.startsWith("pglite:");
  if (!usesD1 && !hasPostgres) problems.push("No production database: add the D1 binding to wrangler.jsonc (DB_BACKEND=d1)");
  if (usesD1 && !existsSync("migrations/d1/0001_init.sql")) problems.push("migrations/d1/0001_init.sql is missing");

  // Things that must not be set on the live site. They would be in wrangler.jsonc vars if they were deployed.
  for (const key of ["TICKET_READER", "SANDBOX_EMAIL"]) {
    if (new RegExp(`"${key}"\\s*:`).test(wrangler)) problems.push(`${key} is in wrangler.jsonc: it is for local testing only`);
  }

  // The keys are Cloudflare secrets, so they are not visible from here. Remind, do not guess.
  warnings.push("Verify the secrets exist on Cloudflare: `npx wrangler secret list` must show ANTHROPIC_API_KEY and RESEND_API_KEY.");
  warnings.push("Verify bahnrefund.com is 'verified' in Resend, or the claim email will not be delivered.");
}
if (process.env.BT_SCHLUESSEL)
  warnings.push("Delay lookup enabled: confirm bahnhoftafel.de terms allow your use and keep the source attribution visible");

for (const w of warnings) console.log(`WARN ${w}`);
for (const p of problems) console.log(`FAIL ${p}`);
console.log(problems.length === 0 ? "\nRelease checks passed." : `\n${problems.length} blocking problem(s).`);
process.exit(problems.length === 0 ? 0 : 1);
