/**
 * What goes to DB for one claim: the official EU form filled completely, the passenger's
 * authorisation as a PDF, and the cover email. Always German (DB answers in the form's language).
 */
import { PDFDocument, type PDFFont, StandardFonts } from "pdf-lib";
import { formatCents } from "@/lib/copy/format";
import { normaliseTime, sha256Hex } from "@/lib/eu-form/prefill";
import { FIELDS, TEMPLATE_SHA256 } from "@/lib/eu-form/template";
import { TEMPLATE_BASE64 } from "@/lib/eu-form/template-data";
import { formatIban } from "@/lib/money/iban";
import { formatGermanDate } from "@/lib/rules/dates";
import { base64Decode } from "@/lib/security/crypto";
import type { ClaimsConfig } from "./config";
import type { AgentPayload, SealedPassengerData } from "./types";

/** Additional AcroForm fields of the pinned template (sections 5 and 6). */
const PERSON = {
  firstName: "Nome 1",
  lastName: "Nome 2",
  street: "Indirizzo 6",
  houseNumber: "Indirizzo 2",
  country: "Indirizzo 3",
  postalCode: "Indirizzo 4",
  city: "Indirizzo 5",
  email: "Dati di contatto 1",
  phone: "Dati di contatto 2",
  payMoney: "Forma di pagamento preferita 1",
  iban: "Estremi del pagamento 1",
  bic: "Estremi del pagamento 2",
  holder: "Estremi del pagamento 4",
  extra: "Informazioni supplementari 1",
  gdprYes: "Regolamento generale sulla protezione dei dati 1",
  date: "Informazioni 1",
  place: "Informazioni 2",
  signer: "Informazioni 3",
} as const;

function clean(value: string | undefined, max = 80): string {
  return (value ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/[^ -~ -ÿ€–—„“”‚‘’]/g, "")
    .trim()
    .slice(0, max);
}

export function templateBytes(): Uint8Array {
  return base64Decode(TEMPLATE_BASE64);
}

const slashDate = (iso: string) => formatGermanDate(iso).replaceAll(".", "/");

export interface DocumentContext {
  payload: AgentPayload;
  sealed: SealedPassengerData;
  cfg: Pick<ClaimsConfig, "payout" | "operator">;
  now: Date;
}

