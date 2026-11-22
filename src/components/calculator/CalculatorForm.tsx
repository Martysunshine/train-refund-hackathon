"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ClaimEmailPanel } from "@/components/flow/ClaimEmailPanel";
import { deriveJourney } from "@/components/journey/derive";
import { EMPTY_JOURNEY, type JourneyDetails } from "@/lib/ticket/journey";
import { JourneyTrack } from "@/components/journey/JourneyTrack";
import { useCopy } from "@/lib/i18n/client";
import type { ClientFeatures } from "@/lib/config/env";
import { useFunnel } from "@/lib/analytics/use-funnel";
import type { FilingRouteKey } from "@/lib/routes/select-route";
import { berlinToday } from "@/lib/rules/dates";
import { evaluate } from "@/lib/rules/evaluate";
import {
  REIMBURSEMENT_STATES,
  TICKET_TYPES,
  type ClaimFacts,
  type DelaySource,
  type EvaluationResult,
  type FieldError,
  type FieldName,
  type TriState,
} from "@/lib/rules/types";
import { DelayLookup } from "./DelayLookup";
import { ErrorSummary } from "./ErrorSummary";
import { RadioGroup, SelectField, TextField } from "./fields";
import {
  branchResult,
  EMPTY_FORM,
  FIELD_IDS,
  type FormValues,
  OUTCOME_OPTIONS,
  toFacts,
  visibility,
} from "./form-model";
import { announcement, ResultPanel } from "./ResultPanel";

interface Props {
  features: ClientFeatures;
  /** Answers and journey details read from a ticket photo. */
  initial?: { values: FormValues; journey: JourneyDetails };
  email: string;
  onEmailChange: (email: string) => void;
  /** Back to the two ways in. Shown top left, opposite the step count. */
  onBack?: () => void;
}

/**
 * The calculator, by hand. All passenger input lives in this component's memory: nothing is
 * written to the URL, browser storage, logs or analytics, and nothing leaves the browser until
 * the passenger asks for the claim by email.
 */
