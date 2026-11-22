/**
 * The simple step-by-step check: what the passenger has told us so far (the draft) and the
 * decisions between screens. Pure: no React, no network. The amounts come from the rules engine.
 */
import { evaluate } from "@/lib/rules/evaluate";
import type { ClaimFacts, EvaluationResult, FieldErrorCode, TicketType } from "@/lib/rules/types";
import { EMPTY_JOURNEY, type JourneyDetails } from "@/lib/ticket/journey";
import { BAND_MINUTES, DELAY_BANDS, type DelayBand, standardFacts } from "@/lib/ticket/quick";

export type Screen =
  | "choose"
  | "reading"
  | "photoFailed"
  | "check"
  | "ticket"
  | "details"
  | "delay"
  | "exclusions"
  | "result"
  | "outcome"
  | "sent";

export interface Delay {
  minutes: number;
  /** True when the minutes are known (from the picture or the archive), false for a band. */
  exact: boolean;
}

export interface Draft {
  ticketType: TicketType | "";
  /** As typed, e.g. "80,00". */
  fare: string;
  /** YYYY-MM-DD or "". */
  journeyDate: string;
  delay: Delay | null;
  journey: JourneyDetails;
  travelClass: 1 | 2 | null;
}

export const EMPTY_DRAFT: Draft = {
  ticketType: "",
  fare: "",
  journeyDate: "",
  delay: null,
  journey: EMPTY_JOURNEY,
  travelClass: null,
};

/** The four cases in which DB usually pays nothing. Ticked = it applies. */
export interface Exclusions {
  disclosed: boolean;
  refunded: boolean;
  filed: boolean;
  invalid: boolean;
}

export const NO_EXCLUSIONS: Exclusions = { disclosed: false, refunded: false, filed: false, invalid: false };

export const EXCLUSION_KEYS = ["disclosed", "refunded", "filed", "invalid"] as const satisfies readonly (keyof Exclusions)[];

export function delayFromBand(band: DelayBand): Delay {
  return { minutes: BAND_MINUTES[band], exact: false };
}

function facts(draft: Draft, minutes: number, ex: Exclusions): ClaimFacts {
  return {
    ...standardFacts(
      { ticketType: draft.ticketType === "" ? "unsure" : draft.ticketType, fare: draft.fare, journeyDate: draft.journeyDate },
      minutes,
    ),
    disclosedBeforePurchase: ex.disclosed ? "yes" : "no",
    fareReimbursement: ex.refunded ? "full" : "none",
    alreadyFiled: ex.filed ? "yes" : "no",
    ticketValid: ex.invalid ? "no" : "yes",
  };
}

/** Result for the draft as it stands. Without a delay it assumes the lowest paying band. */
export function evaluateDraft(draft: Draft, exclusions: Exclusions, today: string): EvaluationResult {
  return evaluate(facts(draft, draft.delay?.minutes ?? BAND_MINUTES["60to119"], exclusions), { today });
}

/**
 * The share of the fare (in percent) DB pays per delay band; null where it pays nothing.
 * Shown before the amount, so it is worked out on a sample fare: the share does not depend on it.
 */
export function bandRates(draft: Draft, today: string): Record<DelayBand, number | null> {
  const ticketType = draft.ticketType === "return" ? "return" : "db_single";
  const entries = DELAY_BANDS.map((band) => {
    const r = evaluate(standardFacts({ ticketType, fare: "100,00", journeyDate: today }, BAND_MINUTES[band]), { today });
    return [band, r.kind === "eligible_estimate" ? r.ratePercent : null] as const;
  });
  return Object.fromEntries(entries) as Record<DelayBand, number | null>;
}

export type DetailErrors = Partial<Record<"fare" | "journeyDate", FieldErrorCode>>;

/** Checks fare and travel date the way the rules engine does. Empty object: both fine. */
export function detailErrors(fare: string, journeyDate: string, today: string): DetailErrors {
  const r = evaluate(
    standardFacts({ ticketType: "db_single", fare, journeyDate }, BAND_MINUTES["60to119"]),
    { today },
  );
  if (r.kind !== "needs_information") return {};
  const out: DetailErrors = {};
  for (const e of r.errors) {
    if ((e.field === "fare" || e.field === "journeyDate") && !out[e.field]) out[e.field] = e.code;
  }
  return out;
}

const COVERED: TicketType[] = ["db_single", "return"];

/** After the passenger confirms what the photo showed: ask for what is missing, else go on. */
export function nextAfterCheck(draft: Draft, today: string): Screen {
  if (draft.ticketType === "") return "ticket";
  if (!COVERED.includes(draft.ticketType)) return "outcome";
  if (Object.keys(detailErrors(draft.fare, draft.journeyDate, today)).length > 0) return "details";
  return "delay";
}

/** The step (1 to 3) a screen belongs to; null where no progress bar is shown. */
export function progressOf(screen: Screen): 1 | 2 | 3 | null {
  switch (screen) {
    case "reading":
    case "photoFailed":
    case "check":
    case "ticket":
    case "details":
      return 1;
    case "delay":
    case "exclusions":
    case "outcome":
      return 2;
    case "result":
      return 3;
    default:
      return null;
  }
}