/** The official EU form, every section filled, still editable. */
export async function buildFullEuForm(ctx: DocumentContext): Promise<Uint8Array> {
  const bytes = templateBytes();
  if ((await sha256Hex(bytes)) !== TEMPLATE_SHA256) throw new Error("EU form template mismatch");
  const { payload, sealed, cfg, now } = ctx;
  const p = sealed.passenger;
  const j = sealed.journey;

  const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  const form = pdf.getForm();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const set = (name: string, value: string) => {
    if (value !== "") form.getTextField(name).setText(value);
  };
  const check = (name: string) => form.getCheckBox(name).check();

  // 1. Reason
  check(FIELDS.reasonDelay);
  if (payload.disruption === "missed_connection") check(FIELDS.reasonMissedConnection);
  if (payload.disruption === "cancelled_rerouted") check(FIELDS.reasonCancellation);

  // 3. Journey
  set(FIELDS.railwayUndertaking, "DB Fernverkehr AG");
  set(FIELDS.scheduledDate, slashDate(payload.journey.date));
  set(FIELDS.origin, clean(j.origin));
  set(FIELDS.destination, clean(j.destination));
  set(FIELDS.scheduledDeparture, j.scheduledDeparture ? (normaliseTime(j.scheduledDeparture) ?? "") : "");
  set(FIELDS.scheduledArrival, normaliseTime(j.scheduledArrival) ?? "");
  set(FIELDS.train, clean(j.trains, 40));
  set(FIELDS.bookingNumber, clean(j.bookingNumber, 40));
  set(FIELDS.fare, formatCents(payload.fareCents).replace(/ /g, " "));
  if (j.actualArrival) {
    set(FIELDS.actualArrivalDate, slashDate(payload.journey.date));
    set(FIELDS.actualArrival, normaliseTime(j.actualArrival) ?? "");
  }
  if (payload.disruption === "missed_connection") set(FIELDS.missedConnectionStation, clean(j.missedConnectionStation));

  // 4. Claim type
  check(FIELDS.claimCompensation);
  check(payload.estimate.ratePercent === 50 ? FIELDS.band120plus : FIELDS.band60to119);

  // 5. Passenger, contact, payment to the representative's account
  set(PERSON.firstName, clean(p.firstName, 60));
  set(PERSON.lastName, clean(p.lastName, 60));
  set(PERSON.street, clean(p.street));
  set(PERSON.houseNumber, clean(p.houseNumber, 12));
  set(PERSON.country, clean(p.country, 40));
  set(PERSON.postalCode, clean(p.postalCode, 10));
  set(PERSON.city, clean(p.city, 60));
  set(PERSON.email, clean(p.email, 120));
  set(PERSON.phone, clean(p.phone, 30));
  check(PERSON.payMoney);
  if (cfg.payout.iban) set(PERSON.iban, formatIban(cfg.payout.iban));
  if (cfg.payout.bic) set(PERSON.bic, clean(cfg.payout.bic, 11));
  set(PERSON.holder, clean(cfg.payout.holder, 70));

  // 6. Additional information and declaration
  set(
    PERSON.extra,
    clean(
      `Dieser Antrag wird von ${cfg.operator.name} als bevollmächtigtem Vertreter des Fahrgastes gestellt ` +
        `(Vollmacht und Zahlungsanweisung anbei). Bitte zahlen Sie die Entschädigung auf das in 5.5 angegebene Konto ` +
        `des Vertreters und richten Sie Rückfragen an den Vertreter. Unsere Referenz: ${payload.reference}. ` +
        `Verspätung am Zielbahnhof laut Fahrgast: ${payload.journey.arrivalDelayMinutes} Minuten.`,
      2500,
    ),
  );
  check(PERSON.gdprYes);
  set(PERSON.date, slashDate(now.toISOString().slice(0, 10)));
  set(PERSON.place, "Online");
  set(PERSON.signer, clean(`${cfg.operator.name} als Vertreter von ${p.firstName} ${p.lastName}`, 120));

  form.updateFieldAppearances(font);
  return pdf.save({ updateFieldAppearances: false });
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) > width && line) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    lines.push(line);
  }
  return lines;
}

