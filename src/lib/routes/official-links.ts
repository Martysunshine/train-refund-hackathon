/**
 * Every official outbound link and the EU-form email details in one place.
 * Verified on 21 November 2026 (HTTP 200, DB FAQ text checked for recipient and subject).
 * Run `npm run check:links` before each release.
 */
export const OFFICIAL_LINKS = {
  /** DB passenger-rights overview: account route, PDF and postal instructions. General fallback. */
  dbOverview: "https://www.bahn.de/service/informationen-buchung/fahrgastrechte",
  /** DB rules page with thresholds and exceptions. */
  dbRules: "https://www.bahn.de/service/informationen-buchung/fahrgastrechte/rechtliche-regelungen",
  /** DB order search: guests enter order number and traveller surname. Also the login entry for "Meine Reisen". */
  dbOrderSearch: "https://www.bahn.de/buchung/meine-reisen",
  /** DB instructions for the passenger-sent EU form. */
  dbEuFormFaq: "https://www.bahn.de/faq/eu-formular",
  /** European Commission page with the editable EU reimbursement and compensation form in all languages. */
  ecFormPage: "https://transport.ec.europa.eu/reimbursement-and-compensation-requests-form_de",
  /** Direct link to the official German accessible editable PDF. */
  ecFormPdfDe:
    "https://transport.ec.europa.eu/document/download/4e1daf82-cb8f-433c-bc25-1383ac0efaad_de?filename=reimboursement%20form%20-%20DE%20-%20accessible.pdf",
  /** Participating operators of the Servicecenter Fahrgastrechte. */
  dbOperators: "https://www.bahn.de/service/informationen-buchung/fahrgastrechte/service-center",
  /** Dispute / arbitration instructions (follow-up). */
  dbDispute: "https://www.bahn.de/service/informationen-buchung/fahrgastrechte/fahrgastrechte-schlichtung",
  /** DB FAQ on filing deadlines. */
  dbDeadlines:
    "https://www.bahn.de/faq/innerhalb-welcher-frist-kann-ich-meine-fahrgastrechtsansprueche-geltend-machen",
  /** DB current traffic situation (real-time help while travelling). */
  dbTravelHelp: "https://www.bahn.de/service/fahrplaene/aktuell",
  /** DB journey planner with live data. */
  dbJourneyPlanner: "https://www.bahn.de/buchung/fahrplan/suche",
  /** Regulation (EU) 2021/782. */
  euRegulation: "https://eur-lex.europa.eu/eli/reg/2021/782/oj/eng",
} as const;

export const EU_FORM_EMAIL = {
  recipient: "EUAntragFGR@deutschebahn.com",
  subject: "Fahrgastrechte: EU-Antragsformular",
  /** Attachment formats DB lists as processable (DB FAQ "EU-Formular", 21 Nov 2026). */
  acceptedFormats: [".pdf", ".jpg/.jpeg", ".png", ".tif", ".gif", ".doc/.docx", ".xls/.xlsx", ".txt"],
} as const;

/** mailto: draft with only DB's published recipient and subject. No passenger data. */
export function euFormMailto(): string {
  return `mailto:${EU_FORM_EMAIL.recipient}?subject=${encodeURIComponent(EU_FORM_EMAIL.subject)}`;
}

export type OfficialLinkKey = keyof typeof OFFICIAL_LINKS;
