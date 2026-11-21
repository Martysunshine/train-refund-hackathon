import type { AgentModel, TicketExtraction } from "./model";

/** A ticket as the model would read it: single DB ticket, nothing unusual. */
export const SAMPLE_EXTRACTION: TicketExtraction = {
  isTrainTicket: true,
  bookingNumber: "123456789012",
  journeyDate: "2026-11-14",
  origin: "Köln Hbf",
  destination: "Berlin Hbf",
  trains: ["ICE 597"],
  scheduledDeparture: "08:05",
  scheduledArrival: "12:45",
  fareAmount: "80,00",
  currency: "EUR",
  ticketKind: "single",
  travelClass: 2,
  travellers: 1,
  soldByDb: true,
  arrivalDelayMinutes: null,
  confidence: "high",
  notes: "",
};

/** Deterministic stand-in for tests and local runs without an Anthropic key. */
export function createFakeAgent(
  overrides: Partial<TicketExtraction> = {},
): AgentModel & { calls: { ticket: number } } {
  const calls = { ticket: 0 };
  return {
    name: "fake",
    calls,
    async extractTicket() {
      calls.ticket += 1;
      return { ...SAMPLE_EXTRACTION, ...overrides };
    },
  };
}
