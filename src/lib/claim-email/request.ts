/**
 * The request the website sends to POST /api/claim-email, validated on the server.
 * The server re-runs the rules engine on these facts; it never accepts an amount.
 */
import { z } from "zod";
import { evaluate } from "@/lib/rules/evaluate";
import type { ClaimFacts, EvaluationResult } from "@/lib/rules/types";
import { cleanJourney, type JourneyDetails } from "@/lib/ticket/journey";

const text = (max: number) => z.string().max(max).optional();

export const claimEmailRequestSchema = z
  .object({
    email: z.email().max(254),
    locale: z.enum(["de", "en"]),
    ticketType: z.enum(["db_single", "return"]),
    disruption: z.enum(["none", "missed_connection", "cancelled_rerouted"]),
    fare: z.string().min(1).max(20),
    journeyDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    delay: z.object({ minutes: z.number().int().min(0).max(10_080), exact: z.boolean() }).strict(),
    journey: z
      .object({
        origin: text(120),
        destination: text(120),
        train: text(80),
        bookingNumber: text(60),
        scheduledDeparture: text(10),
        scheduledArrival: text(10),
        actualArrival: text(10),
      })
      .strict(),
    /** Honeypot: a hidden field people never fill in. */
    website: z.string().max(200).optional(),
  })
  .strict();

export type ClaimEmailRequest = z.infer<typeof claimEmailRequestSchema>;

/**
 * Facts for the rules engine. The email is only offered for the standard case the passenger
 * has confirmed (by hand or with the photo path's confirmation): valid ticket, not claimed yet,
 * delay not announced before purchase, fare not refunded, all trains on one ticket.
 */
export function factsFromRequest(r: ClaimEmailRequest): ClaimFacts {
  return {
    ticketType: r.ticketType,
    outcome: "arrived",
    disruption: r.disruption,
    fare: r.fare,
    journeyDate: r.journeyDate,
    arrivalDelayMinutes: r.delay.minutes,
    ticketValid: "yes",
    alreadyFiled: "no",
    disclosedBeforePurchase: "no",
    fareReimbursement: "none",
    ...(r.disruption === "missed_connection" ? { sameTicket: "yes" as const } : {}),
  };
}

export function evaluateRequest(r: ClaimEmailRequest, today: string): { result: EvaluationResult; journey: JourneyDetails } {
  return { result: evaluate(factsFromRequest(r), { today }), journey: cleanJourney(r.journey) };
}
