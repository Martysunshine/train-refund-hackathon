"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CalculatorForm } from "@/components/calculator/CalculatorForm";
import { EMPTY_FORM, type FormValues } from "@/components/calculator/form-model";
import { stepsView } from "@/components/journey/derive";
import { JourneyTrack } from "@/components/journey/JourneyTrack";
import type { TicketExtraction } from "@/lib/agent/model";
import { useFunnel } from "@/lib/analytics/use-funnel";
import type { ClientFeatures } from "@/lib/config/env";
import { useCopy } from "@/lib/i18n/client";
import { berlinToday } from "@/lib/rules/dates";
import type { TicketType } from "@/lib/rules/types";
import type { JourneyDetails } from "@/lib/ticket/journey";
import { prepareTicketFile } from "@/lib/ticket/shrink";
import { blocksQuickResult, type ReadIssue, readingFromExtraction, type TicketReading } from "@/lib/ticket/to-form";
import { QuickResult } from "./QuickResult";
import { UploadBox } from "./UploadBox";

type PhotoError = "read_failed" | "type" | "size" | "rate_limited" | "unavailable";

type Notice = { kind: "issues"; issues: ReadIssue[] } | { kind: "error"; code: PhotoError };

type Stage =
  | { kind: "reading" }
  | { kind: "quick"; reading: TicketReading & { ticketType: TicketType } }
  /**
   * The two doors (upload, by hand), or the by-hand form once it is opened. `initial` carries
   * what a photo gave; it and a failed read (`notice`) open the form.
   */
  | { kind: "form"; initial?: { values: FormValues; journey: JourneyDetails }; notice?: Notice; manual?: boolean };

const READ_TIMEOUT_MS = 90_000;

function photoError(status: number, error: unknown): PhotoError {
  if (status === 415 || error === "type") return "type";
  if (status === 413 || error === "size") return "size";
  if (status === 429) return "rate_limited";
  if (status === 503) return "unavailable";
  return "read_failed";
}

function formFrom(reading: TicketReading): { values: FormValues; journey: JourneyDetails } {
  return {
    values: {
      ...EMPTY_FORM,
      ticketType: reading.ticketType,
      outcome: "arrived_none",
      fare: reading.fare,
      journeyDate: reading.journeyDate,
      delay: reading.delay,
    },
    journey: reading.journey,
  };
}

/**
 * The whole check. It starts with two doors side by side: upload a ticket (drop, click or paste a
 * screenshot, instant result) or enter the journey by hand, which opens the form card. Either
 * ends at the result on the site and the button that emails the claim to the passenger, who
 * enters their email address only there. Without the ticket reader the form is shown at once.
 */
