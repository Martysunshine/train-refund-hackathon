"use client";

import { useId, useMemo, useState } from "react";
import { announcement, ResultPanel } from "@/components/calculator/ResultPanel";
import { useCopy } from "@/lib/i18n/client";
import type { FilingRouteKey } from "@/lib/routes/select-route";
import { evaluate } from "@/lib/rules/evaluate";
import { parseFareToCents } from "@/lib/rules/parse-fare";
import type { EvaluationResult, TicketType } from "@/lib/rules/types";
import { BAND_MINUTES, DELAY_BANDS, type DelayBand, quickResults, standardFacts } from "@/lib/ticket/quick";
import type { TicketReading } from "@/lib/ticket/to-form";
import { ClaimEmailPanel } from "./ClaimEmailPanel";

interface Props {
  reading: TicketReading & { ticketType: TicketType };
  today: string;
  email: string;
  onEmailChange: (email: string) => void;
  claimEmailAvailable: boolean;
  /** Open the by-hand form with everything read so far. */
  onCheckStepByStep: () => void;
  onBandChosen: () => void;
  onSent: () => void;
  onRouteOpen: (route: FilingRouteKey) => void;
}

/**
 * The instant result for a ticket photo. The amounts per delay band are on screen at once;
 * one tap picks the passenger's band and shows the full result with the email button.
 */
export function QuickResult(props: Props) {
  const t = useCopy();
  const copy = t.quick;
  const uid = useId();
  const { reading, today } = props;
  const input = { ticketType: reading.ticketType, fare: reading.fare, journeyDate: reading.journeyDate };
  const supported = reading.ticketType === "db_single" || reading.ticketType === "return";
  const delayFromPicture = reading.delay === "" ? null : Number(reading.delay);

  const bands = useMemo(
    () => quickResults({ ticketType: reading.ticketType, fare: reading.fare, journeyDate: reading.journeyDate }, today),
    [reading.ticketType, reading.fare, reading.journeyDate, today],
  );
  const [band, setBand] = useState<DelayBand | null>(null);

  const result: EvaluationResult | null = !supported
    ? evaluate(standardFacts(input, BAND_MINUTES["60to119"]), { today })
    : delayFromPicture !== null
      ? evaluate(standardFacts(input, delayFromPicture), { today })
      : band
        ? bands[band]
        : null;

  const delay =
    delayFromPicture !== null
      ? { minutes: delayFromPicture, exact: true }
      : { minutes: BAND_MINUTES[band ?? "60to119"], exact: false };

  const bandAmount = (r: EvaluationResult) =>
    r.kind === "eligible_estimate" ? t.fmt.money(r.estimatedCents) : r.kind === "official_review" ? copy.reviewAmount : copy.noMoney;

  const route = [reading.journey.origin, reading.journey.destination].filter(Boolean).join(" – ");
  const parsedFare = parseFareToCents(reading.fare);
  const fareCents = parsedFare.ok ? parsedFare.cents : null;
  const ticketName = copy.ticketNames[reading.ticketType];
  const bandExplanation =
    result?.kind === "eligible_estimate" && delayFromPicture === null && band && band !== "under60"
      ? copy.explanation(result.fareCents, result.ratePercent, copy.bandPhrase[band], result.fareBasis)
      : undefined;

  return (
    <div className="quick" data-testid="quick-result">
      <section className="quick-read" aria-labelledby={`${uid}-read`}>
        <div className="quick-read-head">
          <h3 id={`${uid}-read`} className="quick-read-title">
            {copy.readTitle}
          </h3>
          <button type="button" className="btn btn-link" onClick={props.onCheckStepByStep}>
            {copy.edit}
          </button>
        </div>
        <dl className="quick-read-list">
          {route ? (
            <div>
              <dt>{copy.labels.route}</dt>
              <dd>{route}</dd>
            </div>
          ) : null}
          <div>
            <dt>{copy.labels.date}</dt>
            <dd>{t.fmt.date(reading.journeyDate)}</dd>
          </div>
          {reading.journey.train ? (
            <div>
              <dt>{copy.labels.train}</dt>
              <dd>{reading.journey.train}</dd>
            </div>
          ) : null}
          <div>
            <dt>{copy.labels.fare}</dt>
            <dd data-testid="quick-fare">{fareCents === null ? reading.fare : t.fmt.money(fareCents)}</dd>
          </div>
          <div>
            <dt>{copy.labels.ticket}</dt>
            <dd>{ticketName}</dd>
          </div>
        </dl>
        {reading.issues.includes("low_confidence") ? (
          <p className="notice notice--warning">{t.photo.issues.low_confidence}</p>
        ) : null}
      </section>

      {supported && delayFromPicture === null ? (
        <fieldset className="field field-radios quick-bands">
          <legend className="field-label quick-bands-title">{copy.bandQuestion}</legend>
          <p className="field-hint">{copy.bandHint}</p>
          <div className="radio-options radio-options--stacked">
            {DELAY_BANDS.map((b) => (
              <label key={b} className="radio-option quick-band" htmlFor={`${uid}-${b}`} data-testid={`band-${b}`}>
                <input
                  id={`${uid}-${b}`}
                  type="radio"
                  name={`${uid}-band`}
                  value={b}
                  checked={band === b}
                  onChange={() => {
                    setBand(b);
                    props.onBandChosen();
                  }}
                />
                <span className="quick-band-label">{copy.bands[b]}</span>
                <span className={`quick-band-amount${bands[b].kind === "eligible_estimate" ? " quick-band-amount--money" : ""}`}>
                  {bandAmount(bands[b])}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}

      {supported && delayFromPicture !== null ? <p className="quick-delay-note">{copy.delayFromPicture(delayFromPicture)}</p> : null}

      <p className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
        {result ? announcement(result, t) : ""}
      </p>

      {result ? (
        <ResultPanel
          result={result}
          journeyDate={reading.journeyDate}
          disruption="none"
          stale={false}
          explanation={bandExplanation}
          onRouteOpen={props.onRouteOpen}
          onFilingReported={() => undefined}
          emailPanel={
            result.kind === "eligible_estimate" && supported ? (
              <ClaimEmailPanel
                result={result}
                ticketType={reading.ticketType as "db_single" | "return"}
                disruption="none"
                fare={reading.fare}
                journeyDate={reading.journeyDate}
                delay={delay}
                initialJourney={reading.journey}
                email={props.email}
                onEmailChange={props.onEmailChange}
                available={props.claimEmailAvailable}
                confirmation={copy.confirm}
                onSent={props.onSent}
              />
            ) : null
          }
        />
      ) : null}

      <div className="quick-switch">
        <p>{copy.notTrue}</p>
        <button type="button" className="btn btn-secondary" onClick={props.onCheckStepByStep}>
          {copy.notTrueAction}
        </button>
      </div>
    </div>
  );
}
