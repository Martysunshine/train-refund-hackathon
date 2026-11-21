import type { Queryable } from "../db";
import type { ClaimProvider, ProviderStatus, StatusOutcome, SubmitOutcome, SubmitRequest } from "./types";

export const MOCK_SCENARIOS = ["accept", "reject_submission", "timeout_after_accept", "timeout_before_accept"] as const;
export type MockScenario = (typeof MOCK_SCENARIOS)[number];

function scenarioOf(payload: unknown): MockScenario {
  const s = (payload as { scenario?: unknown })?.scenario;
  return MOCK_SCENARIOS.includes(s as MockScenario) ? (s as MockScenario) : "accept";
}

/**
 * Synthetic provider for the hackathon demo and tests. It keeps its own state in
 * mock_provider_receipts (standing in for the operator's systems), is idempotent on
 * the attempt key and can simulate a lost response before or after acceptance.
 */
export function createMockProvider(db: Queryable, now: () => Date = () => new Date()): ClaimProvider & {
  simulateDecision(attemptKey: string, status: Exclude<ProviderStatus, "received">): Promise<boolean>;
} {
  async function receive(req: SubmitRequest): Promise<string> {
    // Derived from the full attempt key, so references cannot collide.
    const ref = `MOCK-${req.attemptKey.replace(/[^a-z0-9]/gi, "").toUpperCase()}`;
    const t = now();
    await db.query(
      `INSERT INTO mock_provider_receipts (attempt_key, provider_ref, payload_hash, status, received_at, updated_at)
       VALUES ($1, $2, $3, 'received', $4, $4)
       ON CONFLICT (attempt_key) DO NOTHING`,
      [req.attemptKey, ref, req.payloadHash, t],
    );
    const { rows } = await db.query<{ provider_ref: string }>(
      "SELECT provider_ref FROM mock_provider_receipts WHERE attempt_key = $1",
      [req.attemptKey],
    );
    return rows[0]!.provider_ref;
  }

  return {
    id: "mock",
    recipientLabel: "Mock-Anbieter (simuliert das Servicecenter Fahrgastrechte, keine echte Übermittlung)",
    idempotentAttemptKey: true,

    async submit(req): Promise<SubmitOutcome> {
      const scenario = scenarioOf(req.payload);
      switch (scenario) {
        case "accept":
          return { kind: "accepted", providerRef: await receive(req) };
        case "reject_submission":
          return { kind: "failed", code: "mock_validation_error" };
        case "timeout_after_accept": {
          const ref = await receive(req);
          return req.sendCount === 1 ? { kind: "uncertain", code: "mock_timeout" } : { kind: "accepted", providerRef: ref };
        }
        case "timeout_before_accept":
          if (req.sendCount === 1) return { kind: "uncertain", code: "mock_timeout" };
          return { kind: "accepted", providerRef: await receive(req) };
      }
    },

    async getStatus(attemptKey): Promise<StatusOutcome> {
      const { rows } = await db.query<{ provider_ref: string; status: ProviderStatus }>(
        "SELECT provider_ref, status FROM mock_provider_receipts WHERE attempt_key = $1",
        [attemptKey],
      );
      const row = rows[0];
      return row ? { found: true, providerRef: row.provider_ref, status: row.status } : { found: false };
    },

    async simulateDecision(attemptKey, status) {
      const allowedFrom = status === "paid" ? ["approved"] : ["received"];
      const { rowCount } = await db.query(
        `UPDATE mock_provider_receipts SET status = $2, updated_at = $3
         WHERE attempt_key = $1 AND status = ANY($4::text[])`,
        [attemptKey, status, now(), allowedFrom],
      );
      return rowCount === 1;
    },
  };
}
