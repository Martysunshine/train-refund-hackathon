"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LogoMark, LogoWord } from "@/components/brand/Logo";
import { DelayLookup } from "@/components/calculator/DelayLookup";
import { ExternalLink } from "@/components/ui/ExternalLink";
import type { TicketExtraction } from "@/lib/agent/model";
import { useFunnel } from "@/lib/analytics/use-funnel";
import { looksLikeEmail } from "@/lib/claim-email/address";
import type { ClaimEmailRequest } from "@/lib/claim-email/request";
import type { ClientFeatures } from "@/lib/config/env";
import {
  type Draft,
  delayFromBand,
  detailErrors,
  EMPTY_DRAFT,
  EXCLUSION_KEYS,
  type Exclusions,
  evaluateDraft,
  NO_EXCLUSIONS,
  nextAfterCheck,
  progressOf,
  type Screen,
} from "@/lib/flow/simple";
import { useCopy, useLocale } from "@/lib/i18n/client";
import { OFFICIAL_LINKS } from "@/lib/routes/official-links";
import { berlinToday } from "@/lib/rules/dates";
import { parseFareToCents } from "@/lib/rules/parse-fare";
import type { EligibleEstimate, EvaluationResult, TicketType } from "@/lib/rules/types";
import { ACCEPTED_TICKET_TYPES } from "@/lib/ticket/file";
import { cleanStation } from "@/lib/ticket/journey";
import { bandOf, DELAY_BANDS, type DelayBand } from "@/lib/ticket/quick";
import { prepareTicketFile } from "@/lib/ticket/shrink";
import { readingFromExtraction } from "@/lib/ticket/to-form";
import { Confetti } from "./Confetti";
import { DocPreview } from "./DocPreview";

type PhotoError = "read_failed" | "type" | "size" | "rate_limited" | "unavailable";
type SendError = "address_limit" | "not_eligible" | "rate_limited" | "send_uncertain" | "generic";

const READ_TIMEOUT_MS = 90_000;
const TICKET_CHOICES = ["db_single", "return", "deutschlandticket", "unsure"] as const satisfies readonly TicketType[];

const isTicketFile = (f: File) => f.type.startsWith("image/") || f.type === "application/pdf";

function ticketFileFrom(files: FileList | null | undefined, items?: DataTransferItemList | null): File | null {
  for (const f of Array.from(files ?? [])) if (isTicketFile(f)) return f;
  for (const item of Array.from(items ?? [])) {
    const f = item.kind === "file" ? item.getAsFile() : null;
    if (f && isTicketFile(f)) return f;
  }
  return null;
}

function photoError(status: number, error: unknown): PhotoError {
  if (status === 415 || error === "type") return "type";
  if (status === 413 || error === "size") return "size";
  if (status === 429) return "rate_limited";
  if (status === 503) return "unavailable";
  return "read_failed";
}

const fareCentsOf = (fare: string) => {
  const parsed = parseFareToCents(fare);
  return parsed.ok ? parsed.cents : null;
};

interface Props {
  features: ClientFeatures;
  cta: string;
}

/**
 * The check, one question per screen. "Jetzt prüfen" opens it over the page; every step is a
 * browser history entry, so the phone's back gesture goes one screen back. It ends at the
 * result with a picture of the claim and the button that emails the claim to the passenger.
 */
