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
    /** Legal name, e.g. "Muster GmbH" or full name of a sole trader. */
    name: "Sean Janke",
    /** Persons authorised to represent (for a GmbH: Geschäftsführer). Empty string for a private person. */
    representedBy: "",
    // Left blank on purpose (hackathon prototype run by a private person): blank fields are not shown.
    street: "",
    postalCode: "",
    city: "",
    country: "Deutschland",
    email: "",
    /** Optional. Leave empty to hide. */
    phone: "",
    /** e.g. "Amtsgericht Berlin-Charlottenburg, HRB 123456". Leave empty if not registered. */
    register: "",
    /** USt-IdNr. per § 27a UStG. Leave empty if none. */
    vatId: "",
    /** Responsible for content per § 18 Abs. 2 MStV (name and address). */
    contentResponsible: "Sean Janke",
  },
  /**
   * What this site is, stated openly on every page: a hackathon prototype, not a registered business.
   * The operator is a private person; the hackathon host is named only as the host.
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
