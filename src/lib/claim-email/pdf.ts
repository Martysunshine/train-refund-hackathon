/**
 * Server-side: the official EU form with the journey filled in, as an email attachment.
 * Uses the embedded copy of the pinned template, so no file system or network is needed
 * (works the same in Node and on Cloudflare Workers).
 */
import { base64Decode } from "@/lib/encoding/base64";
import { prefillEuForm } from "@/lib/eu-form/prefill";
import { TEMPLATE_BASE64 } from "@/lib/eu-form/template-data";
import type { Disruption, EligibleEstimate } from "@/lib/rules/types";
import type { JourneyDetails } from "@/lib/ticket/journey";

let template: Uint8Array | null = null;

export async function buildClaimPdf(input: {
  result: EligibleEstimate;
  journeyDate: string;
  disruption: Disruption;
  journey: JourneyDetails;
}): Promise<Uint8Array> {
  template ??= base64Decode(TEMPLATE_BASE64);
  const { result, journey } = input;
  return prefillEuForm(template, {
    journeyDate: input.journeyDate,
    fareCents: result.fareCents,
    ratePercent: result.ratePercent,
    disruption: input.disruption,
    origin: journey.origin,
    destination: journey.destination,
    train: journey.train,
    bookingNumber: journey.bookingNumber,
    scheduledDeparture: journey.scheduledDeparture,
    scheduledArrival: journey.scheduledArrival,
    actualArrival: journey.actualArrival,
  });
}
