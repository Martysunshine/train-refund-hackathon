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
 * waiting: paused with a note (trip still ongoing, edits not yet recalculated).
 * transit: moving slowly toward the next station while the server works (reading a ticket).
 * stopped: halted with a note.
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
/* Multi-step flows                                                     */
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
  /** Station reached after the last step, e.g. the claim email in the inbox. */
  goal?: { id: string; label: string };
  /** A request for the current step is running: the train creeps toward the next station. */
  submitting?: boolean;
  /** Short visible note, e.g. "Fahrkarte wird gelesen". */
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