export function CalculatorForm({ features, initial, email, onEmailChange, onBack }: Props) {
  const t = useCopy();
  const copy = t.form;
  const fieldErrorMessage = t.fieldErrorMessage;
  const TRI: { value: TriState; label: string }[] = [
    { value: "yes", label: copy.triState.yes },
    { value: "no", label: copy.triState.no },
    { value: "unsure", label: copy.triState.unsure },
  ];
  const [today] = useState(() => berlinToday());
  const [values, setValues] = useState<FormValues>(initial?.values ?? EMPTY_FORM);
  const [delaySource, setDelaySource] = useState<DelaySource>("passenger");
  const [submitted, setSubmitted] = useState<{ result: EvaluationResult; values: FormValues; delaySource: DelaySource } | null>(null);
  const [errors, setErrors] = useState<FieldError[]>([]);
  const [errorVersion, setErrorVersion] = useState(0);
  const [resultVersion, setResultVersion] = useState(0);
  const [handoffOpened, setHandoffOpened] = useState(false);
  const [announce, setAnnounce] = useState("");
  const started = useRef(false);
  const errorSummaryRef = useRef<HTMLDivElement>(null);
  const resultHeadingRef = useRef<HTMLHeadingElement>(null);
  const { track, newAttempt } = useFunnel(features.analytics);

  /** Engine facts derived from the form (read by the journey-progress design layer). */
  const facts: ClaimFacts = useMemo(() => toFacts(values, delaySource), [values, delaySource]);
  const visible = visibility(values, today);
  const early = branchResult(values, today);
  const result: EvaluationResult | null = early ?? submitted?.result ?? null;
  const stale = early === null && submitted !== null && submitted.values !== values;
  /** Facts the shown result was computed from (the submitted snapshot, not live edits). */
  const resultFacts: ClaimFacts = early || !submitted ? facts : toFacts(submitted.values, submitted.delaySource);

  // Count the early-routed result like any other result type.
  useEffect(() => {
    if (early) track(`estimate_${early.kind}`);
  }, [early, track]);

  useEffect(() => {
    if (errorVersion > 0) errorSummaryRef.current?.focus();
  }, [errorVersion]);

  useEffect(() => {
    if (resultVersion > 0) resultHeadingRef.current?.focus();
  }, [resultVersion]);

  function set<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    if (!started.current) {
      started.current = true;
      track("form_start");
    }
    if (key === "delay") setDelaySource("passenger");
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  function errorFor(field: FieldName): string | undefined {
    const e = errors.find((x) => x.field === field);
    return e ? fieldErrorMessage(e.field, e.code) : undefined;
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const evaluated = evaluate(toFacts(values, delaySource), { today });
    if (evaluated.kind === "needs_information" && evaluated.reason === "invalid_or_missing") {
      setErrors(evaluated.errors);
      setErrorVersion((v) => v + 1);
      setAnnounce("");
      track("estimate_needs_information");
      return;
    }
    setErrors([]);
    setSubmitted({ result: evaluated, values, delaySource });
    setHandoffOpened(false);
    setResultVersion((v) => v + 1);
    setAnnounce(announcement(evaluated, t));
    track(`estimate_${evaluated.kind}`);
  }

  function handleReset() {
    setValues(EMPTY_FORM);
    setDelaySource("passenger");
    setSubmitted(null);
    setErrors([]);
    setHandoffOpened(false);
    setAnnounce("");
    started.current = false;
    newAttempt();
    document.getElementById(FIELD_IDS.ticketType)?.focus();
  }

  function handleRouteOpen(route: FilingRouteKey) {
    setHandoffOpened(true);
    track(`route_open_${route}`);
  }

  const outcomeOptions = OUTCOME_OPTIONS.map((o) => ({ value: o, label: copy.outcome.options[o] }));
  const ticketOptions = TICKET_TYPES.map((t) => ({ value: t, label: copy.ticketType.options[t] }));
  const reimbursementOptions = REIMBURSEMENT_STATES.map((r) => ({
    value: r,
    label: copy.fareReimbursement.options[r],
  }));
  const extraordinaryOptions = TRI.map((o) => ({ ...o, label: copy.extraordinary.options[o.value] }));

  return (
    <div className="calc" data-handoff-opened={handoffOpened ? "true" : "false"} data-result-kind={result?.kind ?? ""}>
      {onBack ? (
        <button type="button" className="btn btn-link calc-back" onClick={onBack} data-testid="back">
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
            <path d="M13 8H3M7 4 3 8l4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {t.start.back}
        </button>
      ) : null}
      <JourneyTrack sticky view={deriveJourney({ facts, visible, errors, result, stale, handoffOpened }, t.journey)} />
      <form className="calc-form" noValidate onSubmit={handleSubmit} aria-describedby="calc-intro">
        <p className="calc-intro" id="calc-intro">
          {copy.intro}
        </p>

        {errors.length > 0 ? <ErrorSummary ref={errorSummaryRef} errors={errors} /> : null}

        <fieldset className="calc-section">
          <legend className="calc-section-title">{copy.sections.case}</legend>
          <SelectField
            id={FIELD_IDS.ticketType}
            label={copy.ticketType.label}
            hint={copy.ticketType.hint}
            placeholder={copy.ticketType.placeholder}
            options={ticketOptions}
            value={values.ticketType}
            error={errorFor("ticketType")}
            onChange={(v) => set("ticketType", v)}
          />
          <SelectField
            id={FIELD_IDS.outcome}
            label={copy.outcome.label}
            placeholder={copy.outcome.placeholder}
            options={outcomeOptions}
            value={values.outcome}
            error={errorFor("outcome")}
            onChange={(v) => set("outcome", v)}
          />
        </fieldset>

        {visible.journey ? (
          <>
            <fieldset className="calc-section">
              <legend className="calc-section-title">{copy.sections.journey}</legend>
              <div className="field-grid">
                <TextField
                  id={FIELD_IDS.fare}
                  label={copy.fare.label}
                  hint={copy.fare.hint}
                  inputMode="decimal"
                  width="medium"
                  suffix="€"
                  value={values.fare}
                  error={errorFor("fare")}
                  onChange={(v) => set("fare", v)}
                />
                <TextField
                  id={FIELD_IDS.journeyDate}
                  label={copy.journeyDate.label}
                  hint={copy.journeyDate.hint}
                  type="date"
                  width="medium"
                  max={today}
                  value={values.journeyDate}
                  error={errorFor("journeyDate")}
                  onChange={(v) => set("journeyDate", v)}
                />
              </div>
              <TextField
                id={FIELD_IDS.arrivalDelayMinutes}
                label={copy.delay.label}
                hint={copy.delay.hint}
                inputMode="numeric"
                width="short"
                suffix={copy.delay.suffix}
                value={values.delay}
                error={errorFor("arrivalDelayMinutes")}
                onChange={(v) => set("delay", v)}
              />
              {features.delayLookup ? (
                <DelayLookup
                  journeyDate={values.journeyDate}
                  today={today}
                  onApply={(minutes) => {
                    set("delay", String(minutes));
                    setDelaySource("archive");
                  }}
                />
              ) : null}
            </fieldset>

            <fieldset className="calc-section">
              <legend className="calc-section-title">{copy.sections.context}</legend>
              <RadioGroup
                id={FIELD_IDS.ticketValid}
                name="ticketValid"
                label={copy.ticketValid.label}
                options={TRI}
                value={values.ticketValid}
                error={errorFor("ticketValid")}
                onChange={(v) => set("ticketValid", v)}
              />
              <RadioGroup
                id={FIELD_IDS.alreadyFiled}
                name="alreadyFiled"
                label={copy.alreadyFiled.label}
                options={TRI}
                value={values.alreadyFiled}
                error={errorFor("alreadyFiled")}
                onChange={(v) => set("alreadyFiled", v)}
              />
              {visible.context ? (
                <div className="calc-context">
                  <p className="calc-context-intro">{copy.contextIntro}</p>
                  <RadioGroup
                    id={FIELD_IDS.disclosedBeforePurchase}
                    name="disclosedBeforePurchase"
                    label={copy.disclosedBeforePurchase.label}
                    hint={copy.disclosedBeforePurchase.hint}
                    options={TRI}
                    value={values.disclosedBeforePurchase}
                    error={errorFor("disclosedBeforePurchase")}
                    onChange={(v) => set("disclosedBeforePurchase", v)}
                  />
                  <RadioGroup
                    id={FIELD_IDS.fareReimbursement}
                    name="fareReimbursement"
                    label={copy.fareReimbursement.label}
                    options={reimbursementOptions}
                    value={values.fareReimbursement}
                    error={errorFor("fareReimbursement")}
                    onChange={(v) => set("fareReimbursement", v)}
                  />
                  {visible.sameTicket ? (
                    <RadioGroup
                      id={FIELD_IDS.sameTicket}
                      name="sameTicket"
                      label={copy.sameTicket.label}
                      hint={copy.sameTicket.hint}
                      options={TRI}
                      value={values.sameTicket}
                      error={errorFor("sameTicket")}
                      onChange={(v) => set("sameTicket", v)}
                    />
                  ) : null}
                  <RadioGroup
                    id="field-extraordinary"
                    name="extraordinaryCircumstances"
                    label={copy.extraordinary.label}
                    hint={copy.extraordinary.hint}
                    options={extraordinaryOptions}
                    value={values.extraordinaryCircumstances}
                    onChange={(v) => set("extraordinaryCircumstances", v)}
                  />
                </div>
              ) : null}
            </fieldset>

            <div className="calc-actions">
              <button type="submit" className="btn btn-primary btn-large">
                {submitted ? copy.recalc : copy.submit}
              </button>
              {submitted || errors.length > 0 ? (
                <button type="button" className="btn btn-link" onClick={handleReset}>
                  {copy.reset}
                </button>
              ) : null}
            </div>
          </>
        ) : null}
      </form>

      <p className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
        {early ? announcement(early, t) : announce}
      </p>

      {result ? (
        <ResultPanel
          ref={resultHeadingRef}
          result={result}
          journeyDate={resultFacts.journeyDate ?? ""}
          disruption={resultFacts.disruption ?? "none"}
          stale={stale}
          emailPanel={
            result.kind === "eligible_estimate" &&
            submitted &&
            (resultFacts.ticketType === "db_single" || resultFacts.ticketType === "return") ? (
              <ClaimEmailPanel
                result={result}
                ticketType={resultFacts.ticketType}
                disruption={resultFacts.disruption ?? "none"}
                fare={submitted.values.fare}
                journeyDate={resultFacts.journeyDate ?? ""}
                delay={{ minutes: result.delayMinutes, exact: true }}
                initialJourney={initial?.journey ?? EMPTY_JOURNEY}
                email={email}
                onEmailChange={onEmailChange}
                available={features.claimEmail}
                onSent={() => setHandoffOpened(true)}
              />
            ) : null
          }
          onRouteOpen={handleRouteOpen}
          onFilingReported={() => track("filing_reported")}
        />
      ) : null}
    </div>
  );
}
