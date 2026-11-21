"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { reviewView } from "@/components/journey/derive";
import { JourneyTrack } from "@/components/journey/JourneyTrack";
import { useCopy } from "@/lib/i18n/client";
import {
  AUTHORITY_TEXT_VERSION,
  DEMO_PERSONAS,
  DEMO_STATIONS,
  type DemoClaimInput,
  evaluateDemoJourney,
} from "@/lib/pipeline/demo";
import { MOCK_SCENARIOS, type MockScenario } from "@/lib/pipeline/providers/mock";
import { berlinToday } from "@/lib/rules/dates";

const FARES = ["49,90", "80,00", "129,00", "16,02", "15,96"];
const DELAYS = [65, 87, 125, 45];

type DemoData = Omit<DemoClaimInput, "submissionKey" | "authority">;

function pick<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)]!;
}

function generate(today: string): DemoData {
  const origin = pick(DEMO_STATIONS);
  let destination = pick(DEMO_STATIONS);
  while (destination === origin) destination = pick(DEMO_STATIONS);
  // A random recent day within the last three weeks.
  const daysAgo = 1 + Math.floor(Math.random() * 20);
  const date = new Date(`${today}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - daysAgo);
  return {
    personaId: pick(DEMO_PERSONAS).id,
    journey: {
      date: date.toISOString().slice(0, 10),
      train: `${pick(["ICE", "IC"])} ${100 + Math.floor(Math.random() * 900)}`,
      origin,
      destination,
      fare: "80,00",
      delayMinutes: 87,
    },
    scenario: "accept",
  };
}

/** Deterministic first render (server and client must match); "Neue Demo-Daten" randomises. */
function initialData(today: string): DemoData {
  const date = new Date(`${today}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 7);
  return {
    personaId: "erika",
    journey: {
      date: date.toISOString().slice(0, 10),
      train: "ICE 597",
      origin: "Köln Hbf",
      destination: "Berlin Hbf",
      fare: "80,00",
      delayMinutes: 87,
    },
    scenario: "accept",
  };
}

interface Props {
  recipient: string;
  authority: string;
}

