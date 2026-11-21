import { PGlite } from "@electric-sql/pglite";
import { PDFDocument } from "pdf-lib";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type Db, pgliteDb, runMigrations } from "@/lib/db/client";
import { createMailer } from "@/lib/email/guard";
import { EmailRejectedError, EmailUncertainError, type EmailTransport, type OutboundEmail } from "@/lib/email/transport";
import { FIELDS } from "@/lib/eu-form/template";
import { evaluate } from "@/lib/rules/evaluate";
import type { EligibleEstimate } from "@/lib/rules/types";
import { EMPTY_JOURNEY } from "@/lib/ticket/journey";
import { type ClaimEmailInput, composeClaimEmail, DIVIDER, NAME_PLACEHOLDER } from "./compose";
import { buildClaimPdf } from "./pdf";
import { type ClaimEmailRequest, claimEmailRequestSchema, factsFromRequest } from "./request";
import { sendClaimEmail } from "./send";

const TODAY = "2026-11-21";
const NOW = new Date("2026-11-21T10:00:00Z");

const JOURNEY = {
  origin: "Köln Hbf",
  destination: "Berlin Hbf",
  train: "ICE 597",
  bookingNumber: "123456789012",
  scheduledDeparture: "08:05",
  scheduledArrival: "12:45",
  actualArrival: "",
};

const REQUEST: ClaimEmailRequest = {
  email: "Erika@Example.com",
  locale: "de",
  ticketType: "db_single",
  disruption: "none",
  fare: "80,00",
  journeyDate: "2026-11-14",
  delay: { minutes: 87, exact: true },
  journey: JOURNEY,
};

function eligible(over: Partial<ClaimEmailRequest> = {}): EligibleEstimate {
  const r = evaluate(factsFromRequest({ ...REQUEST, ...over }), { today: TODAY });
  if (r.kind !== "eligible_estimate") throw new Error(`not eligible: ${r.kind}`);
  return r;
}

const input = (over: Partial<ClaimEmailInput> = {}): ClaimEmailInput => ({
  locale: "de",
  result: eligible(),
  journeyDate: "2026-11-14",
  disruption: "none",
  delay: { minutes: 87, exact: true },
  journey: JOURNEY,
  siteHost: "bahnrefund.com",
  ...over,
});

describe("composeClaimEmail", () => {
  it("writes the German claim in the first person with every known detail", () => {
    const mail = composeClaimEmail(input());
    expect(mail.subject).toBe("Fahrgastrechte: EU-Antragsformular – Entschädigung ICE 597 am 14.11.2026");
    expect(mail.dbText).toContain("hiermit beantrage ich eine Fahrpreisentschädigung nach Art. 19 der Verordnung (EU) 2021/782");
    for (const line of [
      "Reisedatum: 14.11.2026",
      "Strecke: Köln Hbf – Berlin Hbf",
      "Zug: ICE 597",
      "Auftragsnummer: 123456789012",
      "Planmäßige Ankunft am Zielbahnhof: 12:45 Uhr",
      "Verspätung am Zielbahnhof: 87 Minuten",
      "Fahrkarte: Einfache Fahrt, Fahrpreis 80,00 €",
      "Beantragte Entschädigung: 20,00 € (25 % des Fahrpreises)",
    ]) {
      expect(mail.dbText).toContain(line);
    }
    expect(mail.dbText.trimEnd().endsWith(NAME_PLACEHOLDER)).toBe(true);
    expect(mail.dbText).not.toMatch(/IBAN|Bevollmächtig|BahnRefund|wir /);
  });

  it("puts the guide above the divider and only the claim below it", () => {
    const mail = composeClaimEmail(input());
    const [guide, claim] = mail.text.split(DIVIDER.de);
    expect(guide).toContain("deine voraussichtliche Entschädigung: 20,00 €");
    expect(guide).toContain("EUAntragFGR@deutschebahn.com");
    expect(guide).toContain("Lösche vor dem Absenden alles über der Linie");
    expect(guide).toContain("weil du auf bahnrefund.com deine Adresse eingegeben");
    expect(claim?.trim()).toBe(mail.dbText);
  });

  it("guides in English and keeps the claim to DB in German", () => {
    const mail = composeClaimEmail(input({ locale: "en" }));
    const [guide, claim] = mail.text.split(DIVIDER.en);
    expect(guide).toContain("your estimated compensation: €20.00");
    expect(guide).toContain("Forward this email to EUAntragFGR@deutschebahn.com");
    expect(claim).toContain("Sehr geehrte Damen und Herren");
  });

  it("leaves out lines it has no data for", () => {
    const mail = composeClaimEmail(input({ journey: EMPTY_JOURNEY }));
    expect(mail.subject).toBe("Fahrgastrechte: EU-Antragsformular – Entschädigung am 14.11.2026");
    expect(mail.dbText).not.toMatch(/Strecke|Zug:|Auftragsnummer|Ankunft am/);
  });

  it("states a delay band when the passenger picked one, and half the price for a return ticket", () => {
    const ret = eligible({ ticketType: "return", fare: "120,00", delay: { minutes: 120, exact: false } });
    const mail = composeClaimEmail(input({ result: ret, delay: { minutes: 120, exact: false } }));
    expect(mail.dbText).toContain("Verspätung am Zielbahnhof: mindestens 120 Minuten");
    expect(mail.dbText).toContain("Fahrkarte: Hin- und Rückfahrt, Fahrpreis 120,00 €");
    expect(mail.dbText).toContain("Beantragte Entschädigung: 30,00 € (50 % des halben Fahrpreises)");
  });

  it("names a missed connection on one ticket", () => {
    const mail = composeClaimEmail(input({ disruption: "missed_connection" }));
    expect(mail.dbText).toContain("verpasster Anschluss, alle Züge auf derselben Fahrkarte");
  });
});

