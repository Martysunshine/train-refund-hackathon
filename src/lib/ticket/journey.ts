/**
 * Journey details that go into the claim email and the EU form: stations, train, booking
 * number, times. Optional for the calculation; the more are known, the less the passenger
 * has to add in the form. Every value is cleaned to a short, plain string, so nothing but
 * journey data can end up in an email we send.
 */
import { normaliseTime } from "@/lib/eu-form/time";

export interface JourneyDetails {
  origin: string;
  destination: string;
  /** One or more trains in travel order, e.g. "ICE 597 / IC 2023". */
  train: string;
  bookingNumber: string;
  /** HH:MM or "". */
  scheduledDeparture: string;
  scheduledArrival: string;
  actualArrival: string;
}

export const EMPTY_JOURNEY: JourneyDetails = {
  origin: "",
  destination: "",
  train: "",
  bookingNumber: "",
  scheduledDeparture: "",
  scheduledArrival: "",
  actualArrival: "",
};

export const JOURNEY_MAX = { station: 60, train: 40, bookingNumber: 30 } as const;

const squash = (value: string) => value.replace(/\s+/g, " ").trim();

/** Letters (any script), digits and the punctuation station names use: "Frankfurt (Main) Hbf", "St. Ingbert". */
export function cleanStation(value: string | null | undefined): string {
  return squash((value ?? "").replace(/[^\p{L}\p{N} .,'()/&-]/gu, " ")).slice(0, JOURNEY_MAX.station).trim();
}

/** "ICE 597", "IC 2023 / RE 5". */
export function cleanTrain(value: string | null | undefined): string {
  return squash((value ?? "").replace(/[^A-Za-z0-9 /,]/g, " ")).slice(0, JOURNEY_MAX.train).trim();
}

/** Order numbers are digits and letters, sometimes with dashes. */
export function cleanBookingNumber(value: string | null | undefined): string {
  return (value ?? "").replace(/[^A-Za-z0-9-]/g, "").slice(0, JOURNEY_MAX.bookingNumber);
}

export function cleanTime(value: string | null | undefined): string {
  return value ? (normaliseTime(value) ?? "") : "";
}

export function cleanJourney(input: Partial<Record<keyof JourneyDetails, string | null | undefined>>): JourneyDetails {
  return {
    origin: cleanStation(input.origin),
    destination: cleanStation(input.destination),
    train: cleanTrain(input.train),
    bookingNumber: cleanBookingNumber(input.bookingNumber),
    scheduledDeparture: cleanTime(input.scheduledDeparture),
    scheduledArrival: cleanTime(input.scheduledArrival),
    actualArrival: cleanTime(input.actualArrival),
  };
}
