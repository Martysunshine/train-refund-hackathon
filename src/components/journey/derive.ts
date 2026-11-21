/**
 * Pure view models for the journey line. No React, no DOM: unit-tested in derive.test.ts.
 *
 * The line reports what is on screen and never predicts. The train reaches "Ergebnis" only
 * while a result is shown, and the filing station never gets a check mark, because opening
 * a link is not a filing.
 */
import { journey as germanJourney } from "@/lib/copy/de-journey";

export type JourneyCopy = typeof germanJourney;
import type { ClaimFacts, EvaluationResult, FieldError, FieldName } from "@/lib/rules/types";

export type StationState = "done" | "current" | "upcoming" | "skipped";

/**
 * active: the train stands at the current station.
 * waiting: paused with a note (trip still ongoing, edits not yet recalculated, queued).
 * transit: moving slowly toward the next station while the server works.
 * stopped: halted with a note (failed, rejected, cancelled).
 * complete: every station done.
 */
export type JourneyStatus = "active" | "waiting" | "transit" | "stopped" | "complete";

export interface JourneyStation {
  id: string;
  label: string;
  state: StationState;
}

export interface JourneyView {
  /** Accessible name of the line. */
  label: string;
  stations: JourneyStation[];
  /** Index of the station the train stands at. */
  position: number;
  status: JourneyStatus;
  /** Short visible note shown next to the line. */
  note?: string;
}

/* ------------------------------------------------------------------ */
/* Calculator                                                          */
/* ------------------------------------------------------------------ */

/** Which form sections are shown. Same shape as Visibility in the calculator's form model. */
export interface SectionVisibility {
  journey: boolean;
  context: boolean;
  sameTicket: boolean;
}

export interface CalculatorProgressInput {
  /** Facts derived from the live form values. */
  facts: ClaimFacts;
  /** Which sections the form currently shows. */
  visible: SectionVisibility;
  /** Field errors from the last submit. */
  errors: readonly FieldError[];
  /** Result on screen (including results routed early from ticket type or trip outcome). */
  result: EvaluationResult | null;
  /** The shown result no longer matches the edited form. */
  stale: boolean;
  /** An official link in the result was opened. */
  handoffOpened: boolean;
}

const CASE = 0;
const JOURNEY = 1;
const CONTEXT = 2;
const RESULT = 3;
const FILE = 4;

const SECTION_OF_FIELD: Record<FieldName, number> = {
  ticketType: CASE,
  outcome: CASE,
  fare: JOURNEY,
  journeyDate: JOURNEY,
  arrivalDelayMinutes: JOURNEY,
  ticketValid: CONTEXT,
  alreadyFiled: CONTEXT,
  disclosedBeforePurchase: CONTEXT,
  fareReimbursement: CONTEXT,
  sameTicket: CONTEXT,
};

function answered(value: string | number | undefined): boolean {
  if (value === undefined) return false;
  return typeof value === "number" || value.trim() !== "";
}

function sectionComplete(section: number, facts: ClaimFacts, visible: SectionVisibility): boolean {
  switch (section) {
    case CASE:
      return answered(facts.ticketType) && answered(facts.outcome);
    case JOURNEY:
      return answered(facts.fare) && answered(facts.journeyDate) && answered(facts.arrivalDelayMinutes);
    case CONTEXT: {
      if (!answered(facts.ticketValid) || !answered(facts.alreadyFiled)) return false;
      if (!visible.context) return true;
      if (!answered(facts.disclosedBeforePurchase) || !answered(facts.fareReimbursement)) return false;
      return !visible.sameTicket || answered(facts.sameTicket);
    }
    default:
      return false;
  }
}

/** What the last station means for a result, or null when no further step applies. */
function finalStationLabel(result: EvaluationResult, copy: JourneyCopy): string | null {
  switch (result.kind) {
    case "eligible_estimate":
      return copy.calculator.file;
    case "official_review":
    case "outside_pilot":
      return copy.calculator.officialRoute;
    // Already filed: filing again would be wrong. No compensation: nothing to file.
    case "follow_up":
    case "no_standard_compensation":
    case "needs_information":
      return null;
  }
}

function stations(states: StationState[], finalLabel: string, copy: JourneyCopy): JourneyStation[] {
  const ids = ["case", "journey", "context", "result", "file"] as const;
  const labels = [
    copy.calculator.case,
    copy.calculator.journey,
    copy.calculator.context,
    copy.calculator.result,
    finalLabel,
  ];
  return ids.map((id, i) => ({ id, label: labels[i] ?? "", state: states[i] ?? "upcoming" }));
}

/** Stations before `position` are done, the one at `position` is current, the rest upcoming. */
function linear(position: number): StationState[] {
  return [0, 1, 2, 3, 4].map((i) => (i < position ? "done" : i === position ? "current" : "upcoming"));
}

