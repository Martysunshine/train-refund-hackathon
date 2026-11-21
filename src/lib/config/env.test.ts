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

  it("shows the upload box with the demo reader or a key, and otherwise hides it", () => {
    expect(getFeatures({}).photoReading).toBe(false);
    expect(getFeatures({ ANTHROPIC_API_KEY: "sk-real" }).photoReading).toBe(true);
    expect(getFeatures({ TICKET_READER: "demo" }).photoReading).toBe(true);
    expect(getFeatures({ TICKET_READER: "demo", SITE_ENV: "production" }).photoReading).toBe(false);
  });
});
