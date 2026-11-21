"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { TextField } from "@/components/calculator/fields";
import { JourneyTrack } from "@/components/journey/JourneyTrack";
import { stepsView } from "@/components/journey/derive";
import { getIntakeDraft, type IntakeDraft } from "@/lib/claims/draft";
import {
  type IntakeInput,
  MAX_TICKET_BYTES,
  sniffTicketType,
  TERMS_VERSION,
} from "@/lib/claims/types";
import type { TicketExtraction } from "@/lib/agent/model";
import { useCopy, useLocale } from "@/lib/i18n/client";
import { feePercentLabel, splitFee } from "@/lib/money/fee";
import { checkIban, formatIban, isBic } from "@/lib/money/iban";

interface Props {
  feeBps: number;
  aiReading: boolean;
  productName: string;
}

type Journey = IntakeInput["journey"];
type Passenger = IntakeInput["passenger"];
type Errors = Record<string, string>;

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const STEP_IDS = ["ticket", "journey", "personal", "review"] as const;

function normaliseTime(value: string): string {
  const v = value.trim().replace(".", ":");
  const compact = /^(\d{1,2})(\d{2})$/.exec(v);
  if (compact) return `${compact[1]!.padStart(2, "0")}:${compact[2]}`;
  const m = /^(\d{1,2}):(\d{2})$/.exec(v);
  return m ? `${m[1]!.padStart(2, "0")}:${m[2]}` : v;
}