/** Power of attorney and payment instruction, as accepted online (text form, § 126b BGB). */
export async function buildAuthorityPdf(ctx: DocumentContext): Promise<Uint8Array> {
  const { payload, sealed, cfg } = ctx;
  const p = sealed.passenger;
  const o = cfg.operator;
  const accepted = new Date(sealed.consent.acceptedAt);
  const acceptedText = new Intl.DateTimeFormat("de-DE", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Europe/Berlin",
  }).format(accepted);

  const pdf = await PDFDocument.create();
  pdf.setTitle(`Vollmacht ${payload.reference}`);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.addPage([595.28, 841.89]);
  const margin = 56;
  const width = page.getWidth() - margin * 2;
  let y = page.getHeight() - margin;

  const write = (value: string, opts: { size?: number; font?: PDFFont; gap?: number } = {}) => {
    const size = opts.size ?? 10.5;
    const f = opts.font ?? font;
    for (const line of wrap(clean(value, 4000), f, size, width)) {
      page.drawText(line, { x: margin, y, size, font: f });
      y -= size * 1.45;
    }
    y -= opts.gap ?? 6;
  };

  write("Vollmacht und Zahlungsanweisung", { size: 16, font: bold, gap: 10 });
  write(`Referenz: ${payload.reference}`, { font: bold });
  write("Vollmachtgeber (Fahrgast)", { font: bold, gap: 2 });
  write(`${p.firstName} ${p.lastName}\n${p.street} ${p.houseNumber}\n${p.postalCode} ${p.city}, ${p.country}\nE-Mail: ${p.email}`);
  write("Bevollmächtigter", { font: bold, gap: 2 });
  write(`${o.name}\n${o.street}\n${o.postalCode} ${o.city}, ${o.country}\nE-Mail: ${o.email}`);
  write("Gegenstand", { font: bold, gap: 2 });
  write(
    `Verspätungsentschädigung nach Art. 19 der Verordnung (EU) 2021/782 für die Fahrt am ${formatGermanDate(
      payload.journey.date,
    )} mit ${payload.journey.train} von ${payload.journey.origin} nach ${payload.journey.destination}` +
      ` (Auftragsnummer ${sealed.journey.bookingNumber}).`,
  );
  write("Vollmacht", { font: bold, gap: 2 });
  write(
    `Ich bevollmächtige ${o.name}, den oben genannten Anspruch in meinem Namen gegenüber der DB Fernverkehr AG ` +
      `bzw. dem Servicecenter Fahrgastrechte geltend zu machen, alle dafür erforderlichen Erklärungen abzugeben ` +
      `und entgegenzunehmen und die Korrespondenz zu führen.`,
  );
  write("Zahlungsanweisung", { font: bold, gap: 2 });
  write(
    `Ich weise die DB an, eine zustehende Entschädigung mit befreiender Wirkung auf das Konto des Bevollmächtigten ` +
      `zu zahlen${cfg.payout.iban ? ` (IBAN ${formatIban(cfg.payout.iban)}, Kontoinhaber ${cfg.payout.holder})` : ""}. ` +
      `Der Bevollmächtigte leitet den Betrag abzüglich der vereinbarten Erfolgsprovision an mich weiter.`,
  );
  write("Erteilung", { font: bold, gap: 2 });
  write(
    `Elektronisch erteilt am ${acceptedText} durch Bestätigung auf der Website von ${o.name} ` +
      `(Textform, § 126b BGB; Fassung ${sealed.consent.termsVersion}).`,
  );
  return pdf.save();
}

export interface DbEmailContent {
  subject: string;
  text: string;
}

export function dbClaimEmail(ctx: DocumentContext): DbEmailContent {
  const { payload, sealed, cfg } = ctx;
  const p = sealed.passenger;
  return {
    subject: `Fahrgastrechte: EU-Antragsformular – ${payload.reference} – ${p.lastName}`,
    text: [
      "Sehr geehrte Damen und Herren,",
      "",
      `im Auftrag und mit Vollmacht von ${p.firstName} ${p.lastName} beantragen wir die Fahrpreisentschädigung ` +
        `nach Art. 19 der Verordnung (EU) 2021/782 für folgende Fahrt:`,
      "",
      `Reisedatum: ${formatGermanDate(payload.journey.date)}`,
      `Zug: ${payload.journey.train}`,
      `Strecke: ${payload.journey.origin} – ${payload.journey.destination}`,
      `Auftragsnummer: ${sealed.journey.bookingNumber}`,
      `Verspätung am Zielbahnhof: ${payload.journey.arrivalDelayMinutes} Minuten`,
      `Fahrpreis: ${formatCents(payload.fareCents).replace(/ /g, " ")}`,
      "",
      "Anlagen: ausgefülltes EU-Antragsformular, Fahrkarte, Vollmacht und Zahlungsanweisung.",
      "",
      "Bitte überweisen Sie die Entschädigung auf das im Formular angegebene Konto des Bevollmächtigten " +
        "und richten Sie Rückfragen an diese E-Mail-Adresse. Der Antrag wird für diese Fahrt nur einmal gestellt.",
      "",
      `Unsere Referenz: ${payload.reference}`,
      "",
      "Mit freundlichen Grüßen",
      cfg.operator.name,
      cfg.operator.email,
    ].join("\n"),
  };
}
