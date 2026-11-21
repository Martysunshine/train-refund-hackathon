"use client";

import { useState } from "react";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { useCopy } from "@/lib/i18n/client";
import type { LookupError, LookupRun } from "@/lib/lookup/bahnhoftafel";

interface Props {
  journeyDate: string;
  today: string;
  onApply: (minutes: number) => void;
}

const TRAIN = /^(ICE|IC|EC)\s*\d{1,5}$/i;

/** Optional archive lookup. Shown only when the server has a bahnhoftafel.de key. */
export function DelayLookup({ journeyDate, today, onApply }: Props) {
  const { footer, lookup: copy } = useCopy();
  const [train, setTrain] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [run, setRun] = useState<LookupRun | null>(null);
  const [selected, setSelected] = useState("");

  async function search() {
    setRun(null);
    setSelected("");
    if (!TRAIN.test(train.trim()) || journeyDate === "" || journeyDate > today) {
      setMessage(copy.needDate);
      return;
    }
    setBusy(true);
    setMessage(copy.loading);
    try {
      const response = await fetch("/api/delay-lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ train: train.trim(), date: journeyDate }),
        signal: AbortSignal.timeout(16_000),
      });
      const data = (await response.json()) as LookupRun | { error: LookupError };
      if (!response.ok || "error" in data) {
        const error = "error" in data ? data.error : "unavailable";
        setMessage(copy.errors[error] ?? copy.errors.unavailable);
        return;
      }
      setRun(data);
      setMessage(copy.found);
    } catch {
      setMessage(copy.errors.unavailable);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="lookup">
      <h3 className="lookup-title">{copy.title}</h3>
      <p className="field-hint">{copy.intro}</p>
      <div className="lookup-row">
        <div className="field field--medium">
          <label className="field-label" htmlFor="lookup-train">
            {copy.train}
          </label>
          <input
            id="lookup-train"
            className="field-control"
            autoComplete="off"
            spellCheck={false}
            maxLength={12}
            placeholder={copy.trainHint}
            value={train}
            onChange={(e) => setTrain(e.target.value)}
          />
        </div>
        <button type="button" className="btn btn-secondary" onClick={search} disabled={busy}>
          {copy.button}
        </button>
      </div>
      <p className="lookup-status" role="status">
        {message}
      </p>
      {run ? (
        <div className="field">
          <label className="field-label" htmlFor="lookup-stop">
            {copy.stop}
          </label>
          <select
            id="lookup-stop"
            className="field-control field-select"
            value={selected}
            onChange={(e) => {
              setSelected(e.target.value);
              const stop = run.stops[Number(e.target.value)];
              if (e.target.value !== "" && stop?.status === "recorded" && stop.delayMinutes !== null) {
                onApply(stop.delayMinutes);
                setMessage(copy.applied(stop.delayMinutes));
              }
            }}
          >
            <option value="">{copy.stopPlaceholder}</option>
            {run.stops.map((s, i) => (
              <option key={`${s.name}-${i}`} value={String(i)} disabled={s.status !== "recorded"}>
                {s.name} ·{" "}
                {s.status === "recorded"
                  ? copy.stopDelay(s.delayMinutes ?? 0)
                  : s.status === "cancelled"
                    ? copy.stopCancelled
                    : copy.stopNoRecord}
              </option>
            ))}
          </select>
          <p className="field-hint">
            {copy.sourceNote}{" "}
            <ExternalLink href="https://developer.bahnhoftafel.de/docs/datenquellen.html" className="text-link">
              {footer.lookupSources}
            </ExternalLink>
          </p>
        </div>
      ) : null}
    </div>
  );
}