export function ClaimFlow({ features }: { features: ClientFeatures }) {
  const t = useCopy();
  const [stage, setStage] = useState<Stage>({ kind: "form" });
  const [formKey, setFormKey] = useState(0);
  const [email, setEmail] = useState("");
  const [today] = useState(() => berlinToday());
  const [quickProgress, setQuickProgress] = useState({ band: false, sent: false });
  /** The last reading came from the local demo reader, not from the picture. */
  const [demoRead, setDemoRead] = useState(false);
  const request = useRef(0);
  const visitCounted = useRef(false);
  const top = useRef<HTMLDivElement>(null);
  const { track } = useFunnel(features.analytics);

  useEffect(() => {
    if (visitCounted.current) return;
    visitCounted.current = true;
    track("visit");
  }, [track]);

  function show(next: Stage) {
    setStage(next);
    setQuickProgress({ band: false, sent: false });
    if (next.kind === "form") setFormKey((k) => k + 1);
    requestAnimationFrame(() => top.current?.scrollIntoView({ block: "start" }));
  }

  async function handlePhoto(file: File) {
    track("photo_start");
    const id = ++request.current;
    show({ kind: "reading" });
    try {
      const body = new FormData();
      body.append("ticket", await prepareTicketFile(file), file.name || "ticket");
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), READ_TIMEOUT_MS);
      const response = await fetch("/api/ticket/read", { method: "POST", body, signal: controller.signal });
      clearTimeout(timer);
      const data = (await response.json().catch(() => ({}))) as {
        extraction?: TicketExtraction;
        error?: unknown;
        demo?: boolean;
      };
      if (id !== request.current) return;
      setDemoRead(Boolean(data.demo));
      if (!response.ok || !data.extraction) {
        track("photo_failed");
        show({ kind: "form", notice: { kind: "error", code: photoError(response.status, data.error) }, manual: true });
        return;
      }
      track("photo_read");
      const reading = readingFromExtraction(data.extraction, today);
      const ticketType = reading.ticketType;
      if (ticketType === "" || reading.issues.some(blocksQuickResult)) {
        show({ kind: "form", initial: formFrom(reading), notice: { kind: "issues", issues: reading.issues } });
        return;
      }
      show({ kind: "quick", reading: { ...reading, ticketType } });
    } catch {
      if (id !== request.current) return;
      track("photo_failed");
      show({ kind: "form", notice: { kind: "error", code: "read_failed" }, manual: true });
    }
  }

  function restart() {
    request.current += 1;
    setDemoRead(false);
    show({ kind: "form" });
  }

  function openManual() {
    show({ kind: "form", manual: true });
  }

  const demoNotice =
    demoRead && (stage.kind === "quick" || (stage.kind === "form" && stage.initial)) ? (
      <p className="notice notice--warning" role="status" data-testid="demo-notice">
        {t.photo.demoNotice}
      </p>
    ) : null;

  const photoSteps = (current: number, resultAnswered: boolean, submitting = false) =>
    stepsView({
      label: t.journey.photoLabel,
      steps: [
        { id: "photo", label: t.journey.photo.photo, answers: [true] },
        { id: "result", label: t.journey.photo.result, answers: [resultAnswered] },
        { id: "email", label: t.journey.photo.email, answers: [] },
      ],
      current,
      submitting,
      ...(submitting ? { note: t.journey.notes.reading } : {}),
    });

  const notice =
    stage.kind === "form" && stage.notice ? (
      stage.notice.kind === "error" ? (
        <p className="notice notice--warning" role="alert" data-testid="photo-notice">
          {t.photo.failed[stage.notice.code]}
        </p>
      ) : (
        <div className="notice notice--info" role="status" data-testid="photo-notice">
          <p className="notice-title">
            <strong>{t.photo.checkTitle}.</strong> {t.photo.checkIntro}
          </p>
          <ul className="notice-list">
            {stage.notice.issues.map((issue) => (
              <li key={issue}>{t.photo.issues[issue]}</li>
            ))}
          </ul>
        </div>
      )
    ) : null;

  // The doors come first; the form card replaces them once opened or filled from a photo.
  const formOpen = stage.kind === "form" && (!features.photoReading || stage.manual || Boolean(stage.initial));
  // The "start again" link is for the photo path; the form card has its own back link.
  const showRestart = stage.kind === "reading" || stage.kind === "quick";

  return (
    <div className="flow" ref={top} data-stage={stage.kind}>
      {showRestart ? (
        <p className="flow-bar">
          <button type="button" className="btn btn-link flow-restart" onClick={restart} data-testid="restart">
            ← {t.start.startOver}
          </button>
        </p>
      ) : null}

      {stage.kind === "reading" ? (
        <>
          <JourneyTrack sticky view={photoSteps(0, false, true)} />
          <div className="reading" role="status" aria-live="polite" data-testid="reading">
            <span className="spinner" aria-hidden="true" />
            <p className="reading-title">{t.photo.reading}</p>
            <p className="reading-note">{t.photo.readingNote}</p>
          </div>
        </>
      ) : null}

      {stage.kind === "quick" ? (
        <>
          {demoNotice}
          <JourneyTrack sticky view={photoSteps(quickProgress.sent ? 2 : 1, quickProgress.band)} />
          <QuickResult
            reading={stage.reading}
            today={today}
            email={email}
            onEmailChange={setEmail}
            claimEmailAvailable={features.claimEmail}
            onCheckStepByStep={() => show({ kind: "form", initial: formFrom(stage.reading) })}
            onBandChosen={() => setQuickProgress((p) => ({ ...p, band: true }))}
            onSent={() => setQuickProgress({ band: true, sent: true })}
            onRouteOpen={(route) => track(`route_open_${route}`)}
          />
        </>
      ) : null}

      {stage.kind === "form" && !formOpen ? (
        <>
          <div className="doors" data-testid="upload">
            <UploadBox onFile={handlePhoto} />
            <button type="button" className="door door--manual" onClick={openManual} data-testid="manual-door">
              <span className="door-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
              </span>
              <span className="door-body">
                <span className="door-title">{t.start.manualTitle}</span>
                <span className="door-text">{t.start.manualText}</span>
              </span>
              <span className="door-foot door-cta">
                {t.start.manualCta}
                <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
                  <path d="M3 8h10M9 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </button>
          </div>
          <p className="start-privacy">
            {t.start.privacyNote}{" "}
            {/* No prefetch: the page must not make any request of its own while the visitor fills in the form. */}
            <Link href="/datenschutz" prefetch={false} className="text-link">
              {t.start.privacyLink}
            </Link>
          </p>
        </>
      ) : null}

      {formOpen && stage.kind === "form" ? (
        <div className="step-card">
          {demoNotice}
          {notice}
          <CalculatorForm
            key={formKey}
            features={features}
            initial={stage.initial}
            email={email}
            onEmailChange={setEmail}
            onBack={features.photoReading ? restart : undefined}
          />
        </div>
      ) : null}
    </div>
  );
}
