import type { Metadata } from "next";
import Link from "next/link";
import { claimsConfig, type ClaimsConfig } from "@/lib/claims/config";
import { listMessages, type MessageView } from "@/lib/claims/messages";
import type { AgentPayload } from "@/lib/claims/types";
import { formatCents } from "@/lib/copy/format";
import { withDb } from "@/lib/pipeline/db";
import { errorCode, pipelineLog } from "@/lib/pipeline/log";
import { CLAIM_STATES } from "@/lib/pipeline/migrations";
import type { ClaimState } from "@/lib/pipeline/states";
import {
  DbUnavailable,
  firstParam,
  fmtDateTime,
  requireAdminPage,
  type Search,
  ServiceOff,
  STATE_LABELS,
  StateBadge,
} from "./_lib/shared";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Back office",
  robots: { index: false, follow: false, nocache: true },
};

interface ClaimListRow {
  id: string;
  reference: string | null;
  createdAt: string;
  firstName: string;
  journeyDate: string;
  train: string;
  estimatedCents: number | null;
  state: ClaimState;
  reviewReason: string | null;
}

interface DashboardData {
  counts: Map<ClaimState, number>;
  review: ClaimListRow[];
  claims: ClaimListRow[];
  unmatched: MessageView[];
}

const LIST_LIMIT = 200;

type RawRow = {
  id: string;
  reference: string | null;
  created_at: Date | string;
  payload: AgentPayload | string;
  state: ClaimState;
  review_reason: string | null;
};

function toRow(r: RawRow): ClaimListRow {
  const p = (typeof r.payload === "string" ? JSON.parse(r.payload) : r.payload) as Partial<AgentPayload>;
  return {
    id: r.id,
    reference: r.reference ?? p.reference ?? null,
    createdAt: new Date(r.created_at).toISOString(),
    firstName: p.passenger?.name ?? "",
    journeyDate: p.journey?.date ?? "",
    train: p.journey?.train ?? "",
    estimatedCents: typeof p.estimate?.estimatedCents === "number" ? p.estimate.estimatedCents : null,
    state: r.state,
    reviewReason: r.review_reason,
  };
}

const LIST_SQL = `SELECT id, reference, created_at, payload, state, review_reason FROM claims WHERE kind = 'agent'`;

async function loadDashboard(cfg: ClaimsConfig, stateFilter: ClaimState | null): Promise<DashboardData> {
  return withDb(cfg.databaseUrl, async (db) => {
    const counts = new Map<ClaimState, number>();
    const c = await db.query<{ state: ClaimState; n: number | string }>(
      "SELECT state, count(*) AS n FROM claims WHERE kind = 'agent' GROUP BY state",
    );
    for (const r of c.rows) counts.set(r.state, Number(r.n));

    const review = await db.query<RawRow>(`${LIST_SQL} AND state = 'needs_review' ORDER BY created_at DESC LIMIT ${LIST_LIMIT}`);
    const all = stateFilter
      ? await db.query<RawRow>(`${LIST_SQL} AND state = $1 ORDER BY created_at DESC LIMIT ${LIST_LIMIT}`, [stateFilter])
      : await db.query<RawRow>(`${LIST_SQL} ORDER BY created_at DESC LIMIT ${LIST_LIMIT}`);
    const unmatched = await listMessages(db, cfg.encryptionKey, null);
    return { counts, review: review.rows.map(toRow), claims: all.rows.map(toRow), unmatched };
  });
}

function ModeBanner({ cfg }: { cfg: ClaimsConfig }) {
  return (
    <section className={`admin-mode ${cfg.live ? "admin-mode--live" : "admin-mode--sandbox"}`} aria-label="Service mode">
      <p className="admin-mode-title">
        {cfg.live ? (
          <>
            <strong>LIVE</strong>: claims are emailed to Deutsche Bahn ({cfg.dbClaimsEmail}).
          </>
        ) : (
          <>
            <strong>SANDBOX</strong>: nothing reaches Deutsche Bahn or passengers.{" "}
            {cfg.sandboxEmail ? <>All emails go to {cfg.sandboxEmail}.</> : <>Emails are stored only, not sent.</>}
          </>
        )}
      </p>
      <ul className="admin-mode-list">
        <li>Sending {cfg.sendingEnabled ? "enabled" : "disabled"}</li>
        <li>AI reading (ANTHROPIC_API_KEY): {cfg.anthropicApiKey ? "configured" : "not configured"}</li>
        <li>Email sending (RESEND_API_KEY): {cfg.resendApiKey ? "configured" : "not configured"}</li>
      </ul>
    </section>
  );
}

