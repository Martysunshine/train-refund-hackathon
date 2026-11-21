import { z } from "zod";
import { evaluate } from "@/lib/rules/evaluate";
import type { EligibleEstimate, EvaluationResult } from "@/lib/rules/types";
import { MOCK_SCENARIOS } from "./providers/mock";

/**
 * Synthetic data for the hackathon demo of authorized submission. No real person,
 * booking or journey is ever used; every value comes from these fixed lists.
 */
export const DEMO_PERSONAS = [
  { id: "erika", name: "Erika Mustermann (Demo)", email: "erika.demo@example.invalid" },
  { id: "max", name: "Max Mustermann (Demo)", email: "max.demo@example.invalid" },
  { id: "lena", name: "Lena Beispiel (Demo)", email: "lena.demo@example.invalid" },
] as const;

export const DEMO_STATIONS = [
  "Berlin Hbf",
  "Hamburg Hbf",
  "München Hbf",
  "Köln Hbf",
  "Frankfurt (Main) Hbf",
  "Stuttgart Hbf",
  "Leipzig Hbf",
  "Hannover Hbf",
] as const;

export const AUTHORITY_TEXT_VERSION = "demo-authority-v1";

export const authorityText = (product: string) =>
  `Ich beauftrage ${product}, genau diesen Antrag in meinem Namen an den angezeigten Empfänger zu übermitteln. Ich kann den Auftrag widerrufen, solange der Antrag noch nicht gesendet wurde. Die Entschädigung zahlt der Empfänger direkt an mich aus.`;

const personaIds = DEMO_PERSONAS.map((p) => p.id) as [string, ...string[]];
const stations = DEMO_STATIONS as unknown as [string, ...string[]];

export const demoClaimSchema = z
  .object({
    submissionKey: z.uuid(),
    personaId: z.enum(personaIds),
    journey: z.object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      train: z.string().regex(/^(ICE|IC|EC) \d{1,4}$/),
      origin: z.enum(stations),
      destination: z.enum(stations),
      fare: z.string().max(12),
      delayMinutes: z.number().int().min(0).max(10_080),
    }),
    scenario: z.enum(MOCK_SCENARIOS),
    authority: z.object({ accepted: z.literal(true), textVersion: z.literal(AUTHORITY_TEXT_VERSION) }),
  })
  .strict()
  .refine((v) => v.journey.origin !== v.journey.destination, { path: ["journey", "destination"] });

export type DemoClaimInput = z.infer<typeof demoClaimSchema>;

/** Re-run the public rules on the reviewed journey. Only eligible estimates may be submitted. */
export function evaluateDemoJourney(input: DemoClaimInput, today: string): EvaluationResult {
  return evaluate(
    {
      ticketType: "db_single",
      outcome: "arrived",
      disruption: "none",
      fare: input.journey.fare,
      journeyDate: input.journey.date,
      arrivalDelayMinutes: input.journey.delayMinutes,
      ticketValid: "yes",
      alreadyFiled: "no",
      disclosedBeforePurchase: "no",
      fareReimbursement: "none",
    },
    { today },
  );
}

export const PAYLOAD_VERSION = 1;

/** The exact payload the passenger reviews and authorizes. Stored and sent unchanged. */
export function buildDemoPayload(input: DemoClaimInput, estimate: EligibleEstimate) {
  const persona = DEMO_PERSONAS.find((p) => p.id === input.personaId)!;
  return {
    payloadVersion: PAYLOAD_VERSION,
    synthetic: true,
    claimType: "art19_delay_compensation",
    passenger: { name: persona.name, email: persona.email },
    journey: {
      date: input.journey.date,
      train: input.journey.train,
      origin: input.journey.origin,
      destination: input.journey.destination,
      arrivalDelayMinutes: estimate.delayMinutes,
    },
    fareCents: estimate.fareCents,
    estimate: { ratePercent: estimate.ratePercent, estimatedCents: estimate.estimatedCents },
    rulesVersion: estimate.rulesVersion,
    payout: "direct_to_passenger",
    scenario: input.scenario,
  };
}

export type DemoPayload = ReturnType<typeof buildDemoPayload>;

/** Claim-level uniqueness: passenger + journey + claim type. Other passengers and journeys stay possible. */
export function fingerprintSource(input: DemoClaimInput): string {
  const j = input.journey;
  return ["v1", input.personaId, j.date, j.train.replace(/\s+/g, ""), j.origin, j.destination, "art19"].join("|");
}
