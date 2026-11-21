import { addMonths, isValidIsoDate, MIN_JOURNEY_DATE } from "./dates";
import { parseDelayMinutes, parseFareToCents } from "./parse-fare";
import type {
  ClaimFacts,
  EvaluationContext,
  EvaluationResult,
  FareBasis,
  FieldError,
  OutsidePilotReason,
  RatePercent,
  RouteId,
  TicketType,
} from "./types";
import { RULES_META, RULES_VERSION } from "./version";

const { minDelayMinutes, higherRateDelayMinutes, lowerRatePercent, higherRatePercent, minimumPayoutCents } =
  RULES_META.thresholds;

const UNSUPPORTED_TICKETS: Partial<Record<TicketType, OutsidePilotReason>> = {
  deutschlandticket: "deutschlandticket",
  season_pass: "season_pass",
  group: "group",
  international: "international",
  regional_only: "regional_only",
  other_carrier: "other_carrier",
};

const OUTSIDE_ROUTE: Record<OutsidePilotReason, RouteId> = {
  deutschlandticket: "db_overview",
  season_pass: "db_overview",
  group: "db_overview",
  international: "db_overview",
  regional_only: "db_overview",
  other_carrier: "operator_list",
  free_ticket: "db_overview",
  separate_tickets: "db_overview",
  not_started: "db_reimbursement",
  abandoned: "db_reimbursement",
};

const base = (route: RouteId) => ({ rulesVersion: RULES_VERSION, route });

function outside(reason: OutsidePilotReason): EvaluationResult {
  return { kind: "outside_pilot", reason, ...base(OUTSIDE_ROUTE[reason]) };
}

function needsInfo(errors: FieldError[]): EvaluationResult {
  return { kind: "needs_information", reason: "invalid_or_missing", errors, ...base("db_overview") };
}

/**
 * Round a value held in hundredths of a cent half up to whole cents.
 * Inputs are non-negative integers, so integer arithmetic is exact.
 */
export function roundHalfUpToCents(hundredthsOfCent: number): number {
  return Math.floor((hundredthsOfCent + 50) / 100);
}

/**
 * Amount for fare × rate, divided by `divisor` (2 for a return ticket), rounded half up once.
 * `scaled` = fare cents × percent, i.e. hundredths of a cent before the division, so the
 * comparison with the minimum and the rounding stay in exact integer arithmetic.
 */
function amount(fareCents: number, ratePercent: number, divisor: 1 | 2) {
  const scaled = fareCents * ratePercent;
  const unit = 100 * divisor;
  return {
    belowMinimum: scaled < minimumPayoutCents * unit,
    cents: Math.floor((scaled + unit / 2) / unit),
  };
}

/**
 * Evaluate a passenger's facts against rules version db-domestic-v2.
 * Pure and synchronous. The decision order follows trainrefund_reference.md:
 *
 *  1. a prior filing returns follow_up before any new filing action;
 *  2. unsupported tickets and unfinished trips are routed;
 *  3. remaining facts are validated; an invalid ticket goes to review;
 *     under 60 minutes returns without evaluating exceptions;
 *  4. from 60 minutes: disclosure, reimbursement, connection coverage, exceptions;
 *  5. amount in hundredths of a cent, minimum payout, single half-up rounding.
 */
