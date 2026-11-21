/**
 * Rules version metadata. Bump the version (and keep the old fixtures) whenever
 * a threshold, rounding convention or decision step changes.
 */
export const RULES_VERSION = "db-domestic-v2";

export const RULES_META = {
  version: RULES_VERSION,
  effectiveFrom: "2026-11-22",
  scope:
    "One passenger, valid paid domestic DB long-distance ticket (ICE, IC/EC) bought directly from DB, completed journey. One-way tickets on the price paid; return tickets with both directions on one ticket on half the price paid.",
  thresholds: {
    minDelayMinutes: 60,
    higherRateDelayMinutes: 120,
    lowerRatePercent: 25,
    higherRatePercent: 50,
    /** DB minimum payout per ticket in cents. Exactly 400 clears the threshold. */
    minimumPayoutCents: 400,
    /** Fares above this are treated as input errors (plausibility bound). */
    maxFareCents: 1_000_000,
    /** One week in minutes. Larger values are treated as input errors. */
    maxDelayMinutes: 10_080,
  },
  /**
   * Rounding convention: keep hundredths of a cent (halving for return tickets happens before
   * rounding), round half up once. An exact amount below 400 cents that would round to 400 goes
   * to official review until DB confirms its rounding order.
   */
  rounding: "half_up_once_on_hundredths_of_cent",
  sources: [
    {
      label: "Verordnung (EU) 2021/782, Art. 12, 18, 19, 20, 28",
      url: "https://eur-lex.europa.eu/eli/reg/2021/782/oj/eng",
    },
    {
      label: "DB Fahrgastrechte: rechtliche Regelungen",
      url: "https://www.bahn.de/service/informationen-buchung/fahrgastrechte/rechtliche-regelungen",
    },
    {
      label: "DB FAQ: Fristen für Fahrgastrechte",
      url: "https://www.bahn.de/faq/innerhalb-welcher-frist-kann-ich-meine-fahrgastrechtsansprueche-geltend-machen",
    },
  ],
} as const;
