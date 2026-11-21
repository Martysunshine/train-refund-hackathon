/**
 * Cloudflare build / preview / deploy wrapper around the OpenNext CLI.
 *
 *   node scripts/cf.mjs build     → .open-next/ (Worker bundle)
 *   node scripts/cf.mjs preview   → build, then run it locally in workerd (uses .dev.vars)
 *   node scripts/cf.mjs deploy    → build, then deploy to Cloudflare (keeps dashboard variables)
 *
 * Why the wrapper: OpenNext copies values from local .env, .env.local and .env.production*
 * files into the Worker bundle as fallbacks. That would ship local settings (and any key
 * you keep in .env.local) to Cloudflare. After building we blank that generated file, so
 * the deployed Worker reads configuration only from its Cloudflare variables and secrets.
 */
import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";

const command = process.argv[2];
if (!["build", "preview", "deploy"].includes(command)) {
  console.error("Usage: node scripts/cf.mjs <build|preview|deploy>");
  process.exit(1);
}

function run(args) {
  const result = spawnSync("npx", ["opennextjs-cloudflare", ...args], { stdio: "inherit", shell: process.platform === "win32" });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run(["build"]);

const envFile = ".open-next/cloudflare/next-env.mjs";
if (!existsSync(envFile)) {
  console.error(`Expected ${envFile} after the OpenNext build; refusing to continue.`);
  process.exit(1);
}
writeFileSync(envFile, "export const production = {};\nexport const development = {};\nexport const test = {};\n");
console.log(`Sanitised ${envFile}: no local .env values are bundled.`);

if (command === "preview") run(["preview"]);
if (command === "deploy") run(["deploy", "--", "--keep-vars"]);
