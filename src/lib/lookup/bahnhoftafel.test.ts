import { describe, expect, it } from "vitest";
import { lookupRun, normaliseTrain, normalizeRun } from "./bahnhoftafel";

const today = "2026-11-21";

const archiveRun = {
  source: "archive",
  stops: [
    { station: { id: "8000207", name: "Köln Hbf" }, departure: { scheduled: "2026-11-14T08:00:00+01:00" } },
    {
      station: { id: "8000152", name: "Hannover Hbf" },
      arrival: { scheduled: "2026-11-14T10:40:00+01:00", actual: "2026-11-14T11:05:30+01:00", delay: 25 },
    },
    { station: { id: "1", name: "Wolfsburg Hbf" }, cancelled: true, arrival: { scheduled: "2026-11-14T11:20:00+01:00" } },
    { station: { id: "2", name: "Stendal" }, arrival: { scheduled: "2026-11-14T11:50:00+01:00", delay: 30 } },
    {
      station: { id: "8011160", name: "Berlin Hbf" },
      arrival: { scheduled: "2026-11-14T12:45:00+01:00", actual: "2026-11-14T14:12:59+01:00" },
    },
  ],
};

describe("bahnhoftafel lookup", () => {
  it("normalises train numbers to the documented path form", () => {
    expect(normaliseTrain("ICE 597")).toBe("ICE_597");
    expect(normaliseTrain("ic2023")).toBe("IC_2023");
    expect(normaliseTrain(" EC 8 ")).toBe("EC_8");
    expect(normaliseTrain("RE 1")).toBeNull();
    expect(normaliseTrain("https://evil.test")).toBeNull();
    expect(normaliseTrain("ICE 597/../x")).toBeNull();
  });

  it("only recorded actual arrivals produce a delay, floored to completed minutes", () => {
    const run = normalizeRun(archiveRun, "ICE_597", "2026-11-14");
    expect(run.stops).toEqual([
      { name: "Hannover Hbf", status: "recorded", delayMinutes: 25 },
      { name: "Wolfsburg Hbf", status: "cancelled", delayMinutes: null },
      { name: "Stendal", status: "no_record", delayMinutes: null },
      { name: "Berlin Hbf", status: "recorded", delayMinutes: 87 },
    ]);
  });

  it("never treats live or plan data as a recorded arrival", () => {
    const run = normalizeRun({ ...archiveRun, source: "live" }, "ICE_597", "2026-11-14");
    expect(run.stops.every((s) => s.status !== "recorded")).toBe(true);
  });

  it("rejects unsupported shapes", () => {
    expect(() => normalizeRun({ stops: 4 }, "ICE_597", "2026-11-14")).toThrow();
    expect(() => normalizeRun(null, "ICE_597", "2026-11-14")).toThrow();
  });

  it("is disabled without a key and validates input without calling upstream", async () => {
    let called = false;
    const fetchImpl = (async () => {
      called = true;
      return new Response("{}");
    }) as typeof fetch;
    expect(await lookupRun("ICE 597", "2026-11-14", { apiKey: undefined, today, fetchImpl })).toEqual({
      ok: false,
      error: "disabled",
    });
    for (const [train, date] of [
      ["RE 1", "2026-11-14"],
      ["ICE 597", "2026-11-22"],
      ["ICE 597", "14.11.2026"],
    ] as const) {
      expect(await lookupRun(train, date, { apiKey: "k", today, fetchImpl })).toEqual({ ok: false, error: "invalid" });
    }
    expect(called).toBe(false);
  });

  it("uses the fixed upstream host and a Bearer key, and maps errors", async () => {
    let seenUrl = "";
    let seenAuth = "";
    let seenRedirect: RequestRedirect | undefined;
    const ok = (async (url: string, init: RequestInit) => {
      seenUrl = url;
      seenAuth = new Headers(init.headers).get("Authorization") ?? "";
      seenRedirect = init.redirect;
      return Response.json(archiveRun);
    }) as unknown as typeof fetch;
    const result = await lookupRun("ICE 597", "2026-11-14", { apiKey: "bt_test", today, fetchImpl: ok });
    expect(seenUrl).toBe("https://developer.bahnhoftafel.de/v1/trains/ICE_597/runs/2026-11-14");
    expect(seenAuth).toBe("Bearer bt_test");
    expect(seenRedirect).toBe("manual"); // Workers reject redirect: "error"
    expect(result.ok).toBe(true);

    for (const [status, error] of [
      [301, "unavailable"],
      [404, "not_found"],
      [429, "rate_limited"],
      [401, "unavailable"],
      [500, "unavailable"],
    ] as const) {
      const f = (async () => new Response("secret upstream body", { status })) as typeof fetch;
      expect(await lookupRun("ICE 597", "2026-11-14", { apiKey: "bt_test", today, fetchImpl: f })).toEqual({
        ok: false,
        error,
      });
    }
    const boom = (async () => {
      throw new Error("timeout");
    }) as typeof fetch;
    expect(await lookupRun("ICE 597", "2026-11-14", { apiKey: "bt_test", today, fetchImpl: boom })).toEqual({
      ok: false,
      error: "unavailable",
    });
  });
});
