import type { ClaimProvider } from "./types";

/**
 * Placeholder for a live adapter. It refuses to send anything until a documented,
 * permitted intake exists and the release gate in trainrefund.md § 4 is met:
 * written channel authorization, sandbox results, passenger-authority requirements,
 * legal and data-processing arrangements and an approved live pilot case.
 */
export const liveStubProvider: ClaimProvider = {
  id: "live",
  recipientLabel: "Kein Live-Anbieter konfiguriert",
  idempotentAttemptKey: false,
  async submit() {
    return { kind: "failed", code: "live_provider_not_configured" };
  },
  async getStatus() {
    return { error: "live_provider_not_configured" };
  },
};
