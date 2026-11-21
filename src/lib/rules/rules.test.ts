import { describe, expect, it } from "vitest";
import { addMonths, berlinToday, isValidIsoDate } from "./dates";
import { completedDelayMinutes } from "./elapsed-minutes";
import { evaluate, roundHalfUpToCents } from "./evaluate";
import { ACCEPTANCE_FIXTURES, BASE_FACTS, FIXTURE_TODAY } from "./fixtures";
import { parseDelayMinutes, parseFareToCents } from "./parse-fare";
import type { ClaimFacts } from "./types";
import { RULES_VERSION } from "./version";

const ctx = { today: FIXTURE_TODAY };
const run = (facts: Partial<ClaimFacts>) => evaluate({ ...BASE_FACTS, ...facts }, ctx);

describe("acceptance fixtures (trainrefund_reference.md)", () => {
  it.each(ACCEPTANCE_FIXTURES)("$name", ({ facts, expected }) => {
    const result = run(facts);
    expect(result).toMatchObject(expected);
    expect(result.rulesVersion).toBe(RULES_VERSION);
  });
});

describe("fare parsing", () => {
  it.each([
    ["29,90", 2990],
    ["29.90", 2990],
    ["80,00", 8000],
    ["80.00", 8000],
    ["80", 8000],
    ["29,9", 2990],
    ["0,50", 50],
    [" 80,00 € ", 8000],
    ["EUR 12,30", 1230],
    ["Euro 80", 8000],
    ["80,00 EURO", 8000],
    ["0", 0],
  ])("%s → %i cents", (raw, cents) => {
    expect(parseFareToCents(raw)).toEqual({ ok: true, cents });
  });

  it.each([
    ["29,901", "fare_too_many_decimals"],
    ["29.901", "fare_too_many_decimals"],
    ["-5", "fare_negative"],
    ["−5,00", "fare_negative"],
    ["1.234,56", "fare_format"],
    ["12,30,1", "fare_format"],
    ["12..3", "fare_format"],
    ["abc", "fare_currency"],
    ["12 $", "fare_currency"],
    ["12 CHF", "fare_currency"],
    ["80,", "fare_format"],
    [",50", "fare_format"],
    ["+5", "fare_format"],
    ["10000,01", "fare_too_high"],
    ["", "required"],
    ["   ", "required"],
  ])("%s → %s", (raw, code) => {
    expect(parseFareToCents(raw)).toEqual({ ok: false, code });
  });

  it("never uses floating point for amounts", () => {
    // 0.1 + 0.2 style errors would show here.
    expect(parseFareToCents("0,29")).toEqual({ ok: true, cents: 29 });
    expect(parseFareToCents("1,15")).toEqual({ ok: true, cents: 115 });
  });
});

describe("delay parsing", () => {
  it.each([
    ["0", 0],
    ["87", 87],
    [" 120 ", 120],
  ])("%s → %i", (raw, minutes) => expect(parseDelayMinutes(raw)).toEqual({ ok: true, minutes }));

  it.each([
    ["-5", "delay_negative"],
    ["12,5", "delay_not_whole"],
    ["12.5", "delay_not_whole"],
    ["abc", "delay_format"],
    ["10081", "delay_too_high"],
    ["", "required"],
  ])("%s → %s", (raw, code) => expect(parseDelayMinutes(raw)).toEqual({ ok: false, code }));

  it("accepts numbers", () => {
    expect(parseDelayMinutes(65)).toEqual({ ok: true, minutes: 65 });
    expect(parseDelayMinutes(1.5)).toEqual({ ok: false, code: "delay_not_whole" });
  });
});

describe("timestamp helper", () => {
  it("scheduled 23:45, actual 00:50 next day, same offset → 65 completed minutes", () => {
    expect(completedDelayMinutes("2026-11-20T23:45:00+01:00", "2026-11-21T00:50:00+01:00")).toBe(65);
  });
  it("floors elapsed seconds to completed minutes", () => {
    expect(completedDelayMinutes("2026-11-20T10:00:00+01:00", "2026-11-20T11:00:59+01:00")).toBe(60);
    expect(completedDelayMinutes("2026-11-20T10:00:00+01:00", "2026-11-20T10:59:59+01:00")).toBe(59);
  });
  it("handles the DST change (clocks go back 03:00 → 02:00 on 2026-10-25)", () => {
    // Scheduled 01:30 CEST (+02:00), actual 02:30 CET (+01:00) = 2 hours later in absolute time.
    expect(completedDelayMinutes("2026-10-25T01:30:00+02:00", "2026-10-25T02:30:00+01:00")).toBe(120);
  });
  it("returns 0 for an early arrival", () => {
    expect(completedDelayMinutes("2026-11-20T10:00:00Z", "2026-11-20T09:58:00Z")).toBe(0);
  });
  it("rejects timestamps without offset", () => {
    expect(() => completedDelayMinutes("2026-11-20T10:00:00", "2026-11-20T11:00:00+01:00")).toThrow();
  });
});