export function SimpleFlow({ features, cta }: Props) {
  const t = useCopy();
  const s = t.simple;
  const locale = useLocale();
  const uid = useId();
  const { track } = useFunnel(features.analytics);

  const [stack, setStack] = useState<Screen[]>([]);
  const [today] = useState(() => berlinToday());

  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [exclusions, setExclusions] = useState<Exclusions>(NO_EXCLUSIONS);
  const [outcome, setOutcome] = useState<EvaluationResult | null>(null);
  const [photoProblem, setPhotoProblem] = useState<PhotoError>("read_failed");
  const [lowConfidence, setLowConfidence] = useState(false);
  const [demoRead, setDemoRead] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [lookupOpen, setLookupOpen] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<SendError | null>(null);
  const [sent, setSent] = useState<{ email: string; sandboxed: boolean; amountCents: number } | null>(null);

  const visitCounted = useRef(false);
  const fileInput = `${uid}-photo`;

  const screen: Screen | null = stack.at(-1) ?? null;
  const previous: Screen | null = stack.at(-2) ?? null;
  const open = screen !== null;

  // The screen on show and the latest photo read, for async work that must not act once the
  // passenger has moved on.
  const [readId, setReadId] = useState(0);
  const screenRef = useRef<Screen | null>(null);
  const readIdRef = useRef(0);
  useEffect(() => {
    screenRef.current = screen;
    readIdRef.current = readId;
  });

  useEffect(() => {
    if (visitCounted.current) return;
    visitCounted.current = true;
    track("visit");
  }, [track]);

  // One history entry per screen, carrying how many screens deep it is: back (button, gesture,
  // browser) goes one screen back, and a jump of several entries lands on the right screen.
  // Entries carry this page load's id too: a reload keeps the old entries' state, which must not count.
  const [loadId] = useState(() => Math.random().toString(36).slice(2));
  useEffect(() => {
    function onPop(e: PopStateEvent) {
      const state: unknown = e.state;
      const ours = state && typeof state === "object" && "sfLoad" in state && state.sfLoad === loadId;
      const depth = ours && "sfDepth" in state && typeof state.sfDepth === "number" ? state.sfDepth : 0;
      setShowErrors(false);
      setStack((prev) => prev.slice(0, depth));
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [loadId]);

  // Lock the page behind the flow and send keyboard focus to each new screen's title.
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    // Everything but the flow is out of reach for keyboard and screen readers while it is open.
    const layer = document.getElementById(`${uid}-layer`);
    const others = Array.from(document.body.children).filter((el) => el !== layer && !el.hasAttribute("inert"));
    for (const el of others) el.setAttribute("inert", "");
    return () => {
      root.style.overflow = before;
      for (const el of others) el.removeAttribute("inert");
    };
  }, [open, uid]);

  useEffect(() => {
    if (screen) document.getElementById(`${uid}-title`)?.focus({ preventScroll: true });
    document.getElementById(`${uid}-scroll`)?.scrollTo({ top: 0 });
  }, [screen, uid]);

  function go(next: Screen, options: { replace?: boolean } = {}) {
    setShowErrors(false);
    if (options.replace) {
      setStack((prev) => [...prev.slice(0, -1), next]);
      return;
    }
    window.history.pushState({ sfDepth: stack.length + 1, sfLoad: loadId }, "");
    setStack((prev) => [...prev, next]);
  }

  /** Back to the first `keep` screens (0 closes the flow) without leaving stale history entries. */
  function rewind(keep: number) {
    const drop = stack.length - keep;
    if (drop > 0) window.history.go(-drop);
    setStack(stack.slice(0, keep));
  }

  function back() {
    window.history.back();
  }

  function start() {
    setReadId((n) => n + 1);
    setDraft(EMPTY_DRAFT);
    setExclusions(NO_EXCLUSIONS);
    setOutcome(null);
    setSent(null);
    setSendError(null);
    setLowConfidence(false);
    setDemoRead(false);
    setLookupOpen(false);
    if (stack.length > 0) rewind(1);
    else go("choose");
  }

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") rewind(0);
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  function finish(result: EvaluationResult) {
    track(`estimate_${result.kind}`);
    if (result.kind === "eligible_estimate") {
      go("result");
    } else {
      setOutcome(result);
      go("outcome");
    }
  }

  // ---------------------------------------------------------------- photo

  async function handlePhoto(file: File) {
    track("photo_start");
    const id = readId + 1;
    setReadId(id);
    if (screen === "photoFailed") go("reading", { replace: true });
    else go("reading");
    const stillReading = () => id === readIdRef.current && screenRef.current === "reading";
    const failed = (code: PhotoError) => {
      track("photo_failed");
      setPhotoProblem(code);
      go("photoFailed", { replace: true });
    };
    try {
      const body = new FormData();
      body.append("ticket", await prepareTicketFile(file), file.name || "ticket");
      const response = await fetch("/api/ticket/read", { method: "POST", body, signal: AbortSignal.timeout(READ_TIMEOUT_MS) });
      const data = (await response.json().catch(() => ({}))) as { extraction?: TicketExtraction; error?: unknown; demo?: boolean };
      if (!stillReading()) return;
      setDemoRead(Boolean(data.demo));
      if (!response.ok || !data.extraction) return failed(photoError(response.status, data.error));
      const reading = readingFromExtraction(data.extraction, today);
      if (reading.issues.includes("not_a_ticket")) return failed("read_failed");
      track("photo_read");
      setLowConfidence(reading.issues.includes("low_confidence"));
      setDraft({
        ticketType: reading.ticketType,
        fare: reading.fare,
        journeyDate: reading.journeyDate,
        delay: reading.delay === "" ? null : { minutes: Number(reading.delay), exact: true },
        journey: reading.journey,
        travelClass: reading.travelClass,
      });
      go("check", { replace: true });
    } catch {
      if (stillReading()) failed("read_failed");
    }
  }

  // Pasting a screenshot works while the start choice is shown.
  useEffect(() => {
    if (screen !== "choose" && screen !== "photoFailed") return;
    function onPaste(e: ClipboardEvent) {
      const file = ticketFileFrom(e.clipboardData?.files, e.clipboardData?.items);
      if (!file) return;
      e.preventDefault();
      void handlePhoto(file);
    }
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  });

  // ---------------------------------------------------------------- derived

  const result = useMemo(() => evaluateDraft(draft, exclusions, today), [draft, exclusions, today]);
  const fareCents = fareCentsOf(draft.fare);
  const route = [draft.journey.origin, draft.journey.destination].filter(Boolean).join(" – ");
  const band: DelayBand | null = draft.delay ? bandOf(draft.delay.minutes) : null;
  const errors = detailErrors(draft.fare, draft.journeyDate, today);
  const editing = previous === "check";

  const dateLong = (iso: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
    return new Intl.DateTimeFormat(locale === "de" ? "de-DE" : "en-GB", {
      weekday: "short",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(`${iso}T00:00:00Z`));
  };

  // ---------------------------------------------------------------- send

  async function send(estimate: EligibleEstimate) {
    if (!looksLikeEmail(email)) {
      setShowErrors(true);
      document.getElementById(`${uid}-email`)?.focus();
      return;
    }
    if (!draft.delay || (draft.ticketType !== "db_single" && draft.ticketType !== "return")) return;
    const body: ClaimEmailRequest = {
      email: email.trim(),
      locale,
      ticketType: draft.ticketType,
      disruption: "none",
      fare: draft.fare,
      journeyDate: draft.journeyDate,
      delay: draft.delay,
      journey: draft.journey,
      ...(website ? { website } : {}),
    };
    setSending(true);
    setSendError(null);
    try {
      const response = await fetch("/api/claim-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        credentials: "same-origin",
      });
      const data = (await response.json().catch(() => ({}))) as { ok?: boolean; sandboxed?: boolean; error?: string };
      if (response.ok && data.ok) {
        setSent({ email: body.email, sandboxed: Boolean(data.sandboxed), amountCents: estimate.estimatedCents });
        go("sent");
        return;
      }
      const code = data.error;
      setSendError(
        code === "address_limit" || code === "not_eligible" || code === "rate_limited" || code === "send_uncertain" ? code : "generic",
      );
    } catch {
      setSendError("generic");
    } finally {
      setSending(false);
    }
  }

  // ---------------------------------------------------------------- pieces

  const step = screen ? progressOf(screen) : null;

  const header =
    screen === "sent" ? (
      <div className="sf-head">
        <button type="button" className="sf-brand" onClick={() => rewind(0)} aria-label={s.close}>
          <LogoMark size={34} />
          <LogoWord />
        </button>
      </div>
    ) : (
      <div className="sf-head">
        <button type="button" className="sf-icon-btn" onClick={back} aria-label={s.back} data-testid="sf-back">
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
            <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {step ? (
          <>
            <div className="sf-progress" role="img" aria-label={s.progressLabel(step)}>
              {[1, 2, 3].map((n) => (
                <span key={n} className={n <= step ? "is-done" : undefined} />
              ))}
            </div>
            <span className="sf-step" aria-hidden="true">
              {s.progress(step)}
            </span>
          </>
        ) : null}
      </div>
    );

  const title = (text: string, intro?: ReactNode) => (
    <div className="sf-intro">
      <h2 className="sf-title" tabIndex={-1} id={`${uid}-title`}>
        {text}
      </h2>
      {intro ? <p className="sf-lede">{intro}</p> : null}
    </div>
  );

  const primary = (label: string, onClick: () => void, testId?: string, disabled = false) => (
    <button type="button" className="sf-btn sf-btn--primary" onClick={onClick} data-testid={testId} disabled={disabled}>
      {label}
    </button>
  );

  const secondary = (label: string, onClick: () => void, testId?: string) => (
    <button type="button" className="sf-btn sf-btn--secondary" onClick={onClick} data-testid={testId}>
      {label}
    </button>
  );

  const demoNotice = demoRead ? (
    <p className="notice notice--warning sf-notice" role="status" data-testid="demo-notice">
      {t.photo.demoNotice}
    </p>
  ) : null;

  const cameraIcon = (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
      <path
        d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.6l1.4-2h5l1.4 2h1.6A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-8z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12.5" r="3.2" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  );

  function body(): ReactNode {
    switch (screen) {
      case "choose":
        return (
          <>
            {title(s.choose.title, s.choose.intro)}
            <div className="sf-methods">
              <label
                htmlFor={fileInput}
                className={`sf-method sf-method--photo${dragOver ? " is-over" : ""}`}
                data-testid="sf-photo"
                onDragEnter={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  const file = ticketFileFrom(e.dataTransfer.files, e.dataTransfer.items);
                  if (file) void handlePhoto(file);
                }}
              >
                <span className="sf-method-top">
                  <span className="sf-method-icon">{cameraIcon}</span>
                  {features.photoReading ? <span className="sf-badge">{s.choose.photoBadge}</span> : null}
                </span>
                <span className="sf-method-title">{s.choose.photoTitle}</span>
                <span className="sf-method-text">{dragOver ? s.choose.photoDrop : s.choose.photoText}</span>
              </label>
              <button type="button" className="sf-method" onClick={() => go("ticket")} data-testid="sf-manual">
                <span className="sf-method-top">
                  <span className="sf-method-icon sf-method-icon--plain">
                    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
                      <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                      <path d="M13.5 6.5l4 4" fill="none" stroke="currentColor" strokeWidth="2" />
                    </svg>
                  </span>
                </span>
                <span className="sf-method-title">{s.choose.manualTitle}</span>
                <span className="sf-method-text">{s.choose.manualText}</span>
              </button>
            </div>
            <p className="sf-footnote sf-footnote--end">
              {t.start.privacyNote}{" "}
              <Link href="/datenschutz" prefetch={false} className="text-link">
                {t.start.privacyLink}
              </Link>
            </p>
          </>
        );

      case "reading":
        return (
          <div className="sf-center" role="status" aria-live="polite" data-testid="reading">
            <div className="sf-scan" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              <i />
            </div>
            <h2 className="sf-title sf-title--small" tabIndex={-1} id={`${uid}-title`}>
              {s.reading.title}
            </h2>
            <p className="sf-lede">{s.reading.note}</p>
          </div>
        );

      case "photoFailed":
        return (
          <>
            {title(s.photoFailed.title, photoProblem === "read_failed" ? s.photoFailed.body : t.photo.failed[photoProblem])}
            <div className="sf-actions" data-testid="photo-failed">
              <label htmlFor={fileInput} className="sf-btn sf-btn--primary">
                {s.photoFailed.retry}
              </label>
              {secondary(s.photoFailed.manual, () => {
                setDraft(EMPTY_DRAFT);
                go("ticket", { replace: true });
              })}
            </div>
          </>
        );

      case "check": {
        const ticketName =
          draft.ticketType === ""
            ? s.check.missing
            : [t.quick.ticketNames[draft.ticketType], draft.travelClass ? s.check.travelClass(draft.travelClass) : ""]
                .filter(Boolean)
                .join(", ");
        const dateTrain = draft.journeyDate
          ? [dateLong(draft.journeyDate), draft.journey.train].filter(Boolean).join(" · ")
          : s.check.missing;
        const rows: { label: string; value: string; missing: boolean; id: "route" | "date" | "ticket" | "fare" }[] = [
          {
            id: "route",
            label: s.check.route,
            value: draft.journey.origin && draft.journey.destination ? `${draft.journey.origin} → ${draft.journey.destination}` : route || s.check.missing,
            missing: !route,
          },
          { id: "date", label: s.check.dateTrain, value: dateTrain, missing: !draft.journeyDate },
          { id: "ticket", label: s.check.ticket, value: ticketName, missing: draft.ticketType === "" },
          {
            id: "fare",
            label: s.check.fare,
            value: fareCents === null ? s.check.missing : t.fmt.money(fareCents),
            missing: fareCents === null,
          },
        ];
        return (
          <>
            {demoNotice}
            {title(s.check.title, s.check.intro)}
            {lowConfidence ? <p className="notice notice--warning sf-notice">{s.check.lowConfidence}</p> : null}
            <ul className="sf-rows" data-testid="check-rows">
              {rows.map((row) => (
                <li key={row.id} className="sf-row">
                  <span className="sf-row-main">
                    <span className="sf-row-label">{row.label}</span>
                    <span className={`sf-row-value${row.missing ? " is-missing" : ""}`}>{row.value}</span>
                  </span>
                  <button type="button" className="sf-row-edit" onClick={() => go(row.id === "ticket" ? "ticket" : "details")} aria-label={s.check.changeLabel(row.label)}>
                    {s.check.change}
                  </button>
                </li>
              ))}
            </ul>
            <div className="sf-actions">
              {primary(
                s.check.confirm,
                () => {
                  const next = nextAfterCheck(draft, today);
                  if (next === "outcome") finish(evaluateDraft(draft, NO_EXCLUSIONS, today));
                  else go(next);
                },
                "check-confirm",
              )}
            </div>
          </>
        );
      }

      case "ticket": {
        const chosen = draft.ticketType === "" ? null : (TICKET_CHOICES as readonly string[]).includes(draft.ticketType) ? draft.ticketType : "unsure";
        return (
          <>
            {title(s.ticket.title, s.ticket.intro)}
            <fieldset className="sf-choices">
              <legend className="visually-hidden">{s.ticket.title}</legend>
              {TICKET_CHOICES.map((type) => (
                <label key={type} className={`sf-choice${chosen === type ? " is-selected" : ""}`} data-testid={`ticket-${type}`}>
                  <input
                    type="radio"
                    name={`${uid}-ticket`}
                    value={type}
                    checked={chosen === type}
                    onChange={() => setDraft((d) => ({ ...d, ticketType: type }))}
                  />
                  <span className="sf-choice-label">{s.ticket.options[type]}</span>
                </label>
              ))}
            </fieldset>
            {showErrors && chosen === null ? (
              <p className="sf-error" role="alert">
                {s.ticket.required}
              </p>
            ) : null}
            <div className="sf-actions">
              {primary(
                s.next,
                () => {
                  if (draft.ticketType === "") return setShowErrors(true);
                  if (draft.ticketType !== "db_single" && draft.ticketType !== "return") return finish(evaluateDraft(draft, NO_EXCLUSIONS, today));
                  if (editing) return back();
                  go("details");
                },
                "ticket-next",
              )}
            </div>
          </>
        );
      }

      case "details": {
        const fareError = showErrors && errors.fare ? t.fieldErrorMessage("fare", errors.fare) : null;
        const dateError = showErrors && errors.journeyDate ? t.fieldErrorMessage("journeyDate", errors.journeyDate) : null;
        const setJourney = (key: "origin" | "destination") => (value: string) =>
          setDraft((d) => ({ ...d, journey: { ...d.journey, [key]: value } }));
        return (
          <>
            {editing ? title(s.details.editTitle, s.details.editIntro) : title(s.details.title, s.details.intro)}
            <div className="sf-fields">
              {editing ? (
                <div className="sf-field-pair">
                  <div className="sf-field">
                    <label className="sf-label" htmlFor={`${uid}-origin`}>
                      {s.details.origin}
                    </label>
                    <input
                      id={`${uid}-origin`}
                      className="sf-input"
                      value={draft.journey.origin}
                      autoComplete="off"
                      onChange={(e) => setJourney("origin")(e.target.value)}
                      onBlur={(e) => setJourney("origin")(cleanStation(e.target.value))}
                    />
                  </div>
                  <div className="sf-field">
                    <label className="sf-label" htmlFor={`${uid}-destination`}>
                      {s.details.destination}
                    </label>
                    <input
                      id={`${uid}-destination`}
                      className="sf-input"
                      value={draft.journey.destination}
                      autoComplete="off"
                      onChange={(e) => setJourney("destination")(e.target.value)}
                      onBlur={(e) => setJourney("destination")(cleanStation(e.target.value))}
                    />
                  </div>
                </div>
              ) : null}
              <div className="sf-field">
                <label className="sf-label" htmlFor={`${uid}-fare`}>
                  {s.details.fare}
                </label>
                <div className={`sf-input sf-input--affix${fareError ? " is-invalid" : ""}`}>
                  <input
                    id={`${uid}-fare`}
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0,00"
                    value={draft.fare}
                    aria-invalid={fareError ? true : undefined}
                    aria-describedby={fareError ? `${uid}-fare-error` : undefined}
                    onChange={(e) => setDraft((d) => ({ ...d, fare: e.target.value }))}
                    data-testid="fare"
                  />
                  <span aria-hidden="true">€</span>
                </div>
                {fareError ? (
                  <p className="sf-error" id={`${uid}-fare-error`}>
                    {fareError}
                  </p>
                ) : null}
              </div>
              <div className="sf-field">
                <label className="sf-label" htmlFor={`${uid}-date`}>
                  {s.details.date}
                </label>
                <input
                  id={`${uid}-date`}
                  className={`sf-input${dateError ? " is-invalid" : ""}`}
                  type="date"
                  max={today}
                  value={draft.journeyDate}
                  aria-invalid={dateError ? true : undefined}
                  aria-describedby={dateError ? `${uid}-date-error` : undefined}
                  onChange={(e) => setDraft((d) => ({ ...d, journeyDate: e.target.value }))}
                  data-testid="journey-date"
                />
                {dateError ? (
                  <p className="sf-error" id={`${uid}-date-error`}>
                    {dateError}
                  </p>
                ) : null}
              </div>
            </div>
            <div className="sf-actions">
              {primary(
                s.next,
                () => {
                  if (Object.keys(errors).length > 0) {
                    setShowErrors(true);
                    document.getElementById(errors.fare ? `${uid}-fare` : `${uid}-date`)?.focus();
                    return;
                  }
                  if (editing) return back();
                  go("delay");
                },
                "details-next",
              )}
            </div>
          </>
        );
      }

      case "delay":
        return (
          <>
            {title(s.delay.title(draft.journey.destination), s.delay.intro)}
            <fieldset className="sf-choices">
              <legend className="visually-hidden">{s.delay.title(draft.journey.destination)}</legend>
              {DELAY_BANDS.map((b) => (
                <label key={b} className={`sf-choice sf-choice--split${band === b ? " is-selected" : ""}`} data-testid={`band-${b}`}>
                  <input
                    type="radio"
                    name={`${uid}-band`}
                    value={b}
                    checked={band === b}
                    onChange={() => setDraft((d) => ({ ...d, delay: d.delay?.exact && bandOf(d.delay.minutes) === b ? d.delay : delayFromBand(b) }))}
                  />
                  <span className="sf-choice-label">
                    {s.delay.bands[b]}
                    {band === b && draft.delay?.exact ? <span className="sf-choice-note">{s.delay.exact(draft.delay.minutes)}</span> : null}
                  </span>
                </label>
              ))}
            </fieldset>
            {features.delayLookup ? (
              lookupOpen ? (
                <div className="sf-lookup">
                  <DelayLookup
                    journeyDate={draft.journeyDate}
                    today={today}
                    onApply={(minutes) => setDraft((d) => ({ ...d, delay: { minutes, exact: true } }))}
                  />
                </div>
              ) : (
                <button type="button" className="sf-text-btn" onClick={() => setLookupOpen(true)}>
                  {s.delay.lookup}
                </button>
              )
            ) : null}
            {showErrors && !band ? (
              <p className="sf-error" role="alert">
                {s.delay.required}
              </p>
            ) : null}
            <div className="sf-actions">
              {primary(
                s.next,
                () => {
                  if (!draft.delay) return setShowErrors(true);
                  const r = evaluateDraft(draft, NO_EXCLUSIONS, today);
                  if (r.kind === "no_standard_compensation" && r.reason === "under_60_minutes") return finish(r);
                  go("exclusions");
                },
                "delay-next",
              )}
            </div>
          </>
        );

      case "exclusions": {
        const any = EXCLUSION_KEYS.some((k) => exclusions[k]);
        return (
          <>
            {title(s.exclusions.title, s.exclusions.intro)}
            <fieldset className="sf-checks">
              <legend className="visually-hidden">{s.exclusions.title}</legend>
              {EXCLUSION_KEYS.map((k) => (
                <label key={k} className="sf-check" data-testid={`exclusion-${k}`}>
                  <input type="checkbox" checked={exclusions[k]} onChange={(e) => setExclusions((x) => ({ ...x, [k]: e.target.checked }))} />
                  <span className="sf-check-box" aria-hidden="true">
                    <svg viewBox="0 0 16 16" width="14" height="14">
                      <path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </span>
                  <span>{s.exclusions.items[k]}</span>
                </label>
              ))}
            </fieldset>
            <div className="sf-actions">{primary(any ? s.next : s.exclusions.none, () => finish(result), "exclusions-next")}</div>
          </>
        );
      }

      case "result": {
        if (result.kind !== "eligible_estimate") return null;
        const half = result.fareBasis === "half_return";
        const delayText = draft.delay?.exact ? s.result.delayExact(draft.delay.minutes) : s.result.delayBand[band ?? "60to119"];
        const emailError = showErrors && !looksLikeEmail(email);
        return (
          <>
            {demoNotice}
            <div className="sf-amount-block">
              <p className="sf-amount-label">{s.result.owed}</p>
              <h2 className="sf-amount" tabIndex={-1} id={`${uid}-title`} data-testid="amount">
                {t.fmt.money(result.estimatedCents)}
              </h2>
              {/* The halving is done for the passenger: they see the base the share is taken from. */}
              <p className="sf-amount-basis">
                {s.result.basis(result.ratePercent, half ? Math.round(result.fareCents / 2) : result.fareCents, delayText)}
              </p>
              {half ? <p className="sf-amount-note">{s.result.halfNote}</p> : null}
            </div>
            <DocPreview amountCents={result.estimatedCents} fareCents={result.fareCents} journeyDate={draft.journeyDate} route={route} />
            <p className="sf-lock">
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
                <rect x="3" y="7" width="10" height="7" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
                <path d="M5.5 7V5.2a2.5 2.5 0 0 1 5 0V7" fill="none" stroke="currentColor" strokeWidth="1.6" />
              </svg>
              {s.result.lockNote}
            </p>
            {features.claimEmail ? (
              <form
                className="sf-send"
                noValidate
                onSubmit={(e) => {
                  e.preventDefault();
                  void send(result);
                }}
              >
                <label className="sf-send-title" htmlFor={`${uid}-email`}>
                  {s.result.sendTitle}
                </label>
                <input
                  id={`${uid}-email`}
                  className={`sf-input sf-input--center${emailError ? " is-invalid" : ""}`}
                  type="email"
                  autoComplete="email"
                  placeholder={s.result.emailLabel}
                  value={email}
                  aria-invalid={emailError ? true : undefined}
                  aria-describedby={emailError ? `${uid}-email-error` : undefined}
                  onChange={(e) => setEmail(e.target.value)}
                  data-testid="email"
                />
                {emailError ? (
                  <p className="sf-error" id={`${uid}-email-error`}>
                    {s.result.emailError}
                  </p>
                ) : null}
                <div className="hp" aria-hidden="true">
                  <label htmlFor={`${uid}-website`}>Website</label>
                  <input id={`${uid}-website`} tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
                </div>
                <button type="submit" className="sf-btn sf-btn--primary" disabled={sending} data-testid="send-claim">
                  {sending ? s.result.sending : s.result.send}
                </button>
                <p className="sf-error sf-error--center" role="status" aria-live="polite" data-testid="claim-status">
                  {sendError ? t.claimEmail.errors[sendError] : ""}
                </p>
                <p className="sf-footnote" data-testid="claim-legal">
                  {s.result.legalBefore}{" "}
                  <Link href="/nutzungsbedingungen" prefetch={false} className="text-link">
                    {s.result.termsLink}
                  </Link>{" "}
                  {s.result.legalAnd}{" "}
                  <Link href="/datenschutz" prefetch={false} className="text-link">
                    {s.result.privacyLink}
                  </Link>
                  {s.result.legalAfter}
                </p>
              </form>
            ) : (
              <p className="notice notice--info sf-notice">{s.result.unavailable}</p>
            )}
          </>
        );
      }

      case "outcome":
        return outcome ? <OutcomeBody result={outcome} titleId={`${uid}-title`} onAgain={() => start()} /> : null;

      case "sent":
        return sent ? (
          <>
            <div className="sf-sent-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="24" height="24">
                <path d="M6 12.5l4 4 8-9" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            {title(s.sent.title, sent.sandboxed ? s.sent.sandbox : s.sent.body(t.fmt.money(sent.amountCents), sent.email))}
            <div className="sf-actions" data-testid="sent">
              {secondary(s.sent.again, () => start(), "again")}
              <p className="sf-footnote">{s.sent.spam}</p>
            </div>
          </>
        ) : null;

      default:
        return null;
    }
  }

  const overlay =
    open
      ? createPortal(
          <div className="sf" id={`${uid}-layer`} role="dialog" aria-modal="true" aria-labelledby={`${uid}-title`} data-screen={screen}>
            <div className="sf-scroll" id={`${uid}-scroll`}>
              <div className={`sf-screen sf-screen--${screen}`}>
                {header}
                <div className="sf-body">{body()}</div>
              </div>
            </div>
            {screen === "result" ? <Confetti /> : null}
            <input
              id={fileInput}
              className="visually-hidden"
              type="file"
              tabIndex={-1}
              aria-label={s.choose.photoTitle}
              accept={[...ACCEPTED_TICKET_TYPES, "image/*"].join(",")}
              data-testid="photo-input"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void handlePhoto(file);
              }}
            />
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <button type="button" className="btn btn-primary btn-large hero-cta" onClick={start} data-testid="start">
        {cta}
      </button>
      <p className="hero-footnote">{s.footnote}</p>
      {overlay}
    </>
  );
}

