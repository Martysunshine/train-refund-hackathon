import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { claimsConfig } from "@/lib/claims/config";
import { listMessages, type MessageView } from "@/lib/claims/messages";
import { type AgentClaimRow, listFiles, loadAgentClaim, openPassenger, type StoredFile } from "@/lib/claims/store";
import type { SealedPassengerData } from "@/lib/claims/types";
import { formatCents } from "@/lib/copy/format";
import { formatIban } from "@/lib/money/iban";
import { withDb } from "@/lib/pipeline/db";
import { errorCode, pipelineLog } from "@/lib/pipeline/log";
import type { ClaimState } from "@/lib/pipeline/states";
import {
  ActionResult,
  DbUnavailable,
  fmtDateTime,
  isUuid,
  requireAdminPage,
  type Search,
  ServiceOff,
  STATE_LABELS,
  StateBadge,
} from "../../_lib/shared";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Claim",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

interface Settlement {
  decidedCents: number | null;
  receivedCents: number | null;
  feeCents: number | null;
  payoutCents: number | null;
  receivedAt: string | null;
  payoutBatch: string | null;
  exportedAt: string | null;
  paidOutAt: string | null;
}

interface EventRow {
  id: string;
  from: ClaimState | null;
  to: ClaimState;
  code: string;
  at: string;
}

interface Detail {
  claim: AgentClaimRow;
  settlement: Settlement | null;
  sealed: SealedPassengerData | null;
  files: StoredFile[];
  messages: MessageView[];
  events: EventRow[];
}

const num = (v: number | string | null | undefined) => (v === null || v === undefined ? null : Number(v));
const iso = (v: Date | string | null | undefined) => (v ? new Date(v).toISOString() : null);
const money = (cents: number | null | undefined) => (cents === null || cents === undefined ? "—" : formatCents(cents));

