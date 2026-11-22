"use client";

import Link from "next/link";
import { useId, useMemo, useState } from "react";
import { TextField } from "@/components/calculator/fields";
import { looksLikeEmail } from "@/lib/claim-email/address";
import { claimSubject, composeDbText } from "@/lib/claim-email/compose";
import type { ClaimEmailRequest } from "@/lib/claim-email/request";
import { normaliseTime } from "@/lib/eu-form/time";
import { useCopy, useLocale } from "@/lib/i18n/client";
import type { Disruption, EligibleEstimate } from "@/lib/rules/types";
import { cleanJourney, type JourneyDetails } from "@/lib/ticket/journey";

export interface ClaimEmailPanelProps {
  result: EligibleEstimate;
  ticketType: "db_single" | "return";
  disruption: Disruption;
  fare: string;
  journeyDate: string;
  delay: { minutes: number; exact: boolean };
  initialJourney: JourneyDetails;
  email: string;
  onEmailChange: (email: string) => void;
  /** A database is configured, so the email can be sent. */
  available: boolean;
  /** Photo path: the passenger confirms the standard case before sending. */
  confirmation?: string;
  onSent?: () => void;
}

type SendState =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "sent"; email: string; delivered: boolean; sandboxed: boolean }
  | { kind: "error"; code: "address_limit" | "not_eligible" | "rate_limited" | "send_uncertain" | "generic" };

const TIME_FIELDS = ["scheduledArrival", "actualArrival"] as const;

/**
 * Under an eligible result: optional journey details, a live preview of the claim to DB,
 * and the one button that emails the claim to the passenger. Nothing is sent before it is pressed.
 */
