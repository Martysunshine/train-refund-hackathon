/**
 * Pure view models for the journey line. No React, no DOM: unit-tested in derive.test.ts.
 *
 * The line reports what is on screen and never predicts. Inside a form section the train
 * advances with every answer, but it reaches the next station only when the section is
 * complete, reaches "Ergebnis" only while a result is shown, and the filing station never
 * gets a check mark, because opening a link is not a filing.
 */
import { journey as germanJourney } from "@/lib/copy/de-journey";
import type { ClaimFacts, EvaluationResult, FieldError, FieldName } from "@/lib/rules/types";

export type JourneyCopy = typeof germanJourney;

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
  /** Index of the current station (aria-current, step counter). */
  position: number;
  /**
   * Where the train stands, measured in stations: `position` plus how far the passenger has
   * come toward the next station (0 up to, never including, 1). Defaults to `position`.
   */
  progress?: number;
  status: JourneyStatus;
  /** Short visible note shown next to the line. */
  note?: string;
}

/** Train position in stations, clamped to the line. */
export function trainProgress(view: JourneyView): number {
  const last = Math.max(view.stations.length - 1, 0);
  const value = view.progress ?? view.position;
  return Math.min(Math.max(value, 0), last);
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

/**
 * Required questions of a section as the form currently shows them, answered or not.
 * The optional "extraordinary circumstances" question never holds the train back.
 */
function sectionAnswers(section: number, facts: ClaimFacts, visible: SectionVisibility): boolean[] {
  switch (section) {
    case CASE:
      return [answered(facts.ticketType), answered(facts.outcome)];
    case JOURNEY:
      return [answered(facts.fare), answered(facts.journeyDate), answered(facts.arrivalDelayMinutes)];
    case CONTEXT:
      return [
        answered(facts.ticketValid),
        answered(facts.alreadyFiled),
        ...(visible.context ? [answered(facts.disclosedBeforePurchase), answered(facts.fareReimbursement)] : []),
        ...(visible.sameTicket ? [answered(facts.sameTicket)] : []),
      ];
    default:
      return [];
  }
}

/**
 * Share of the way toward the next station: answered / (questions + 1). It never reaches 1,
 * so the train arrives at the next station only once the section is complete, and after the
 * last section it waits just short of "Ergebnis" until the passenger calculates.
 */
function sectionFraction(answers: boolean[]): number {
  const done = answers.filter(Boolean).length;
  return done / (answers.length + 1);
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
function linear(position: number, count = 5): StationState[] {
  return Array.from({ length: count }, (_, i) => (i < position ? "done" : i === position ? "current" : "upcoming"));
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
    return {
      ...base,
      stations: stations(linear(position), copy.calculator.file, copy),
      position,
      progress: position,
      status: "active",
    };
  }

  if (result && result.kind === "needs_information") {
    // Trip still ongoing, or the ticket type is unclear: the passenger stays on the first section.
    const waiting = result.reason === "journey_ongoing";
    return {
      ...base,
      stations: stations(linear(CASE), copy.calculator.file, copy),
      position: CASE,
      progress: CASE,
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
    const position = opened ? FILE : RESULT;
    return {
      ...base,
      stations: stations(states, finalLabel ?? copy.calculator.file, copy),
      position,
      progress: position,
      status: stale ? "waiting" : "active",
      ...(stale ? { note: copy.notes.stale } : {}),
    };
  }

  // Filling in: the first section with an unanswered question, plus how much of it is answered.
  const sections = visible.journey ? [CASE, JOURNEY, CONTEXT] : [CASE];
  const open = sections.find((s) => sectionAnswers(s, facts, visible).includes(false));
  // Everything answered: the train waits just before "Ergebnis" for the passenger to calculate.
  const position = open ?? (visible.journey ? CONTEXT : CASE);
  const progress = position + sectionFraction(sectionAnswers(position, facts, visible));
  return {
    ...base,
    stations: stations(linear(position), copy.calculator.file, copy),
    position,
    progress,
    status: "active",
  };
}

/* ------------------------------------------------------------------ */
/* Multi-step forms (claim intake)                                     */
/* ------------------------------------------------------------------ */

export interface FormStep {
  id: string;
  label: string;
  /** One entry per required question on this step, true once answered. Optional fields stay out. */
  answers: readonly boolean[];
}

export interface StepsInput {
  /** Accessible name of the line. */
  label: string;
  steps: readonly FormStep[];
  /** Index of the step on screen. */
  current: number;
  /**
   * Station reached after the last step is sent, e.g. "Beauftragt" for the claim intake, the
   * first station of the status page, so both lines read as one journey.
   */
  goal?: { id: string; label: string };
  /** The final submit request is running: the train creeps toward the goal. */
  submitting?: boolean;
  /** Short visible note, e.g. "Antrag wird übermittelt". */
  note?: string;
}

/**
 * Journey line for a wizard. Steps before `current` are done, the train advances within the
 * current step with every required answer (same rule as the calculator: answered / (n + 1)),
 * and it reaches the next station only when the passenger moves on to it.
 */
export function stepsView(input: StepsInput): JourneyView {
  const { steps, goal, submitting = false } = input;
  const all = goal ? [...steps, { ...goal, answers: [] as readonly boolean[] }] : [...steps];
  const lastStep = Math.max(steps.length - 1, 0);
  const current = Math.min(Math.max(input.current, 0), lastStep);
  const stations: JourneyStation[] = all.map((s, i) => ({
    id: s.id,
    label: s.label,
    state: i < current ? "done" : i === current ? "current" : "upcoming",
  }));
  // Without a goal there is no station after the last step to move toward.
  const hasNext = current < all.length - 1;
  const fraction = hasNext ? sectionFraction([...(steps[current]?.answers ?? [])]) : 0;
  return {
    label: input.label,
    stations,
    position: current,
    progress: current + fraction,
    status: submitting && hasNext ? "transit" : "active",
    ...(input.note ? { note: input.note } : {}),
  };
}

/* ------------------------------------------------------------------ */
/* Submission pipeline                                                 */
/* ------------------------------------------------------------------ */

/**
 * Claim states (trainrefund_reference.md, section 3, plus the agent flow):
 * received → queued → sending → submitted → approved → paid → paid_out, with
 * needs_review branching off received, submitted or approved.
 */
export type PipelineState =
  | "received"
  | "reviewed"
  | "queued"
  | "sending"
  | "submitted"
  | "approved"
  | "paid"
  | "paid_out"
  | "needs_review"
  | "needs_reconciliation"
  | "failed"
  | "rejected"
  | "cancelled";

const PIPELINE_IDS = ["authorised", "transmitting", "submitted", "decided", "paymentReceived", "paidOut"] as const;

/** Station index of each state on the line (needs_review uses the state it branched from). */
const PIPELINE_POSITION: Record<Exclude<PipelineState, "needs_review">, number> = {
  received: 0,
  reviewed: 0,
  queued: 1,
  sending: 1,
  needs_reconciliation: 1,
  failed: 1,
  cancelled: 1,
  submitted: 2,
  approved: 3,
  rejected: 3,
  paid: 4,
  paid_out: 5,
};

function pipelineStations(
  copy: JourneyCopy,
  position: number,
  after: "upcoming" | "skipped" = "upcoming",
  allDone = false,
) {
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

interface PipelineOptions {
  /** For needs_review: the state the claim was in before the manual review (default received). */
  reviewFrom?: Exclude<PipelineState, "needs_review">;
}

export function pipelineView(
  state: PipelineState,
  copy: JourneyCopy = germanJourney,
  options: PipelineOptions = {},
): JourneyView {
  const label = copy.pipelineLabel;
  const at = (position: number, status: JourneyStatus, note?: string, after?: "skipped"): JourneyView => ({
    label,
    stations: pipelineStations(copy, position, after),
    position,
    status,
    ...(note ? { note } : {}),
  });

  switch (state) {
    case "received":
    case "reviewed":
      return at(0, "active");
    case "queued":
      return at(1, "waiting", copy.notes.queued);
    case "sending":
      return at(1, "transit", copy.notes.sending);
    case "needs_reconciliation":
      return at(1, "waiting", copy.notes.reconciling);
    case "needs_review":
      // A person checks the claim: the train waits where it was, it never moves backwards.
      return at(PIPELINE_POSITION[options.reviewFrom ?? "received"], "waiting", copy.notes.reviewing);
    case "failed":
      return at(1, "stopped", copy.notes.failed);
    case "cancelled":
      return at(1, "stopped", copy.notes.cancelled, "skipped");
    case "submitted":
      return at(2, "active");
    case "approved":
      return at(3, "active");
    case "rejected":
      return at(3, "stopped", copy.notes.rejected, "skipped");
    case "paid":
      return at(4, "waiting", copy.notes.payingOut);
    case "paid_out":
      return {
        label,
        stations: pipelineStations(copy, 5, "upcoming", true),
        position: 5,
        status: "complete",
      };
  }
}
