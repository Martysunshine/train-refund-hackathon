import { describe, expect, it } from "vitest";
import { demoReaderOn, getFeatures } from "./env";

describe("demo ticket reader (local testing only)", () => {
  it("is on only for TICKET_READER=demo, off the public site, without a real key", () => {
    expect(demoReaderOn({ TICKET_READER: "demo", SITE_ENV: "development" })).toBe(true);
    expect(demoReaderOn({ TICKET_READER: "demo" })).toBe(true);
    expect(demoReaderOn({ TICKET_READER: "demo", SITE_ENV: "production" })).toBe(false);
    expect(demoReaderOn({ TICKET_READER: "demo", ANTHROPIC_API_KEY: "sk-real" })).toBe(false);
    expect(demoReaderOn({ TICKET_READER: "yes" })).toBe(false);
    expect(demoReaderOn({})).toBe(false);
  });

  it("counts the Cloudflare D1 binding as a configured database, and nothing else is a database", () => {
    expect(getFeatures({}).claimEmail).toBe(false);
    expect(getFeatures({ DB_BACKEND: "d1" }).claimEmail).toBe(true);
    expect(getFeatures({ DB_BACKEND: "d1", ANALYTICS_ENABLED: "true" }).analytics).toBe(true);
    expect(getFeatures({ ANALYTICS_ENABLED: "true" }).analytics).toBe(false);
    expect(getFeatures({ DATABASE_URL: "pglite:memory" }).claimEmail).toBe(true);
    expect(getFeatures({ DB_BACKEND: "postgres" }).claimEmail).toBe(false);
  });

  it("shows the upload box with the demo reader or a key, and otherwise hides it", () => {
    expect(getFeatures({}).photoReading).toBe(false);
    expect(getFeatures({ ANTHROPIC_API_KEY: "sk-real" }).photoReading).toBe(true);
    expect(getFeatures({ TICKET_READER: "demo" }).photoReading).toBe(true);
    expect(getFeatures({ TICKET_READER: "demo", SITE_ENV: "production" }).photoReading).toBe(false);
  });
});
