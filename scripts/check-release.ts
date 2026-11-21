/**
 * Release gate for the public pilot.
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
  if (env.DEMO_MODE === "true") problems.push("DEMO_MODE=true in production: synthetic claims belong in demo and test environments only");
  if (env.ANALYTICS_ENABLED === "true")
    warnings.push("ANALYTICS_ENABLED=true: confirm the legal basis (GDPR, TDDDG § 25) was reviewed and the privacy notice is current");
} else {
  warnings.push("SITE_ENV is not 'production': this deployment stays out of search results (noindex). Set it only on the public domain.");
}
// Claims service: live filing for passengers.
if (env.LIVE_SUBMISSION === "true") {
  if (!env.DATA_ENCRYPTION_KEY) problems.push("LIVE_SUBMISSION needs DATA_ENCRYPTION_KEY");
  if (!env.RESEND_API_KEY) problems.push("LIVE_SUBMISSION needs RESEND_API_KEY (emails to DB)");
  if (!env.PAYOUT_IBAN || !env.PAYOUT_ACCOUNT_HOLDER) problems.push("LIVE_SUBMISSION needs PAYOUT_IBAN and PAYOUT_ACCOUNT_HOLDER (DB pays there)");
  if (!env.ADMIN_PASSWORD || (env.SESSION_SECRET ?? "").length < 32) problems.push("LIVE_SUBMISSION needs ADMIN_PASSWORD and a SESSION_SECRET of 32+ characters");
  if (!env.INBOUND_DOMAIN || !env.RESEND_WEBHOOK_SECRET) warnings.push("No INBOUND_DOMAIN/RESEND_WEBHOOK_SECRET: DB replies will not reach the back office automatically");
  warnings.push("LIVE_SUBMISSION=true: confirm the legal review (RDG registration, payment handling, terms) is done");
} else if (env.AGENT_INTAKE !== "false" && env.DATA_ENCRYPTION_KEY) {
  warnings.push("Claims service is on in SANDBOX mode: no email reaches DB or passengers");
}
if (env.BT_SCHLUESSEL)
  warnings.push("Delay lookup enabled: confirm bahnhoftafel.de terms allow your use and keep the source attribution visible");

for (const w of warnings) console.log(`WARN ${w}`);
for (const p of problems) console.log(`FAIL ${p}`);
console.log(problems.length === 0 ? "\nRelease checks passed." : `\n${problems.length} blocking problem(s).`);
process.exit(problems.length === 0 ? 0 : 1);