export function deriveJourney(input: CalculatorProgressInput, copy: JourneyCopy = germanJourney): JourneyView {
  const { facts, visible, errors, result, stale, handoffOpened } = input;
  const base = { label: copy.calculatorLabel };

  // Field errors from a submit: stop at the earliest section that needs attention.
  const fieldErrors =
    errors.length > 0
      ? errors
      : result?.kind === "needs_information" && result.reason === "invalid_or_missing"
        ? result.errors
        : [];
  if (fieldErrors.length > 0) {
    const position = Math.min(...fieldErrors.map((e) => SECTION_OF_FIELD[e.field]));
    return { ...base, stations: stations(linear(position), copy.calculator.file, copy), position, status: "active" };
  }

  if (result && result.kind === "needs_information") {
    // Trip still ongoing, or the ticket type is unclear: the passenger stays on the first section.
    const waiting = result.reason === "journey_ongoing";
    return {
      ...base,
      stations: stations(linear(CASE), copy.calculator.file, copy),
      position: CASE,
      status: waiting ? "waiting" : "active",
      ...(waiting ? { note: copy.notes.ongoing } : {}),
    };
  }

  if (result) {
    // Sections the form never showed (early routing) were skipped, not completed.
    const middle: StationState = visible.journey ? "done" : "skipped";
    const finalLabel = finalStationLabel(result, copy);
    const opened = finalLabel !== null && handoffOpened && !stale;
    const states: StationState[] = [
      "done",
      middle,
      middle,
      opened ? "done" : "current",
      finalLabel === null ? "skipped" : opened ? "current" : "upcoming",
    ];
    return {
      ...base,
      stations: stations(states, finalLabel ?? copy.calculator.file, copy),
      position: opened ? FILE : RESULT,
      status: stale ? "waiting" : "active",
      ...(stale ? { note: copy.notes.stale } : {}),
    };
  }

  // Filling in: the first section with an unanswered question. All answered: ready to calculate.
  const sections = visible.journey ? [CASE, JOURNEY, CONTEXT] : [CASE];
  const firstOpen = sections.find((s) => !sectionComplete(s, facts, visible));
  const position = firstOpen ?? (visible.journey ? CONTEXT : CASE);
  return { ...base, stations: stations(linear(position), copy.calculator.file, copy), position, status: "active" };
}

/* ------------------------------------------------------------------ */
/* Submission pipeline                                                 */
/* ------------------------------------------------------------------ */

/** Claim states from trainrefund_reference.md, section 3. */
export type PipelineState =
  | "reviewed"
  | "queued"
  | "sending"
  | "submitted"
  | "approved"
  | "paid"
  | "needs_reconciliation"
  | "failed"
  | "rejected"
  | "cancelled";

const PIPELINE_IDS = ["reviewed", "transmitting", "submitted", "decided", "paid"] as const;

function pipelineStations(copy: JourneyCopy, position: number, after: "upcoming" | "skipped" = "upcoming", allDone = false) {
  return PIPELINE_IDS.map(
    (id, i): JourneyStation => ({
      id,
      label: copy.pipeline[id],
      state: allDone || i < position ? "done" : i === position ? "current" : after,
    }),
  );
}

/**
 * Review screen before a binding submission: the passenger is at the first station.
 * While the submit request runs, the train creeps toward "In Übermittlung" as the loading state.
 */
export function reviewView(submitting: boolean, copy: JourneyCopy = germanJourney): JourneyView {
  return {
    label: copy.pipelineLabel,
    stations: pipelineStations(copy, 0),
    position: 0,
    status: submitting ? "transit" : "active",
    ...(submitting ? { note: copy.notes.submitting } : {}),
  };
}

export function pipelineView(state: PipelineState, copy: JourneyCopy = germanJourney): JourneyView {
  const label = copy.pipelineLabel;
  switch (state) {
    case "reviewed":
      return { label, stations: pipelineStations(copy, 0), position: 0, status: "active" };
    case "queued":
      return { label, stations: pipelineStations(copy, 1), position: 1, status: "waiting", note: copy.notes.queued };
    case "sending":
      return { label, stations: pipelineStations(copy, 1), position: 1, status: "transit", note: copy.notes.sending };
    case "needs_reconciliation":
      return { label, stations: pipelineStations(copy, 1), position: 1, status: "waiting", note: copy.notes.reconciling };
    case "failed":
      return { label, stations: pipelineStations(copy, 1), position: 1, status: "stopped", note: copy.notes.failed };
    case "cancelled":
      return {
        label,
        stations: pipelineStations(copy, 1, "skipped"),
        position: 1,
        status: "stopped",
        note: copy.notes.cancelled,
      };
    case "submitted":
      return { label, stations: pipelineStations(copy, 2), position: 2, status: "active" };
    case "approved":
      return { label, stations: pipelineStations(copy, 3), position: 3, status: "active" };
    case "rejected":
      return {
        label,
        stations: pipelineStations(copy, 3, "skipped"),
        position: 3,
        status: "stopped",
        note: copy.notes.rejected,
      };
    case "paid":
      return { label, stations: pipelineStations(copy, 4, "upcoming", true), position: 4, status: "complete" };
  }
}
