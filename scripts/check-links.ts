/**
 * Smoke-test every official outbound link and the EU-form email details.
 *   npm run check:links
 * Run before each release; DB can move pages at any time.
 */
import { createHash } from "node:crypto";
import { EU_FORM_EMAIL, OFFICIAL_LINKS } from "../src/lib/routes/official-links";
import { TEMPLATE_SHA256 } from "../src/lib/eu-form/template";

const UA = "Mozilla/5.0 (compatible; link-check)";
let failures = 0;

async function get(url: string) {
  return fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "de-DE" }, redirect: "follow", signal: AbortSignal.timeout(20_000) });
}

for (const [key, url] of Object.entries(OFFICIAL_LINKS)) {
  try {
    const res = await get(url);
    // EUR-Lex answers automated clients with 202 + a challenge page; treat as reachable.
    const ok = res.ok || (res.status === 202 && url.includes("eur-lex.europa.eu"));
    // 429 = the site throttles automated checks; the page exists. Re-check by hand if it persists.
    const throttled = res.status === 429;
    const label = ok ? "OK  " : throttled ? "WARN" : "FAIL";
    console.log(`${label} ${res.status} ${key} ${url}${res.redirected ? ` -> ${res.url}` : ""}`);
    if (!ok && !throttled) failures += 1;
  } catch (error) {
    failures += 1;
    console.log(`FAIL ---- ${key} ${url} (${error instanceof Error ? error.message : "error"})`);
  }
}

try {
  const faq = await (await get(OFFICIAL_LINKS.dbEuFormFaq)).text();
  for (const needle of [EU_FORM_EMAIL.recipient, EU_FORM_EMAIL.subject]) {
    const found = faq.includes(needle);
    console.log(`${found ? "OK  " : "FAIL"} DB EU-form page mentions "${needle}"`);
    if (!found) failures += 1;
  }
} catch {
  failures += 1;
  console.log("FAIL could not read the DB EU-form page");
}

try {
  const pdf = Buffer.from(await (await get(OFFICIAL_LINKS.ecFormPdfDe)).arrayBuffer());
  const hash = createHash("sha256").update(pdf).digest("hex");
  if (hash === TEMPLATE_SHA256) console.log("OK   official EU form PDF matches the pinned template");
  else
    console.log(
      "WARN official EU form PDF differs from the pinned template. Prefill keeps using the pinned copy; review the new form and update src/lib/eu-form/template.ts.",
    );
} catch {
  console.log("WARN could not download the official EU form PDF");
}

console.log(failures === 0 ? "\nAll official links reachable." : `\n${failures} problem(s) found.`);
process.exit(failures === 0 ? 0 : 1);
