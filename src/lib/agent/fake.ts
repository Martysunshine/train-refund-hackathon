import type { AgentModel, ReplyClassification, TicketExtraction } from "./model";

/** Deterministic stand-in for tests and demos without an Anthropic key. */
export function createFakeAgent(overrides: {
  ticket?: Partial<TicketExtraction>;
  reply?: Partial<ReplyClassification>;
} = {}): AgentModel & { calls: { ticket: number; reply: number } } {
  const calls = { ticket: 0, reply: 0 };
  return {
    name: "fake",
    calls,
    async extractTicket() {
      calls.ticket += 1;
      return {
        isTrainTicket: true,
        passengerName: "Erika Mustermann",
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
        travellers: 1,
        soldByDb: true,
        confidence: "high",
        notes: "",
        ...overrides.ticket,
      };
    },
    async classifyReply() {
      calls.reply += 1;
      return {
        kind: "approved",
        amount: "20,00",
        dbReference: "FGR-2026-0001",
        summary: "DB gewährt eine Entschädigung von 20,00 €.",
        confidence: "high",
        ...overrides.reply,
      };
    },
  };
}
