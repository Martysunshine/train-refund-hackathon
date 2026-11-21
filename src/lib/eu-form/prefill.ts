import { PDFDocument, StandardFonts } from "pdf-lib";
import type { Disruption, RatePercent } from "@/lib/rules/types";
import { formatCents } from "@/lib/copy/format";
import { formatGermanDate } from "@/lib/rules/dates";
import { FIELDS, TEMPLATE_SHA256 } from "./template";

export interface PrefillData {
  journeyDate: string; // YYYY-MM-DD
  fareCents: number;
  ratePercent: RatePercent;
  disruption: Disruption;
  origin?: string;
  destination?: string;
  train?: string;
  scheduledDeparture?: string; // HH:MM
  scheduledArrival?: string; // HH:MM
  actualArrival?: string; // HH:MM
  actualArrivalDate?: string; // YYYY-MM-DD
  bookingNumber?: string;
  missedConnectionStation?: string;
}

export class TemplateMismatchError extends Error {
  constructor() {
    super("EU form template does not match the pinned version");
    this.name = "TemplateMismatchError";
  }
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Accepts "9:05", "09:05", "0905", "9.05" and returns "09:05", or null. */
export function normaliseTime(raw: string): string | null {
  const value = raw.trim().replace(".", ":");
  if (value === "") return null;
  const compact = /^(\d{1,2})(\d{2})$/.exec(value);
  const parts = compact ? [compact[1], compact[2]] : value.split(":");
  if (parts.length !== 2) return null;
  const [h, m] = parts as [string, string];
  if (!/^\d{1,2}$/.test(h) || !/^\d{2}$/.test(m)) return null;
  const result = `${h.padStart(2, "0")}:${m}`;
  return HHMM.test(result) ? result : null;
}

function clean(value: string | undefined, max = 80): string {
  // Strip control characters and characters the form's WinAnsi font cannot show.
  return (value ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/[^ -~ -ÿ€–—„“”‚‘’]/g, "")
    .trim()
    .slice(0, max);
}

export async function sha256Hex(bytes: ArrayBuffer | Uint8Array): Promise<string> {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const digest = await crypto.subtle.digest("SHA-256", view as BufferSource);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Fill the journey fields of the pinned official template. Runs entirely in the
 * browser (or in Node for tests). Personal details, payout fields, the data-protection
 * answer, date and signature fields are left for the passenger. The form stays editable.
 */
export async function prefillEuForm(templateBytes: ArrayBuffer | Uint8Array, data: PrefillData): Promise<Uint8Array> {
  if ((await sha256Hex(templateBytes)) !== TEMPLATE_SHA256) throw new TemplateMismatchError();

  const pdf = await PDFDocument.load(templateBytes, { updateMetadata: false });
  const form = pdf.getForm();
  const font = await pdf.embedFont(StandardFonts.Helvetica);

  const setText = (name: string, value: string) => {
    if (value === "") return;
    form.getTextField(name).setText(value);
  };
  const check = (name: string) => form.getCheckBox(name).check();

  // 1. Reason
  if (data.disruption === "missed_connection") check(FIELDS.reasonMissedConnection);
  else if (data.disruption === "cancelled_rerouted") check(FIELDS.reasonCancellation);
  check(FIELDS.reasonDelay);

  // 3. Journey
  setText(FIELDS.railwayUndertaking, "DB Fernverkehr AG");
  setText(FIELDS.scheduledDate, formatGermanDate(data.journeyDate).replaceAll(".", "/"));
  setText(FIELDS.origin, clean(data.origin));
  setText(FIELDS.destination, clean(data.destination));
  setText(FIELDS.scheduledDeparture, data.scheduledDeparture ? (normaliseTime(data.scheduledDeparture) ?? "") : "");
  setText(FIELDS.scheduledArrival, data.scheduledArrival ? (normaliseTime(data.scheduledArrival) ?? "") : "");
  setText(FIELDS.train, clean(data.train, 40));
  setText(FIELDS.bookingNumber, clean(data.bookingNumber, 40));
  setText(FIELDS.fare, formatCents(data.fareCents).replace(/ /g, " "));
  if (data.actualArrival) {
    const arrivalDate = data.actualArrivalDate || data.journeyDate;
    setText(FIELDS.actualArrivalDate, formatGermanDate(arrivalDate).replaceAll(".", "/"));
    setText(FIELDS.actualArrival, normaliseTime(data.actualArrival) ?? "");
  }
  if (data.disruption === "missed_connection") setText(FIELDS.missedConnectionStation, clean(data.missedConnectionStation));

  // 4. Claim type: compensation, band by delay.
  check(FIELDS.claimCompensation);
  check(data.ratePercent === 50 ? FIELDS.band120plus : FIELDS.band60to119);

  form.updateFieldAppearances(font);
  return pdf.save({ updateFieldAppearances: false });
}
