/**
 * The claim email the passenger receives and forwards to Deutsche Bahn themselves.
 *
 * Two parts in one plain-text email:
 *  1. A short guide in the passenger's language: amount, the three steps, the alternative.
 *  2. Below a divider, the claim to DB in German, written in the first person, ready to send.
 * The pre-filled official EU form is attached by the server (see pdf.ts). DB pays to the
 * account the passenger writes into that form; we never ask for it and never see it.
 *
 * Pure and dependency-light: the website renders the same text as a preview before sending.
 */
import { EU_FORM_EMAIL, OFFICIAL_LINKS } from "@/lib/routes/official-links";
import { formatCents } from "@/lib/copy/format";
import { formatGermanDate } from "@/lib/rules/dates";
import type { Disruption, EligibleEstimate } from "@/lib/rules/types";
import type { JourneyDetails } from "@/lib/ticket/journey";

export type ClaimLocale = "de" | "en";

export interface ClaimEmailInput {
  locale: ClaimLocale;
  /** Must be an eligible estimate from the rules engine; the amount is never taken from elsewhere. */
  result: EligibleEstimate;
  journeyDate: string;
  disruption: Disruption;
  /** exact: minutes the passenger entered; otherwise the lower bound of the band they picked. */
  delay: { minutes: number; exact: boolean };
  journey: JourneyDetails;
  /** e.g. "bahnrefund.com", for the line saying why the passenger got this email. */
  siteHost: string;
}

export interface ComposedClaim {
  subject: string;
  /** The whole email: guide, divider, claim. */
  text: string;
  /** Only the part for DB (below the divider). */
  dbText: string;
  attachmentName: string;
}

export const ATTACHMENT_NAME = "EU-Antragsformular-Fahrgastrechte.pdf";
export const NAME_PLACEHOLDER = "[Vor- und Nachname]";

const formatEnglishCents = (cents: number) =>
  new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", minimumFractionDigits: 2 }).format(cents / 100);

function delayLine(delay: ClaimEmailInput["delay"]): string {
  if (delay.exact) return `${delay.minutes} Minuten`;
  return `mindestens ${delay.minutes >= 120 ? 120 : 60} Minuten`;
}

function reasonText(disruption: Disruption): string {
  switch (disruption) {
    case "missed_connection":
      return "wegen Verspätung am Zielbahnhof (verpasster Anschluss, alle Züge auf derselben Fahrkarte)";
    case "cancelled_rerouted":
      return "wegen Verspätung am Zielbahnhof (Zugausfall, Weiterfahrt mit einer anderen Verbindung)";
    case "none":
      return "wegen Verspätung am Zielbahnhof";
  }
}

export function claimSubject(input: Pick<ClaimEmailInput, "journeyDate" | "journey">): string {
  const train = input.journey.train ? ` ${input.journey.train}` : "";
  return `${EU_FORM_EMAIL.subject} – Entschädigung${train} am ${formatGermanDate(input.journeyDate)}`;
}

/** The German claim to DB, first person. Lines without data are left out. */
export function composeDbText(input: ClaimEmailInput): string {
  const { result, journey } = input;
  const half = result.fareBasis === "half_return";
  const lines = [
    `Reisedatum: ${formatGermanDate(input.journeyDate)}`,
    journey.origin && journey.destination ? `Strecke: ${journey.origin} – ${journey.destination}` : "",
    journey.train ? `Zug: ${journey.train}` : "",
    journey.bookingNumber ? `Auftragsnummer: ${journey.bookingNumber}` : "",
    journey.scheduledArrival ? `Planmäßige Ankunft am Zielbahnhof: ${journey.scheduledArrival} Uhr` : "",
    journey.actualArrival ? `Tatsächliche Ankunft am Zielbahnhof: ${journey.actualArrival} Uhr` : "",
    `Verspätung am Zielbahnhof: ${delayLine(input.delay)}`,
    `Fahrkarte: ${half ? "Hin- und Rückfahrt" : "Einfache Fahrt"}, Fahrpreis ${formatCents(result.fareCents)}`,
    `Beantragte Entschädigung: ${formatCents(result.estimatedCents)} (${result.ratePercent} % des ${half ? "halben " : ""}Fahrpreises)`,
  ].filter(Boolean);

  return [
    "Sehr geehrte Damen und Herren,",
    "",
    `hiermit beantrage ich eine Fahrpreisentschädigung nach Art. 19 der Verordnung (EU) 2021/782 ${reasonText(input.disruption)} für folgende Fahrt:`,
    "",
    ...lines,
    "",
    "Das ausgefüllte EU-Antragsformular und meine Fahrkarte liegen dieser E-Mail bei. Bitte überweisen Sie die Entschädigung auf das im Formular angegebene Konto.",
    "",
    "Mit freundlichen Grüßen",
    NAME_PLACEHOLDER,
  ].join("\n");
}

