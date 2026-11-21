/**
 * Accept a passenger's mandate: validate, re-run the rules, encrypt the personal data and
 * ticket, and store the claim in state "received" with a private status link. Everything
 * is written in one transaction; a repeated submission key returns the same claim.
 */
import type { Db } from "@/lib/pipeline/db";
import { canonicalJson, newStatusToken, sha256 } from "@/lib/pipeline/crypto";
import { STATUS_TOKEN_TTL_DAYS } from "@/lib/pipeline/claims";
import { pipelineLog } from "@/lib/pipeline/log";
import { splitFee } from "@/lib/money/fee";
import { checkIban, isBic } from "@/lib/money/iban";
import { berlinToday } from "@/lib/rules/dates";
import { evaluate } from "@/lib/rules/evaluate";
import { decryptJson, encryptJson } from "@/lib/security/crypto";
import type { ClaimsConfig } from "./config";
import { storeFile } from "./store";
import { type AgentPayload, type IntakeInput, type SealedPassengerData, type TicketMediaType } from "./types";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomCode(length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("");
}

export type IntakeFieldError = { field: string; code: string };

export type IntakeResult =
  | { ok: true; claimId: string; reference: string; statusToken: string; repeated: boolean }
  | { ok: false; error: "invalid"; fields: IntakeFieldError[] }
  | { ok: false; error: "not_eligible"; reason: string }
  | { ok: false; error: "fee_changed" }
  | { ok: false; error: "duplicate_claim" };

export interface TicketUpload {
  filename: string;
  mediaType: TicketMediaType;
  bytes: Uint8Array;
}

/** Business validation beyond the schema: IBAN checksum, BIC format. */
export function validateIntake(input: IntakeInput): IntakeFieldError[] {
  const errors: IntakeFieldError[] = [];
  const iban = checkIban(input.passenger.iban);
  if (!iban.ok) errors.push({ field: "iban", code: iban.code });
  if (input.passenger.bic && !isBic(input.passenger.bic)) errors.push({ field: "bic", code: "bic" });
  return errors;
}