export function evaluate(facts: ClaimFacts, ctx: EvaluationContext): EvaluationResult {
  // 1. Prior filing.
  if (facts.alreadyFiled === "yes") {
    return { kind: "follow_up", reason: "already_filed", ...base("db_follow_up") };
  }

  // 2. Unsupported ticket and trip types. The branch is selected before fare or delay are required.
  if (facts.ticketType !== undefined) {
    const unsupported = UNSUPPORTED_TICKETS[facts.ticketType];
    if (unsupported) return outside(unsupported);
    if (facts.ticketType === "unsure") {
      return {
        kind: "needs_information",
        reason: "ticket_unclear",
        errors: [{ field: "ticketType", code: "required" }],
        ...base("db_overview"),
      };
    }
  }

  if (facts.outcome === "not_started") return outside("not_started");
  if (facts.outcome === "abandoned") return outside("abandoned");
  if (facts.outcome === "ongoing") {
    return { kind: "needs_information", reason: "journey_ongoing", errors: [], ...base("db_travel_help") };
  }

  const branchErrors: FieldError[] = [];
  if (facts.ticketType === undefined) branchErrors.push({ field: "ticketType", code: "required" });
  if (facts.outcome === undefined) branchErrors.push({ field: "outcome", code: "required" });
  if (branchErrors.length > 0) return needsInfo(branchErrors);

  const disruption = facts.disruption ?? "none";

  // 3. Validate the facts needed for the supported journey.
  const errors: FieldError[] = [];

  const fare = parseFareToCents(facts.fare);
  if (fare.ok && fare.cents === 0) return outside("free_ticket");
  if (!fare.ok) errors.push({ field: "fare", code: fare.code });

  const date = facts.journeyDate?.trim() ?? "";
  if (date === "") errors.push({ field: "journeyDate", code: "required" });
  else if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) errors.push({ field: "journeyDate", code: "date_format" });
  else if (!isValidIsoDate(date) || date < MIN_JOURNEY_DATE) errors.push({ field: "journeyDate", code: "date_invalid" });
  else if (date > ctx.today) errors.push({ field: "journeyDate", code: "date_future" });

  const delay = parseDelayMinutes(facts.arrivalDelayMinutes);
  if (!delay.ok) errors.push({ field: "arrivalDelayMinutes", code: delay.code });

  if (facts.ticketValid === undefined) errors.push({ field: "ticketValid", code: "required" });
  if (facts.alreadyFiled === undefined) errors.push({ field: "alreadyFiled", code: "required" });

  if (errors.length > 0 || !fare.ok || !delay.ok) return needsInfo(errors);

  if (facts.ticketValid === "no") return { kind: "official_review", reason: "ticket_invalid", ...base("db_overview") };
  if (facts.ticketValid === "unsure") {
    return { kind: "official_review", reason: "ticket_validity_unsure", ...base("db_overview") };
  }
  const delayMinutes = delay.minutes;
  const fareCents = fare.cents;

  // Valid ticket and destination delay confirmed: the under-60 result needs nothing else.
  if (delayMinutes < minDelayMinutes) {
    return {
      kind: "no_standard_compensation",
      reason: "under_60_minutes",
      delayMinutes,
      fareCents,
      ...base("db_overview"),
    };
  }

  // Before any filing action: an unclear prior filing goes to follow-up, not a new claim.
  if (facts.alreadyFiled === "unsure") {
    return { kind: "official_review", reason: "prior_filing_unsure", ...base("db_follow_up") };
  }

  // 4. From 60 minutes: eligibility facts.
  const contextErrors: FieldError[] = [];
  if (facts.disclosedBeforePurchase === undefined) {
    contextErrors.push({ field: "disclosedBeforePurchase", code: "required" });
  }
  if (facts.fareReimbursement === undefined) contextErrors.push({ field: "fareReimbursement", code: "required" });
  if (disruption === "missed_connection" && facts.sameTicket === undefined) {
    contextErrors.push({ field: "sameTicket", code: "required" });
  }
  if (contextErrors.length > 0) return needsInfo(contextErrors);

  const ratePercent: RatePercent = delayMinutes >= higherRateDelayMinutes ? higherRatePercent : lowerRatePercent;

  // Clear disqualifying facts take precedence over unknowns.
  if (facts.disclosedBeforePurchase === "yes") {
    return {
      kind: "no_standard_compensation",
      reason: "disclosed_before_purchase",
      delayMinutes,
      fareCents,
      ...base("db_overview"),
    };
  }
  if (facts.fareReimbursement === "full") {
    return {
      kind: "no_standard_compensation",
      reason: "fare_fully_reimbursed",
      delayMinutes,
      fareCents,
      ...base("db_overview"),
    };
  }
  if (disruption === "missed_connection" && facts.sameTicket === "no") return outside("separate_tickets");

  if (disruption === "missed_connection" && facts.sameTicket === "unsure") {
    return { kind: "official_review", reason: "connection_coverage_unclear", delayMinutes, ...base("db_overview") };
  }
  if (facts.disclosedBeforePurchase === "unsure") {
    return { kind: "official_review", reason: "disclosure_unsure", delayMinutes, ...base("db_overview") };
  }
  if (facts.fareReimbursement === "partial" || facts.fareReimbursement === "unsure") {
    return {
      kind: "official_review",
      reason: "reimbursement_partial_or_unsure",
      delayMinutes,
      ...base("db_overview"),
    };
  }
  if (facts.extraordinaryCircumstances === "yes") {
    return { kind: "official_review", reason: "extraordinary_circumstances", delayMinutes, ...base("db_overview") };
  }

  // 5. Amount: integer cents × percent = hundredths of a cent (halved for a return ticket).
  // Round once, half up.
  const fareBasis: FareBasis = facts.ticketType === "return" ? "half_return" : "full";
  const { belowMinimum, cents } = amount(fareCents, ratePercent, fareBasis === "half_return" ? 2 : 1);

  if (belowMinimum) {
    const calculatedCents = cents;
    if (calculatedCents >= minimumPayoutCents) {
      // Rounds up to the minimum, but DB's rounding order is unconfirmed.
      return { kind: "official_review", reason: "rounding_threshold", delayMinutes, ...base("db_overview") };
    }
    return {
      kind: "no_standard_compensation",
      reason: "below_minimum",
      delayMinutes,
      ratePercent,
      fareCents,
      fareBasis,
      calculatedCents,
      ...base("db_overview"),
    };
  }

  // Deadlines never reject. Journeys older than DB's published 12 months go to the operator for review.
  if (date < addMonths(ctx.today, -12)) {
    return {
      kind: "official_review",
      reason: "journey_older_than_12_months",
      delayMinutes,
      ...base("db_overview"),
    };
  }

  return {
    kind: "eligible_estimate",
    reason: "standard_delay_compensation",
    delayMinutes,
    ratePercent,
    fareCents,
    fareBasis,
    estimatedCents: cents,
    delaySource: facts.delaySource ?? "passenger",
    ...base("db_filing"),
  };
}
