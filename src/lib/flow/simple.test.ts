import { describe, expect, it } from "vitest";
import { EMPTY_JOURNEY } from "@/lib/ticket/journey";
import {
  bandRates,
  delayFromBand,
  detailErrors,
  type Draft,
  EMPTY_DRAFT,
  evaluateDraft,
  NO_EXCLUSIONS,
  nextAfterCheck,
  progressOf,
} from "./simple";

const TODAY = "2026-11-21";
const draft = (over: Partial<Draft> = {}): Draft => ({
  ...EMPTY_DRAFT,
  ticketType: "db_single",
  fare: "80,00",
  journeyDate: "2026-11-14",
  delay: { minutes: 60, exact: false },
  ...over,
});

describe("bandRates", () => {
  it("shows the share of the fare DB pays for each delay band, nothing under 60 minutes", () => {
    expect(bandRates(draft(), TODAY)).toEqual({ under60: null, "60to119": 25, "120plus": 50 });
  });

  it("is the same share for a return ticket and before a fare is known", () => {
    expect(bandRates(draft({ ticketType: "return" }), TODAY)).toEqual({ under60: null, "60to119": 25, "120plus": 50 });
    expect(bandRates(draft({ fare: "" }), TODAY)).toEqual({ under60: null, "60to119": 25, "120plus": 50 });
  });
});

describe("delayFromBand", () => {
  it("uses the smallest delay of the band, marked as not exact", () => {
    expect(delayFromBand("120plus")).toEqual({ minutes: 120, exact: false });
  });
});

describe("evaluateDraft", () => {
  it("is an eligible estimate in the standard case", () => {
    const result = evaluateDraft(draft(), NO_EXCLUSIONS, TODAY);
    expect(result.kind).toBe("eligible_estimate");
  });

  it("pays nothing under 60 minutes", () => {
    const result = evaluateDraft(draft({ delay: { minutes: 0, exact: false } }), NO_EXCLUSIONS, TODAY);
    expect(result).toMatchObject({ kind: "no_standard_compensation", reason: "under_60_minutes" });
  });

  it("turns each ticked exclusion into the matching answer", () => {
    expect(evaluateDraft(draft(), { ...NO_EXCLUSIONS, disclosed: true }, TODAY)).toMatchObject({
      kind: "no_standard_compensation",
      reason: "disclosed_before_purchase",
    });
    expect(evaluateDraft(draft(), { ...NO_EXCLUSIONS, refunded: true }, TODAY)).toMatchObject({
      reason: "fare_fully_reimbursed",
    });
    expect(evaluateDraft(draft(), { ...NO_EXCLUSIONS, filed: true }, TODAY)).toMatchObject({ kind: "follow_up" });
    expect(evaluateDraft(draft(), { ...NO_EXCLUSIONS, invalid: true }, TODAY)).toMatchObject({
      kind: "official_review",
      reason: "ticket_invalid",
    });
  });

  it("routes tickets the claim does not cover", () => {
    expect(evaluateDraft(draft({ ticketType: "deutschlandticket" }), NO_EXCLUSIONS, TODAY)).toMatchObject({
      kind: "outside_pilot",
      reason: "deutschlandticket",
    });
  });
});

describe("detailErrors", () => {
  it("accepts a fare and a past date", () => {
    expect(detailErrors("80,00", "2026-11-14", TODAY)).toEqual({});
  });

  it("reports a missing or malformed fare and a future date", () => {
    expect(detailErrors("", "2026-11-14", TODAY)).toEqual({ fare: "required" });
    expect(detailErrors("80,001", "2026-11-14", TODAY)).toEqual({ fare: "fare_too_many_decimals" });
    expect(detailErrors("80", "2026-12-24", TODAY)).toEqual({ journeyDate: "date_future" });
    expect(detailErrors("80", "", TODAY)).toEqual({ journeyDate: "required" });
  });
});

describe("nextAfterCheck", () => {
  it("asks for whatever the photo did not show, else goes on to the delay", () => {
    expect(nextAfterCheck(draft({ ticketType: "" }), TODAY)).toBe("ticket");
    expect(nextAfterCheck(draft({ fare: "" }), TODAY)).toBe("details");
    expect(nextAfterCheck(draft({ journeyDate: "2027-01-01" }), TODAY)).toBe("details");
    expect(nextAfterCheck(draft(), TODAY)).toBe("delay");
  });

  it("ends right away for a ticket the claim does not cover", () => {
    expect(nextAfterCheck(draft({ ticketType: "season_pass" }), TODAY)).toBe("outcome");
  });
});

describe("progressOf", () => {
  it("groups the screens into three steps", () => {
    expect(progressOf("choose")).toBeNull();
    expect(progressOf("check")).toBe(1);
    expect(progressOf("details")).toBe(1);
    expect(progressOf("exclusions")).toBe(2);
    expect(progressOf("result")).toBe(3);
    expect(progressOf("sent")).toBeNull();
  });
});

describe("EMPTY_DRAFT", () => {
  it("starts with nothing known", () => {
    expect(EMPTY_DRAFT).toEqual({ ticketType: "", fare: "", journeyDate: "", delay: null, journey: EMPTY_JOURNEY, travelClass: null });
  });
});
