/**
 * Turn what the ticket reader found into calculator answers and journey details.
 * Pure: no React, no network. Anything doubtful is reported as an issue instead of guessed,
 * and the passenger confirms or corrects it.
 */
import type { TicketExtraction } from "@/lib/agent/model";
import { isValidIsoDate, MIN_JOURNEY_DATE } from "@/lib/rules/dates";
import { parseDelayMinutes, parseFareToCents } from "@/lib/rules/parse-fare";
import type { TicketType } from "@/lib/rules/types";
import { cleanJourney, type JourneyDetails } from "./journey";

export type ReadIssue =
  | "not_a_ticket"
  | "low_confidence"
  | "unknown_ticket_type"
  | "missing_fare"
  | "foreign_currency"
  | "missing_date"
  | "future_date";

export interface TicketReading {
  /** Calculator answers taken from the ticket. Empty string: not found. */
  ticketType: TicketType | "";
  fare: string;
  journeyDate: string;
  /** Only when the picture shows the arrival delay (e.g. a DB Navigator screenshot). */
  delay: string;
  journey: JourneyDetails;
  travelClass: 1 | 2 | null;
  issues: ReadIssue[];
}

const KIND: Record<TicketExtraction["ticketKind"], TicketType | ""> = {
  single: "db_single",
  return: "return",
  deutschlandticket: "deutschlandticket",
  pass: "season_pass",
  group: "group",
  international: "international",
  regional: "regional_only",
  other: "other_carrier",
  unknown: "",
};

function ticketTypeOf(x: TicketExtraction): TicketType | "" {
  // Several travellers on one booking: DB calculates per person, outside this calculator.
  if (x.travellers !== null && x.travellers > 1) return "group";
  const kind = KIND[x.ticketKind];
  // A long-distance ticket sold by someone else (e.g. FlixTrain) is not a DB claim.
  if (x.soldByDb === false && (kind === "db_single" || kind === "return")) return "other_carrier";
  return kind;
}

export function readingFromExtraction(x: TicketExtraction, today: string): TicketReading {
  const issues: ReadIssue[] = [];
  if (!x.isTrainTicket) issues.push("not_a_ticket");
  if (x.confidence === "low") issues.push("low_confidence");

  const ticketType = ticketTypeOf(x);
  if (ticketType === "") issues.push("unknown_ticket_type");

  let fare = "";
  const currency = x.currency?.trim().toUpperCase();
  if (currency && currency !== "EUR" && currency !== "€") {
    issues.push("foreign_currency");
  } else {
    const parsed = parseFareToCents(x.fareAmount);
    if (parsed.ok) fare = (parsed.cents / 100).toFixed(2).replace(".", ",");
    else issues.push("missing_fare");
  }

  let journeyDate = "";
  const date = x.journeyDate?.trim() ?? "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(date) && isValidIsoDate(date) && date >= MIN_JOURNEY_DATE) {
    journeyDate = date;
    if (date > today) issues.push("future_date");
  } else {
    issues.push("missing_date");
  }

  const delayParsed = x.arrivalDelayMinutes === null ? null : parseDelayMinutes(x.arrivalDelayMinutes);
  const delay = delayParsed?.ok ? String(delayParsed.minutes) : "";

  return {
    ticketType,
    fare,
    journeyDate,
    delay,
    journey: cleanJourney({
      origin: x.origin,
      destination: x.destination,
      train: x.trains.join(" / "),
      bookingNumber: x.bookingNumber,
      scheduledDeparture: x.scheduledDeparture,
      scheduledArrival: x.scheduledArrival,
    }),
    travelClass: x.travelClass === 1 || x.travelClass === 2 ? x.travelClass : null,
    issues,
  };
}

/** Issues that stop the instant result: the passenger has to check the form first. */
export function blocksQuickResult(issue: ReadIssue): boolean {
  return issue !== "low_confidence";
}