function OutcomeBody({
  result,
  titleId,
  onAgain,
}: {
  result: EvaluationResult;
  titleId: string;
  onAgain: () => void;
}) {
  const t = useCopy();
  const s = t.simple;

  let heading = "";
  let text = "";
  let link: { href: string; label: string } | null = null;
  let zero = false;

  switch (result.kind) {
    case "no_standard_compensation":
      zero = true;
      if (result.reason === "under_60_minutes") {
        heading = s.outcome.under60Title;
        text = s.outcome.under60Body;
      } else {
        heading = t.noCompensation[result.reason].title;
        text = t.noCompensation[result.reason].body(result);
      }
      break;
    case "official_review":
      heading = t.officialReview.title;
      text = t.officialReview.body[result.reason];
      link = { href: OFFICIAL_LINKS.dbOverview, label: t.officialReview.action };
      break;
    case "outside_pilot":
      heading = t.outsidePilot.title;
      text = t.outsidePilot.body[result.reason];
      link = {
        href: result.reason === "other_carrier" ? OFFICIAL_LINKS.dbOperators : OFFICIAL_LINKS.dbOverview,
        label: t.outsidePilot.action[result.reason],
      };
      break;
    case "follow_up":
      heading = t.followUp.title;
      text = t.followUp.body;
      link = { href: OFFICIAL_LINKS.dbDispute, label: t.followUp.action };
      break;
    case "needs_information": {
      const info = result.reason === "invalid_or_missing" ? t.needsInformation.ticket_unclear : t.needsInformation[result.reason];
      heading = info.title;
      text = info.body;
      link = { href: result.reason === "journey_ongoing" ? OFFICIAL_LINKS.dbTravelHelp : OFFICIAL_LINKS.dbOverview, label: info.action };
      break;
    }
    default:
      break;
  }

  return (
    <div className="sf-outcome" data-testid="outcome" data-kind={result.kind}>
      {zero ? (
        <div className="sf-amount-block">
          <p className="sf-amount-label">{s.result.owed}</p>
          <p className="sf-amount sf-amount--zero">{t.fmt.money(0)}</p>
        </div>
      ) : null}
      <h2 className={zero ? "sf-subtitle" : "sf-title"} tabIndex={-1} id={titleId}>
        {heading}
      </h2>
      <p className="sf-lede">{text}</p>
      <div className="sf-actions">
        {link ? (
          <ExternalLink href={link.href} className="sf-btn sf-btn--primary">
            {link.label}
          </ExternalLink>
        ) : null}
        <button type="button" className="sf-btn sf-btn--secondary" onClick={onAgain} data-testid="again">
          {s.outcome.again}
        </button>
      </div>
    </div>
  );
}
