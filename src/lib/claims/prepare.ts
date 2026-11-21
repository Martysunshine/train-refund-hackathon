/**
 * The agent's preparation step for a received mandate:
 *  1. read the ticket (Claude, if configured) and compare it with the passenger's answers;
 *  2. check the destination delay against the train archive (if configured);
 *  3. if anything is off, park the claim for a person (needs_review) and send nothing;
 *  4. otherwise fill the EU form, create the authorisation PDF and queue the email to DB.
 * Steps 4's state change, files and outbox row are written in one transaction.
 */
import type { AgentModel, TicketExtraction } from "@/lib/agent/model";
import type { LookupResult } from "@/lib/lookup/bahnhoftafel";
import { transition } from "@/lib/pipeline/claims";
import type { Db } from "@/lib/pipeline/db";
import { pipelineLog } from "@/lib/pipeline/log";
import { parseFareToCents } from "@/lib/rules/parse-fare";
import type { ClaimsConfig } from "./config";
import { buildAuthorityPdf, buildFullEuForm } from "./documents";
import { filesOfKind, loadAgentClaim, openPassenger, setReviewReason, storeFile } from "./store";
import type { AgentPayload, SealedPassengerData, TicketMediaType } from "./types";

export interface PrepareDeps {
  cfg: Pick<ClaimsConfig, "encryptionKey" | "payout" | "operator">;
  agent?: AgentModel;
  lookup?: (train: string, date: string) => Promise<LookupResult>;
  now: () => Date;
}

export type PrepareOutcome = "queued" | "needs_review" | "skipped";

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/\b(hbf|hauptbahnhof|bf)\b/g, "")
    .replace(/[^a-z0-9äöüß]/g, "");

/** Flags from comparing what the ticket says with what the passenger told us. */
export function ticketFlags(x: TicketExtraction, payload: AgentPayload, sealed: SealedPassengerData): string[] {
  const flags: string[] = [];
  if (!x.isTrainTicket) return ["not_a_ticket"];
  if (x.confidence === "low") flags.push("ticket_low_confidence");
  if (!["single", "unknown"].includes(x.ticketKind)) flags.push(`ticket_kind_${x.ticketKind}`);
  if (x.travellers !== null && x.travellers > 1) flags.push("multiple_travellers");
  if (x.soldByDb === false) flags.push("not_sold_by_db");
  if (x.journeyDate && x.journeyDate !== payload.journey.date) flags.push("date_mismatch");
  if (x.fareAmount) {
    const parsed = parseFareToCents(x.fareAmount);
    if (parsed.ok && Math.abs(parsed.cents - payload.fareCents) > 100) flags.push("fare_mismatch");
  }
  if (x.bookingNumber) {
    const a = x.bookingNumber.replace(/\s/g, "").toUpperCase();
    const b = sealed.journey.bookingNumber.replace(/\s/g, "").toUpperCase();
    if (a !== b) flags.push("booking_mismatch");
  }
  if (x.passengerName && !x.passengerName.toLowerCase().includes(sealed.passenger.lastName.toLowerCase())) {
    flags.push("name_mismatch");
  }
  return flags;
}

/** Flag when the archive's recorded destination delay contradicts the claim. */
export function archiveFlags(result: LookupResult, payload: AgentPayload): string[] {
  if (!result.ok) return [];
  const target = normalize(payload.journey.destination);
  const stop = result.run.stops.find((s) => s.status === "recorded" && target !== "" && normalize(s.name) === target);
  if (!stop || stop.delayMinutes === null) return [];
  if (stop.delayMinutes < 60) return ["archive_delay_below_60"];
  if (Math.abs(stop.delayMinutes - payload.journey.arrivalDelayMinutes) > 15) return ["archive_delay_mismatch"];
  return [];
}

export async function prepareAgentClaim(db: Db, claimId: string, deps: PrepareDeps): Promise<PrepareOutcome> {
  const claim = await loadAgentClaim(db, claimId);
  if (!claim || claim.state !== "received") return "skipped";
  const sealed = await openPassenger(deps.cfg.encryptionKey, claim);
  const flags: string[] = [];

  const [ticket] = await filesOfKind(db, deps.cfg.encryptionKey, claimId, "ticket");
  if (!ticket) flags.push("no_ticket");

  if (ticket && deps.agent) {
    try {
      const extraction = await deps.agent.extractTicket({ bytes: ticket.bytes, mediaType: ticket.mediaType as TicketMediaType });
      flags.push(...ticketFlags(extraction, claim.payload, sealed));
    } catch {
      flags.push("ticket_reading_failed");
    }
  }

  // Archive check on the last train (the one that reached the destination).
  const lastTrain = claim.payload.journey.train.split(/[,;/]/).map((s) => s.trim()).filter(Boolean).pop();
  if (deps.lookup && lastTrain && /^(ICE|IC|EC)\s*\d+$/i.test(lastTrain) && claim.payload.disruption === "none") {
    try {
      flags.push(...archiveFlags(await deps.lookup(lastTrain, claim.payload.journey.date), claim.payload));
    } catch {
      // The archive is optional evidence; a failure never blocks the claim.
    }
  }

  const now = deps.now();
  if (flags.length > 0) {
    const moved = await db.transaction(async (tx) => {
      const ok = await transition(tx, claimId, ["received"], "needs_review", "agent_review", now);
      if (ok) await setReviewReason(tx, claimId, flags.join(","), now);
      return ok;
    });
    pipelineLog("agent_prepare_review", { claimId, code: flags[0] });
    return moved ? "needs_review" : "skipped";
  }

  return queueForSending(db, claimId, claim.payload, sealed, deps, ["received"]);
}

/** Build the documents and queue the DB email (also used when a person approves a reviewed claim). */
export async function queueForSending(
  db: Db,
  claimId: string,
  payload: AgentPayload,
  sealed: SealedPassengerData,
  deps: PrepareDeps,
  from: ("received" | "needs_review")[],
): Promise<PrepareOutcome> {
  const now = deps.now();
  const ctx = { payload, sealed, cfg: deps.cfg, now };
  const euForm = await buildFullEuForm(ctx);
  const authority = await buildAuthorityPdf(ctx);

  return db.transaction(async (tx) => {
    const moved = await transition(tx, claimId, from, "queued", "agent_prepared", now);
    if (!moved) return "skipped" as const;
    await storeFile(tx, deps.cfg.encryptionKey, claimId, {
      kind: "eu_form",
      filename: `EU-Antragsformular-${payload.reference}.pdf`,
      mediaType: "application/pdf",
      bytes: euForm,
    }, now);
    await storeFile(tx, deps.cfg.encryptionKey, claimId, {
      kind: "authority",
      filename: `Vollmacht-${payload.reference}.pdf`,
      mediaType: "application/pdf",
      bytes: authority,
    }, now);
    const attempts = await tx.query<{ n: number }>("SELECT count(*)::int AS n FROM outbox WHERE claim_id = $1", [claimId]);
    const attemptNo = Number(attempts.rows[0]?.n ?? 0) + 1;
    await tx.query(
      `INSERT INTO outbox (id, claim_id, attempt_key, state, next_attempt_at, created_at, updated_at)
       VALUES ($1, $2, $3, 'pending', $4, $4, $4)`,
      [crypto.randomUUID(), claimId, `${claimId}.${attemptNo}`, now],
    );
    await setReviewReason(tx, claimId, null, now);
    return "queued" as const;
  });
}
