"use client";

import { forwardRef, type ReactNode } from "react";
import { ExternalLink } from "@/components/ui/ExternalLink";
import type { Copy } from "@/lib/copy";
import { useCopy } from "@/lib/i18n/client";
import { OFFICIAL_LINKS } from "@/lib/routes/official-links";
import { type FilingRouteKey, selectRouteTarget } from "@/lib/routes/select-route";
import type { Disruption, EvaluationResult } from "@/lib/rules/types";
import { FilingHandoff } from "./FilingHandoff";

interface Props {
  result: EvaluationResult;
  journeyDate: string;
  disruption: Disruption;
  stale: boolean;
  /** For an eligible estimate: the claim-by-email panel, shown right under the amount. */
  emailPanel?: ReactNode;
  /** Replaces the calculation line, e.g. when the passenger picked a delay band, not exact minutes. */
  explanation?: string;
  onRouteOpen: (route: FilingRouteKey) => void;
  onFilingReported: () => void;
}

/** Text announced to screen readers when a result appears. */
export function announcement(result: EvaluationResult, t: Copy): string {
  const { result: copy, noCompensation, officialReview, outsidePilot, followUp, needsInformation, fmt, chrome } = t;
  switch (result.kind) {
    case "eligible_estimate":
      return `${copy.estimateLabel}: ${fmt.spokenMoney(result.estimatedCents)}.`;
    case "no_standard_compensation":
      return `${chrome.announceResult}: ${noCompensation[result.reason].title}.`;
    case "official_review":
      return `${chrome.announceResult}: ${officialReview.title}.`;
    case "outside_pilot":
      return `${chrome.announceResult}: ${outsidePilot.title}.`;
    case "follow_up":
      return `${chrome.announceResult}: ${followUp.title}.`;
    case "needs_information":
      return result.reason === "invalid_or_missing" ? "" : `${chrome.announceHint}: ${needsInformation[result.reason].title}`;
  }
}

function RouteAction({
  result,
  label,
  onRouteOpen,
}: {
  result: EvaluationResult;
  label: string;
  onRouteOpen: (route: FilingRouteKey) => void;
}) {
  const target = selectRouteTarget(result.route);
  return (
    <ExternalLink href={target.href} className="btn btn-primary" onOpen={() => onRouteOpen(target.routeKey)}>
      {label}
    </ExternalLink>
  );
}

export const ResultPanel = forwardRef<HTMLHeadingElement, Props>(function ResultPanel(props, headingRef) {
  const { result, stale, onRouteOpen } = props;
  const { result: copy, noCompensation, officialReview, outsidePilot, followUp, needsInformation, fmt, claimEmail } =
    useCopy();

  const body = (() => {
    switch (result.kind) {
      case "eligible_estimate":
        return (
          <>
            <h2 className="result-label" ref={headingRef} tabIndex={-1}>
              {copy.estimateLabel}
            </h2>
            <p className="result-amount" data-testid="result-amount">
              {fmt.money(result.estimatedCents)}
            </p>
            <p className="result-explanation">
              {props.explanation ??
                copy.explanation(result.fareCents, result.ratePercent, result.delayMinutes, result.fareBasis)}
            </p>
            <p className="result-source">{copy.delaySource[result.delaySource]}</p>
            {stale ? null : props.emailPanel}
            <details className="other-ways">
              <summary>{claimEmail.otherWays}</summary>
              <FilingHandoff
                onRouteOpen={onRouteOpen}
                onFilingReported={props.onFilingReported}
                prefillSeed={{
                  journeyDate: props.journeyDate,
                  fareCents: result.fareCents,
                  ratePercent: result.ratePercent,
                  disruption: props.disruption,
                }}
              />
            </details>
            <p className="result-timing">
              {copy.timing}{" "}
              <ExternalLink href={OFFICIAL_LINKS.dbDeadlines} className="text-link">
                {copy.timingLink}
              </ExternalLink>
            </p>
          </>
        );
      case "no_standard_compensation": {
        const text = noCompensation[result.reason];
        return (
          <>
            <h2 className="result-title" ref={headingRef} tabIndex={-1}>
              {text.title}
            </h2>
            <p>{text.body(result)}</p>
            <p>
              <RouteAction result={result} label={copy.otherRightsLink} onRouteOpen={onRouteOpen} />
            </p>
          </>
        );
      }
      case "official_review":
        return (
          <>
            <h2 className="result-title" ref={headingRef} tabIndex={-1}>
              {officialReview.title}
            </h2>
            <p>{officialReview.body[result.reason]}</p>
            <p>
              <RouteAction result={result} label={officialReview.action} onRouteOpen={onRouteOpen} />
            </p>
          </>
        );
      case "outside_pilot":
        return (
          <>
            <h2 className="result-title" ref={headingRef} tabIndex={-1}>
              {outsidePilot.title}
            </h2>
            <p>{outsidePilot.body[result.reason]}</p>
            <p className="result-scope-note">{outsidePilot.scope}</p>
            <p>
              <RouteAction result={result} label={outsidePilot.action[result.reason]} onRouteOpen={onRouteOpen} />
            </p>
          </>
        );
      case "follow_up":
        return (
          <>
            <h2 className="result-title" ref={headingRef} tabIndex={-1}>
              {followUp.title}
            </h2>
            <p>{followUp.body}</p>
            <p>
              <RouteAction result={result} label={followUp.action} onRouteOpen={onRouteOpen} />
            </p>
          </>
        );
      case "needs_information": {
        if (result.reason === "invalid_or_missing") return null;
        const text = needsInformation[result.reason];
        return (
          <>
            <h2 className="result-title" ref={headingRef} tabIndex={-1}>
              {text.title}
            </h2>
            <p>{text.body}</p>
            <p>
              <RouteAction result={result} label={text.action} onRouteOpen={onRouteOpen} />
            </p>
          </>
        );
      }
    }
  })();

  if (body === null) return null;

  return (
    <section
      className={`result result--${result.kind}${stale ? " result--stale" : ""}`}
      aria-label={copy.regionLabel}
      data-result-kind={result.kind}
      data-result-reason={result.reason}
    >
      {stale ? (
        <p className="result-stale" role="status">
          {copy.stale}
        </p>
      ) : null}
      {body}
      <p className="result-scope">
        {copy.scope} <span className="result-version">{copy.rulesVersion(result.rulesVersion)}</span>
      </p>
    </section>
  );
});
