/**
 * What the agent asks of the language model: read documents and emails into fields.
 * Eligibility, amounts, state changes and money are decided by fixed rules, never by the model.
 */
import { z } from "zod";

export const ticketExtractionSchema = z.object({
  isTrainTicket: z.boolean().describe("True if the document is a railway ticket or booking confirmation."),
  passengerName: z.string().nullable().describe("Traveller's full name as printed, or null."),
  bookingNumber: z.string().nullable().describe("Auftragsnummer / order number / booking reference, or null."),
  journeyDate: z.string().nullable().describe("Travel date as YYYY-MM-DD (first leg), or null."),
  origin: z.string().nullable().describe("Departure station as printed."),
  destination: z.string().nullable().describe("Final destination station of the ticket as printed."),
  trains: z.array(z.string()).describe('Train numbers in travel order, e.g. ["ICE 597", "IC 2023"]. Empty if none printed.'),
  scheduledDeparture: z.string().nullable().describe("Scheduled departure time HH:MM, or null."),
  scheduledArrival: z.string().nullable().describe("Scheduled arrival time at the final destination HH:MM, or null."),
  fareAmount: z
    .string()
    .nullable()
    .describe('Total price actually paid for this traveller, digits with a decimal comma or point, e.g. "79,90". Null if not shown.'),
  currency: z.string().nullable().describe('ISO currency code, e.g. "EUR".'),
  ticketKind: z
    .enum(["single", "return", "pass", "group", "international", "regional", "other", "unknown"])
    .describe("single = one-way long-distance ticket for one person."),
  travellers: z.number().int().nullable().describe("Number of travellers on the ticket, or null."),
  soldByDb: z.boolean().nullable().describe("True if sold by Deutsche Bahn (bahn.de, DB Navigator, DB Reisezentrum)."),
  confidence: z.enum(["high", "medium", "low"]).describe("How legible and unambiguous the document was."),
  notes: z.string().describe("One short sentence about anything unusual; empty string if nothing."),
});
export type TicketExtraction = z.infer<typeof ticketExtractionSchema>;

export const replyClassificationSchema = z.object({
  kind: z
    .enum(["acknowledgement", "approved", "rejected", "info_requested", "other"])
    .describe(
      "acknowledgement = receipt confirmation only; approved = compensation granted; rejected = claim refused; info_requested = DB needs documents or details; other = anything else.",
    ),
  amount: z
    .string()
    .nullable()
    .describe('Compensation amount granted, digits with decimal comma or point, e.g. "16,00". Null unless approved.'),
  dbReference: z.string().nullable().describe("DB's case or reference number if stated."),
  summary: z.string().describe("One or two neutral sentences describing what DB says, in the email's language."),
  confidence: z.enum(["high", "medium", "low"]),
});
export type ReplyClassification = z.infer<typeof replyClassificationSchema>;

export type DocumentMediaType = "application/pdf" | "image/jpeg" | "image/png" | "image/webp";

export interface AgentModel {
  readonly name: string;
  extractTicket(file: { bytes: Uint8Array; mediaType: DocumentMediaType }): Promise<TicketExtraction>;
  classifyReply(email: { subject: string; text: string }): Promise<ReplyClassification>;
}
