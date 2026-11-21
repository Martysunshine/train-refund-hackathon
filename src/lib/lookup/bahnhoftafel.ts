import { completedDelayMinutes, isTimestampWithOffset } from "@/lib/rules/elapsed-minutes";

/**
 * Optional server-side, read-only delay lookup against the bahnhoftafel.de archive.
 * Docs: https://developer.bahnhoftafel.de/docs/referenz/zuglaeufe.html
 * GET /v1/trains/{train}/runs/{date}, Authorization: Bearer bt_…
 *
 * Only stops with a recorded actual arrival in an archive record are usable.
 * Forecasts, plans and live values are never presented as an observed arrival.
 */
export const UPSTREAM_ORIGIN = "https://developer.bahnhoftafel.de";
const TIMEOUT_MS = 12_000;
const MAX_STOPS = 150;

export type StopStatus = "recorded" | "no_record" | "cancelled";

export interface LookupStop {
  name: string;
  status: StopStatus;
  /** Completed minutes late at this stop; null unless status is "recorded". */
  delayMinutes: number | null;
}

export interface LookupRun {
  train: string;
  date: string;
  stops: LookupStop[];
}

export type LookupError = "invalid" | "not_found" | "rate_limited" | "unavailable" | "disabled";
export type LookupResult = { ok: true; run: LookupRun } | { ok: false; error: LookupError };

const TRAIN = /^(ICE|IC|EC)\s*(\d{1,5})$/i;

/** "ice 597" → "ICE_597" (documented path form), or null if not a long-distance train number. */
export function normaliseTrain(raw: string): string | null {
  const match = TRAIN.exec(raw.trim());
  if (!match) return null;
  return `${match[1]!.toUpperCase()}_${match[2]}`;
}

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);

/** Normalise a provider run record. Throws on an unsupported shape. */
export function normalizeRun(data: unknown, train: string, date: string): LookupRun {
  if (!isObject(data) || !Array.isArray(data.stops)) throw new Error("Unsupported archive response");
  const recordedSource = data.source === "archive";
  const stops: LookupStop[] = [];

  data.stops.slice(0, MAX_STOPS).forEach((raw: unknown, index: number) => {
    if (!isObject(raw) || !isObject(raw.station) || typeof raw.station.name !== "string") return;
    if (index === 0) return; // origin: no arrival
    const name = raw.station.name.slice(0, 120);
    const arrival = isObject(raw.arrival) ? raw.arrival : undefined;
    const cancelled = raw.cancelled === true || arrival?.cancelled === true;
    if (cancelled) {
      stops.push({ name, status: "cancelled", delayMinutes: null });
      return;
    }
    const scheduled = typeof arrival?.scheduled === "string" ? arrival.scheduled : null;
    const actual = typeof arrival?.actual === "string" ? arrival.actual : null;
    if (
      recordedSource &&
      scheduled &&
      actual &&
      isTimestampWithOffset(scheduled) &&
      isTimestampWithOffset(actual) &&
      Date.parse(actual) <= Date.now()
    ) {
      stops.push({ name, status: "recorded", delayMinutes: completedDelayMinutes(scheduled, actual) });
    } else {
      stops.push({ name, status: "no_record", delayMinutes: null });
    }
  });

  return { train: train.replace("_", " "), date, stops };
}

interface LookupOptions {
  apiKey: string | undefined;
  fetchImpl?: typeof fetch;
  today: string;
}

export async function lookupRun(trainInput: string, date: string, opts: LookupOptions): Promise<LookupResult> {
  if (!opts.apiKey) return { ok: false, error: "disabled" };
  const train = normaliseTrain(trainInput);
  if (!train || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date > opts.today) return { ok: false, error: "invalid" };

  const doFetch = opts.fetchImpl ?? fetch;
  const url = `${UPSTREAM_ORIGIN}/v1/trains/${encodeURIComponent(train)}/runs/${date}`;
  try {
    const response = await doFetch(url, {
      headers: { Authorization: `Bearer ${opts.apiKey}`, Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      // Cloudflare Workers do not implement redirect: "error". "manual" never follows a
      // redirect (so the key is never sent elsewhere); any 3xx is treated as unavailable.
      redirect: "manual",
    });
    if (response.status === 404) return { ok: false, error: "not_found" };
    if (response.status === 429) return { ok: false, error: "rate_limited" };
    if (!response.ok) return { ok: false, error: "unavailable" };
    return { ok: true, run: normalizeRun(await response.json(), train, date) };
  } catch {
    return { ok: false, error: "unavailable" };
  }
}