describe("buildClaimPdf", () => {
  it("fills the journey into the official form and leaves personal fields empty", async () => {
    const started = performance.now();
    const bytes = await buildClaimPdf({ result: eligible(), journeyDate: "2026-11-14", disruption: "none", journey: JOURNEY });
    const elapsed = performance.now() - started;
    const form = (await PDFDocument.load(bytes)).getForm();
    expect(form.getTextField(FIELDS.origin).getText()).toBe("Köln Hbf");
    expect(form.getTextField(FIELDS.train).getText()).toBe("ICE 597");
    expect(form.getTextField(FIELDS.scheduledDate).getText()).toBe("14/11/2026");
    expect(form.getCheckBox(FIELDS.band60to119).isChecked()).toBe(true);
    expect(form.getCheckBox(FIELDS.band120plus).isChecked()).toBe(false);
    expect(form.getTextField("Nome 1").getText() ?? "").toBe("");
    console.info(`PDF built in ${elapsed.toFixed(0)} ms`);
  });
});

describe("claim email request", () => {
  it("accepts the website's payload and rejects unknown fields", () => {
    expect(claimEmailRequestSchema.safeParse(REQUEST).success).toBe(true);
    expect(claimEmailRequestSchema.safeParse({ ...REQUEST, amount: 999 }).success).toBe(false);
    expect(claimEmailRequestSchema.safeParse({ ...REQUEST, ticketType: "deutschlandticket" }).success).toBe(false);
    expect(claimEmailRequestSchema.safeParse({ ...REQUEST, email: "not-an-email" }).success).toBe(false);
  });
});

describe("sendClaimEmail", () => {
  let pg: PGlite;
  let db: Db;
  let sent: OutboundEmail[];
  let failure: Error | null;

  const transport = (): EmailTransport => ({
    name: "resend",
    async send(message) {
      if (failure) throw failure;
      sent.push(message);
      return { providerMessageId: `re_${sent.length}` };
    },
  });
  const deps = (live = true) => ({
    db,
    mailer: createMailer({ live, resendApiKey: "x" }, { resend: transport() }),
    now: NOW,
    today: TODAY,
    from: "BahnRefund <antrag@bahnrefund.com>",
    siteHost: "bahnrefund.com",
  });

  beforeEach(async () => {
    pg = new PGlite();
    db = pgliteDb(pg);
    await runMigrations(db);
    sent = [];
    failure = null;
  });

  afterEach(async () => {
    await pg.close();
  });

  it("emails the passenger the claim with the filled form attached, and nothing else", async () => {
    expect(await sendClaimEmail(REQUEST, deps())).toEqual({ ok: true, delivered: true, sandboxed: false });
    expect(sent).toHaveLength(1);
    const mail = sent[0]!;
    expect(mail.to).toBe("erika@example.com");
    expect(mail.to).not.toMatch(/deutschebahn|bahn\.de/);
    expect(mail.attachments?.[0]).toMatchObject({ filename: "EU-Antragsformular-Fahrgastrechte.pdf", contentType: "application/pdf" });
    expect(new TextDecoder().decode(mail.attachments![0]!.content.slice(0, 5))).toBe("%PDF-");
    expect(mail.text).toContain("20,00 €");
    const stored = (await db.query("SELECT email, claims_sent FROM contacts")).rows;
    expect(stored).toEqual([{ email: "erika@example.com", claims_sent: 1 }]);
  });

  it("recomputes the amount itself and sends nothing when the facts are not eligible", async () => {
    expect(await sendClaimEmail({ ...REQUEST, delay: { minutes: 45, exact: true } }, deps())).toEqual({
      ok: false,
      error: "not_eligible",
    });
    expect(await sendClaimEmail({ ...REQUEST, fare: "10,00", delay: { minutes: 60, exact: true } }, deps())).toEqual({
      ok: false,
      error: "not_eligible",
    });
    expect(sent).toHaveLength(0);
    expect((await db.query("SELECT 1 FROM contacts")).rows).toHaveLength(0);
  });

  it("limits repeat sends to the same address", async () => {
    expect((await sendClaimEmail(REQUEST, deps())).ok).toBe(true);
    expect(await sendClaimEmail(REQUEST, deps())).toEqual({ ok: false, error: "address_limit" });
    expect(sent).toHaveLength(1);
  });

  it("lets the passenger retry at once when the provider refused the email", async () => {
    failure = new EmailRejectedError("http_422");
    expect(await sendClaimEmail(REQUEST, deps())).toEqual({ ok: false, error: "send_failed" });
    failure = null;
    expect((await sendClaimEmail(REQUEST, deps())).ok).toBe(true);
  });

  it("does not risk a second email when delivery is uncertain", async () => {
    failure = new EmailUncertainError("http_503");
    expect(await sendClaimEmail(REQUEST, deps())).toEqual({ ok: false, error: "send_uncertain" });
    failure = null;
    expect(await sendClaimEmail(REQUEST, deps())).toEqual({ ok: false, error: "address_limit" });
  });

  it("releases the reservation when the attachment cannot be built", async () => {
    const broken = { ...deps(), buildPdf: async () => Promise.reject(new Error("template")) };
    expect(await sendClaimEmail(REQUEST, broken)).toEqual({ ok: false, error: "send_failed" });
    expect((await sendClaimEmail(REQUEST, deps())).ok).toBe(true);
  });

  it("in sandbox mode without a sandbox address composes but sends nothing", async () => {
    expect(await sendClaimEmail(REQUEST, deps(false))).toEqual({ ok: true, delivered: false, sandboxed: true });
    expect(sent).toHaveLength(0);
  });
});
