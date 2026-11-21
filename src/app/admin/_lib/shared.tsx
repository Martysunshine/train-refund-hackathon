/** Shared helpers for back-office pages (private folder: not a route). */
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/admin/auth";
import type { ClaimState } from "@/lib/pipeline/states";

/** Redirects to the login page unless the request carries a valid admin session. */
export async function requireAdminPage(): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: string) => UUID.test(v);

const dateTime = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" });

export function fmtDateTime(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : dateTime.format(d);
}

export const STATE_LABELS: Record<ClaimState, string> = {
  received: "Received",
  reviewed: "Reviewed",
  queued: "Queued",
  sending: "Sending",
  needs_reconciliation: "Needs reconciliation",
  submitted: "Submitted to DB",
  approved: "Approved by DB",
  paid: "Paid by DB",
  paid_out: "Paid out",
  needs_review: "Needs review",
  failed: "Failed",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

export function StateBadge({ state }: { state: ClaimState }) {
  return <span className={`admin-state admin-state--${state}`}>{STATE_LABELS[state] ?? state}</span>;
}

export function ServiceOff() {
  return (
    <p className="notice notice--warning" role="status">
      The claims service is off. Set DATABASE_URL and DATA_ENCRYPTION_KEY (and enable agent intake) to use the back office.
    </p>
  );
}

export function DbUnavailable() {
  return (
    <p className="notice notice--warning" role="alert">
      The database could not be read. Check DATABASE_URL and try again.
    </p>
  );
}

const DONE: Record<string, string> = {
  approved: "Review approved. The claim is queued for sending, or back to waiting for DB.",
  decision: "DB decision recorded. The passenger has been notified.",
  payment: "Payment recorded. The claim is ready for the next payout export.",
  cancelled: "Claim cancelled.",
  paid_out: "Marked as paid out. The passenger has been notified.",
};

const ERRORS: Record<string, string> = {
  service_off: "The claims service is off.",
  failed: "The action failed. Nothing was changed; try again or check the server logs.",
  not_found: "Claim not found.",
  not_in_review: "The claim is no longer in review.",
  state_changed: "The claim's state changed in the meantime, so the action was not applied. Reload and check.",
  invalid_amount: "Enter a valid euro amount greater than zero, for example 12,50.",
  note_required: "Enter a note for the passenger explaining the rejection.",
  invalid_outcome: "Choose approved or rejected.",
  not_exported: "This payout has not been exported in a SEPA file yet.",
  payout_account_missing: "PAYOUT_IBAN is not set, so no SEPA file can be built.",
  payout_account_invalid: "PAYOUT_IBAN is not a valid SEPA IBAN.",
  nothing_to_export: "There are no payouts waiting to be exported.",
};

type Search = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** Result of the last action, from ?done= or ?error= (only known codes are shown verbatim). */
export function ActionResult({ search }: { search: Search }) {
  const done = first(search.done);
  const error = first(search.error);
  if (error) {
    const msg = ERRORS[error] ?? "The action failed.";
    return (
      <p className="notice admin-result admin-result--error" role="alert">
        {msg}
      </p>
    );
  }
  if (done && DONE[done]) {
    return (
      <p className="notice admin-result admin-result--done" role="status">
        {DONE[done]}
      </p>
    );
  }
  return null;
}

export { first as firstParam };
export type { Search };
