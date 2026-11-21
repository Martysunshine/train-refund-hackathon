"use client";

/**
 * Hand-over from the calculator result to the intake form, in memory only (module state
 * survives client-side navigation, not a reload). Nothing is written to the URL or storage.
 */
import type { IntakeInput } from "./types";

export interface IntakeDraft {
  facts: IntakeInput["facts"];
  estimate: { fareCents: number; estimatedCents: number; ratePercent: number; delayMinutes: number };
}

let current: IntakeDraft | null = null;

export function setIntakeDraft(draft: IntakeDraft | null): void {
  current = draft;
}

export function getIntakeDraft(): IntakeDraft | null {
  return current;
}
