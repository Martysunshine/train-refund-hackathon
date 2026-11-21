"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { type PipelineState, pipelineView } from "@/components/journey/derive";
import { JourneyTrack } from "@/components/journey/JourneyTrack";
import { useCopy } from "@/lib/i18n/client";
import type { ClaimStatusView } from "@/lib/pipeline/claims";
import { ACTIVE_STATES, type ClaimState } from "@/lib/pipeline/states";

interface Props {
  token: string;
  initial: ClaimStatusView;
}

const PROBLEM_STATES: ClaimState[] = ["failed", "rejected", "needs_reconciliation", "needs_review"];

/** Journey-line positions for states the journey view does not know yet. */
function journeyState(state: ClaimState): PipelineState {
  if (state === "received") return "reviewed";
  if (state === "needs_review") return "queued";
  if (state === "paid_out") return "paid";
  return state;
}
const POLL_MS = 1500;
const MAX_POLLS = 40;


/** Private claim status with polling while the pipeline is still working. */
export function ClaimStatus({ token, initial }: Props) {
  const { pipeline: copy, fmt, chrome, journey, claims } = useCopy();
  const agentStates = claims.status.states;
  const stateText = (st: ClaimState) =>
    view.kind === "agent" ? agentStates[st] : ((copy.states as Partial<Record<ClaimState, { label: string; body: string }>>)[st] ?? agentStates[st]);
  const [view, setView] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [revoked, setRevoked] = useState(false);
  const polls = useRef(0);
  const base = `/api/claims/${token}`;

  const post = useCallback(
    async (path: string, body?: unknown): Promise<Response> =>
      fetch(`${base}${path}`, {
        method: "POST",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        cache: "no-store",
      }),
    [base],
  );

  const refresh = useCallback(async () => {
    try {
      const response = await post("/refresh");
      if (response.ok) setView((await response.json()) as ClaimStatusView);
    } catch {
      // Keep the last confirmed view.
    }
  }, [post]);

  const active = ACTIVE_STATES.includes(view.state);
  useEffect(() => {
    if (!active || revoked || polls.current >= MAX_POLLS) return;
    const timer = setTimeout(() => {
      polls.current += 1;
      void refresh();
    }, POLL_MS);
    return () => clearTimeout(timer);
  }, [active, revoked, refresh, view]);

  async function act(path: string, body?: unknown, failure = copy.errors.generic) {
    setBusy(true);
    setMessage("");
    try {
      const response = await post(path, body);
      if (!response.ok) {
        setMessage(failure);
        return false;
      }
      return true;
    } catch {
      setMessage(failure);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    const response = await post("/cancel").catch(() => null);
    if (response?.ok) setView((await response.json()) as ClaimStatusView);
    else setMessage(copy.status.cancelFailed);
  }

  async function simulate(decision: "approved" | "rejected" | "paid") {
    if (await act("/simulate", { decision })) {
      polls.current = 0;
      await refresh();
    }
  }

  async function revoke() {
    if (await act("/revoke")) {
      setRevoked(true);
      setMessage(copy.status.revoked);
    }
  }

  if (revoked) {
    return (
      <div>
        <p role="status">{copy.status.revoked}</p>
        <p>
          <Link href="/">{copy.backToCalculator}</Link>
        </p>
      </div>
    );
  }

  const state = stateText(view.state);
  const p = view.payload;
  const agentPayload = "fee" in p ? p : null;
  const pct = view.feeBps === null ? "" : String(view.feeBps / 100);

  return (
    <div className="claim-status" data-claim-state={view.state}>
      <JourneyTrack view={pipelineView(journeyState(view.state), journey)} />
      <p>
        <span
          className={`status-badge${PROBLEM_STATES.includes(view.state) ? " status-badge--problem" : ""}`}
          data-testid="claim-state"
        >
          {state.label}
        </span>
      </p>
      <p role="status" aria-live="polite">
        {state.body}
      </p>
      {view.kind === "agent" && view.reference ? (
        <p>
          {claims.status.reference}: <strong data-testid="claim-reference">{view.reference}</strong>
        </p>
      ) : view.externalRef ? (
        <p>
          {copy.status.reference}: <strong>{view.externalRef}</strong>
        </p>
      ) : null}

      {agentPayload ? (
        <dl className="review-list claim-amounts">
          <div>
            <dt>{view.settlement?.receivedCents ? claims.status.amounts.received : claims.status.amounts.estimate}</dt>
            <dd>{fmt.money(view.settlement?.receivedCents ?? view.settlement?.decidedCents ?? agentPayload.estimate.estimatedCents)}</dd>
          </div>
          <div>
            <dt>{claims.status.amounts.fee(pct)}</dt>
            <dd>{fmt.money(view.settlement?.feeCents ?? agentPayload.fee.feeCents)}</dd>
          </div>
          <div>
            <dt>{claims.status.amounts.payout}</dt>
            <dd data-testid="claim-payout">{fmt.money(view.settlement?.payoutCents ?? agentPayload.fee.payoutCents)}</dd>
          </div>
        </dl>
      ) : null}

      <div className="button-row">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            polls.current = 0;
            await refresh();
            setBusy(false);
          }}
        >
          {busy ? copy.status.refreshing : copy.status.refresh}
        </button>
        {view.canCancel ? (
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={cancel}>
            {copy.status.cancel}
          </button>
        ) : null}
      </div>
      {view.canCancel ? <p className="field-hint">{copy.status.cancelHint}</p> : null}

      {view.synthetic && (view.state === "submitted" || view.state === "approved") ? (
        <section className="card" aria-labelledby="simulate-title">
          <h2 id="simulate-title">{copy.status.simulateTitle}</h2>
          <p className="field-hint">{copy.status.simulateNote}</p>
          <div className="button-row">
            {view.state === "submitted" ? (
              <>
                <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => simulate("approved")}>
                  {copy.status.simulate.approved}
                </button>
                <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => simulate("rejected")}>
                  {copy.status.simulate.rejected}
                </button>
              </>
            ) : (
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => simulate("paid")}>
                {copy.status.simulate.paid}
              </button>
            )}
          </div>
        </section>
      ) : null}

      <p className="lookup-status" role="alert">
        {message}
      </p>

      <h2>{copy.status.timeline}</h2>
      <ol className="status-timeline">
        {view.events.map((e, i) => {
          const last = i === view.events.length - 1;
          return (
            <li key={`${e.at}-${i}`} className={`status-step ${last ? "status-step--current" : "status-step--done"}`}>
              <span className="status-step-label">{stateText(e.to).label}</span>
              <time className="status-step-time" dateTime={e.at}>
                {fmt.dateTime(e.at)}
              </time>
            </li>
          );
        })}
      </ol>

      <h2>{copy.status.summary}</h2>
      <dl className="review-list">
        <div>
          <dt>{copy.review.passenger}</dt>
          <dd>{p.passenger.name}</dd>
        </div>
        <div>
          <dt>{copy.review.journey}</dt>
          <dd>
            {fmt.date(p.journey.date)} · {p.journey.train} · {p.journey.origin} → {p.journey.destination}
          </dd>
        </div>
        <div>
          <dt>{copy.review.delay}</dt>
          <dd>{chrome.minutesUnit(p.journey.arrivalDelayMinutes)}</dd>
        </div>
        <div>
          <dt>{copy.review.estimate}</dt>
          <dd>
            {fmt.money(p.estimate.estimatedCents)} ({p.estimate.ratePercent} % · {fmt.money(p.fareCents)})
          </dd>
        </div>
        <div>
          <dt>{copy.review.rules}</dt>
          <dd>{p.rulesVersion}</dd>
        </div>
      </dl>

      <p className="field-hint">{copy.status.privateNote}</p>
      {view.kind === "agent" ? (
        <p>
          <Link className="btn btn-secondary" href="/#rechner">
            {claims.intake.anotherClaim}
          </Link>
        </p>
      ) : null}
      <p className="field-hint">{copy.status.support}</p>

      {confirmRevoke ? (
        <div className="notice notice--info">
          <p>{copy.status.revokeConfirm}</p>
          <div className="button-row">
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={revoke}>
              {copy.status.revokeYes}
            </button>
            <button type="button" className="btn btn-link" onClick={() => setConfirmRevoke(false)}>
              {chrome.cancel}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="btn btn-link" onClick={() => setConfirmRevoke(true)}>
          {copy.status.revoke}
        </button>
      )}
    </div>
  );
}