describe("rounding", () => {
  it("rounds half up once", () => {
    expect(roundHalfUpToCents(39975)).toBe(400);
    expect(roundHalfUpToCents(39949)).toBe(399);
    expect(roundHalfUpToCents(40050)).toBe(401);
    expect(roundHalfUpToCents(40049)).toBe(400);
  });
  it("odd cents at 25 %: €16.03 → 400.75 → €4.01", () => {
    expect(run({ fare: "16,03", arrivalDelayMinutes: "60" })).toMatchObject({ estimatedCents: 401 });
  });
  it("exactly €4.00 clears the minimum", () => {
    expect(run({ fare: "8,00", arrivalDelayMinutes: "120" })).toMatchObject({
      kind: "eligible_estimate",
      estimatedCents: 400,
    });
  });
});

describe("decision order and precedence", () => {
  it("prior filing wins over unsupported tickets", () => {
    expect(run({ alreadyFiled: "yes", ticketType: "deutschlandticket" }).kind).toBe("follow_up");
  });

  it("unsupported ticket is routed before fare or delay are required", () => {
    expect(evaluate({ ticketType: "season_pass" }, ctx)).toMatchObject({ kind: "outside_pilot", reason: "season_pass" });
  });

  it("trip never started is routed without fare or delay", () => {
    expect(evaluate({ ticketType: "db_single", outcome: "not_started" }, ctx)).toMatchObject({
      kind: "outside_pilot",
      reason: "not_started",
      route: "db_reimbursement",
    });
  });

  it("ongoing trip asks the passenger to come back after arrival", () => {
    expect(evaluate({ ticketType: "db_single", outcome: "ongoing" }, ctx)).toMatchObject({
      kind: "needs_information",
      reason: "journey_ongoing",
    });
  });

  it("only branch fields are required before the branch is known", () => {
    const result = evaluate({}, ctx);
    expect(result).toEqual(
      expect.objectContaining({
        kind: "needs_information",
        errors: [
          { field: "ticketType", code: "required" },
          { field: "outcome", code: "required" },
        ],
      }),
    );
  });

  it("an unclear ticket asks the passenger to check the ticket", () => {
    expect(run({ ticketType: "unsure" })).toMatchObject({ kind: "needs_information", reason: "ticket_unclear" });
  });

  it("other carrier or third-party seller routes to operator list", () => {
    expect(run({ ticketType: "other_carrier" })).toMatchObject({ kind: "outside_pilot", route: "operator_list" });
  });

  it("zero fare is outside the pilot", () => {
    expect(run({ fare: "0,00" })).toMatchObject({ kind: "outside_pilot", reason: "free_ticket" });
  });

  it("collects all invalid fields at once", () => {
    const result = run({ fare: "29,901", journeyDate: "2026-02-30", arrivalDelayMinutes: "-3" });
    expect(result).toMatchObject({
      kind: "needs_information",
      errors: [
        { field: "fare", code: "fare_too_many_decimals" },
        { field: "journeyDate", code: "date_invalid" },
        { field: "arrivalDelayMinutes", code: "delay_negative" },
      ],
    });
  });

  it("confirmed invalid ticket goes to official review, even under 60 minutes", () => {
    expect(run({ ticketValid: "no", arrivalDelayMinutes: "20" })).toMatchObject({
      kind: "official_review",
      reason: "ticket_invalid",
    });
  });

  it("unsure ticket validity goes to official review", () => {
    expect(run({ ticketValid: "unsure" })).toMatchObject({ kind: "official_review", reason: "ticket_validity_unsure" });
  });

  it("unsure prior filing goes to the follow-up route, not a new filing", () => {
    expect(run({ alreadyFiled: "unsure" })).toMatchObject({
      kind: "official_review",
      reason: "prior_filing_unsure",
      route: "db_follow_up",
    });
  });

  it("unsure prior filing does not override the under-60 result", () => {
    expect(run({ alreadyFiled: "unsure", arrivalDelayMinutes: "30" })).toMatchObject({
      kind: "no_standard_compensation",
      reason: "under_60_minutes",
    });
  });

  it("under 60 minutes returns without evaluating exceptions or disclosure", () => {
    const result = run({
      arrivalDelayMinutes: "45",
      disclosedBeforePurchase: undefined,
      fareReimbursement: undefined,
      extraordinaryCircumstances: "yes",
    });
    expect(result).toMatchObject({ kind: "no_standard_compensation", reason: "under_60_minutes" });
  });

  it("from 60 minutes, disclosure and reimbursement answers are required", () => {
    const result = run({ disclosedBeforePurchase: undefined, fareReimbursement: undefined });
    expect(result).toMatchObject({
      kind: "needs_information",
      errors: [
        { field: "disclosedBeforePurchase", code: "required" },
        { field: "fareReimbursement", code: "required" },
      ],
    });
  });

  it("missed connection requires the same-ticket answer", () => {
    expect(run({ disruption: "missed_connection" })).toMatchObject({
      kind: "needs_information",
      errors: [{ field: "sameTicket", code: "required" }],
    });
  });

  it("missed connection on separate tickets is outside the pilot", () => {
    expect(run({ disruption: "missed_connection", sameTicket: "no" })).toMatchObject({
      kind: "outside_pilot",
      reason: "separate_tickets",
    });
  });

  it("a clear disqualifier wins over an unknown fact", () => {
    expect(run({ disclosedBeforePurchase: "yes", fareReimbursement: "unsure" })).toMatchObject({
      reason: "disclosed_before_purchase",
    });
    expect(run({ disclosedBeforePurchase: "unsure", fareReimbursement: "full" })).toMatchObject({
      reason: "fare_fully_reimbursed",
    });
  });

  it("full fare reimbursement yields no standard compensation", () => {
    expect(run({ fareReimbursement: "full" })).toMatchObject({
      kind: "no_standard_compensation",
      reason: "fare_fully_reimbursed",
    });
  });

  it("unsure disclosure goes to official review", () => {
    expect(run({ disclosedBeforePurchase: "unsure" })).toMatchObject({
      kind: "official_review",
      reason: "disclosure_unsure",
    });
  });

  it("unsure extraordinary circumstances is not a credible flag", () => {
    expect(run({ extraordinaryCircumstances: "unsure" }).kind).toBe("eligible_estimate");
  });

  it("0 minutes (on time or early) is valid input", () => {
    expect(run({ arrivalDelayMinutes: "0" })).toMatchObject({ kind: "no_standard_compensation", delayMinutes: 0 });
  });

  it("today is a valid journey date", () => {
    expect(run({ journeyDate: FIXTURE_TODAY }).kind).toBe("eligible_estimate");
  });

  it("deadlines never reject: a journey older than 12 months goes to official review", () => {
    expect(run({ journeyDate: "2025-11-20" })).toMatchObject({
      kind: "official_review",
      reason: "journey_older_than_12_months",
    });
    expect(run({ journeyDate: "2025-11-21" }).kind).toBe("eligible_estimate");
  });

  it("eligible results carry rate and amount; others omit them", () => {
    const eligible = run({});
    expect(eligible).toHaveProperty("estimatedCents");
    const review = run({ fareReimbursement: "partial" });
    expect(review).not.toHaveProperty("estimatedCents");
    expect(review).not.toHaveProperty("ratePercent");
  });

  it("keeps delay source", () => {
    expect(run({ delaySource: "archive" })).toMatchObject({ delaySource: "archive" });
    expect(run({})).toMatchObject({ delaySource: "passenger" });
  });
});

describe("dates", () => {
  it("validates calendar dates", () => {
    expect(isValidIsoDate("2024-02-29")).toBe(true);
    expect(isValidIsoDate("2026-02-29")).toBe(false);
    expect(isValidIsoDate("2026-13-01")).toBe(false);
    expect(isValidIsoDate("26-11-01")).toBe(false);
  });
  it("adds months with clamping", () => {
    expect(addMonths("2026-11-21", -12)).toBe("2025-11-21");
    expect(addMonths("2024-02-29", -12)).toBe("2023-02-28");
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
  });
  it("uses Europe/Berlin for today", () => {
    // 23:30 UTC on 21 Nov is already 22 Nov in Berlin (UTC+1).
    expect(berlinToday(new Date("2026-11-21T23:30:00Z"))).toBe("2026-11-22");
    expect(berlinToday(new Date("2026-11-21T22:30:00Z"))).toBe("2026-11-21");
  });
});
