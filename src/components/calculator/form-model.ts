import { evaluate } from "@/lib/rules/evaluate";
import { parseDelayMinutes } from "@/lib/rules/parse-fare";
import type {
  ClaimFacts,
  DelaySource,
  Disruption,
  EvaluationResult,
  FieldName,
  JourneyOutcome,
  ReimbursementState,
  TicketType,
  TriState,
} from "@/lib/rules/types";
import { RULES_META } from "@/lib/rules/version";

export const OUTCOME_OPTIONS = [
  "arrived_none",
  "arrived_missed_connection",
  "arrived_cancelled_rerouted",
  "ongoing",
  "not_started",
  "abandoned",
] as const;
export type OutcomeOption = (typeof OUTCOME_OPTIONS)[number];

const OUTCOME_MAP: Record<OutcomeOption, { outcome: JourneyOutcome; disruption?: Disruption }> = {
  arrived_none: { outcome: "arrived", disruption: "none" },
  arrived_missed_connection: { outcome: "arrived", disruption: "missed_connection" },
  arrived_cancelled_rerouted: { outcome: "arrived", disruption: "cancelled_rerouted" },
  ongoing: { outcome: "ongoing" },
  not_started: { outcome: "not_started" },
  abandoned: { outcome: "abandoned" },
};

/** Raw form state. Everything stays in component memory only. */
export interface FormValues {
  ticketType: TicketType | "";
  outcome: OutcomeOption | "";
  fare: string;
  journeyDate: string;
  delay: string;
  ticketValid: TriState | "";
  alreadyFiled: TriState | "";
  disclosedBeforePurchase: TriState | "";
  fareReimbursement: ReimbursementState | "";
  sameTicket: TriState | "";
  extraordinaryCircumstances: TriState | "";
}

export const EMPTY_FORM: FormValues = {
  ticketType: "",
  outcome: "",
  fare: "",
  journeyDate: "",
  delay: "",
  ticketValid: "",
  alreadyFiled: "",
  disclosedBeforePurchase: "",
  fareReimbursement: "",
  sameTicket: "",
  extraordinaryCircumstances: "",
};

const opt = <T extends string>(value: T | ""): T | undefined => (value === "" ? undefined : value);

export function toFacts(values: FormValues, delaySource: DelaySource = "passenger"): ClaimFacts {
  const mapped = values.outcome === "" ? undefined : OUTCOME_MAP[values.outcome];
  return {
    ticketType: opt(values.ticketType),
    outcome: mapped?.outcome,
    disruption: mapped?.disruption,
    fare: values.fare,
    journeyDate: values.journeyDate,
    arrivalDelayMinutes: values.delay,
    ticketValid: opt(values.ticketValid),
    alreadyFiled: opt(values.alreadyFiled),
    disclosedBeforePurchase: opt(values.disclosedBeforePurchase),
    fareReimbursement: opt(values.fareReimbursement),
    sameTicket: opt(values.sameTicket),
    extraordinaryCircumstances: opt(values.extraordinaryCircumstances),
    delaySource,
  };
}

/**
 * Result available from the branch fields alone (ticket type and outcome).
 * Unsupported tickets, unfinished trips and an unclear ticket get their official
 * action immediately, without asking for fare or delay.
 */
export function branchResult(values: FormValues, today: string): EvaluationResult | null {
  if (values.ticketType === "" && values.outcome === "") return null;
  const mapped = values.outcome === "" ? undefined : OUTCOME_MAP[values.outcome];
  const result = evaluate({ ticketType: opt(values.ticketType), outcome: mapped?.outcome }, { today });
  if (result.kind === "outside_pilot") return result;
  if (result.kind === "needs_information" && result.reason !== "invalid_or_missing") return result;
  return null;
}

export interface Visibility {
  journey: boolean;
  context: boolean;
  sameTicket: boolean;
}

/** Which form sections are shown. Hidden answers are kept, never cleared. */
export function visibility(values: FormValues, today: string): Visibility {
  const routedEarly = branchResult(values, today) !== null;
  const journey = !routedEarly && values.ticketType !== "" && values.outcome !== "";
  const delay = parseDelayMinutes(values.delay);
  const context = journey && delay.ok && delay.minutes >= RULES_META.thresholds.minDelayMinutes;
  return {
    journey,
    context,
    sameTicket: context && values.outcome === "arrived_missed_connection",
  };
}

/** DOM id of each engine field, for error-summary links and focus. */
export const FIELD_IDS: Record<FieldName, string> = {
  ticketType: "field-ticket-type",
  outcome: "field-outcome",
  fare: "field-fare",
  journeyDate: "field-journey-date",
  arrivalDelayMinutes: "field-delay",
  ticketValid: "field-ticket-valid",
  alreadyFiled: "field-already-filed",
  disclosedBeforePurchase: "field-disclosed",
  fareReimbursement: "field-reimbursement",
  sameTicket: "field-same-ticket",
};
