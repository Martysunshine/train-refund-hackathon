/**
 * Success-fee split in integer cents. The fee is rounded half up once; the passenger
 * receives the exact remainder, so fee + payout always equals the amount received.
 */
export interface Split {
  grossCents: number;
  feeCents: number;
  payoutCents: number;
  feeBps: number;
}

export function splitFee(grossCents: number, feeBps: number): Split {
  if (!Number.isSafeInteger(grossCents) || grossCents < 0) throw new RangeError("grossCents must be a non-negative integer");
  if (!Number.isInteger(feeBps) || feeBps < 0 || feeBps > 10_000) throw new RangeError("feeBps out of range");
  const feeCents = Math.floor((grossCents * feeBps + 5_000) / 10_000);
  return { grossCents, feeCents, payoutCents: grossCents - feeCents, feeBps };
}

/** "20" for 2000, "12.5" for 1250. */
export function feePercentLabel(feeBps: number): string {
  return String(feeBps / 100);
}
