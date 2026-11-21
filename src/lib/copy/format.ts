const euro = new Intl.NumberFormat("de-DE", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Integer cents → German money string, e.g. 2000 → "20,00 €".
 * Intl inserts a non-breaking space before €; it is kept so the amount never wraps.
 */
export function formatCents(cents: number): string {
  return euro.format(cents / 100);
}

/** Screen-reader friendly spoken form, e.g. 2000 → "20 Euro", 2050 → "20 Euro 50". */
export function spokenCents(cents: number): string {
  const euros = Math.floor(cents / 100);
  const rest = cents % 100;
  return rest === 0 ? `${euros} Euro` : `${euros} Euro ${rest}`;
}

export function formatMinutes(minutes: number): string {
  return minutes === 1 ? "1 Minute" : `${minutes} Minuten`;
}
