/**
 * Versioned schema. Append new migrations; never edit an applied one.
 * Each statement runs separately inside one transaction per migration.
 */
export interface Migration {
  version: number;
  name: string;
  statements: string[];
}

/** States as created by migration 1. Frozen: migration 1 must stay byte-identical. */
const CLAIM_STATES_V1 = [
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

/**
 * All claim states. Claims-service additions (migration 3):
 * received (mandate stored, agent preparing), needs_review (a person must look),
 * paid_out (passenger share transferred).
 */
const CLAIM_STATES = [
  ...CLAIM_STATES_V1,
  "received",
  "needs_review",
  "paid_out",
] as const;

const OUTBOX_STATES =["pending", "leased", "reconcile", "done", "failed", "cancelled"] as const;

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
        state text NOT NULL CHECK (state IN (${list(CLAIM_STATES_V1)})),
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
  {
    version: 3,
    name: "claims service: passenger data, files, messages, settlements",
    statements: [
      `ALTER TABLE claims DROP CONSTRAINT claims_state_check`,
      `ALTER TABLE claims ADD CONSTRAINT claims_state_check CHECK (state IN (${list(CLAIM_STATES)}))`,
      // 'demo' (synthetic, mock provider) or 'agent' (real mandate, db-email provider)
      `ALTER TABLE claims ADD COLUMN kind text NOT NULL DEFAULT 'demo'`,
      `ALTER TABLE claims ADD COLUMN locale text NOT NULL DEFAULT 'de'`,
      // AES-GCM sealed JSON: name, address, email, phone, IBAN, BIC, account holder
      `ALTER TABLE claims ADD COLUMN passenger_enc text`,
      // Human reference (BR-XXXXXX), shown to passenger and DB
      `ALTER TABLE claims ADD COLUMN reference text UNIQUE`,
      // Per-claim reply address local part; DB replies are matched by it
      `ALTER TABLE claims ADD COLUMN reply_token text UNIQUE`,
      `ALTER TABLE claims ADD COLUMN fee_bps integer`,
      `ALTER TABLE claims ADD COLUMN review_reason text`,
      `CREATE INDEX claims_kind_state ON claims (kind, state)`,
      `CREATE TABLE claim_files (
        id uuid PRIMARY KEY,
        claim_id uuid NOT NULL REFERENCES claims (id),
        kind text NOT NULL CHECK (kind IN ('ticket', 'eu_form', 'authority', 'inbound')),
        filename text NOT NULL,
        media_type text NOT NULL,
        size_bytes integer NOT NULL,
        sha256 text NOT NULL,
        data_enc text NOT NULL,
        created_at timestamptz NOT NULL
      )`,
      `CREATE INDEX claim_files_claim ON claim_files (claim_id)`,
      `CREATE TABLE claim_messages (
        id uuid PRIMARY KEY,
        claim_id uuid REFERENCES claims (id),
        direction text NOT NULL CHECK (direction IN ('out', 'in')),
        purpose text NOT NULL,
        to_addr text NOT NULL,
        from_addr text NOT NULL,
        subject text NOT NULL,
        body_enc text NOT NULL,
        provider_message_id text,
        attempt_key text,
        sandboxed boolean NOT NULL DEFAULT false,
        classification jsonb,
        created_at timestamptz NOT NULL
      )`,
      `CREATE INDEX claim_messages_claim ON claim_messages (claim_id, created_at)`,
      // One provider record per send attempt; one stored copy per inbound email (webhook retries)
      `CREATE UNIQUE INDEX claim_messages_attempt ON claim_messages (attempt_key) WHERE attempt_key IS NOT NULL`,
      `CREATE UNIQUE INDEX claim_messages_inbound ON claim_messages (provider_message_id) WHERE direction = 'in'`,
      `CREATE TABLE settlements (
        claim_id uuid PRIMARY KEY REFERENCES claims (id),
        decided_cents integer,
        received_cents integer,
        fee_cents integer,
        payout_cents integer,
        received_at timestamptz,
        payout_batch text,
        payout_exported_at timestamptz,
        paid_out_at timestamptz,
        updated_at timestamptz NOT NULL
      )`,
    ],
  },
  {
    version: 4,
    name: "contacts: email addresses for the claim email, with a send limit",
    statements: [
      // The only personal data stored. Addresses are kept lower-case and trimmed.
      `CREATE TABLE contacts (
        email text PRIMARY KEY CHECK (email = lower(email) AND char_length(email) BETWEEN 6 AND 254),
        locale text NOT NULL DEFAULT 'de' CHECK (locale IN ('de', 'en')),
        created_at timestamptz NOT NULL DEFAULT now(),
        last_sent_at timestamptz,
        sends_day date,
        sends_on_day integer NOT NULL DEFAULT 0,
        claims_sent integer NOT NULL DEFAULT 0
      )`,
    ],
  },
  {
    version: 5,
    name: "contacts: last use, for the retention limit",
    statements: [
      `ALTER TABLE contacts ADD COLUMN last_seen_at timestamptz NOT NULL DEFAULT now()`,
      `CREATE INDEX contacts_last_seen ON contacts (last_seen_at)`,
    ],
  },
  {
    version: 6,
    name: "hourly event totals for the live stats page",
    statements: [
      // Berlin hour as "YYYY-MM-DD HH". No identifiers. D1 twin: migrations/d1/0002_hourly_counts.sql.
      `CREATE TABLE funnel_hourly (
        hour text NOT NULL,
        event text NOT NULL,
        count integer NOT NULL DEFAULT 0,
        PRIMARY KEY (hour, event)
      )`,
    ],
  },
];
