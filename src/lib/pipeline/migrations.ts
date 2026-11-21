/**
 * Versioned schema. Append new migrations; never edit an applied one.
 * Each statement runs separately inside one transaction per migration.
 */
export interface Migration {
  version: number;
  name: string;
  statements: string[];
}

export const CLAIM_STATES = [
  "reviewed",
  "queued",
  "sending",
  "submitted",
  "approved",
  "paid",
  "needs_reconciliation",
  "failed",
  "rejected",
  "cancelled",
] as const;

export const OUTBOX_STATES = ["pending", "leased", "reconcile", "done", "failed", "cancelled"] as const;

const list = (values: readonly string[]) => values.map((v) => `'${v}'`).join(", ");

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: "claims, outbox, events, mock provider, funnel counts",
    statements: [
      `CREATE TABLE claims (
        id uuid PRIMARY KEY,
        fingerprint text NOT NULL,
        submission_key_hash text NOT NULL UNIQUE,
        provider text NOT NULL,
        is_synthetic boolean NOT NULL,
        rules_version text NOT NULL,
        payload_version integer NOT NULL,
        payload jsonb NOT NULL,
        payload_hash text NOT NULL,
        authority jsonb NOT NULL,
        state text NOT NULL CHECK (state IN (${list(CLAIM_STATES)})),
        external_ref text,
        status_token_hash text NOT NULL UNIQUE,
        status_token_expires_at timestamptz NOT NULL,
        status_token_revoked_at timestamptz,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL
      )`,
      // One open claim per passenger + journey + claim type. A definitive failure or a
      // cancellation frees the fingerprint for a corrected attempt.
      `CREATE UNIQUE INDEX claims_open_fingerprint ON claims (fingerprint) WHERE state NOT IN ('failed', 'cancelled')`,
      `CREATE TABLE outbox (
        id uuid PRIMARY KEY,
        claim_id uuid NOT NULL REFERENCES claims (id),
        attempt_key text NOT NULL UNIQUE,
        state text NOT NULL CHECK (state IN (${list(OUTBOX_STATES)})),
        send_count integer NOT NULL DEFAULT 0,
        lease_owner text,
        lease_expires_at timestamptz,
        next_attempt_at timestamptz NOT NULL,
        last_error text,
        created_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL
      )`,
      `CREATE INDEX outbox_ready ON outbox (state, next_attempt_at)`,
      // At most one open dispatch attempt per claim.
      `CREATE UNIQUE INDEX outbox_one_open_per_claim ON outbox (claim_id) WHERE state IN ('pending', 'leased', 'reconcile')`,
      `CREATE TABLE claim_events (
        id bigserial PRIMARY KEY,
        claim_id uuid NOT NULL REFERENCES claims (id),
        from_state text,
        to_state text NOT NULL,
        code text NOT NULL,
        at timestamptz NOT NULL
      )`,
      `CREATE INDEX claim_events_claim ON claim_events (claim_id, id)`,
      // Synthetic provider state. Stands in for the operator's systems in demo and tests.
      `CREATE TABLE mock_provider_receipts (
        attempt_key text PRIMARY KEY,
        provider_ref text NOT NULL UNIQUE,
        payload_hash text NOT NULL,
        status text NOT NULL CHECK (status IN ('received', 'approved', 'rejected', 'paid')),
        received_at timestamptz NOT NULL,
        updated_at timestamptz NOT NULL
      )`,
      `CREATE TABLE funnel_counts (
        day date NOT NULL,
        event text NOT NULL,
        count integer NOT NULL DEFAULT 0,
        PRIMARY KEY (day, event)
      )`,
    ],
  },
  {
    version: 2,
    name: "outbox poll fairness",
    statements: [`ALTER TABLE outbox ADD COLUMN last_polled_at timestamptz`],
  },
];
