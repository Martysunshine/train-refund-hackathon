import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3230);
const baseURL = `http://localhost:${PORT}`;

/**
 * Browser tests run against a production build with the demo pipeline on an
 * in-memory PGlite database. No external service or credential is needed.
 */
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  // One local `next start` serves all tests; more workers starve it and pages never fire "load".
  workers: 2,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL,
    locale: "de-DE",
    timezoneId: "Europe/Berlin",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: `npm run build && npx next start -p ${PORT}`,
    url: `${baseURL}/api/health`,
    timeout: 300_000,
    reuseExistingServer: false,
    env: {
      DATABASE_URL: "pglite:memory",
      DEMO_MODE: "true",
      SUBMISSION_ENABLED: "true",
      SITE_ENV: "test",
      SITE_URL: baseURL,
      BT_SCHLUESSEL: "",
      ANALYTICS_ENABLED: "false",
      PIPELINE_LOG: "off",
      // Claims service in sandbox mode: no AI, no email provider, nothing leaves the machine.
      AGENT_INTAKE: "true",
      DATA_ENCRYPTION_KEY: "BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc=",
      FEE_BPS: "2000",
      LIVE_SUBMISSION: "false",
      SANDBOX_EMAIL: "",
      ANTHROPIC_API_KEY: "",
      RESEND_API_KEY: "",
      RESEND_WEBHOOK_SECRET: "",
      INBOUND_DOMAIN: "",
      PAYOUT_IBAN: "DE89370400440532013000",
      PAYOUT_ACCOUNT_HOLDER: "BahnRefund Test GmbH",
      ADMIN_PASSWORD: "e2e-admin-password",
      SESSION_SECRET: "e2e-session-secret-0123456789abcdef0123",
    },
  },
});