export async function createAgentClaim(
  db: Db,
  cfg: Pick<ClaimsConfig, "encryptionKey" | "feeBps">,
  input: IntakeInput,
  ticket: TicketUpload,
  opts: { now: Date; today?: string },
): Promise<IntakeResult> {
  const fieldErrors = validateIntake(input);
  if (fieldErrors.length > 0) return { ok: false, error: "invalid", fields: fieldErrors };
  if (input.consent.feeBps !== cfg.feeBps) return { ok: false, error: "fee_changed" };

  const evaluated = evaluate(
    {
      ticketType: "db_single",
      outcome: "arrived",
      disruption: input.facts.disruption,
      fare: input.facts.fare,
      journeyDate: input.facts.journeyDate,
      arrivalDelayMinutes: input.facts.arrivalDelayMinutes,
      ticketValid: "yes",
      alreadyFiled: "no",
      disclosedBeforePurchase: input.facts.disclosedBeforePurchase,
      fareReimbursement: input.facts.fareReimbursement,
      sameTicket: input.facts.sameTicket,
      extraordinaryCircumstances: input.facts.extraordinaryCircumstances,
    },
    { today: opts.today ?? berlinToday(opts.now) },
  );
  if (evaluated.kind !== "eligible_estimate") return { ok: false, error: "not_eligible", reason: evaluated.reason };

  const iban = checkIban(input.passenger.iban);
  const passenger = {
    ...input.passenger,
    iban: iban.ok ? iban.iban : input.passenger.iban,
    bic: input.passenger.bic ? input.passenger.bic.replace(/\s/g, "").toUpperCase() : undefined,
    email: input.passenger.email.toLowerCase(),
  };
  const split = splitFee(evaluated.estimatedCents, cfg.feeBps);
  const reference = `BR-${randomCode(6)}`;
  const replyToken = randomCode(12).toLowerCase();
  const claimId = crypto.randomUUID();
  const statusToken = newStatusToken();
  const tokenHash = await sha256(statusToken);
  const expiresAt = new Date(opts.now.getTime() + STATUS_TOKEN_TTL_DAYS * 86_400_000 * 12); // a year: claims take weeks
  const submissionKeyHash = await sha256(`submission:${input.submissionKey}`);
  const fingerprint = await sha256(
    [
      "agent-v1",
      passenger.lastName.toLowerCase(),
      input.facts.journeyDate,
      input.journey.bookingNumber.replace(/\s/g, "").toUpperCase(),
      "art19",
    ].join("|"),
  );

  const payload: AgentPayload = {
    payloadVersion: 2,
    kind: "agent",
    synthetic: false,
    claimType: "art19_delay_compensation",
    reference,
    passenger: { name: passenger.firstName },
    journey: {
      date: input.facts.journeyDate,
      train: input.journey.trains,
      origin: input.journey.origin,
      destination: input.journey.destination,
      arrivalDelayMinutes: evaluated.delayMinutes,
    },
    disruption: input.facts.disruption,
    fareCents: evaluated.fareCents,
    estimate: { ratePercent: evaluated.ratePercent, estimatedCents: evaluated.estimatedCents },
    fee: { bps: cfg.feeBps, feeCents: split.feeCents, payoutCents: split.payoutCents },
    rulesVersion: evaluated.rulesVersion,
    payout: "via_operator",
  };
  const sealed: SealedPassengerData = {
    passenger,
    journey: input.journey,
    consent: {
      acceptedAt: opts.now.toISOString(),
      termsVersion: input.consent.termsVersion,
      feeBps: cfg.feeBps,
      locale: input.locale,
    },
    statusToken,
  };
  // Only the passenger's input: a retry of the same submission must hash identically.
  const payloadHash = await sha256(canonicalJson({ ...input, submissionKey: undefined }));
  const passengerEnc = await encryptJson(cfg.encryptionKey, sealed);
  const authority = {
    accepted: true,
    textVersion: input.consent.termsVersion,
    acceptedAt: opts.now.toISOString(),
    recipient: "db_email",
    feeBps: cfg.feeBps,
    payloadHash,
  };

  return db.transaction(async (tx) => {
    const inserted = await tx.query<{ id: string }>(
      `INSERT INTO claims (id, fingerprint, submission_key_hash, provider, is_synthetic, rules_version, payload_version,
         payload, payload_hash, authority, state, status_token_hash, status_token_expires_at, created_at, updated_at,
         kind, locale, passenger_enc, reference, reply_token, fee_bps)
       VALUES ($1, $2, $3, 'db_email', false, $4, 2, $5, $6, $7, 'received', $8, $9, $10, $10, 'agent', $11, $12, $13, $14, $15)
       ON CONFLICT DO NOTHING
       RETURNING id`,
      [
        claimId,
        fingerprint,
        submissionKeyHash,
        evaluated.rulesVersion,
        JSON.stringify(payload),
        payloadHash,
        JSON.stringify(authority),
        tokenHash,
        expiresAt,
        opts.now,
        input.locale,
        passengerEnc,
        reference,
        replyToken,
        cfg.feeBps,
      ],
    );

    if (inserted.rows.length === 0) {
      const existing = await tx.query<{ id: string; reference: string; payload_hash: string; passenger_enc: string }>(
        "SELECT id, reference, payload_hash, passenger_enc FROM claims WHERE submission_key_hash = $1",
        [submissionKeyHash],
      );
      const row = existing.rows[0];
      if (!row || row.payload_hash !== payloadHash) {
        pipelineLog("agent_claim_duplicate_refused");
        return { ok: false as const, error: "duplicate_claim" as const };
      }
      // Same submission repeated (double click, lost response): hand back the same status link.
      const stored = await decryptJson<SealedPassengerData>(cfg.encryptionKey, row.passenger_enc);
      return { ok: true as const, claimId: row.id, reference: row.reference, statusToken: stored.statusToken, repeated: true };
    }

    await storeFile(tx, cfg.encryptionKey, claimId, { kind: "ticket", ...ticket }, opts.now);
    await tx.query(
      "INSERT INTO claim_events (claim_id, from_state, to_state, code, at) VALUES ($1, NULL, 'received', 'passenger_mandate', $2)",
      [claimId, opts.now],
    );
    await tx.query(
      "INSERT INTO settlements (claim_id, updated_at) VALUES ($1, $2)",
      [claimId, opts.now],
    );
    pipelineLog("agent_claim_created", { claimId });
    return { ok: true as const, claimId, reference, statusToken, repeated: false };
  });
}
