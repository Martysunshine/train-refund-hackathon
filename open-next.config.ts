import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Every page is rendered per request (feature flags come from runtime variables), so no
// incremental cache binding (R2/KV) is needed.
export default defineCloudflareConfig({});
