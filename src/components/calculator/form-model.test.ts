import { describe, expect, it } from "vitest";
import { evaluate } from "@/lib/rules/evaluate";
import { branchResult, EMPTY_FORM, type FormValues, toFacts, visibility } from "./form-model";

const today = "2026-11-21";
const filled: FormValues = {
  ...EMPTY_FORM,
  ticketType: "db_single",
  outcome: "arrived_none",
  fare: "80,00",
  journeyDate: "2026-11-14",
  delay: "87",
  ticketValid: "yes",
  alreadyFiled: "no",
  disclosedBeforePurchase: "no",
  fareReimbursement: "none",
};

describe("form model", () => {
  it("maps a complete form to an eligible estimate", () => {
    expect(evaluate(toFacts(filled), { today })).toMatchObject({ kind: "eligible_estimate", estimatedCents: 2000 });
  });

  it("maps empty selects to missing facts, not empty strings", () => {
    const facts = toFacts(EMPTY_FORM);
    expect(facts.ticketType).toBeUndefined();
    expect(facts.outcome).toBeUndefined();
    expect(facts.ticketValid).toBeUndefined();
  });

  it("maps outcome options to outcome + disruption", () => {
    expect(toFacts({ ...filled, outcome: "arrived_missed_connection" })).toMatchObject({
      outcome: "arrived",
      disruption: "missed_connection",
    });
    expect(toFacts({ ...filled, outcome: "abandoned" })).toMatchObject({ outcome: "abandoned", disruption: undefined });
  });

  it("routes unsupported tickets immediately from branch fields", () => {
    expect(branchResult({ ...EMPTY_FORM, ticketType: "deutschlandticket" }, today)).toMatchObject({
      kind: "outside_pilot",
    });
    expect(branchResult({ ...EMPTY_FORM, ticketType: "db_single", outcome: "not_started" }, today)).toMatchObject({
      kind: "outside_pilot",
      reason: "not_started",
    });
    expect(branchResult({ ...EMPTY_FORM, ticketType: "db_single", outcome: "ongoing" }, today)).toMatchObject({
      reason: "journey_ongoing",
    });
    expect(branchResult({ ...EMPTY_FORM, ticketType: "db_single" }, today)).toBeNull();
    expect(branchResult(EMPTY_FORM, today)).toBeNull();
  });

  it("shows the journey section only for a supported branch", () => {
    expect(visibility(EMPTY_FORM, today).journey).toBe(false);
    expect(visibility({ ...EMPTY_FORM, ticketType: "db_single", outcome: "arrived_none" }, today).journey).toBe(true);
    expect(visibility({ ...EMPTY_FORM, ticketType: "return", outcome: "arrived_none" }, today).journey).toBe(true);
    expect(visibility({ ...EMPTY_FORM, ticketType: "season_pass", outcome: "arrived_none" }, today).journey).toBe(false);
  });

  it("shows context questions from 60 minutes and same-ticket only for missed connections", () => {
    expect(visibility({ ...filled, delay: "59" }, today).context).toBe(false);
    expect(visibility({ ...filled, delay: "60" }, today)).toEqual({ journey: true, context: true, sameTicket: false });
    expect(visibility({ ...filled, outcome: "arrived_missed_connection" }, today).sameTicket).toBe(true);
  });
});
