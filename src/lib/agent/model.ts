/**
 * What we ask of the language model: read a ticket into fields.
 * Eligibility and amounts are decided by the fixed rules engine, never by the model.
 */
import { z } from "zod";

export const ticketExtractionSchema = z.object({
  isTrainTicket: z.boolean().describe("True if the document is a railway ticket or booking confirmation."),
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
    .enum(["single", "return", "deutschlandticket", "pass", "group", "international", "regional", "other", "unknown"])
    .describe(
      "single = one-way long-distance ticket (ICE, IC, EC) for one person; return = outward and return journey on one ticket; pass = season ticket (Zeitkarte) or BahnCard 100; regional = only regional trains (RE, RB, S-Bahn).",
    ),
  travelClass: z.number().int().nullable().describe("1 or 2 for first or second class, or null."),
  travellers: z.number().int().nullable().describe("Number of travellers on the ticket, or null."),
  soldByDb: z.boolean().nullable().describe("True if sold by Deutsche Bahn (bahn.de, DB Navigator, DB Reisezentrum)."),
  arrivalDelayMinutes: z
    .number()
    .int()
    .nullable()
    .describe(
      "Only if the image itself shows how late the train arrived at the final destination (e.g. a DB Navigator screenshot with '+75'): that delay in minutes. Otherwise null. Never estimate.",
    ),
  confidence: z.enum(["high", "medium", "low"]).describe("How legible and unambiguous the document was."),
  notes: z.string().describe("One short sentence about anything unusual; empty string if nothing."),
});
export type TicketExtraction = z.infer<typeof ticketExtractionSchema>;

export type DocumentMediaType = "application/pdf" | "image/jpeg" | "image/png" | "image/webp";

export interface AgentModel {
  readonly name: string;
  extractTicket(file: { bytes: Uint8Array; mediaType: DocumentMediaType }): Promise<TicketExtraction>;
}