/** Review screen for a synthetic claim, then the binding submit action. */
export function DemoSubmission({ recipient, authority }: Props) {
  const { pipeline: copy, fmt, chrome, journey } = useCopy();
  const router = useRouter();
  const [today] = useState(() => berlinToday());
  const [data, setData] = useState<DemoData>(() => initialData(today));
  const [submissionKey, setSubmissionKey] = useState(() => crypto.randomUUID());
  const [authorized, setAuthorized] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [authorityError, setAuthorityError] = useState(false);
  const messageRef = useRef<HTMLParagraphElement>(null);

  const persona = DEMO_PERSONAS.find((p) => p.id === data.personaId)!;
  const result = useMemo(
    () =>
      evaluateDemoJourney(
        { ...data, submissionKey, authority: { accepted: true, textVersion: AUTHORITY_TEXT_VERSION } },
        today,
      ),
    [data, submissionKey, today],
  );
  const eligible = result.kind === "eligible_estimate" ? result : null;

  /** Any change to the reviewed payload needs a new authorization and a new submission key. */
  function change(next: DemoData) {
    setData(next);
    setSubmissionKey(crypto.randomUUID());
    setAuthorized(false);
    setMessage("");
  }

  async function submit() {
    if (!authorized) {
      setAuthorityError(true);
      document.getElementById("demo-authority")?.focus();
      return;
    }
    if (!eligible) return;
    setBusy(true);
    setMessage("");
    try {
      const body: DemoClaimInput = {
        ...data,
        submissionKey,
        authority: { accepted: true, textVersion: AUTHORITY_TEXT_VERSION },
      };
      const response = await fetch("/api/claims", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await response.json().catch(() => ({}))) as { statusToken?: string; error?: string };
      if (response.ok && json.statusToken) {
        router.push(`/status/${json.statusToken}`);
        return;
      }
      const key = (json.error ?? "generic") as keyof typeof copy.errors;
      setMessage(copy.errors[key] ?? copy.errors.generic);
    } catch {
      setMessage(copy.errors.generic);
    } finally {
      setBusy(false);
      messageRef.current?.focus();
    }
  }

  return (
    <div className="demo">
      <JourneyTrack view={reviewView(busy, journey)} />
      <div className="button-row">
        <button type="button" className="btn btn-secondary" onClick={() => change(generate(today))}>
          {copy.regenerate}
        </button>
      </div>

      <div className="field-grid">
        <div className="field">
          <label className="field-label" htmlFor="demo-fare">
            {copy.fareLabel}
          </label>
          <select
            id="demo-fare"
            className="field-control field-select"
            value={data.journey.fare}
            onChange={(e) => change({ ...data, journey: { ...data.journey, fare: e.target.value } })}
          >
            {FARES.map((f) => (
              <option key={f} value={f}>
                {f} €
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="demo-delay">
            {copy.delayLabel}
          </label>
          <select
            id="demo-delay"
            className="field-control field-select"
            value={String(data.journey.delayMinutes)}
            onChange={(e) => change({ ...data, journey: { ...data.journey, delayMinutes: Number(e.target.value) } })}
          >
            {DELAYS.map((d) => (
              <option key={d} value={String(d)}>
                {d} Minuten
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="field">
        <label className="field-label" htmlFor="demo-scenario">
          {copy.scenarioLabel}
        </label>
        <select
          id="demo-scenario"
          className="field-control field-select"
          value={data.scenario}
          onChange={(e) => change({ ...data, scenario: e.target.value as MockScenario })}
        >
          {MOCK_SCENARIOS.map((s) => (
            <option key={s} value={s}>
              {copy.scenarios[s]}
            </option>
          ))}
        </select>
      </div>

      <section className="card demo-review" aria-labelledby="review-title">
        <h2 id="review-title">{copy.reviewTitle}</h2>
        <p className="field-hint">{copy.reviewIntro}</p>
        <dl className="review-list">
          <div>
            <dt>{copy.review.recipient}</dt>
            <dd>{recipient}</dd>
          </div>
          <div>
            <dt>{copy.review.passenger}</dt>
            <dd>{persona.name}</dd>
          </div>
          <div>
            <dt>{copy.review.email}</dt>
            <dd>{persona.email}</dd>
          </div>
          <div>
            <dt>{copy.review.journey}</dt>
            <dd>
              {fmt.date(data.journey.date)} · {data.journey.train} · {data.journey.origin} →{" "}
              {data.journey.destination}
            </dd>
          </div>
          <div>
            <dt>{copy.review.delay}</dt>
            <dd>{chrome.minutesUnit(data.journey.delayMinutes)}</dd>
          </div>
          <div>
            <dt>{copy.review.fare}</dt>
            <dd>{data.journey.fare} €</dd>
          </div>
          <div>
            <dt>{copy.review.estimate}</dt>
            <dd data-testid="demo-estimate">
              {eligible ? `${fmt.money(eligible.estimatedCents)} (${eligible.ratePercent} %)` : "–"}
            </dd>
          </div>
          <div>
            <dt>{copy.review.payout}</dt>
            <dd>{copy.review.payoutValue}</dd>
          </div>
          <div>
            <dt>{copy.review.rules}</dt>
            <dd>{result.rulesVersion}</dd>
          </div>
        </dl>

        {!eligible ? <p className="notice notice--warning">{copy.notEligible}</p> : null}

        <fieldset className={`field-radios${authorityError && !authorized ? " field--invalid" : ""}`}>
          <legend className="field-label">{copy.authorityLegend}</legend>
          {authorityError && !authorized ? (
            <p className="field-error" id="demo-authority-error">
              {copy.authorityRequired}
            </p>
          ) : null}
          <label className="checkbox-line" htmlFor="demo-authority">
            <input
              id="demo-authority"
              type="checkbox"
              checked={authorized}
              aria-describedby={authorityError && !authorized ? "demo-authority-error" : undefined}
              onChange={(e) => {
                setAuthorized(e.target.checked);
                setAuthorityError(false);
              }}
            />
            <span>
              {authority} <strong>{copy.authorityDemoNote}</strong>
            </span>
          </label>
        </fieldset>

        <button
          type="button"
          className="btn btn-primary btn-large"
          onClick={submit}
          disabled={busy || !eligible}
          aria-disabled={busy || !eligible}
        >
          {busy ? copy.submitting : copy.submit}
        </button>
        <p className="lookup-status" role="alert" tabIndex={-1} ref={messageRef}>
          {message}
        </p>
      </section>
    </div>
  );
}
