import type { Metadata } from "next";
import Link from "next/link";
import { claimsConfig } from "@/lib/claims/config";
import { openPassenger } from "@/lib/claims/store";
import { formatCents } from "@/lib/copy/format";
import { maskIban } from "@/lib/money/iban";
import { withDb } from "@/lib/pipeline/db";
import { errorCode, pipelineLog } from "@/lib/pipeline/log";
import { ActionResult, DbUnavailable, fmtDateTime, requireAdminPage, type Search, ServiceOff } from "../_lib/shared";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Payouts",
  robots: { index: false, follow: false, nocache: true },
};

interface PayoutRow {
  id: string;
  reference: string;
  payoutCents: number;
  maskedIban: string;
  receivedAt: string | null;
  batch: string | null;
  exportedAt: string | null;
}

interface PayoutData {
  pending: PayoutRow[];
  batches: { batch: string; exportedAt: string | null; rows: PayoutRow[] }[];
}

type Raw = {
  id: string;
  reference: string;
  passenger_enc: string;
  payout_cents: number | string | null;
  received_at: Date | string | null;
  payout_batch: string | null;
  payout_exported_at: Date | string | null;
};

const SQL = `SELECT c.id, c.reference, c.passenger_enc, s.payout_cents, s.received_at, s.payout_batch, s.payout_exported_at
  FROM claims c JOIN settlements s ON s.claim_id = c.id
  WHERE c.kind = 'agent' AND c.state = 'paid'`;

async function loadPayouts(databaseUrl: string, key: string): Promise<PayoutData> {
  return withDb(databaseUrl, async (db) => {
    const toRow = async (r: Raw): Promise<PayoutRow> => {
      let maskedIban = "—";
      try {
        maskedIban = maskIban((await openPassenger(key, { passengerEnc: r.passenger_enc })).passenger.iban);
      } catch (error) {
        pipelineLog("admin_decrypt_failed", { claimId: r.id, code: errorCode(error) });
      }
      return {
        id: r.id,
        reference: r.reference,
        payoutCents: Number(r.payout_cents ?? 0),
        maskedIban,
        receivedAt: r.received_at ? new Date(r.received_at).toISOString() : null,
        batch: r.payout_batch,
        exportedAt: r.payout_exported_at ? new Date(r.payout_exported_at).toISOString() : null,
      };
    };
    const pendingRaw = await db.query<Raw>(`${SQL} AND s.payout_exported_at IS NULL ORDER BY s.received_at`);
    const exportedRaw = await db.query<Raw>(`${SQL} AND s.payout_exported_at IS NOT NULL ORDER BY s.payout_exported_at, c.reference`);
    const pending = await Promise.all(pendingRaw.rows.map(toRow));
    const exported = await Promise.all(exportedRaw.rows.map(toRow));
    const byBatch = new Map<string, { batch: string; exportedAt: string | null; rows: PayoutRow[] }>();
    for (const row of exported) {
      const key = row.batch ?? "(no batch)";
      const group = byBatch.get(key) ?? { batch: key, exportedAt: row.exportedAt, rows: [] };
      group.rows.push(row);
      byBatch.set(key, group);
    }
    return { pending, batches: [...byBatch.values()] };
  });
}

function sum(rows: PayoutRow[]): number {
  return rows.reduce((n, r) => n + r.payoutCents, 0);
}

export default async function AdminPayoutsPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireAdminPage();
  const search = await searchParams;
  const cfg = claimsConfig();
  if (!cfg) {
    return (
      <>
        <h1>Payouts</h1>
        <ServiceOff />
      </>
    );
  }

  let data: PayoutData | null;
  try {
    data = await loadPayouts(cfg.databaseUrl, cfg.encryptionKey);
  } catch (error) {
    pipelineLog("admin_payouts_failed", { code: errorCode(error) });
    data = null;
  }

  return (
    <>
      <h1>Payouts</h1>
      <p>
        Download the SEPA file, upload it in online banking, then mark each claim as paid out once the bank has executed the
        transfer.
      </p>
      <ActionResult search={search} />
      {!cfg.payout.iban ? (
        <p className="notice notice--warning" role="status">
          PAYOUT_IBAN is not set, so no SEPA file can be built.
        </p>
      ) : null}
      {!data ? (
        <DbUnavailable />
      ) : (
        <>
          <section aria-labelledby="pending-heading" className="admin-section">
            <h2 id="pending-heading">Ready to export ({data.pending.length})</h2>
            {data.pending.length === 0 ? (
              <p className="admin-empty">No paid claims waiting for a payout.</p>
            ) : (
              <>
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <caption className="visually-hidden">Paid claims not yet exported</caption>
                    <thead>
                      <tr>
                        <th scope="col">Reference</th>
                        <th scope="col">Received</th>
                        <th scope="col">IBAN</th>
                        <th scope="col" className="admin-num">
                          Payout
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.pending.map((r) => (
                        <tr key={r.id}>
                          <th scope="row">
                            <Link href={`/admin/claims/${r.id}`}>{r.reference}</Link>
                          </th>
                          <td>{fmtDateTime(r.receivedAt)}</td>
                          <td className="admin-mono">{r.maskedIban}</td>
                          <td className="admin-num">{formatCents(r.payoutCents)}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <th scope="row" colSpan={3}>
                          Total
                        </th>
                        <td className="admin-num">{formatCents(sum(data.pending))}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
                <form method="post" action="/api/admin/payouts/export" className="admin-export">
                  <button type="submit" className="btn btn-primary">
                    Download SEPA file
                  </button>
                  <p className="admin-muted">
                    The claims are marked as exported when the file is created. Reload this page after the download.
                  </p>
                </form>
              </>
            )}
          </section>

          <section aria-labelledby="exported-heading" className="admin-section">
            <h2 id="exported-heading">Exported, waiting for the bank</h2>
            {data.batches.length === 0 ? (
              <p className="admin-empty">Nothing exported is waiting.</p>
            ) : (
              data.batches.map((b) => (
                <div key={b.batch} className="admin-batch">
                  <h3>
                    Batch <span className="admin-mono">{b.batch}</span>{" "}
                    <span className="admin-muted">
                      exported {fmtDateTime(b.exportedAt)} · {b.rows.length} · {formatCents(sum(b.rows))}
                    </span>
                  </h3>
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <caption className="visually-hidden">Claims in batch {b.batch}</caption>
                      <thead>
                        <tr>
                          <th scope="col">Reference</th>
                          <th scope="col">IBAN</th>
                          <th scope="col" className="admin-num">
                            Payout
                          </th>
                          <th scope="col">
                            <span className="visually-hidden">Action</span>
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {b.rows.map((r) => (
                          <tr key={r.id}>
                            <th scope="row">
                              <Link href={`/admin/claims/${r.id}`}>{r.reference}</Link>
                            </th>
                            <td className="admin-mono">{r.maskedIban}</td>
                            <td className="admin-num">{formatCents(r.payoutCents)}</td>
                            <td>
                              <form method="post" action={`/api/admin/claims/${r.id}/paid-out`}>
                                <input type="hidden" name="return" value="payouts" />
                                <button type="submit" className="btn btn-small" aria-label={`Mark ${r.reference} paid out`}>
                                  Mark paid out
                                </button>
                              </form>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))
            )}
          </section>
        </>
      )}
    </>
  );
}
