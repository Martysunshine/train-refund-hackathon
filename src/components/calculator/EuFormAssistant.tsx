"use client";

import { useState } from "react";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { useCopy } from "@/lib/i18n/client";
import { EU_FORM_EMAIL, euFormMailto, OFFICIAL_LINKS } from "@/lib/routes/official-links";
import type { FilingRouteKey } from "@/lib/routes/select-route";
import type { Disruption, RatePercent } from "@/lib/rules/types";
import { CopyField } from "./CopyField";

export interface PrefillSeed {
  journeyDate: string;
  fareCents: number;
  ratePercent: RatePercent;
  disruption: Disruption;
}

interface Props {
  seed: PrefillSeed;
  onRouteOpen: (route: FilingRouteKey) => void;
}

type PrefillState = "idle" | "working" | "done" | "failed";

interface PrefillInputs {
  origin: string;
  destination: string;
  train: string;
  scheduledDeparture: string;
  scheduledArrival: string;
  actualArrival: string;
  bookingNumber: string;
  missedConnectionStation: string;
}

const EMPTY_INPUTS: PrefillInputs = {
  origin: "",
  destination: "",
  train: "",
  scheduledDeparture: "",
  scheduledArrival: "",
  actualArrival: "",
  bookingNumber: "",
  missedConnectionStation: "",
};

