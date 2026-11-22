import { describe, expect, it } from "vitest";
import { berlinHour } from "@/lib/analytics/count";
import { renderStatsPage } from "./page";

describe("berlinHour", () => {
  it("uses Berlin time, winter and summer", () => {
    expect(berlinHour(new Date("2026-11-22T10:07:00Z"))).toBe("2026-11-22 11");
    expect(berlinHour(new Date("2026-07-01T10:07:00Z"))).toBe("2026-07-01 12");
  });
  it("writes midnight as 00 and rolls the date", () => {
    expect(berlinHour(new Date("2026-11-21T23:30:00Z"))).toBe("2026-11-22 00");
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