async function loadDetail(databaseUrl: string, key: string, id: string): Promise<Detail | null> {
  return withDb(databaseUrl, async (db) => {
    const claim = await loadAgentClaim(db, id);
    if (!claim) return null;
    const s = (
      await db.query<{
        decided_cents: number | null;
        received_cents: number | null;
        fee_cents: number | null;
        payout_cents: number | null;
        received_at: Date | string | null;
        payout_batch: string | null;
        payout_exported_at: Date | string | null;
        paid_out_at: Date | string | null;
      }>(
        `SELECT decided_cents, received_cents, fee_cents, payout_cents, received_at, payout_batch, payout_exported_at, paid_out_at
         FROM settlements WHERE claim_id = $1`,
        [id],
      )
    ).rows[0];
    const settlement: Settlement | null = s
      ? {
          decidedCents: num(s.decided_cents),
          receivedCents: num(s.received_cents),
          feeCents: num(s.fee_cents),
          payoutCents: num(s.payout_cents),
          receivedAt: iso(s.received_at),
          payoutBatch: s.payout_batch,
          exportedAt: iso(s.payout_exported_at),
          paidOutAt: iso(s.paid_out_at),
        }
      : null;
    let sealed: SealedPassengerData | null = null;
    try {
      sealed = await openPassenger(key, claim);
    } catch (error) {
      pipelineLog("admin_decrypt_failed", { claimId: id, code: errorCode(error) });
    }
    const files = await listFiles(db, id);
    const messages = await listMessages(db, key, id);
    const ev = await db.query<{ id: string | number; from_state: ClaimState | null; to_state: ClaimState; code: string; at: Date | string }>(
      "SELECT id, from_state, to_state, code, at FROM claim_events WHERE claim_id = $1 ORDER BY id",
      [id],
    );
    const events = ev.rows.map((e) => ({ id: String(e.id), from: e.from_state, to: e.to_state, code: e.code, at: iso(e.at) ?? "" }));
    return { claim, settlement, sealed, files, messages, events };
  });
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

const FILE_KIND: Record<StoredFile["kind"], string> = {
  ticket: "Ticket",
  eu_form: "EU form",
  authority: "Authority",
  inbound: "Inbound attachment",
};

function Actions({ id, state, settlement }: { id: string; state: ClaimState; settlement: Settlement | null }) {
  const base = `/api/admin/claims/${id}`;
  const canApprove = state === "needs_review";
  const canDecide = state === "submitted" || state === "needs_review" || state === "approved";
  const canPay = state === "submitted" || state === "approved" || state === "needs_review";
  const canCancel = state === "received" || state === "needs_review" || state === "queued";
  const canPayOut = state === "paid" && Boolean(settlement?.exportedAt);
  if (!canApprove && !canDecide && !canPay && !canCancel && !canPayOut) {
    return <p className="admin-empty">No actions are available in this state.</p>;
  }
  return (
    <div className="admin-actions">
      {canApprove ? (
        <form method="post" action={`${base}/approve`} className="admin-action card">
          <h3>Approve review</h3>
          <p className="admin-muted">Not sent yet: queue it for sending to DB. Already sent: back to waiting for DB&apos;s answer.</p>
          <button type="submit" className="btn btn-primary">
            Approve and send / back to waiting
          </button>
        </form>
      ) : null}

      {canDecide ? (
        <div className="admin-action card">
          <h3>Record DB decision</h3>
          <form method="post" action={`${base}/decision`} className="admin-form">
            <input type="hidden" name="outcome" value="approved" />
            <div className="field">
              <label className="field-label" htmlFor="decision-amount">
                Approved amount in euro
              </label>
              <input
                id="decision-amount"
                name="amount"
                className="field-control"
                inputMode="decimal"
                autoComplete="off"
                placeholder="12,50"
                required
                maxLength={20}
              />
            </div>
            <button type="submit" className="btn btn-primary">
              Record approval
            </button>
          </form>
          <form method="post" action={`${base}/decision`} className="admin-form">
            <input type="hidden" name="outcome" value="rejected" />
            <div className="field">
              <label className="field-label" htmlFor="decision-note">
                Rejection note for the passenger
              </label>
              <textarea id="decision-note" name="note" className="field-control" rows={3} required maxLength={1000} />
            </div>
            <button type="submit" className="btn btn-secondary">
              Record rejection
            </button>
          </form>
        </div>
      ) : null}

      {canPay ? (
        <form method="post" action={`${base}/payment`} className="admin-action card admin-form">
          <h3>Record payment received</h3>
          <div className="field">
            <label className="field-label" htmlFor="payment-amount">
              Amount received from DB in euro (bank statement)
            </label>
            <input
              id="payment-amount"
              name="amount"
              className="field-control"
              inputMode="decimal"
              autoComplete="off"
              placeholder="12,50"
              required
              maxLength={20}
            />
          </div>
          <button type="submit" className="btn btn-primary">
            Record payment
          </button>
        </form>
      ) : null}

      {canPayOut ? (
        <form method="post" action={`${base}/paid-out`} className="admin-action card">
          <h3>Mark paid out</h3>
          <p className="admin-muted">
            Exported in batch {settlement?.payoutBatch ?? "—"}. Mark it once the bank has executed the transfer.
          </p>
          <button type="submit" className="btn btn-primary">
            Mark paid out
          </button>
        </form>
      ) : null}

      {canCancel ? (
        <form method="post" action={`${base}/cancel`} className="admin-action card">
          <h3>Cancel claim</h3>
          <p className="admin-muted">Withdraws a claim that has not been sent to DB.</p>
          <button type="submit" className="btn btn-secondary admin-danger">
            Cancel claim
          </button>
        </form>
      ) : null}
    </div>
  );
}

function Passenger({ sealed }: { sealed: SealedPassengerData | null }) {
  if (!sealed) {
    return (
      <p className="notice notice--warning" role="alert">
        The passenger data could not be decrypted. Check DATA_ENCRYPTION_KEY.
      </p>
    );
  }
  const { passenger: p, journey: j, consent: c } = sealed;
  return (
    <div className="admin-columns">
      <dl className="review-list admin-dl">
        <Row label="Name">
          {p.firstName} {p.lastName}
        </Row>
        <Row label="Address">
          {p.street} {p.houseNumber}, {p.postalCode} {p.city}, {p.country}
        </Row>
        <Row label="Email">{p.email}</Row>
        <Row label="Phone">{p.phone || "—"}</Row>
        <Row label="IBAN">
          <span className="admin-mono">{formatIban(p.iban)}</span>
        </Row>
        <Row label="BIC">{p.bic || "—"}</Row>
        <Row label="Account holder">{p.accountHolder}</Row>
      </dl>
      <dl className="review-list admin-dl">
        <Row label="Booking number">
          <span className="admin-mono">{j.bookingNumber}</span>
        </Row>
        <Row label="Route">
          {j.origin} → {j.destination}
        </Row>
        <Row label="Trains">{j.trains}</Row>
        <Row label="Scheduled departure">{j.scheduledDeparture || "—"}</Row>
        <Row label="Scheduled arrival">{j.scheduledArrival}</Row>
        <Row label="Actual arrival">{j.actualArrival || "—"}</Row>
        {j.missedConnectionStation ? <Row label="Missed connection at">{j.missedConnectionStation}</Row> : null}
        <Row label="Consent accepted">{fmtDateTime(c.acceptedAt)}</Row>
        <Row label="Terms version">{c.termsVersion}</Row>
        <Row label="Fee">{c.feeBps / 100} %</Row>
        <Row label="Language">{c.locale}</Row>
      </dl>
    </div>
  );
}

function Thread({ messages }: { messages: MessageView[] }) {
  if (messages.length === 0) return <p className="admin-empty">No emails yet.</p>;
  return (
    <ol className="admin-thread">
      {messages.map((m) => (
        <li key={m.id} className={`admin-message admin-message--${m.direction}`}>
          <details>
            <summary>
              <span className="admin-dir">{m.direction === "in" ? "Inbound" : "Outbound"}</span>{" "}
              <span className="admin-message-subject">{m.subject || "(no subject)"}</span>{" "}
              <span className="admin-muted">
                {m.purpose} · {fmtDateTime(m.createdAt)}
                {m.sandboxed ? " · sandboxed" : ""}
              </span>
            </summary>
            <dl className="admin-meta">
              <div>
                <dt>From</dt>
                <dd>{m.from}</dd>
              </div>
              <div>
                <dt>To</dt>
                <dd>{m.to}</dd>
              </div>
              <div>
                <dt>Sandboxed</dt>
                <dd>{m.sandboxed ? "yes" : "no"}</dd>
              </div>
            </dl>
            <pre className="admin-pre">{m.text}</pre>
            {m.classification ? (
              <>
                <p className="admin-muted">Classification</p>
                <pre className="admin-pre admin-pre--json">{JSON.stringify(m.classification, null, 2)}</pre>
              </>
            ) : null}
          </details>
        </li>
      ))}
    </ol>
  );
}

export default async function AdminClaimPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Search> }) {
  await requireAdminPage();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const search = await searchParams;

  const cfg = claimsConfig();
  if (!cfg) {
    return (
      <>
        <h1>Claim</h1>
        <ServiceOff />
      </>
    );
  }

  let detail: Detail | null | undefined;
  try {
    detail = await loadDetail(cfg.databaseUrl, cfg.encryptionKey, id);
  } catch (error) {
    pipelineLog("admin_claim_failed", { claimId: id, code: errorCode(error) });
    detail = undefined;
  }
  if (detail === undefined) {
    return (
      <>
        <h1>Claim</h1>
        <DbUnavailable />
      </>
    );
  }
  if (detail === null) notFound();

  const { claim, settlement, sealed, files, messages, events } = detail;
  const p = claim.payload;

  return (
    <>
      <p className="admin-back">
        <Link href="/admin">← Dashboard</Link>
      </p>
      <h1>
        Claim <span className="admin-mono">{claim.reference}</span>
      </h1>
      <ActionResult search={search} />

      <section aria-labelledby="summary-heading" className="admin-section">
        <h2 id="summary-heading" className="visually-hidden">
          Summary
        </h2>
        <dl className="review-list admin-dl">
          <Row label="State">
            <StateBadge state={claim.state} />
          </Row>
          {claim.reviewReason ? <Row label="Review reason">{claim.reviewReason}</Row> : null}
          <Row label="Created">{fmtDateTime(claim.createdAt)}</Row>
          <Row label="Journey">
            {p.journey.date} · {p.journey.train} · {p.journey.origin} → {p.journey.destination} · {p.journey.arrivalDelayMinutes} min late
          </Row>
          <Row label="Disruption">{p.disruption}</Row>
          <Row label="Fare">{money(p.fareCents)}</Row>
          <Row label="Estimate">
            {money(p.estimate.estimatedCents)} ({p.estimate.ratePercent} %)
          </Row>
          <Row label="Estimated fee / payout">
            {money(p.fee.feeCents)} / {money(p.fee.payoutCents)} (fee {claim.feeBps / 100} %)
          </Row>
        </dl>
      </section>

      <section aria-labelledby="actions-heading" className="admin-section">
        <h2 id="actions-heading">Actions</h2>
        <Actions id={claim.id} state={claim.state} settlement={settlement} />
      </section>

      <section aria-labelledby="settlement-heading" className="admin-section">
        <h2 id="settlement-heading">Settlement</h2>
        {settlement ? (
          <dl className="review-list admin-dl">
            <Row label="Decided by DB">{money(settlement.decidedCents)}</Row>
            <Row label="Received">
              {money(settlement.receivedCents)}
              {settlement.receivedAt ? ` on ${fmtDateTime(settlement.receivedAt)}` : ""}
            </Row>
            <Row label="Fee">{money(settlement.feeCents)}</Row>
            <Row label="Payout">{money(settlement.payoutCents)}</Row>
            <Row label="Exported">
              {settlement.exportedAt ? `${fmtDateTime(settlement.exportedAt)} (batch ${settlement.payoutBatch ?? "—"})` : "—"}
            </Row>
            <Row label="Paid out">{fmtDateTime(settlement.paidOutAt)}</Row>
          </dl>
        ) : (
          <p className="admin-empty">No settlement record.</p>
        )}
      </section>

      <section aria-labelledby="passenger-heading" className="admin-section">
        <h2 id="passenger-heading">Passenger and journey</h2>
        <Passenger sealed={sealed} />
      </section>

      <section aria-labelledby="files-heading" className="admin-section">
        <h2 id="files-heading">Files</h2>
        {files.length === 0 ? (
          <p className="admin-empty">No files.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <caption className="visually-hidden">Files of this claim</caption>
              <thead>
                <tr>
                  <th scope="col">File</th>
                  <th scope="col">Kind</th>
                  <th scope="col">Type</th>
                  <th scope="col" className="admin-num">
                    Size
                  </th>
                  <th scope="col">Stored</th>
                </tr>
              </thead>
              <tbody>
                {files.map((f) => (
                  <tr key={f.id}>
                    <th scope="row">
                      <a href={`/api/admin/files/${f.id}`} download>
                        {f.filename}
                      </a>
                    </th>
                    <td>{FILE_KIND[f.kind] ?? f.kind}</td>
                    <td>{f.mediaType}</td>
                    <td className="admin-num">{formatBytes(f.sizeBytes)}</td>
                    <td>{fmtDateTime(f.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="thread-heading" className="admin-section">
        <h2 id="thread-heading">Emails ({messages.length})</h2>
        <Thread messages={messages} />
      </section>

      <section aria-labelledby="events-heading" className="admin-section">
        <h2 id="events-heading">History</h2>
        {events.length === 0 ? (
          <p className="admin-empty">No events.</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <caption className="visually-hidden">State changes of this claim</caption>
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">From</th>
                  <th scope="col">To</th>
                  <th scope="col">Code</th>
                </tr>
              </thead>
              <tbody>
                {events.map((e) => (
                  <tr key={e.id}>
                    <th scope="row">{fmtDateTime(e.at)}</th>
                    <td>{e.from ? STATE_LABELS[e.from] ?? e.from : "—"}</td>
                    <td>{STATE_LABELS[e.to] ?? e.to}</td>
                    <td className="admin-mono">{e.code}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
