import type { ClaimFacts, EvaluationResult } from "./types";

/**
 * Acceptance fixtures from trainrefund_reference.md, section 1, plus return tickets
 * (rules db-domestic-v2: half the price paid, bahn.de "rechtliche Regelungen").
 * Each uses a valid, paid, domestic, one-way DB long-distance ticket with no prior
 * reimbursement, filing or disqualifying facts unless stated otherwise.
 */
export const FIXTURE_TODAY = "2026-11-21";

export const BASE_FACTS: ClaimFacts = {
  ticketType: "db_single",
  outcome: "arrived",
  disruption: "none",
  fare: "80,00",
  journeyDate: "2026-11-14",
  arrivalDelayMinutes: "87",
  ticketValid: "yes",
  alreadyFiled: "no",
  disclosedBeforePurchase: "no",
  fareReimbursement: "none",
};

export interface Fixture {
  name: string;
  facts: Partial<ClaimFacts>;
  expected: Partial<EvaluationResult> & Pick<EvaluationResult, "kind">;
}

export const ACCEPTANCE_FIXTURES: Fixture[] = [
  {
    name: "€80 fare, 59 min late → no standard compensation",
    facts: { fare: "80,00", arrivalDelayMinutes: "59" },
    expected: { kind: "no_standard_compensation", reason: "under_60_minutes" },
  },
  {
    name: "€80 fare, 60 min late → €20.00",
    facts: { fare: "80,00", arrivalDelayMinutes: "60" },
    expected: { kind: "eligible_estimate", estimatedCents: 2000, ratePercent: 25 },
  },
  {
    name: "€80 fare, 119 min late → €20.00",
    facts: { fare: "80,00", arrivalDelayMinutes: "119" },
    expected: { kind: "eligible_estimate", estimatedCents: 2000, ratePercent: 25 },
  },
  {
    name: "€80 fare, 120 min late → €40.00",
    facts: { fare: "80,00", arrivalDelayMinutes: "120" },
    expected: { kind: "eligible_estimate", estimatedCents: 4000, ratePercent: 50 },
  },
  {
    name: "€80 fare, 87 min late → €20.00",
    facts: { fare: "80,00", arrivalDelayMinutes: "87" },
    expected: { kind: "eligible_estimate", estimatedCents: 2000, ratePercent: 25, delayMinutes: 87 },
  },
  {
    name: "€15.96 fare, 60 min late → no payout, calculated €3.99",
    facts: { fare: "15,96", arrivalDelayMinutes: "60" },
    expected: { kind: "no_standard_compensation", reason: "below_minimum", calculatedCents: 399 },
  },
  {
    name: "€16.00 fare, 60 min late → €4.00",
    facts: { fare: "16,00", arrivalDelayMinutes: "60" },
    expected: { kind: "eligible_estimate", estimatedCents: 400 },
  },
  {
    name: "€8.00 fare, 120 min late → €4.00",
    facts: { fare: "8,00", arrivalDelayMinutes: "120" },
    expected: { kind: "eligible_estimate", estimatedCents: 400, ratePercent: 50 },
  },
  {
    name: "€15.99 fare, 60 min late → official review (€3.9975 below threshold before rounding)",
    facts: { fare: "15,99", arrivalDelayMinutes: "60" },
    expected: { kind: "official_review", reason: "rounding_threshold" },
  },
  {
    name: "€16.02 fare, 60 min late → €4.01 under the pilot rounding convention",
    facts: { fare: "16,02", arrivalDelayMinutes: "60" },
    expected: { kind: "eligible_estimate", estimatedCents: 401 },
  },
  {
    name: "Train departs 90 min late, passenger reaches destination 40 min late → no standard compensation",
    facts: { arrivalDelayMinutes: "40" },
    expected: { kind: "no_standard_compensation", reason: "under_60_minutes", delayMinutes: 40 },
  },
  {
    name: "Missed connection on the same ticket, final arrival 130 min late, fare €90 → €45.00",
    facts: { disruption: "missed_connection", sameTicket: "yes", fare: "90,00", arrivalDelayMinutes: "130" },
    expected: { kind: "eligible_estimate", estimatedCents: 4500, ratePercent: 50 },
  },
  {
    name: "Missed connection with unclear ticket coverage → official review",
    facts: { disruption: "missed_connection", sameTicket: "unsure", arrivalDelayMinutes: "90" },
    expected: { kind: "official_review", reason: "connection_coverage_unclear" },
  },
  {
    name: "Rerouted after cancellation, arrived 70 min late, fare €60 → €15.00",
    facts: { disruption: "cancelled_rerouted", fare: "60,00", arrivalDelayMinutes: "70" },
    expected: { kind: "eligible_estimate", estimatedCents: 1500 },
  },
  {
    name: "Cancelled and abandoned, expected delay of 75 min → official reimbursement route",
    facts: { outcome: "abandoned", arrivalDelayMinutes: "75" },
    expected: { kind: "outside_pilot", reason: "abandoned", route: "db_reimbursement" },
  },
  {
    name: "€80 fare, 65 min late, disclosed at purchase → no standard compensation",
    facts: { arrivalDelayMinutes: "65", disclosedBeforePurchase: "yes" },
    expected: { kind: "no_standard_compensation", reason: "disclosed_before_purchase" },
  },
  {
    name: "€80 fare, 65 min late, fare partially reimbursed → official review",
    facts: { arrivalDelayMinutes: "65", fareReimbursement: "partial" },
    expected: { kind: "official_review", reason: "reimbursement_partial_or_unsure" },
  },
  {
    name: "€80 fare, 125 min late, credible possible extraordinary circumstances → official review",
    facts: { arrivalDelayMinutes: "125", extraordinaryCircumstances: "yes" },
    expected: { kind: "official_review", reason: "extraordinary_circumstances" },
  },
  {
    name: "Ticket already claimed → follow-up only",
    facts: { alreadyFiled: "yes" },
    expected: { kind: "follow_up", reason: "already_filed", route: "db_follow_up" },
  },
  {
    name: "Deutschlandticket → outside pilot",
    facts: { ticketType: "deutschlandticket" },
    expected: { kind: "outside_pilot", reason: "deutschlandticket" },
  },
  {
    name: "Return ticket €120, 87 min late → €15.00 (25 % of half the price)",
    facts: { ticketType: "return", fare: "120,00", arrivalDelayMinutes: "87" },
    expected: { kind: "eligible_estimate", estimatedCents: 1500, ratePercent: 25, fareCents: 12000, fareBasis: "half_return" },
  },
  {
    name: "Return ticket €120, 125 min late → €30.00 (50 % of half the price)",
    facts: { ticketType: "return", fare: "120,00", arrivalDelayMinutes: "125" },
    expected: { kind: "eligible_estimate", estimatedCents: 3000, ratePercent: 50, fareBasis: "half_return" },
  },
  {
    name: "Return ticket €79.99, 120 min late → €20.00 (€19.9975 rounded half up once)",
    facts: { ticketType: "return", fare: "79,99", arrivalDelayMinutes: "120" },
    expected: { kind: "eligible_estimate", estimatedCents: 2000 },
  },
  {
    name: "Return ticket €32.00, 60 min late → €4.00",
    facts: { ticketType: "return", fare: "32,00", arrivalDelayMinutes: "60" },
    expected: { kind: "eligible_estimate", estimatedCents: 400 },
  },
  {
    name: "Return ticket €31.92, 60 min late → no payout, calculated €3.99",
    facts: { ticketType: "return", fare: "31,92", arrivalDelayMinutes: "60" },
    expected: { kind: "no_standard_compensation", reason: "below_minimum", calculatedCents: 399, fareBasis: "half_return" },
  },
  {
    name: "Return ticket €31.99, 60 min late → official review (€3.99875 below threshold before rounding)",
    facts: { ticketType: "return", fare: "31,99", arrivalDelayMinutes: "60" },
    expected: { kind: "official_review", reason: "rounding_threshold" },
  },
  {
    name: "Single ticket result says the full price is the basis",
    facts: { fare: "80,00", arrivalDelayMinutes: "87" },
    expected: { kind: "eligible_estimate", fareBasis: "full" },
  },
  {
    name: "Season ticket → own flat-rate route",
    facts: { ticketType: "season_pass" },
    expected: { kind: "outside_pilot", reason: "season_pass" },
  },
  {
    name: "International ticket → outside pilot",
    facts: { ticketType: "international" },
    expected: { kind: "outside_pilot", reason: "international" },
  },
  {
    name: "Group booking → outside pilot",
    facts: { ticketType: "group" },
    expected: { kind: "outside_pilot", reason: "group" },
  },
  {
    name: "Future trip → validation error",
    facts: { journeyDate: "2026-11-22" },
    expected: {
      kind: "needs_information",
      reason: "invalid_or_missing",
      errors: [{ field: "journeyDate", code: "date_future" }],
    },
  },
  {
    name: "Missing actual delay → validation error",
    facts: { arrivalDelayMinutes: "" },
    expected: {
      kind: "needs_information",
      errors: [{ field: "arrivalDelayMinutes", code: "required" }],
    },
  },
  {
    name: "Journey still ongoing → travel guidance",
    facts: { outcome: "ongoing", arrivalDelayMinutes: undefined },
    expected: { kind: "needs_information", reason: "journey_ongoing", route: "db_travel_help" },
  },
];
