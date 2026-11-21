/**
 * The instant result for a ticket photo. A ticket shows price, route and date, but not how
 * late the train arrived, so the result is shown per delay band at once and the passenger
 * picks theirs with one tap. The amounts come from the same rules engine as the form.
 *
 * The instant path assumes the standard case and asks the passenger to confirm it: valid
 * ticket, arrived at the destination, not claimed yet, delay not announced before purchase,
 * fare not refunded. Anything else goes through the full form.
 */
import { evaluate } from "@/lib/rules/evaluate";
import type { ClaimFacts, EvaluationResult, TicketType } from "@/lib/rules/types";

export const DELAY_BANDS = ["under60", "60to119", "120plus"] as const;
export type DelayBand = (typeof DELAY_BANDS)[number];

/** The smallest delay in each band: the amount a band shows is the amount DB pays for it. */
export const BAND_MINUTES: Record<DelayBand, number> = { under60: 0, "60to119": 60, "120plus": 120 };

export function bandOf(minutes: number): DelayBand {
  return minutes >= 120 ? "120plus" : minutes >= 60 ? "60to119" : "under60";
}

export interface QuickInput {
  ticketType: TicketType;
  fare: string;
  journeyDate: string;
}

/** Facts of the standard case the passenger confirms, for one delay in minutes. */
export function standardFacts(input: QuickInput, delayMinutes: number): ClaimFacts {
  return {
    ticketType: input.ticketType,
    outcome: "arrived",
    disruption: "none",
    fare: input.fare,
    journeyDate: input.journeyDate,
    arrivalDelayMinutes: delayMinutes,
    ticketValid: "yes",
    alreadyFiled: "no",
    disclosedBeforePurchase: "no",
    fareReimbursement: "none",
  };
}

export function quickResults(input: QuickInput, today: string): Record<DelayBand, EvaluationResult> {
  return {
    under60: evaluate(standardFacts(input, BAND_MINUTES.under60), { today }),
    "60to119": evaluate(standardFacts(input, BAND_MINUTES["60to119"]), { today }),
    "120plus": evaluate(standardFacts(input, BAND_MINUTES["120plus"]), { today }),
  };
}
