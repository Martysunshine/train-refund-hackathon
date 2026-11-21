"use client";

import Link from "next/link";
import { useState } from "react";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { useCopy } from "@/lib/i18n/client";
import { type BookingChannel, type FilingRouteKey, selectFilingTarget } from "@/lib/routes/select-route";
import { EuFormAssistant, type PrefillSeed } from "./EuFormAssistant";

interface Props {
  onRouteOpen: (route: FilingRouteKey) => void;
  onFilingReported: () => void;
  showDemoLink: boolean;
  prefillSeed: PrefillSeed;
}

const CHANNELS: BookingChannel[] = ["account", "guest", "unknown"];

/** DB handoff for an eligible estimate: booking channel, one primary action, EU form as secondary path. */
export function FilingHandoff({ onRouteOpen, onFilingReported, showDemoLink, prefillSeed }: Props) {
  const { result: copy } = useCopy();
  const [channel, setChannel] = useState<BookingChannel | "">("");
  const [reported, setReported] = useState(false);
  const target = selectFilingTarget(channel === "" ? "unknown" : channel);

  return (
    <div className="handoff">
      <fieldset className="handoff-channel field-radios">
        <legend className="field-label">{copy.channel.legend}</legend>
        <div className="radio-options radio-options--stacked">
          {CHANNELS.map((c) => (
            <label key={c} className="radio-option" htmlFor={`channel-${c}`}>
              <input
                id={`channel-${c}`}
                type="radio"
                name="booking-channel"
                value={c}
                checked={channel === c}
                onChange={() => setChannel(c)}
              />
              <span>{copy.channel.options[c]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <p className="handoff-instructions" aria-live="polite">
        {copy.channel.instructions[channel === "" ? "unknown" : channel]}
      </p>

      <ExternalLink href={target.href} className="btn btn-primary btn-block" onOpen={() => onRouteOpen(target.routeKey)}>
        {copy.primaryAction}
      </ExternalLink>

      <p className="handoff-who">{copy.whoFiles}</p>
      <p className="handoff-pays">{copy.whoPays}</p>

      <EuFormAssistant onRouteOpen={onRouteOpen} seed={prefillSeed} />

      <div className="self-report">
        {reported ? (
          <p className="self-report-thanks" role="status">
            {copy.selfReport.thanks}
          </p>
        ) : (
          <>
            <p className="self-report-question">{copy.selfReport.question}</p>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setReported(true);
                onFilingReported();
              }}
            >
              {copy.selfReport.button}
            </button>
            <p className="self-report-note">{copy.selfReport.note}</p>
          </>
        )}
      </div>

      {showDemoLink ? (
        <p className="demo-link">
          {/* No prefetch: the calculator result must not trigger any request. */}
          <Link href="/demo/einreichen" prefetch={false}>
            {copy.demoLink}
          </Link>
        </p>
      ) : null}
    </div>
  );
}