/** Four-step mandate: ticket, journey, personal and bank details, review with one consent. */
export function IntakeFlow({ feeBps, aiReading, productName }: Props) {
  const router = useRouter();
  const locale = useLocale();
  const { claims, fmt, form: formCopy, journey: journeyCopy } = useCopy();
  const t = claims.intake;
  const [draft] = useState<IntakeDraft | null>(() => getIntakeDraft());
  const [step, setStep] = useState(0);
  const [file, setFile] = useState<File | null>(null);
  const [fileNote, setFileNote] = useState("");
  const [reading, setReading] = useState(false);
  const [journey, setJourney] = useState<Journey>({
    origin: "",
    destination: "",
    trains: "",
    bookingNumber: "",
    scheduledDeparture: "",
    scheduledArrival: "",
    actualArrival: "",
    missedConnectionStation: "",
  });
  const [passenger, setPassenger] = useState<Passenger>({
    firstName: "",
    lastName: "",
    street: "",
    houseNumber: "",
    postalCode: "",
    city: "",
    country: t.personal.countryDefault,
    email: "",
    phone: "",
    iban: "",
    bic: "",
    accountHolder: "",
  });
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [submitError, setSubmitError] = useState("");
  const [busy, setBusy] = useState(false);
  const submission = useRef<{ key: string; body: string } | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const pct = feePercentLabel(feeBps);

  useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  if (!draft) {
    return (
      <div className="intake-empty">
        <h2>{t.noDraft.title}</h2>
        <p>{t.noDraft.body}</p>
        <p>
          <Link className="btn btn-primary" href="/#rechner">
            {t.noDraft.back}
          </Link>
        </p>
      </div>
    );
  }

  const split = splitFee(draft.estimate.estimatedCents, feeBps);
  const filled = (...values: (string | undefined)[]) => values.map((v) => Boolean(v && v.trim()));
  const view = stepsView({
    label: t.journeyLabel,
    steps: [
      { id: "ticket", label: t.steps.ticket, answers: [Boolean(file)] },
      {
        id: "journey",
        label: t.steps.journey,
        answers: filled(journey.origin, journey.destination, journey.trains, journey.bookingNumber, journey.scheduledArrival),
      },
      {
        id: "personal",
        label: t.steps.personal,
        answers: filled(
          passenger.firstName,
          passenger.lastName,
          passenger.street,
          passenger.houseNumber,
          passenger.postalCode,
          passenger.city,
          passenger.email,
          passenger.iban,
          passenger.accountHolder,
        ),
      },
      { id: "review", label: t.steps.review, answers: [consent] },
    ],
    current: step,
    goal: { id: "authorised", label: journeyCopy.pipeline.authorised },
    submitting: busy,
    note: busy ? t.review.submitting : undefined,
  });

  const setJ = (key: keyof Journey) => (value: string) => setJourney((j) => ({ ...j, [key]: value }));
  const setP = (key: keyof Passenger) => (value: string) => setPassenger((p) => ({ ...p, [key]: value }));

  async function chooseFile(selected: File | undefined) {
    setErrors({});
    setFileNote("");
    if (!selected) return;
    if (selected.size > MAX_TICKET_BYTES) return setErrors({ ticket: t.ticket.errors.size });
    const head = new Uint8Array(await selected.slice(0, 16).arrayBuffer());
    if (!sniffTicketType(head)) return setErrors({ ticket: t.ticket.errors.type });
    setFile(selected);
    if (!aiReading) return;

    setReading(true);
    setFileNote(t.ticket.reading);
    try {
      const body = new FormData();
      body.set("ticket", selected);
      const res = await fetch("/api/intake/extract", { method: "POST", body });
      const data = (await res.json().catch(() => ({}))) as { extraction?: TicketExtraction; error?: string };
      const x = data.extraction;
      if (!res.ok || !x) {
        setFileNote(t.ticket.readFailed);
        return;
      }
      if (!x.isTrainTicket) {
        setFileNote(t.ticket.notTicket);
        return;
      }
      // Fill only empty fields; the passenger reviews everything.
      setJourney((j) => ({
        ...j,
        origin: j.origin || x.origin || "",
        destination: j.destination || x.destination || "",
        trains: j.trains || x.trains.join(", "),
        bookingNumber: j.bookingNumber || x.bookingNumber || "",
        scheduledDeparture: j.scheduledDeparture || x.scheduledDeparture || "",
        scheduledArrival: j.scheduledArrival || x.scheduledArrival || "",
      }));
      if (x.passengerName) {
        const parts = x.passengerName.trim().split(/\s+/);
        setPassenger((p) => ({
          ...p,
          firstName: p.firstName || parts.slice(0, -1).join(" "),
          lastName: p.lastName || parts.at(-1) || "",
        }));
      }
      const dateOff = x.journeyDate && x.journeyDate !== draft?.facts.journeyDate;
      const missing = [x.origin, x.destination, x.bookingNumber, x.scheduledArrival].some((v) => !v);
      setFileNote(dateOff ? t.ticket.mismatch : missing || x.confidence !== "high" ? t.ticket.readPartial : t.ticket.readOk);
    } catch {
      setFileNote(t.ticket.readFailed);
    } finally {
      setReading(false);
    }
  }

  function validate(index: number): Errors {
    const e: Errors = {};
    const req = (key: string, value: string | undefined) => {
      if (!value || value.trim() === "") e[key] = t.errors.required;
    };
    if (index === 0 && !file) e.ticket = t.ticket.errors.required;
    if (index === 1) {
      req("origin", journey.origin);
      req("destination", journey.destination);
      req("trains", journey.trains);
      req("bookingNumber", journey.bookingNumber);
      for (const key of ["scheduledDeparture", "scheduledArrival", "actualArrival"] as const) {
        const v = journey[key]?.trim() ?? "";
        if (v !== "" && !HHMM.test(normaliseTime(v))) e[key] = t.errors.time;
      }
      if (!journey.scheduledArrival?.trim()) e.scheduledArrival = t.errors.required;
    }
    if (index === 2) {
      for (const key of ["firstName", "lastName", "street", "houseNumber", "postalCode", "city", "country", "accountHolder"] as const) {
        req(key, passenger[key]);
      }
      if (!EMAIL.test(passenger.email.trim())) e.email = t.errors.email;
      const iban = checkIban(passenger.iban);
      if (!iban.ok) e.iban = t.errors[iban.code];
      if (passenger.bic?.trim() && !isBic(passenger.bic)) e.bic = t.errors.bic;
    }
    if (index === 3 && !consent) e.consent = t.errors.consent;
    return e;
  }

  function next() {
    const e = validate(step);
    setErrors(e);
    if (Object.keys(e).length > 0) {
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    if (step === 1) {
      setJourney((j) => ({
        ...j,
        scheduledDeparture: j.scheduledDeparture ? normaliseTime(j.scheduledDeparture) : "",
        scheduledArrival: normaliseTime(j.scheduledArrival),
        actualArrival: j.actualArrival ? normaliseTime(j.actualArrival) : "",
      }));
      setPassenger((p) => p);
    }
    if (step === 2 && !passenger.accountHolder.trim()) {
      setPassenger((p) => ({ ...p, accountHolder: `${p.firstName} ${p.lastName}`.trim() }));
    }
    setStep((s) => Math.min(s + 1, 3));
  }

  async function submit() {
    const e = validate(3);
    setErrors(e);
    setSubmitError("");
    if (Object.keys(e).length > 0 || !file || !draft) {
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    const payload: Omit<IntakeInput, "submissionKey"> = {
      locale,
      facts: draft.facts,
      journey: {
        ...journey,
        missedConnectionStation: draft.facts.disruption === "missed_connection" ? journey.missedConnectionStation : undefined,
      },
      passenger: { ...passenger, phone: passenger.phone || undefined, bic: passenger.bic || undefined },
      consent: { accepted: true, termsVersion: TERMS_VERSION, feeBps },
    };
    const body = JSON.stringify(payload);
    // Same content → same key (a retry is recognised); changed content → new key.
    if (!submission.current || submission.current.body !== body) submission.current = { key: crypto.randomUUID(), body };

    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("data", JSON.stringify({ ...payload, submissionKey: submission.current.key }));
      fd.set("ticket", file);
      const res = await fetch("/api/intake", { method: "POST", body: fd });
      const data = (await res.json().catch(() => ({}))) as { statusToken?: string; error?: string };
      if (res.ok && data.statusToken) {
        router.push(`/status/${data.statusToken}`);
        return;
      }
      const key = (data.error ?? "generic") as keyof typeof t.submitErrors;
      setSubmitError(t.submitErrors[key] ?? t.submitErrors.generic);
    } catch {
      setSubmitError(t.submitErrors.generic);
    } finally {
      setBusy(false);
    }
  }

  const err = (key: string) => errors[key];
  const errorList = Object.entries(errors);

  return (
    <div className="intake" data-step={STEP_IDS[step]}>
      <JourneyTrack view={view} sticky />

      <h2 className="intake-step-title" ref={headingRef} tabIndex={-1}>
        {[t.ticket.title, t.journey.title, t.personal.title, t.review.title][step]}
      </h2>

      {errorList.length > 0 ? (
        <div className="error-summary" ref={summaryRef} tabIndex={-1} role="alert" aria-labelledby="intake-errors-title">
          <h3 className="error-summary-title" id="intake-errors-title">
            {t.errors.summaryTitle}
          </h3>
          <ul className="error-summary-list">
            {errorList.map(([field, message]) => (
              <li key={field}>
                <a
                  href={`#intake-${field}`}
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(`intake-${field}`)?.focus();
                  }}
                >
                  {message}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {step === 0 ? (
        <div className="intake-section">
          <p>{t.ticket.intro}</p>
          <div className={`field upload${err("ticket") ? " field--invalid" : ""}`}>
            <label className="btn btn-secondary upload-button" htmlFor="intake-ticket">
              {file ? t.ticket.replace : t.ticket.choose}
            </label>
            <input
              id="intake-ticket"
              className="visually-hidden"
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              aria-describedby="intake-ticket-hint"
              onChange={(e) => void chooseFile(e.target.files?.[0])}
            />
            <p className="field-hint" id="intake-ticket-hint">
              {t.ticket.accepted}
            </p>
            {err("ticket") ? <p className="field-error">{err("ticket")}</p> : null}
            {file ? <p className="upload-file">{t.ticket.selected(file.name)}</p> : null}
            <p className="upload-status" role="status" aria-live="polite">
              {fileNote}
            </p>
          </div>
        </div>
      ) : null}

      {step === 1 ? (
        <div className="intake-section">
          <p className="intake-from-calculator">
            <span>{t.journey.fromCalculator}:</span>{" "}
            {t.journey.summary(fmt.date(draft.facts.journeyDate), fmt.money(draft.estimate.fareCents), draft.estimate.delayMinutes)}
          </p>
          <div className="field-grid">
            <TextField id="intake-origin" label={t.journey.origin} value={journey.origin} error={err("origin")} onChange={setJ("origin")} />
            <TextField id="intake-destination" label={t.journey.destination} value={journey.destination} error={err("destination")} onChange={setJ("destination")} />
            <TextField id="intake-trains" label={t.journey.trains} hint={t.journey.trainsHint} value={journey.trains} error={err("trains")} onChange={setJ("trains")} />
            <TextField id="intake-bookingNumber" label={t.journey.bookingNumber} hint={t.journey.bookingNumberHint} value={journey.bookingNumber} error={err("bookingNumber")} onChange={setJ("bookingNumber")} />
            <TextField id="intake-scheduledDeparture" label={t.journey.scheduledDeparture} hint={t.journey.timeHint} inputMode="numeric" width="short" value={journey.scheduledDeparture ?? ""} error={err("scheduledDeparture")} onChange={setJ("scheduledDeparture")} />
            <TextField id="intake-scheduledArrival" label={t.journey.scheduledArrival} hint={t.journey.timeHint} inputMode="numeric" width="short" value={journey.scheduledArrival} error={err("scheduledArrival")} onChange={setJ("scheduledArrival")} />
            <TextField id="intake-actualArrival" label={t.journey.actualArrival} hint={t.journey.timeHint} inputMode="numeric" width="short" value={journey.actualArrival ?? ""} error={err("actualArrival")} onChange={setJ("actualArrival")} />
            {draft.facts.disruption === "missed_connection" ? (
              <TextField id="intake-missedConnectionStation" label={t.journey.missedConnectionStation} value={journey.missedConnectionStation ?? ""} onChange={setJ("missedConnectionStation")} />
            ) : null}
          </div>
        </div>
      ) : null}

      {step === 2 ? (
        <div className="intake-section">
          <p>{t.personal.intro}</p>
          <div className="field-grid">
            <TextField id="intake-firstName" label={t.personal.firstName} autoComplete="given-name" value={passenger.firstName} error={err("firstName")} onChange={setP("firstName")} />
            <TextField id="intake-lastName" label={t.personal.lastName} autoComplete="family-name" value={passenger.lastName} error={err("lastName")} onChange={setP("lastName")} />
            <TextField id="intake-street" label={t.personal.street} autoComplete="address-line1" value={passenger.street} error={err("street")} onChange={setP("street")} />
            <TextField id="intake-houseNumber" label={t.personal.houseNumber} width="short" value={passenger.houseNumber} error={err("houseNumber")} onChange={setP("houseNumber")} />
            <TextField id="intake-postalCode" label={t.personal.postalCode} autoComplete="postal-code" inputMode="numeric" width="short" value={passenger.postalCode} error={err("postalCode")} onChange={setP("postalCode")} />
            <TextField id="intake-city" label={t.personal.city} autoComplete="address-level2" value={passenger.city} error={err("city")} onChange={setP("city")} />
            <TextField id="intake-country" label={t.personal.country} autoComplete="country-name" value={passenger.country} error={err("country")} onChange={setP("country")} />
            <TextField id="intake-email" label={t.personal.email} hint={t.personal.emailHint} autoComplete="email" inputMode="text" value={passenger.email} error={err("email")} onChange={setP("email")} />
            <TextField id="intake-phone" label={t.personal.phone} autoComplete="tel" value={passenger.phone ?? ""} onChange={setP("phone")} />
            <TextField id="intake-iban" label={t.personal.iban} hint={t.personal.ibanHint} value={passenger.iban} error={err("iban")} onChange={setP("iban")} />
            <TextField id="intake-bic" label={t.personal.bic} width="medium" value={passenger.bic ?? ""} error={err("bic")} onChange={setP("bic")} />
            <TextField id="intake-accountHolder" label={t.personal.accountHolder} value={passenger.accountHolder} error={err("accountHolder")} onChange={setP("accountHolder")} />
          </div>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="intake-section">
          <h3>{t.review.journey}</h3>
          <dl className="review-list">
            <div>
              <dt>{t.journey.trains}</dt>
              <dd>
                {fmt.date(draft.facts.journeyDate)} · {journey.trains} · {journey.origin} → {journey.destination}
              </dd>
            </div>
            <div>
              <dt>{t.journey.bookingNumber}</dt>
              <dd>{journey.bookingNumber}</dd>
            </div>
          </dl>
          <h3>{t.review.you}</h3>
          <dl className="review-list">
            <div>
              <dt>{t.personal.firstName}</dt>
              <dd>
                {passenger.firstName} {passenger.lastName}
              </dd>
            </div>
            <div>
              <dt>{t.personal.street}</dt>
              <dd>
                {passenger.street} {passenger.houseNumber}, {passenger.postalCode} {passenger.city}
              </dd>
            </div>
            <div>
              <dt>{t.personal.email}</dt>
              <dd>{passenger.email}</dd>
            </div>
            <div>
              <dt>{t.review.payout}</dt>
              <dd>
                {formatIban(passenger.iban)} ({passenger.accountHolder})
              </dd>
            </div>
          </dl>
          <h3>{t.review.money}</h3>
          <dl className="money-split">
            <div>
              <dt>{claims.offer.split.gross}</dt>
              <dd>{fmt.money(split.grossCents)}</dd>
            </div>
            <div>
              <dt>{claims.offer.split.fee(pct)}</dt>
              <dd>− {fmt.money(split.feeCents)}</dd>
            </div>
            <div className="money-split-total">
              <dt>{claims.offer.split.payout}</dt>
              <dd>{fmt.money(split.payoutCents)}</dd>
            </div>
          </dl>
          <h3>{t.review.what}</h3>
          <ol className="intake-what">
            {t.review.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <p className="notice notice--info">{t.review.once}</p>
          <div className={`field consent${err("consent") ? " field--invalid" : ""}`}>
            {err("consent") ? <p className="field-error">{err("consent")}</p> : null}
            <label className="checkbox-line" htmlFor="intake-consent">
              <input id="intake-consent" type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>
                {t.review.consentPrefix}{" "}
                <a href="/agb" target="_blank" rel="noopener">
                  {t.review.consentTerms}
                </a>{" "}
                {t.review.consentMiddle}{" "}
                <a href="/datenschutz" target="_blank" rel="noopener">
                  {t.review.consentPrivacy}
                </a>{" "}
                {t.review.consentSuffix(productName, pct)}
              </span>
            </label>
          </div>
          <p className="lookup-status" role="alert">
            {submitError}
          </p>
        </div>
      ) : null}

      <div className="intake-actions">
        {step > 0 ? (
          <button type="button" className="btn btn-link" onClick={() => setStep((s) => s - 1)} disabled={busy}>
            {t.back}
          </button>
        ) : (
          <span />
        )}
        {step < 3 ? (
          <button type="button" className="btn btn-primary btn-large" onClick={next} disabled={reading}>
            {t.next}
          </button>
        ) : (
          <button type="button" className="btn btn-primary btn-large" onClick={submit} disabled={busy} aria-disabled={busy}>
            {busy ? t.review.submitting : t.review.submit}
          </button>
        )}
      </div>
      <p className="visually-hidden">{formCopy.intro}</p>
    </div>
  );
}