function downloadBlob(bytes: Uint8Array, filename: string) {
  const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Secondary filing path: the passenger completes the official EU form and sends it
 * from their own mail client. The optional prefill runs locally; nothing is uploaded.
 */
export function EuFormAssistant({ seed, onRouteOpen }: Props) {
  const { euForm: copy, chrome } = useCopy();
  const [inputs, setInputs] = useState<PrefillInputs>(EMPTY_INPUTS);
  const [state, setState] = useState<PrefillState>("idle");
  const [timeErrors, setTimeErrors] = useState<Partial<Record<keyof PrefillInputs, boolean>>>({});

  const update = (key: keyof PrefillInputs) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setInputs((prev) => ({ ...prev, [key]: e.target.value }));

  async function handlePrefill() {
    const { normaliseTime, prefillEuForm } = await import("@/lib/eu-form/prefill");
    const errors: Partial<Record<keyof PrefillInputs, boolean>> = {};
    for (const key of ["scheduledDeparture", "scheduledArrival", "actualArrival"] as const) {
      if (inputs[key].trim() !== "" && normaliseTime(inputs[key]) === null) errors[key] = true;
    }
    setTimeErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setState("working");
    try {
      const { TEMPLATE_PATH } = await import("@/lib/eu-form/template");
      const response = await fetch(TEMPLATE_PATH, { credentials: "omit" });
      if (!response.ok) throw new Error("template unavailable");
      const bytes = await prefillEuForm(await response.arrayBuffer(), { ...seed, ...inputs });
      downloadBlob(bytes, "EU-Antragsformular-vorausgefuellt.pdf");
      onRouteOpen("eu_form");
      setState("done");
    } catch {
      setState("failed");
    }
  }

  const timeField = (key: "scheduledDeparture" | "scheduledArrival" | "actualArrival", label: string) => (
    <div className={`field field--short${timeErrors[key] ? " field--invalid" : ""}`}>
      <label className="field-label" htmlFor={`eu-${key}`}>
        {label} <span className="field-optional">({copy.prefill.optional})</span>
      </label>
      {timeErrors[key] ? (
        <p className="field-error" id={`eu-${key}-error`}>
          {copy.prefill.timeError}
        </p>
      ) : null}
      <input
        id={`eu-${key}`}
        className="field-control"
        inputMode="numeric"
        autoComplete="off"
        placeholder="HH:MM"
        value={inputs[key]}
        aria-invalid={timeErrors[key] ? true : undefined}
        aria-describedby={timeErrors[key] ? `eu-${key}-error` : undefined}
        onChange={update(key)}
      />
    </div>
  );

  const textField = (key: keyof PrefillInputs, label: string) => (
    <div className="field">
      <label className="field-label" htmlFor={`eu-${key}`}>
        {label} <span className="field-optional">({copy.prefill.optional})</span>
      </label>
      <input
        id={`eu-${key}`}
        className="field-control"
        autoComplete="off"
        spellCheck={false}
        maxLength={80}
        value={inputs[key]}
        onChange={update(key)}
      />
    </div>
  );

  return (
    <details className="eu-form">
      <summary className="eu-form-summary">{copy.summary}</summary>
      <div className="eu-form-body">
        <p>{copy.intro}</p>
        <p className="notice notice--info">{copy.once}</p>
        {chrome.euFormLanguageNote ? <p className="field-hint">{chrome.euFormLanguageNote}</p> : null}

        <ol className="checklist">
          <li>
            <h3 className="checklist-title">{copy.steps.download.title}</h3>
            <p>{copy.steps.download.body}</p>
            <p className="checklist-actions">
              <ExternalLink
                href={OFFICIAL_LINKS.ecFormPdfDe}
                className="btn btn-secondary"
                onOpen={() => onRouteOpen("eu_form")}
              >
                {copy.steps.download.action}
              </ExternalLink>
              <ExternalLink href={OFFICIAL_LINKS.ecFormPage} className="text-link">
                {copy.steps.download.original}
              </ExternalLink>
            </p>

            <details className="eu-prefill">
              <summary>{copy.prefill.title}</summary>
              <div className="eu-prefill-body">
                <p className="field-hint">{copy.prefill.intro}</p>
                <div className="field-grid">
                  {textField("origin", copy.prefill.origin)}
                  {textField("destination", copy.prefill.destination)}
                  {textField("train", copy.prefill.train)}
                  {textField("bookingNumber", copy.prefill.bookingNumber)}
                  {timeField("scheduledDeparture", copy.prefill.scheduledDeparture)}
                  {timeField("scheduledArrival", copy.prefill.scheduledArrival)}
                  {timeField("actualArrival", copy.prefill.actualArrival)}
                  {seed.disruption === "missed_connection"
                    ? textField("missedConnectionStation", chrome.missedConnectionStation)
                    : null}
                </div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handlePrefill}
                  disabled={state === "working"}
                >
                  {state === "working" ? copy.prefill.working : copy.prefill.action}
                </button>
                <p className="prefill-status" role="status">
                  {state === "done" ? copy.prefill.done : state === "failed" ? copy.prefill.failed : ""}
                </p>
              </div>
            </details>
          </li>
          <li>
            <h3 className="checklist-title">{copy.steps.attach.title}</h3>
            <p>{copy.steps.attach.body(EU_FORM_EMAIL.acceptedFormats.join(", "))}</p>
          </li>
          <li>
            <h3 className="checklist-title">{copy.steps.email.title}</h3>
            <p>{copy.steps.email.body}</p>
            <p className="checklist-actions">
              <a className="btn btn-secondary" href={euFormMailto()} onClick={() => onRouteOpen("eu_email")}>
                {copy.steps.email.action}
              </a>
            </p>
            <p className="field-hint">{copy.noMailClient}</p>
            <div className="copy-fields">
              <CopyField id="eu-recipient" label={copy.recipientLabel} value={EU_FORM_EMAIL.recipient} />
              <CopyField id="eu-subject" label={copy.subjectLabel} value={EU_FORM_EMAIL.subject} />
            </div>
          </li>
          <li>
            <h3 className="checklist-title">{copy.steps.send.title}</h3>
            <p>{copy.steps.send.body}</p>
          </li>
        </ol>
        <p>
          <ExternalLink href={OFFICIAL_LINKS.dbEuFormFaq} className="text-link">
            {copy.instructionsLink}
          </ExternalLink>
        </p>
      </div>
    </details>
  );
}