function ClaimTable({ rows, caption }: { rows: ClaimListRow[]; caption: string }) {
  if (rows.length === 0) return <p className="admin-empty">No claims.</p>;
  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Reference</th>
            <th scope="col">Created</th>
            <th scope="col">First name</th>
            <th scope="col">Journey</th>
            <th scope="col" className="admin-num">
              Estimate
            </th>
            <th scope="col">State</th>
            <th scope="col">Review reason</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <th scope="row">
                <Link href={`/admin/claims/${r.id}`}>{r.reference ?? r.id.slice(0, 8)}</Link>
              </th>
              <td>{fmtDateTime(r.createdAt)}</td>
              <td>{r.firstName}</td>
              <td>
                {r.journeyDate} {r.train ? `· ${r.train}` : ""}
              </td>
              <td className="admin-num">{r.estimatedCents === null ? "—" : formatCents(r.estimatedCents)}</td>
              <td>
                <StateBadge state={r.state} />
              </td>
              <td>{r.reviewReason ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<Search> }) {
  await requireAdminPage();
  const search = await searchParams;
  const rawState = firstParam(search.state);
  const stateFilter = (CLAIM_STATES as readonly string[]).includes(rawState ?? "") ? (rawState as ClaimState) : null;

  const cfg = claimsConfig();
  if (!cfg) {
    return (
      <>
        <h1>Dashboard</h1>
        <ServiceOff />
      </>
    );
  }

  let data: DashboardData | null;
  try {
    data = await loadDashboard(cfg, stateFilter);
  } catch (error) {
    pipelineLog("admin_dashboard_failed", { code: errorCode(error) });
    data = null;
  }

  return (
    <>
      <h1>Dashboard</h1>
      <ModeBanner cfg={cfg} />
      {!data ? (
        <DbUnavailable />
      ) : (
        <>
          <section aria-labelledby="counts-heading" className="admin-section">
            <h2 id="counts-heading">Claims by state</h2>
            <ul className="admin-counts">
              {CLAIM_STATES.filter((s) => data.counts.has(s)).map((s) => (
                <li key={s}>
                  <Link href={`/admin?state=${s}`} aria-current={stateFilter === s ? "true" : undefined}>
                    <span className="admin-count-n">{data.counts.get(s)}</span> {STATE_LABELS[s]}
                  </Link>
                </li>
              ))}
              {data.counts.size === 0 ? <li>No agent claims yet.</li> : null}
            </ul>
          </section>

          <section aria-labelledby="review-heading" className="admin-section">
            <h2 id="review-heading">Needs review ({data.counts.get("needs_review") ?? 0})</h2>
            <ClaimTable rows={data.review} caption="Claims that need review" />
          </section>

          <section aria-labelledby="all-heading" className="admin-section">
            <h2 id="all-heading">{stateFilter ? `Claims: ${STATE_LABELS[stateFilter]}` : "All claims"}</h2>
            <form method="get" action="/admin" className="admin-filter">
              <div className="field">
                <label className="field-label" htmlFor="state-filter">
                  Filter by state
                </label>
                <select id="state-filter" name="state" className="field-control field-select" defaultValue={stateFilter ?? ""}>
                  <option value="">All states</option>
                  {CLAIM_STATES.map((s) => (
                    <option key={s} value={s}>
                      {STATE_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>
              <button type="submit" className="btn btn-secondary">
                Apply
              </button>
              {stateFilter ? <Link href="/admin">Clear filter</Link> : null}
            </form>
            <ClaimTable rows={data.claims} caption={stateFilter ? `Claims in state ${STATE_LABELS[stateFilter]}` : "All claims"} />
            {data.claims.length >= LIST_LIMIT ? <p className="admin-muted">Showing the newest {LIST_LIMIT}.</p> : null}
          </section>

          <section aria-labelledby="unmatched-heading" className="admin-section">
            <h2 id="unmatched-heading">Unmatched inbound emails ({data.unmatched.length})</h2>
            {data.unmatched.length === 0 ? (
              <p className="admin-empty">None.</p>
            ) : (
              <ul className="admin-thread">
                {data.unmatched.map((m) => (
                  <li key={m.id} className="admin-message admin-message--in">
                    <details>
                      <summary>
                        <span className="admin-message-subject">{m.subject || "(no subject)"}</span>{" "}
                        <span className="admin-muted">
                          from {m.from} · {fmtDateTime(m.createdAt)}
                        </span>
                      </summary>
                      <dl className="admin-meta">
                        <div>
                          <dt>To</dt>
                          <dd>{m.to}</dd>
                        </div>
                      </dl>
                      <pre className="admin-pre">{m.text}</pre>
                      {m.classification ? (
                        <pre className="admin-pre admin-pre--json">{JSON.stringify(m.classification, null, 2)}</pre>
                      ) : null}
                    </details>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </>
  );
}
