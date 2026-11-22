/**
 * Product identity and operator details, in one place.
 *
 * BEFORE PUBLIC RELEASE: replace every "[[BITTE AUSFÜLLEN: …]]" value with the real
 * details of the operating company. `npm run check:release` fails while any remain.
 * The Impressum (§ 5 DDG) and the privacy notice (Art. 13 GDPR) are generated from these.
 */
export const PLACEHOLDER_MARK = "[[BITTE AUSFÜLLEN";

export const SITE = {
  name: "BahnRefund",
  tagline: "Entschädigung bei Zugverspätung prüfen",
  description:
    "Zug verspätet? Foto der Fahrkarte hochladen, Entschädigung sofort sehen und den fertigen Antrag per E-Mail bekommen. Kostenlos, ohne Provision.",
  /** Canonical origin without trailing slash. Overridden at runtime by SITE_URL. */
  defaultUrl: "http://localhost:3000",
  operator: {
    /** Legal name, e.g. "Muster GmbH" or the trading name of a sole trader. */
    name: "JNK Studios Sean Janke",
    /** Owner of a sole proprietorship, shown under the name. Empty to hide. */
    owner: "Sean Janke",
    /** Persons authorised to represent (for a GmbH: Geschäftsführer). Empty for a sole trader. */
    representedBy: "",
    street: "Bodenseestraße 8",
    postalCode: "16341",
    city: "Panketal",
    country: "Deutschland",
    email: "info@bahnrefund.com",
    /** Optional. Leave empty to hide. */
    phone: "+49 157 59717515",
    /** e.g. "Amtsgericht Berlin-Charlottenburg, HRB 123456". Leave empty if not registered. */
    register: "",
    /** USt-IdNr. per § 27a UStG. Leave empty if none. */
    vatId: "DE366576996",
    /** Responsible for content per § 18 Abs. 2 MStV (name and address). */
    contentResponsible: "Sean Janke, Bodenseestraße 8, 16341 Panketal",
  },
  /**
   * What this site is, stated openly on every page: a prototype built at a hackathon.
   * The operator is named above; the hackathon host is named only as the host.
   */
  project: {
    host: "Layla AI",
    team: "Los Angeles",
  },
  hosting: {
    name: "Cloudflare, Inc.",
    address: "101 Townsend St, San Francisco, CA 94107, USA",
    privacyUrl: "https://www.cloudflare.com/de-de/privacypolicy/",
  },
  /** Date the privacy notice was last reviewed (shown on /datenschutz). */
  privacyUpdated: "22.11.2026",
  /** Date the terms of use were last reviewed (shown on /nutzungsbedingungen). */
  termsUpdated: "22.11.2026",
} as const;

/** A field that has a value. Blank operator fields are simply left out of the legal pages. */
export function filled(value: string): boolean {
  return value.trim() !== "";
}

export function hasPlaceholder(value: string): boolean {
  return value.includes(PLACEHOLDER_MARK);
}