export function ClaimEmailPanel(props: ClaimEmailPanelProps) {
  const t = useCopy();
  const copy = t.claimEmail;
  const locale = useLocale();
  const uid = useId();
  const [journey, setJourney] = useState<JourneyDetails>(props.initialJourney);
  const [confirmed, setConfirmed] = useState(false);
  const [state, setState] = useState<SendState>({ kind: "idle" });
  const [errors, setErrors] = useState<{ email?: boolean; confirm?: boolean; times?: Partial<Record<(typeof TIME_FIELDS)[number], boolean>> }>({});
  const [copied, setCopied] = useState(false);
  const [website, setWebsite] = useState("");

  const cleaned = useMemo(() => cleanJourney(journey), [journey]);
  const preview = useMemo(
    () =>
      composeDbText({
        locale,
        result: props.result,
        journeyDate: props.journeyDate,
        disruption: props.disruption,
        delay: props.delay,
        journey: cleaned,
        siteHost: "",
      }),
    [locale, props.result, props.journeyDate, props.disruption, props.delay, cleaned],
  );
  const subject = claimSubject({ journeyDate: props.journeyDate, journey: cleaned });

  const set = (key: keyof JourneyDetails) => (value: string) => setJourney((prev) => ({ ...prev, [key]: value }));

  async function send() {
    const timeErrors = Object.fromEntries(
      TIME_FIELDS.filter((k) => journey[k].trim() !== "" && normaliseTime(journey[k]) === null).map((k) => [k, true]),
    );
    const next = {
      email: !looksLikeEmail(props.email),
      confirm: Boolean(props.confirmation) && !confirmed,
      times: timeErrors,
    };
    setErrors(next);
    if (next.email || next.confirm || Object.keys(timeErrors).length > 0) {
      const firstInvalid = next.email ? `${uid}-email` : next.confirm ? `${uid}-confirm` : `${uid}-${Object.keys(timeErrors)[0]}`;
      document.getElementById(firstInvalid)?.focus();
      return;
    }

    const body: ClaimEmailRequest = {
      email: props.email.trim(),
      locale,
      ticketType: props.ticketType,
      disruption: props.disruption,
      fare: props.fare,
      journeyDate: props.journeyDate,
      delay: props.delay,
      journey: cleaned,
      ...(website ? { website } : {}),
    };
    setState({ kind: "sending" });
    try {
      const response = await fetch("/api/claim-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        credentials: "same-origin",
      });
      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        delivered?: boolean;
        sandboxed?: boolean;
        error?: string;
      };
      if (response.ok && data.ok) {
        setState({ kind: "sent", email: body.email, delivered: Boolean(data.delivered), sandboxed: Boolean(data.sandboxed) });
        props.onSent?.();
        return;
      }
      const code =
        data.error === "address_limit" || data.error === "not_eligible" || data.error === "send_uncertain" || data.error === "rate_limited"
          ? data.error
          : "generic";
      setState({ kind: "error", code });
    } catch {
      setState({ kind: "error", code: "generic" });
    }
  }

  async function copyText() {
    try {
      await navigator.clipboard.writeText(`${subject}\n\n${preview}`);
      setCopied(true);
    } catch {
      const area = document.getElementById(`${uid}-preview`);
      if (area) window.getSelection()?.selectAllChildren(area);
    }
  }

  const statusText = (() => {
    switch (state.kind) {
      case "sending":
        return copy.sending;
      case "sent":
        if (!state.sandboxed) return `${copy.sent(state.email)} ${copy.sentNext}`;
        return state.delivered ? copy.sandboxSent(state.email) : copy.sandboxNotSent;
      case "error":
        return copy.errors[state.code];
      default:
        return "";
    }
  })();

  return (
    <section className="claim-email" aria-labelledby={`${uid}-title`} data-testid="claim-email">
      <h3 className="claim-email-title" id={`${uid}-title`}>
        {copy.title}
      </h3>
      <p className="claim-email-intro">{copy.intro}</p>

      <fieldset className="claim-email-details">
        <legend className="field-label">{copy.detailsLegend}</legend>
        <p className="field-hint">{copy.detailsHint}</p>
        <div className="field-grid">
          <TextField id={`${uid}-origin`} label={copy.fields.origin} value={journey.origin} onChange={set("origin")} autoComplete="off" />
          <TextField
            id={`${uid}-destination`}
            label={copy.fields.destination}
            value={journey.destination}
            onChange={set("destination")}
          />
          <TextField id={`${uid}-train`} label={copy.fields.train} value={journey.train} onChange={set("train")} width="medium" />
          <TextField
            id={`${uid}-bookingNumber`}
            label={copy.fields.bookingNumber}
            value={journey.bookingNumber}
            onChange={set("bookingNumber")}
            width="medium"
          />
          {TIME_FIELDS.map((key) => (
            <TextField
              key={key}
              id={`${uid}-${key}`}
              label={copy.fields[key]}
              value={journey[key]}
              onChange={set(key)}
              inputMode="numeric"
              placeholder="HH:MM"
              width="short"
              error={errors.times?.[key] ? copy.timeError : undefined}
            />
          ))}
        </div>
      </fieldset>

      <details className="claim-preview" open>
        <summary>{copy.previewTitle}</summary>
        <div className="claim-preview-body">
          <p className="claim-preview-subject">
            <span className="field-label">{t.euForm.subjectLabel}:</span> {subject}
          </p>
          <pre className="claim-preview-text" id={`${uid}-preview`} tabIndex={0} data-testid="claim-preview">
            {preview}
          </pre>
          <p className="field-hint">{copy.previewNote}</p>
          <button type="button" className="btn btn-small" onClick={copyText}>
            {copied ? copy.copied : copy.copyText}
          </button>
        </div>
      </details>

      {props.available ? (
        <div className="claim-email-send">
          <TextField
            id={`${uid}-email`}
            label={copy.emailLabel}
            hint={copy.emailHint}
            type="email"
            inputMode="text"
            value={props.email}
            onChange={(v) => {
              props.onEmailChange(v);
              if (errors.email && looksLikeEmail(v)) setErrors((e) => ({ ...e, email: false }));
            }}
            autoComplete="email"
            placeholder={copy.emailPlaceholder}
            error={errors.email ? copy.emailError : undefined}
          />
          {props.confirmation ? (
            <div className={`field claim-confirm${errors.confirm ? " field--invalid" : ""}`}>
              {errors.confirm ? (
                <p className="field-error" id={`${uid}-confirm-error`}>
                  {t.quick.confirmError}
                </p>
              ) : null}
              <label className="checkbox-line" htmlFor={`${uid}-confirm`}>
                <input
                  id={`${uid}-confirm`}
                  type="checkbox"
                  checked={confirmed}
                  aria-describedby={errors.confirm ? `${uid}-confirm-error` : undefined}
                  onChange={(e) => setConfirmed(e.target.checked)}
                />
                <span>{props.confirmation}</span>
              </label>
            </div>
          ) : null}
          {/* Honeypot for bots: hidden from people and assistive technology. */}
          <div className="hp" aria-hidden="true">
            <label htmlFor={`${uid}-website`}>Website</label>
            <input id={`${uid}-website`} tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </div>
          <button
            type="button"
            className="btn btn-primary btn-large btn-block claim-email-button"
            onClick={send}
            disabled={state.kind === "sending"}
            data-testid="send-claim"
          >
            {state.kind === "sending" ? copy.sending : copy.button}
          </button>
          <p className="claim-email-free">{copy.free}</p>
          <p className="claim-email-legal" data-testid="claim-legal">
            {copy.legalBefore}{" "}
            <Link href="/nutzungsbedingungen" prefetch={false} className="text-link">
              {copy.termsLink}
            </Link>{" "}
            {copy.legalAnd}{" "}
            <Link href="/datenschutz" prefetch={false} className="text-link">
              {copy.privacyLink}
            </Link>
            {locale === "en" ? " apply." : "."}
          </p>
        </div>
      ) : (
        <p className="notice notice--info">{copy.unavailable}</p>
      )}

      <p
        className={`claim-email-status${state.kind === "sent" ? " claim-email-status--sent" : state.kind === "error" ? " claim-email-status--error" : ""}`}
        role="status"
        aria-live="polite"
        data-testid="claim-status"
      >
        {statusText}
      </p>
    </section>
  );
}
