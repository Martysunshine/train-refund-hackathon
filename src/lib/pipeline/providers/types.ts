/**
 * Provider contract for authorized claim submission. A live adapter is implemented
 * only against a documented, permitted intake (DB or an authorized partner).
 */
export interface SubmitRequest {
  /** Stable per attempt; the provider must treat repeats of the same key as one submission. */
  attemptKey: string;
  /** 1 for the first send of this attempt key, 2+ for resends after reconciliation. */
  sendCount: number;
  payload: unknown;
  payloadHash: string;
}

export type SubmitOutcome =
  /** Verified receipt: the provider acknowledged this attempt. */
  | { kind: "accepted"; providerRef: string }
  /** Definitive pre-acceptance failure: nothing was received. */
  | { kind: "failed"; code: string }
  /** Timeout or disconnect: acceptance unknown. Reconcile before any resend. */
  | { kind: "uncertain"; code: string };

export type ProviderStatus = "received" | "approved" | "rejected" | "paid";

export type StatusOutcome =
  | { found: true; providerRef: string; status: ProviderStatus }
  | { found: false }
  | { error: string };

export interface ClaimProvider {
  id: string;
  /** Human-readable recipient shown on the review screen. */
  recipientLabel: string;
  /**
   * True only if the provider documents that repeats of the same attempt key are
   * accepted once. Otherwise an unconfirmed attempt is resent only after a grace period.
   */
  idempotentAttemptKey: boolean;
  submit(request: SubmitRequest): Promise<SubmitOutcome>;
  getStatus(attemptKey: string): Promise<StatusOutcome>;
}