function guideDe(input: ClaimEmailInput, subject: string): string {
  return [
    "Hallo,",
    "",
    `deine voraussichtliche Entschädigung: ${formatCents(input.result.estimatedCents)}.`,
    "",
    "Unten steht dein Antrag an die Deutsche Bahn, fertig zum Absenden. So stellst du ihn:",
    "",
    `1. Öffne den Anhang „${ATTACHMENT_NAME}“. Reisedaten und Betrag sind schon eingetragen. Ergänze Name, Anschrift, Bankverbindung (IBAN), Datum und Unterschrift. Das geht in den meisten PDF-Apps direkt auf dem Handy, oder drucke das Formular aus.`,
    `2. Leite diese E-Mail an ${EU_FORM_EMAIL.recipient} weiter oder kopiere den Text unter der Linie in eine neue E-Mail an diese Adresse, Betreff: „${subject}“. Hänge das ausgefüllte Formular und ein Foto oder PDF deiner Fahrkarte an.`,
    `3. Lösche vor dem Absenden alles über der Linie und setze unten deinen Namen ein.`,
    "",
    "Stelle den Antrag nur einmal. Statt per E-Mail kannst du auch online im DB-Konto oder über die Auftragssuche auf bahn.de beantragen:",
    OFFICIAL_LINKS.dbOverview,
    "",
    "Die DB prüft deinen Anspruch und zahlt direkt an dich. Wir sind daran nicht beteiligt und erhalten nichts davon.",
    `Du bekommst diese E-Mail, weil du auf ${input.siteHost} deine Adresse eingegeben und den Antrag angefordert hast.`,
  ].join("\n");
}

function guideEn(input: ClaimEmailInput, subject: string): string {
  return [
    "Hello,",
    "",
    `your estimated compensation: ${formatEnglishCents(input.result.estimatedCents)}.`,
    "",
    "Below is your claim to Deutsche Bahn, ready to send. This is how you make it:",
    "",
    `1. Open the attachment "${ATTACHMENT_NAME}". Your journey and the amount are already filled in. Add your name, address, bank details (IBAN), the date and your signature. Most PDF apps on a phone can do this, or print the form.`,
    `2. Forward this email to ${EU_FORM_EMAIL.recipient}, or copy the text below the line into a new email to that address with the subject "${subject}". Attach the completed form and a photo or PDF of your ticket.`,
    "3. Before sending, delete everything above the line and add your name at the end.",
    "",
    "The text for DB is in German, to match the German form.",
    "Claim only once. Instead of email, you can also claim online in your DB account or through the order search on bahn.de:",
    OFFICIAL_LINKS.dbOverview,
    "",
    "DB checks your claim and pays you directly. We are not involved and receive nothing.",
    `You are receiving this email because you entered this address on ${input.siteHost} and asked for your claim.`,
  ].join("\n");
}

export const DIVIDER: Record<ClaimLocale, string> = {
  de: "-------------------- Ab hier an die DB senden --------------------",
  en: "-------------------- Send to DB from here --------------------",
};

export function composeClaimEmail(input: ClaimEmailInput): ComposedClaim {
  const subject = claimSubject(input);
  const dbText = composeDbText(input);
  const guide = input.locale === "en" ? guideEn(input, subject) : guideDe(input, subject);
  return {
    subject,
    text: [guide, "", "", DIVIDER[input.locale], "", dbText, ""].join("\n"),
    dbText,
    attachmentName: ATTACHMENT_NAME,
  };
}
