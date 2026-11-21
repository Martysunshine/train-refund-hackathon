import { z } from "zod";

/** Version of the terms + authorisation text the passenger accepts with the single checkbox. */
export const TERMS_VERSION = "agb-vollmacht-v1";

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const optionalTime = z.union([z.literal(""), z.string().regex(HHMM)]).optional();
const text = (min: number, max: number) => z.string().trim().min(min).max(max);

/**
 * Intake request (multipart field "data"; the ticket file is field "ticket").
 * `facts` are the calculator answers; the server re-evaluates them with the rules engine.
 */
export const intakeSchema = z
  .object({
    submissionKey: z.uuid(),
    locale: z.enum(["de", "en"]),
    facts: z
      .object({
        disruption: z.enum(["none", "missed_connection", "cancelled_rerouted"]),
        fare: z.string().max(20),
        journeyDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        arrivalDelayMinutes: z.string().max(6),
        disclosedBeforePurchase: z.literal("no"),
        fareReimbursement: z.literal("none"),
        sameTicket: z.enum(["yes", "no", "unsure"]).optional(),
        extraordinaryCircumstances: z.enum(["yes", "no", "unsure"]).optional(),
      })
      .strict(),
    journey: z
      .object({
        origin: text(2, 80),
        destination: text(2, 80),
        trains: text(2, 60),
        bookingNumber: text(4, 40),
        scheduledDeparture: optionalTime,
        scheduledArrival: z.string().regex(HHMM),
        actualArrival: optionalTime,
        missedConnectionStation: z.string().trim().max(80).optional(),
      })
      .strict(),
    passenger: z
      .object({
        firstName: text(1, 60),
        lastName: text(1, 60),
        street: text(2, 80),
        houseNumber: text(1, 12),
        postalCode: text(3, 10),
        city: text(2, 60),
        country: text(2, 40),
        email: z.email().max(120),
        phone: z.string().trim().max(30).optional(),
        iban: text(15, 40),
        bic: z.string().trim().max(11).optional(),
        accountHolder: text(2, 70),
      })
      .strict(),
    consent: z
      .object({
        accepted: z.literal(true),
        termsVersion: z.literal(TERMS_VERSION),
        feeBps: z.number().int().min(0).max(5000),
      })
      .strict(),
  })
  .strict();

export type IntakeInput = z.infer<typeof intakeSchema>;

/** Sensitive data, stored only encrypted (claims.passenger_enc). */
export interface SealedPassengerData {
  passenger: IntakeInput["passenger"];
  journey: IntakeInput["journey"];
  consent: { acceptedAt: string; termsVersion: string; feeBps: number; locale: "de" | "en" };
  /** Private status link token, kept sealed so later emails can link to the status page. */
  statusToken: string;
}

/** Non-sensitive claim summary (claims.payload), shown on the status page. */
export interface AgentPayload {
  payloadVersion: 2;
  kind: "agent";
  synthetic: false;
  claimType: "art19_delay_compensation";
  reference: string;
  passenger: { name: string };
  journey: { date: string; train: string; origin: string; destination: string; arrivalDelayMinutes: number };
  disruption: "none" | "missed_connection" | "cancelled_rerouted";
  fareCents: number;
  estimate: { ratePercent: number; estimatedCents: number };
  fee: { bps: number; feeCents: number; payoutCents: number };
  rulesVersion: string;
  payout: "via_operator";
}

export const ACCEPTED_TICKET_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"] as const;
export type TicketMediaType = (typeof ACCEPTED_TICKET_TYPES)[number];
export const MAX_TICKET_BYTES = 5 * 1024 * 1024;

/** Identify the file by its first bytes; the browser-supplied type is not trusted. */
export function sniffTicketType(bytes: Uint8Array): TicketMediaType | null {
  const b = bytes;
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d) return "application/pdf";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if ([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((n, i) => b[i] === n)) return "image/png";
  if (
    String.fromCharCode(...b.subarray(0, 4)) === "RIFF" &&
    String.fromCharCode(...b.subarray(8, 12)) === "WEBP"
  )
    return "image/webp";
  return null;
}
