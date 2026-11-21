import type { CLAIM_STATES } from "./migrations";

export type ClaimState = (typeof CLAIM_STATES)[number];

/**
 * Allowed transitions (trainrefund_reference.md, "Server-side behaviour after approval",
 * extended for the claims service). Every UPDATE is conditional on the current state,
 * so concurrent workers cannot move a claim along an edge that is not listed here.
 *
 * Claims service:  received → queued → sending → submitted → approved → paid → paid_out
 *                  received / submitted / approved → needs_review → (queued | approved | rejected | cancelled)
 */
export const TRANSITIONS: Record<ClaimState, ClaimState[]> = {
  received: ["queued", "needs_review", "cancelled", "rejected"],
  reviewed: ["queued", "cancelled"],
  queued: ["sending", "cancelled"],
  sending: ["submitted", "failed", "needs_reconciliation"],
  needs_reconciliation: ["submitted", "queued", "failed"],
  submitted: ["approved", "rejected", "paid", "needs_review"],
  approved: ["paid", "rejected", "needs_review"],
  needs_review: ["queued", "submitted", "approved", "rejected", "cancelled", "paid"],
  paid: ["paid_out"],
  paid_out: [],
  failed: [],
  rejected: [],
  cancelled: [],
};

export function canTransition(from: ClaimState, to: ClaimState): boolean {
  return TRANSITIONS[from].includes(to);
}

/** States in which the dispatcher still has work to do. */
export const ACTIVE_STATES: ClaimState[] = ["received", "queued", "sending", "needs_reconciliation"];

/** States awaiting a decision or payment from the provider. */
export const AWAITING_PROVIDER: ClaimState[] = ["submitted", "approved"];

export const TERMINAL_STATES: ClaimState[] = ["paid_out", "failed", "rejected", "cancelled"];
