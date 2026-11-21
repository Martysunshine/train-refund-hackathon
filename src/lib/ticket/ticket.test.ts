import { describe, expect, it } from "vitest";
import { SAMPLE_EXTRACTION } from "@/lib/agent/fake";
import type { TicketExtraction } from "@/lib/agent/model";
import { cleanBookingNumber, cleanJourney, cleanStation, cleanTrain } from "./journey";
import { bandOf, quickResults, standardFacts } from "./quick";
import { blocksQuickResult, readingFromExtraction } from "./to-form";

const TODAY = "2026-11-21";
const read = (over: Partial<TicketExtraction> = {}) => readingFromExtraction({ ...SAMPLE_EXTRACTION, ...over }, TODAY);

describe("readingFromExtraction", () => {
  it("maps a clean single DB ticket to calculator answers and journey details", () => {
    expect(read()).toEqual({
      ticketType: "db_single",
      fare: "80,00",
      journeyDate: "2026-11-14",
      delay: "",
      journey: {
        origin: "Köln Hbf",
        destination: "Berlin Hbf",
        train: "ICE 597",
        bookingNumber: "123456789012",
        scheduledDeparture: "08:05",
        scheduledArrival: "12:45",
        actualArrival: "",
      },
      travelClass: 2,
      issues: [],
    });
  });

  it.each([
    ["return", "return"],
    ["deutschlandticket", "deutschlandticket"],
    ["pass", "season_pass"],
    ["regional", "regional_only"],
    ["international", "international"],
    ["other", "other_carrier"],
  ] as const)("ticket kind %s becomes %s", (kind, type) => {
    expect(read({ ticketKind: kind }).ticketType).toBe(type);
  });

  it("several travellers on one booking count as a group ticket", () => {
    expect(read({ travellers: 2 }).ticketType).toBe("group");
  });

  it("a long-distance ticket not sold by DB goes to the operator route", () => {
    expect(read({ soldByDb: false }).ticketType).toBe("other_carrier");
    expect(read({ soldByDb: null }).ticketType).toBe("db_single");
  });

  it("reports what it could not read instead of guessing", () => {
    const r = read({ ticketKind: "unknown", fareAmount: null, journeyDate: "14.11.2026" });
    expect(r).toMatchObject({ ticketType: "", fare: "", journeyDate: "" });
    expect(r.issues).toEqual(["unknown_ticket_type", "missing_fare", "missing_date"]);
  });

  it("does not take a price in another currency", () => {
    const r = read({ currency: "CHF", fareAmount: "80,00" });
    expect(r.fare).toBe("");
    expect(r.issues).toContain("foreign_currency");
  });

  it("normalises prices written with a point or a euro sign", () => {
    expect(read({ fareAmount: "79.9" }).fare).toBe("79,90");
    expect(read({ fareAmount: "€ 31,99" }).fare).toBe("31,99");
  });

  it("flags a travel date in the future and keeps it for the form", () => {
    const r = read({ journeyDate: "2026-12-01" });
    expect(r.journeyDate).toBe("2026-12-01");
    expect(r.issues).toContain("future_date");
  });

  it("takes the delay only when the picture shows it", () => {
    expect(read({ arrivalDelayMinutes: 75 }).delay).toBe("75");
    expect(read({ arrivalDelayMinutes: -5 }).delay).toBe("");
  });

  it("joins several trains in travel order and flags a doubtful read", () => {
    const r = read({ trains: ["ICE 597", "IC 2023"], confidence: "low", isTrainTicket: false });
    expect(r.journey.train).toBe("ICE 597 / IC 2023");
    expect(r.issues).toEqual(["not_a_ticket", "low_confidence"]);
    expect(blocksQuickResult("low_confidence")).toBe(false);
    expect(blocksQuickResult("not_a_ticket")).toBe(true);
  });
});

describe("journey details are cleaned to plain journey data", () => {
  it("keeps station names with umlauts, brackets and dots", () => {
    expect(cleanStation("  Frankfurt (Main) Hbf ")).toBe("Frankfurt (Main) Hbf");
    expect(cleanStation("St. Ingbert")).toBe("St. Ingbert");
    expect(cleanStation("München Hbf")).toBe("München Hbf");
  });

  it("removes anything that could turn the email into something else", () => {
    expect(cleanStation("Berlin <a href=x>click</a>")).toBe("Berlin a href x click /a");
    expect(cleanStation("https://evil.example")).toBe("https //evil.example");
    expect(cleanStation("a\nb\r\nc")).toBe("a b c");
    expect(cleanStation("x".repeat(200))).toHaveLength(60);
    expect(cleanTrain("ICE 597; DROP TABLE")).toBe("ICE 597 DROP TABLE");
    expect(cleanBookingNumber("1234 5678-AB!")).toBe("12345678-AB");
  });

  it("normalises times and drops invalid ones", () => {
    expect(cleanJourney({ scheduledArrival: "9.05", actualArrival: "25:00", scheduledDeparture: "0905" })).toMatchObject({
      scheduledArrival: "09:05",
      actualArrival: "",
      scheduledDeparture: "09:05",
    });
  });
});

describe("instant result per delay band", () => {
  const input = { ticketType: "db_single" as const, fare: "79,90", journeyDate: "2026-11-14" };

  it("shows the amount for each band from the rules engine", () => {
    const r = quickResults(input, TODAY);
    expect(r.under60).toMatchObject({ kind: "no_standard_compensation", reason: "under_60_minutes" });
    expect(r["60to119"]).toMatchObject({ kind: "eligible_estimate", estimatedCents: 1998, ratePercent: 25 });
    expect(r["120plus"]).toMatchObject({ kind: "eligible_estimate", estimatedCents: 3995, ratePercent: 50 });
  });

  it("halves a return ticket", () => {
    const r = quickResults({ ...input, ticketType: "return", fare: "120,00" }, TODAY);
    expect(r["60to119"]).toMatchObject({ kind: "eligible_estimate", estimatedCents: 1500, fareBasis: "half_return" });
  });

  it("routes a pass to its own rules in every band", () => {
    const r = quickResults({ ...input, ticketType: "deutschlandticket" }, TODAY);
    expect(r["120plus"]).toMatchObject({ kind: "outside_pilot", reason: "deutschlandticket" });
  });

  it("uses the standard case the passenger confirms", () => {
    expect(standardFacts(input, 75)).toMatchObject({
      outcome: "arrived",
      ticketValid: "yes",
      alreadyFiled: "no",
      disclosedBeforePurchase: "no",
      fareReimbursement: "none",
      arrivalDelayMinutes: 75,
    });
    expect([bandOf(0), bandOf(59), bandOf(60), bandOf(119), bandOf(120)]).toEqual([
      "under60",
      "under60",
      "60to119",
      "60to119",
      "120plus",
    ]);
  });
});
