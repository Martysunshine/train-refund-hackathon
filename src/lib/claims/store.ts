/** Storage helpers for the claims service. Sensitive values are sealed with AES-GCM. */
import type { Queryable } from "@/lib/pipeline/db";
import { sha256Hex } from "@/lib/eu-form/prefill";
import type { ClaimState } from "@/lib/pipeline/states";
import { decryptBytes, decryptJson, encryptBytes } from "@/lib/security/crypto";
import type { AgentPayload, SealedPassengerData } from "./types";

export type FileKind = "ticket" | "eu_form" | "authority" | "inbound";

export interface AgentClaimRow {
  id: string;
  state: ClaimState;
  kind: string;
  locale: "de" | "en";
  reference: string;
  replyToken: string;
  feeBps: number;
  payload: AgentPayload;
  passengerEnc: string;
  reviewReason: string | null;
  createdAt: string;
}

const iso = (v: Date | string) => new Date(v).toISOString();

export async function loadAgentClaim(db: Queryable, claimId: string): Promise<AgentClaimRow | null> {
  const { rows } = await db.query<{
    id: string;
    state: ClaimState;
    kind: string;
    locale: "de" | "en";
    reference: string;
    reply_token: string;
    fee_bps: number;
    payload: AgentPayload | string;
    passenger_enc: string;
    review_reason: string | null;
    created_at: Date | string;
  }>(
    `SELECT id, state, kind, locale, reference, reply_token, fee_bps, payload, passenger_enc, review_reason, created_at
     FROM claims WHERE id = $1 AND kind = 'agent'`,
    [claimId],
  );
  const r = rows[0];
  if (!r) return null;
  return {
    id: r.id,
    state: r.state,
    kind: r.kind,
    locale: r.locale,
    reference: r.reference,
    replyToken: r.reply_token,
    feeBps: Number(r.fee_bps),
    payload: typeof r.payload === "string" ? (JSON.parse(r.payload) as AgentPayload) : r.payload,
    passengerEnc: r.passenger_enc,
    reviewReason: r.review_reason,
    createdAt: iso(r.created_at),
  };
}

export function openPassenger(key: string, claim: Pick<AgentClaimRow, "passengerEnc">): Promise<SealedPassengerData> {
  return decryptJson<SealedPassengerData>(key, claim.passengerEnc);
}

export async function storeFile(
  db: Queryable,
  key: string,
  claimId: string,
  file: { kind: FileKind; filename: string; mediaType: string; bytes: Uint8Array },
  now: Date,
): Promise<string> {
  const id = crypto.randomUUID();
  await db.query(
    `INSERT INTO claim_files (id, claim_id, kind, filename, media_type, size_bytes, sha256, data_enc, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      id,
      claimId,
      file.kind,
      file.filename.slice(0, 120),
      file.mediaType,
      file.bytes.byteLength,
      await sha256Hex(file.bytes),
      await encryptBytes(key, file.bytes),
      now,
    ],
  );
  return id;
}

export interface StoredFile {
  id: string;
  kind: FileKind;
  filename: string;
  mediaType: string;
  sizeBytes: number;
  createdAt: string;
}

export async function listFiles(db: Queryable, claimId: string): Promise<StoredFile[]> {
  const { rows } = await db.query<{
    id: string;
    kind: FileKind;
    filename: string;
    media_type: string;
    size_bytes: number;
    created_at: Date | string;
  }>("SELECT id, kind, filename, media_type, size_bytes, created_at FROM claim_files WHERE claim_id = $1 ORDER BY created_at", [
    claimId,
  ]);
  return rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    filename: r.filename,
    mediaType: r.media_type,
    sizeBytes: Number(r.size_bytes),
    createdAt: iso(r.created_at),
  }));
}

export async function readFile(
  db: Queryable,
  key: string,
  fileId: string,
): Promise<{ claimId: string; filename: string; mediaType: string; bytes: Uint8Array; kind: FileKind } | null> {
  const { rows } = await db.query<{ claim_id: string; filename: string; media_type: string; data_enc: string; kind: FileKind }>(
    "SELECT claim_id, filename, media_type, data_enc, kind FROM claim_files WHERE id = $1",
    [fileId],
  );
  const r = rows[0];
  if (!r) return null;
  return { claimId: r.claim_id, filename: r.filename, mediaType: r.media_type, kind: r.kind, bytes: await decryptBytes(key, r.data_enc) };
}

/** Files of one kind for a claim, decrypted (latest first). */
export async function filesOfKind(db: Queryable, key: string, claimId: string, kind: FileKind) {
  const { rows } = await db.query<{ id: string }>(
    "SELECT id FROM claim_files WHERE claim_id = $1 AND kind = $2 ORDER BY created_at DESC",
    [claimId, kind],
  );
  const out = [];
  for (const r of rows) {
    const f = await readFile(db, key, r.id);
    if (f) out.push(f);
  }
  return out;
}

export async function setReviewReason(db: Queryable, claimId: string, reason: string | null, now: Date) {
  await db.query("UPDATE claims SET review_reason = $2, updated_at = $3 WHERE id = $1", [claimId, reason, now]);
}
