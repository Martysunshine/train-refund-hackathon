import type { FieldErrorCode } from "./types";
import { RULES_META } from "./version";

export type FareParseResult =
  | { ok: true; cents: number }
  | { ok: false; code: Extract<FieldErrorCode, `fare_${string}`> | "required" };

// Longest alternative first, so "Euro 80" is not read as "EUR" + "o 80".
const EURO_MARKERS = /^(?:€|euro|eur)\s*|\s*(?:€|euro|eur)$/gi;
const OTHER_CURRENCY = /[$£¥₣₤₹₽]|\b(?:chf|usd|gbp|pln|czk|dkk|sek|nok|huf)\b/i;

/**
 * Parse a fare typed by a German or international reader into integer euro cents.
 * Accepts a decimal comma or a decimal point with at most two decimal places,
 * plus an optional € / EUR marker. Never uses floating point.
 *
 *   "80,00" -> 8000, "80.00" -> 8000, "29,90" -> 2990, "29,9" -> 2990, "80" -> 8000
 *   "29,901", "1.234,56", "-5", "12 $" -> error
 */
export function parseFareToCents(raw: string | undefined | null): FareParseResult {
  if (raw === undefined || raw === null) return { ok: false, code: "required" };
  let value = raw.trim();
  if (value === "") return { ok: false, code: "required" };

  if (OTHER_CURRENCY.test(value)) return { ok: false, code: "fare_currency" };
  value = value.replace(EURO_MARKERS, "").trim();
  if (value === "") return { ok: false, code: "fare_format" };

  if (/^[-−–]/.test(value)) return { ok: false, code: "fare_negative" };
  if (/[a-z]/i.test(value)) return { ok: false, code: "fare_currency" };

  const separators = value.match(/[.,]/g) ?? [];
  if (separators.length > 1) return { ok: false, code: "fare_format" };

  const match = /^(\d{1,7})(?:[.,](\d+))?$/.exec(value);
  if (!match) return { ok: false, code: "fare_format" };

  const whole = match[1] ?? "0";
  const fraction = match[2];
  if (fraction !== undefined && fraction.length > 2) return { ok: false, code: "fare_too_many_decimals" };

  const cents = Number(whole) * 100 + Number((fraction ?? "").padEnd(2, "0"));
  if (!Number.isSafeInteger(cents)) return { ok: false, code: "fare_format" };
  if (cents > RULES_META.thresholds.maxFareCents) return { ok: false, code: "fare_too_high" };
  return { ok: true, cents };
}

export type DelayParseResult =
  | { ok: true; minutes: number }
  | { ok: false; code: Extract<FieldErrorCode, `delay_${string}`> | "required" };

/** Parse a destination arrival delay in completed whole minutes. 0 is valid. */
export function parseDelayMinutes(raw: string | number | undefined | null): DelayParseResult {
  if (raw === undefined || raw === null) return { ok: false, code: "required" };
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) return { ok: false, code: "delay_format" };
    if (raw < 0) return { ok: false, code: "delay_negative" };
    if (!Number.isInteger(raw)) return { ok: false, code: "delay_not_whole" };
    if (raw > RULES_META.thresholds.maxDelayMinutes) return { ok: false, code: "delay_too_high" };
    return { ok: true, minutes: raw };
  }
  const value = raw.trim();
  if (value === "") return { ok: false, code: "required" };
  if (/^[-−–]/.test(value)) return { ok: false, code: "delay_negative" };
  if (/^\d+[.,]\d*$/.test(value)) return { ok: false, code: "delay_not_whole" };
  if (!/^\d{1,6}$/.test(value)) return { ok: false, code: "delay_format" };
  const minutes = Number(value);
  if (minutes > RULES_META.thresholds.maxDelayMinutes) return { ok: false, code: "delay_too_high" };
  return { ok: true, minutes };
}
