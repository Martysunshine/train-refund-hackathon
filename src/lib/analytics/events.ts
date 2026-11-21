import type { ResultKind } from "@/lib/rules/types";
import type { FilingRouteKey } from "@/lib/routes/select-route";

/**
 * Aggregate funnel events. Names only: no fares, stations, times, booking data
 * or identifiers ever accompany them.
 */
const RESULT_KINDS: ResultKind[] = [
  "eligible_estimate",
  "no_standard_compensation",
  "needs_information",
  "official_review",
  "outside_pilot",
  "follow_up",
];

const ROUTE_KEYS: FilingRouteKey[] = [
  "db_account",
  "db_guest",
  "db_overview",
  "db_travel_help",
  "db_reimbursement",
  "db_follow_up",
  "operator_list",
  "eu_form",
  "eu_email",
  "intake",
];

export const FUNNEL_EVENTS = [
  "form_start",
  ...RESULT_KINDS.map((k) => `estimate_${k}` as const),
  ...ROUTE_KEYS.map((r) => `route_open_${r}` as const),
  "filing_reported",
] as const;

export type FunnelEvent = (typeof FUNNEL_EVENTS)[number];

export function isFunnelEvent(value: unknown): value is FunnelEvent {
  return typeof value === "string" && (FUNNEL_EVENTS as readonly string[]).includes(value);
}
