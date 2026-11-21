/**
 * Engine contract for rules version db-domestic-v2.
 * See trainrefund_reference.md, section 1 "Engine inputs and outputs".
 */

/** Ticket product categories. `db_single` and `return` are calculated; the rest are routed. */
export const TICKET_TYPES = [
  "db_single", // paid one-way ticket for ICE/IC/EC, bought directly from DB
  "return", // outward and return journey on one DB ticket: calculated on half the price paid
  "deutschlandticket",
  "season_pass", // Zeitkarte, BahnCard 100, other passes
  "group", // group ticket or several travellers on one booking
  "international",
  "regional_only", // only RE/RB/S-Bahn
  "other_carrier", // carrier other than DB (e.g. FlixTrain) or ticket sold by a third party
  "unsure",
] as const;
export type TicketType = (typeof TICKET_TYPES)[number];

/** Journey outcome. Select the branch before requiring fare or delay. */
export const JOURNEY_OUTCOMES = ["arrived", "ongoing", "not_started", "abandoned"] as const;
export type JourneyOutcome = (typeof JOURNEY_OUTCOMES)[number];

/** Disruption flag carried by an arrived journey. */
export const DISRUPTIONS = ["none", "missed_connection", "cancelled_rerouted"] as const;
export type Disruption = (typeof DISRUPTIONS)[number];

/** Explicit tri-state answer. `undefined` (missing) is distinct from "unsure". */
export const TRI_STATES = ["yes", "no", "unsure"] as const;
export type TriState = (typeof TRI_STATES)[number];

export const REIMBURSEMENT_STATES = ["none", "partial", "full", "unsure"] as const;
export type ReimbursementState = (typeof REIMBURSEMENT_STATES)[number];

export type DelaySource = "passenger" | "archive";

/**
 * Passenger facts. Fare, date and delay are raw strings (or a number for delay)
 * so that the engine owns parsing and validation in the documented decision order.
 */
export interface ClaimFacts {
  ticketType?: TicketType;
  outcome?: JourneyOutcome;
  disruption?: Disruption;
  /** Fare actually paid, e.g. "80,00" or "80.00". */
  fare?: string;
  /** Scheduled journey date, YYYY-MM-DD (Europe/Berlin). */
  journeyDate?: string;
  /** Arrival delay at the ticketed destination, completed whole minutes. */
  arrivalDelayMinutes?: string | number;
  ticketValid?: TriState;
  alreadyFiled?: TriState;
  disclosedBeforePurchase?: TriState;
  fareReimbursement?: ReimbursementState;
  /** Only relevant for a missed connection: were all legs on the same ticket? */
  sameTicket?: TriState;
  /** "yes" = a credible indication of an extraordinary circumstance. Missing = no indication. */
  extraordinaryCircumstances?: TriState;
  delaySource?: DelaySource;
}

export interface EvaluationContext {
  /** Today's date in Europe/Berlin, YYYY-MM-DD. Passed in for reproducible results. */
  today: string;
}

export type FieldName =
  | "ticketType"
  | "outcome"
  | "fare"
  | "journeyDate"
  | "arrivalDelayMinutes"
  | "ticketValid"
  | "alreadyFiled"
  | "disclosedBeforePurchase"
  | "fareReimbursement"
  | "sameTicket";

export type FieldErrorCode =
  | "required"
  | "fare_format"
  | "fare_negative"
  | "fare_too_many_decimals"
  | "fare_currency"
  | "fare_too_high"
  | "date_format"
  | "date_invalid"
  | "date_future"
  | "delay_format"
  | "delay_negative"
  | "delay_not_whole"
  | "delay_too_high";

export interface FieldError {
  field: FieldName;
  code: FieldErrorCode;
}

/** Official next step. Resolved to concrete links in src/lib/routes. */
export type RouteId =
  | "db_filing" // file with DB (account / guest / overview chosen at handoff)
  | "db_overview" // DB passenger-rights overview
  | "db_travel_help" // real-time travel information while the trip is ongoing
  | "db_reimbursement" // Article 18 reimbursement / not completed trips
  | "db_follow_up" // follow-up and dispute instructions
  | "operator_list"; // participating operators / responsible operator

export type NoCompensationReason =
  | "under_60_minutes"
  | "below_minimum"
  | "disclosed_before_purchase"
  | "fare_fully_reimbursed";

export type OfficialReviewReason =
  | "ticket_invalid"
  | "ticket_validity_unsure"
  | "prior_filing_unsure"
  | "disclosure_unsure"
  | "reimbursement_partial_or_unsure"
  | "connection_coverage_unclear"
  | "extraordinary_circumstances"
  | "rounding_threshold"
  | "journey_older_than_12_months";

export type OutsidePilotReason =
  | "deutschlandticket"
  | "season_pass"
  | "group"
  | "international"
  | "regional_only"
  | "other_carrier"
  | "free_ticket"
  | "separate_tickets"
  | "not_started"
  | "abandoned";

export type NeedsInformationReason = "invalid_or_missing" | "journey_ongoing" | "ticket_unclear";

export type RatePercent = 25 | 50;

/**
 * What the percentage is applied to. "half_return": a return ticket with both directions on
 * one ticket, where DB calculates on half the price paid (bahn.de, rechtliche Regelungen).
 */
export type FareBasis = "full" | "half_return";

interface ResultBase {
  rulesVersion: string;
  route: RouteId;
}

export interface EligibleEstimate extends ResultBase {
  kind: "eligible_estimate";
  reason: "standard_delay_compensation";
  delayMinutes: number;
  ratePercent: RatePercent;
  /** Price paid for the whole ticket. */
  fareCents: number;
  fareBasis: FareBasis;
  estimatedCents: number;
  delaySource: DelaySource;
}

export interface NoStandardCompensation extends ResultBase {
  kind: "no_standard_compensation";
  reason: NoCompensationReason;
  delayMinutes?: number;
  ratePercent?: RatePercent;
  fareCents?: number;
  fareBasis?: FareBasis;
  /** Only for below_minimum: the calculated (unpaid) amount in cents. */
  calculatedCents?: number;
}

export interface NeedsInformation extends ResultBase {
  kind: "needs_information";
  reason: NeedsInformationReason;
  errors: FieldError[];
}

export interface OfficialReview extends ResultBase {
  kind: "official_review";
  reason: OfficialReviewReason;
  delayMinutes?: number;
}

export interface OutsidePilot extends ResultBase {
  kind: "outside_pilot";
  reason: OutsidePilotReason;
}

export interface FollowUp extends ResultBase {
  kind: "follow_up";
  reason: "already_filed";
}

export type EvaluationResult =
  | EligibleEstimate
  | NoStandardCompensation
  | NeedsInformation
  | OfficialReview
  | OutsidePilot
  | FollowUp;

export type ResultKind = EvaluationResult["kind"];
