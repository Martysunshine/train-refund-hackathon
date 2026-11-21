import type { RouteId } from "@/lib/rules/types";
import { OFFICIAL_LINKS } from "./official-links";

/** How the passenger holds the ticket. Asked only at handoff. */
export type BookingChannel = "account" | "guest" | "unknown";

export interface FilingTarget {
  href: string;
  /** Analytics-safe identifier of the route opened. */
  routeKey: FilingRouteKey;
}

export type FilingRouteKey =
  | "db_account"
  | "db_guest"
  | "db_overview"
  | "db_travel_help"
  | "db_reimbursement"
  | "db_follow_up"
  | "operator_list"
  | "eu_form"
  | "eu_email"
  | "intake";

/** DB filing entry point for an eligible estimate, depending on how the ticket was bought. */
export function selectFilingTarget(channel: BookingChannel): FilingTarget {
  switch (channel) {
    case "account":
      // Account holders follow DB's passenger-rights instructions: log in, select the journey,
      // choose "Entschädigung beantragen".
      return { href: OFFICIAL_LINKS.dbOverview, routeKey: "db_account" };
    case "guest":
      // Guests enter order number and traveller surname on DB's order search.
      return { href: OFFICIAL_LINKS.dbOrderSearch, routeKey: "db_guest" };
    case "unknown":
      return { href: OFFICIAL_LINKS.dbOverview, routeKey: "db_overview" };
  }
}

/** Official next step for any non-filing route returned by the engine. */
export function selectRouteTarget(route: RouteId): FilingTarget {
  switch (route) {
    case "db_filing":
    case "db_overview":
      return { href: OFFICIAL_LINKS.dbOverview, routeKey: "db_overview" };
    case "db_travel_help":
      return { href: OFFICIAL_LINKS.dbTravelHelp, routeKey: "db_travel_help" };
    case "db_reimbursement":
      return { href: OFFICIAL_LINKS.dbOverview, routeKey: "db_reimbursement" };
    case "db_follow_up":
      return { href: OFFICIAL_LINKS.dbDispute, routeKey: "db_follow_up" };
    case "operator_list":
      return { href: OFFICIAL_LINKS.dbOperators, routeKey: "operator_list" };
  }
}
