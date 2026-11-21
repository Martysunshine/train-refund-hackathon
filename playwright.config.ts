import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3230);
const baseURL = `http://localhost:${PORT}`;

/**
 * Browser tests run against a production build on an in-memory PGlite database.
 * No external service or credential is needed: ticket reading is mocked in the browser
 * (page.route) and email stays in sandbox mode without a provider, so nothing is sent.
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
      SITE_ENV: "test",
      SITE_URL: baseURL,
      BT_SCHLUESSEL: "",
      ANALYTICS_ENABLED: "false",
      // A non-empty key shows the photo button; the browser tests intercept the request, so it
      // never reaches Anthropic.
      ANTHROPIC_API_KEY: "e2e-not-a-real-key",
      // No provider and no sandbox address: the claim email is composed but never sent.
      RESEND_API_KEY: "",
      EMAIL_LIVE: "false",
      SANDBOX_EMAIL: "",
    },
  },
});
