import { describe, expect, it } from "vitest";
import { berlinHour } from "@/lib/analytics/count";
import { basicPassword, isAuthorised } from "./auth";
import { renderStatsPage } from "./page";

const basic = (user: string, pass: string) => `Basic ${btoa(`${user}:${pass}`)}`;

describe("berlinHour", () => {
  it("uses Berlin time, winter and summer", () => {
    expect(berlinHour(new Date("2026-11-22T10:07:00Z"))).toBe("2026-11-22 11");
    expect(berlinHour(new Date("2026-07-01T10:07:00Z"))).toBe("2026-07-01 12");
  });
  it("writes midnight as 00 and rolls the date", () => {
    expect(berlinHour(new Date("2026-11-21T23:30:00Z"))).toBe("2026-11-22 00");
  });
});

describe("stats auth", () => {
  it("reads the password from a Basic header, any username", () => {
    expect(basicPassword(basic("jury", "s3cret:with-colon"))).toBe("s3cret:with-colon");
    expect(basicPassword(basic("", "x"))).toBe("x");
    expect(basicPassword(null)).toBeNull();
    expect(basicPassword("Bearer abc")).toBeNull();
    expect(basicPassword("Basic !!!")).toBeNull();
    expect(basicPassword(`Basic ${btoa("nocolon")}`)).toBeNull();
  });
  it("accepts only the right password, and nothing when none is set", async () => {
    expect(await isAuthorised(basic("jury", "pw"), "pw")).toBe(true);
    expect(await isAuthorised(basic("anyone", "pw"), "pw")).toBe(true);
    expect(await isAuthorised(basic("jury", "pw2"), "pw")).toBe(false);
    expect(await isAuthorised(null, "pw")).toBe(false);
    expect(await isAuthorised(basic("jury", ""), undefined)).toBe(false);
  });
});

describe("renderStatsPage", () => {
  it("renders totals and 24 hourly columns", () => {
    const hours = Array.from({ length: 24 }, (_, i) => ({
      hour: `2026-11-22 ${String(i).padStart(2, "0")}`,
      visits: i,
      newUsers: i % 2,
      claims: 0,
    }));
    const html = renderStatsPage({
      generatedAt: new Date("2026-11-22T10:07:00Z"),
      totals: { visits: 1234, users: 46, claims: 48, visitsToday: 12, usersToday: 3 },
      hours,
      days: [{ day: "2026-11-22", visits: 12, newUsers: 3, claims: 2 }],
      hourlySince: "2026-11-22 11",
    });
    expect(html).toContain("1,234");
    expect(html).toContain("3 new today");
    expect(html.match(/class="col/g)).toHaveLength(48);
    expect(html).toContain('http-equiv="refresh"');
    expect(html).toContain("updated 22.11.2026, 11:07");
    expect(html).toContain("since 22.11.2026, 11:00");
    expect(html).toContain("Hour of day");
    expect(html).not.toContain("Berlin");
    expect(html).not.toContain("<table");
  });
});
