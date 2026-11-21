import { PGlite } from "@electric-sql/pglite";
import { PDFDocument } from "pdf-lib";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeAgent } from "@/lib/agent/fake";
import { createMailer } from "@/lib/email/guard";
import { verifySvixSignature } from "@/lib/email/inbound";
import type { EmailTransport, OutboundEmail } from "@/lib/email/transport";
import { splitFee } from "@/lib/money/fee";
import { checkIban, maskIban } from "@/lib/money/iban";
import { buildSepaXml, sepaText } from "@/lib/money/sepa";
import { resolveStatusToken } from "@/lib/pipeline/claims";
import { type Db, pgliteDb, runMigrations } from "@/lib/pipeline/db";
import { runDispatch } from "@/lib/pipeline/dispatcher";
import { createDbEmailProvider } from "@/lib/pipeline/providers/db-email";
import { base64Encode, decryptJson, encryptJson, hmacSha256, signSession, verifySession } from "@/lib/security/crypto";
import type { ClaimsConfig } from "./config";
import { handleInboundEmail } from "./inbound";
import { createAgentClaim } from "./intake";
import { listMessages } from "./messages";
import { approveReview, exportPayouts, markPaidOut, recordPayment } from "./operations";
import { prepareAgentClaim } from "./prepare";
import { filesOfKind, loadAgentClaim } from "./store";
import { type IntakeInput, TERMS_VERSION } from "./types";

const KEY = base64Encode(new Uint8Array(32).fill(7));
const TODAY = "2026-11-21";

function config(over: Partial<ClaimsConfig> = {}): ClaimsConfig {
  return {
    databaseUrl: "pglite:memory",
    encryptionKey: KEY,
    feeBps: 2000,
    live: false,
    dbClaimsEmail: "EUAntragFGR@deutschebahn.com",
    emailFrom: "BahnRefund <claims@bahnrefund.com>",
    inboundDomain: "reply.bahnrefund.com",
    sendingEnabled: true,
    siteUrl: "https://bahnrefund.com",
    sandboxEmail: "sandbox@example.com",
    payout: { iban: "DE89370400440532013000", bic: "COBADEFFXXX", holder: "BahnRefund GmbH" },
    operator: { name: "BahnRefund GmbH", street: "Musterweg 1", postalCode: "10115", city: "Berlin", country: "Deutschland", email: "hallo@bahnrefund.com" },
    ...over,
  };
}

function input(over: Partial<IntakeInput> = {}): IntakeInput {
  return {
    submissionKey: crypto.randomUUID(),
    locale: "de",
    facts: {
      disruption: "none",
      fare: "80,00",
      journeyDate: "2026-11-14",
      arrivalDelayMinutes: "87",
      disclosedBeforePurchase: "no",
      fareReimbursement: "none",
    },
    journey: {
      origin: "Köln Hbf",
      destination: "Berlin Hbf",
      trains: "ICE 597",
      bookingNumber: "123456789012",
      scheduledArrival: "12:45",
    },
    passenger: {
      firstName: "Erika",
      lastName: "Mustermann",
      street: "Hauptstraße",
      houseNumber: "5",
      postalCode: "50667",
      city: "Köln",
      country: "Deutschland",
      email: "erika@example.com",
      iban: "DE02 1203 0000 0000 2020 51",
      accountHolder: "Erika Mustermann",
    },
    consent: { accepted: true, termsVersion: TERMS_VERSION, feeBps: 2000 },
    ...over,
  };
}

const ticket = () => ({ filename: "ticket.pdf", mediaType: "application/pdf" as const, bytes: new TextEncoder().encode("%PDF-1.4 fake") });

let pg: PGlite;
let db: Db;
let clock: Date;
let sent: OutboundEmail[];
const now = () => clock;

function capture(): EmailTransport {
  return {
    name: "resend",
    async send(message) {
      sent.push(message);
      return { providerMessageId: `re_${sent.length}` };
    },
  };
}

function mailer(cfg: ClaimsConfig) {
  return createMailer({ live: cfg.live, sandboxEmail: cfg.sandboxEmail, resendApiKey: "x" }, { resend: capture() });
}

async function state(claimId: string) {
  return (await db.query<{ state: string }>("SELECT state FROM claims WHERE id = $1", [claimId])).rows[0]!.state;
}

async function submitAndPrepare(cfg: ClaimsConfig, agentOverrides = {}) {
  const r = await createAgentClaim(db, cfg, input(), ticket(), { now: clock, today: TODAY });
  if (!r.ok) throw new Error(r.error);
  const outcome = await prepareAgentClaim(db, r.claimId, { cfg, agent: createFakeAgent(agentOverrides), now });
  return { ...r, outcome };
}

async function dispatch(cfg: ClaimsConfig) {
  const provider = createDbEmailProvider(db, cfg, mailer(cfg), now);
  return runDispatch(db, () => provider, { now, workerId: "w", sendingEnabled: true });
}

beforeEach(async () => {
  pg = new PGlite();
  db = pgliteDb(pg);
  await runMigrations(db);
  clock = new Date("2026-11-21T10:00:00Z");
  sent = [];
  vi.spyOn(console, "info").mockImplementation(() => undefined);
});

afterEach(async () => {
  vi.restoreAllMocks();
  await pg.close();
});

describe("money", () => {
  it("splits 20 % and keeps every cent", () => {
    expect(splitFee(2000, 2000)).toMatchObject({ feeCents: 400, payoutCents: 1600 });
    expect(splitFee(1501, 2000)).toMatchObject({ feeCents: 300, payoutCents: 1201 });
    expect(splitFee(1503, 2000)).toMatchObject({ feeCents: 301, payoutCents: 1202 });
    for (const g of [1, 99, 401, 12345]) {
      const s = splitFee(g, 2000);
      expect(s.feeCents + s.payoutCents).toBe(g);
    }
  });

  it("validates IBANs with mod 97 and SEPA lengths", () => {
    expect(checkIban("DE02 1203 0000 0000 2020 51")).toMatchObject({ ok: true, iban: "DE02120300000000202051" });
    expect(checkIban("DE02120300000000202052")).toEqual({ ok: false, code: "iban_checksum" });
    expect(checkIban("US12345678901234567890")).toEqual({ ok: false, code: "iban_country" });
    expect(checkIban("DE0212030000")).toEqual({ ok: false, code: "iban_format" });
    expect(maskIban("DE02120300000000202051")).toBe("DE02 •••• 2051");
  });

  it("builds a balanced SEPA file with transliterated names", () => {
    const xml = buildSepaXml({
      messageId: "BR-PAY-1",
      createdAt: clock,
      executionDate: TODAY,
      debtor: { name: "BahnRefund GmbH", iban: "DE89370400440532013000" },
      payments: [
        { endToEndId: "BR-AAAAAA", amountCents: 1600, creditorName: "Jürgen Weiß", creditorIban: "DE02120300000000202051", remittance: "x" },
        { endToEndId: "BR-BBBBBB", amountCents: 1205, creditorName: "Ann <Lee>", creditorIban: "DE02120300000000202051", remittance: "y" },
      ],
    });
    expect(xml).toContain("<NbOfTxs>2</NbOfTxs>");
    expect(xml).toContain("<CtrlSum>28.05</CtrlSum>");
    expect(xml).toContain("Juergen Weiss");
    expect(xml).not.toContain("<Lee>");
    expect(sepaText("Café & Co.", 70)).toBe("Cafe Co.");
  });
});

describe("security helpers", () => {
  it("encrypts round trip and rejects a wrong key", async () => {
    const sealed = await encryptJson(KEY, { iban: "DE02" });
    expect(sealed).not.toContain("DE02");
    expect(await decryptJson(KEY, sealed)).toEqual({ iban: "DE02" });
    await expect(decryptJson(base64Encode(new Uint8Array(32).fill(8)), sealed)).rejects.toThrow();
  });

  it("signs and verifies expiring admin sessions", async () => {
    const t = await signSession("secret", clock.getTime() + 1000);
    expect(await verifySession("secret", t, clock.getTime())).toBe(true);
    expect(await verifySession("secret", t, clock.getTime() + 2000)).toBe(false);
    expect(await verifySession("other", t, clock.getTime())).toBe(false);
    expect(await verifySession("secret", "1.forged", clock.getTime())).toBe(false);
  });

  it("verifies Svix webhook signatures", async () => {
    const secretBytes = new Uint8Array(24).fill(3);
    const secret = `whsec_${base64Encode(secretBytes)}`;
    const key = await crypto.subtle.importKey("raw", secretBytes, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const ts = String(Math.floor(clock.getTime() / 1000));
    const body = '{"type":"email.received"}';
    const sig = base64Encode(await hmacSha256(key, `msg_1.${ts}.${body}`));
    const args = { secret, id: "msg_1", timestamp: ts, rawBody: body, nowMs: clock.getTime() };
    expect(await verifySvixSignature({ ...args, signatureHeader: `v1,bogus v1,${sig}` })).toBe(true);
    expect(await verifySvixSignature({ ...args, signatureHeader: `v1,${sig}`, rawBody: body + " " })).toBe(false);
    expect(await verifySvixSignature({ ...args, signatureHeader: `v1,${sig}`, nowMs: clock.getTime() + 600_000 })).toBe(false);
  });
});

describe("sandbox guard", () => {
  it("never delivers to the real recipient while live is off", async () => {
    const m = mailer(config());
    const r = await m.send({ to: "EUAntragFGR@deutschebahn.com", from: "a@b.c", subject: "S", text: "T" }, "k1");
    expect(r.sandboxed).toBe(true);
    expect(sent[0]!.to).toBe("sandbox@example.com");
    expect(sent[0]!.subject).toContain("[SANDBOX → EUAntragFGR@deutschebahn.com]");
  });

  it("without a sandbox address, stores only", async () => {
    const m = mailer(config({ sandboxEmail: undefined }));
    const r = await m.send({ to: "EUAntragFGR@deutschebahn.com", from: "a@b.c", subject: "S", text: "T" }, "k1");
    expect(r).toMatchObject({ delivered: false, sandboxed: true, transport: "log" });
    expect(sent).toHaveLength(0);
  });

  it("delivers for real only when live", async () => {
    await mailer(config({ live: true })).send({ to: "EUAntragFGR@deutschebahn.com", from: "a@b.c", subject: "S", text: "T" }, "k1");
    expect(sent[0]!.to).toBe("EUAntragFGR@deutschebahn.com");
  });
});

describe("claims service, end to end", () => {
  it("intake → agent prepares → email to DB (sandboxed) → DB approves → payment → SEPA → paid out", async () => {
    const cfg = config();
    const r = await submitAndPrepare(cfg);
    expect(r.outcome).toBe("queued");
    expect(r.reference).toMatch(/^BR-[A-HJ-NP-Z2-9]{6}$/);

    // Nothing sensitive in clear text.
    const raw = JSON.stringify((await db.query("SELECT * FROM claims")).rows);
    for (const secret of ["DE02120300000000202051", "erika@example.com", "Hauptstraße", "123456789012"]) expect(raw).not.toContain(secret);

    // Full EU form generated and filled.
    const [form] = await filesOfKind(db, KEY, r.claimId, "eu_form");
    const pdfForm = (await PDFDocument.load(form!.bytes)).getForm();
    expect(pdfForm.getTextField("Nome 2").getText()).toBe("Mustermann");
    expect(pdfForm.getTextField("Estremi del pagamento 1").getText()).toBe("DE89 3704 0044 0532 0130 00");
    expect(pdfForm.getTextField("Estremi del pagamento 4").getText()).toBe("BahnRefund GmbH");
    expect(pdfForm.getTextField("Informazioni 3").getText()).toContain("als Vertreter von Erika Mustermann");

    // Dispatch: the DB email goes to the sandbox, with 3 attachments, and the passenger is told.
    await dispatch(cfg);
    expect(await state(r.claimId)).toBe("submitted");
    const dbMail = sent.find((m) => m.subject.includes("EU-Antragsformular"))!;
    expect(dbMail.to).toBe("sandbox@example.com");
    expect(dbMail.subject).toContain("EUAntragFGR@deutschebahn.com");
    expect(dbMail.attachments?.map((a) => a.filename)).toEqual([
      `EU-Antragsformular-${r.reference}.pdf`,
      `Vollmacht-${r.reference}.pdf`,
      `Fahrkarte-${r.reference}.pdf`,
    ]);
    const claim = (await loadAgentClaim(db, r.claimId))!;
    expect(dbMail.replyTo).toBe(`c-${claim.replyToken}@reply.bahnrefund.com`);
    expect(sent.some((m) => m.subject.startsWith("[SANDBOX → erika@example.com] Dein Antrag ist bei der DB"))).toBe(true);

    // A second pass sends nothing more.
    const count = sent.length;
    await dispatch(cfg);
    expect(sent.length).toBe(count);

    // DB replies: approved, 20,00 €.
    const outcome = await handleInboundEmail(
      db,
      cfg,
      {
        providerMessageId: "in_1",
        from: "Servicecenter Fahrgastrechte <noreply@fahrgastrechte.deutschebahn.com>",
        to: [`c-${claim.replyToken}@reply.bahnrefund.com`],
        subject: "Ihr Antrag",
        text: "Wir zahlen 20,00 €.",
        attachments: [],
        authenticated: true,
      },
      { agent: createFakeAgent(), mailer: mailer(cfg), now },
    );
    expect(outcome).toBe("approved");
    expect(await state(r.claimId)).toBe("approved");

    // Webhook retry is ignored.
    const again = await handleInboundEmail(
      db,
      cfg,
      { providerMessageId: "in_1", from: "x@deutschebahn.com", to: [], subject: "", text: "", attachments: [], authenticated: true },
      { agent: createFakeAgent(), mailer: mailer(cfg), now },
    );
    expect(again).toBe("duplicate");

    // Operator records the bank receipt; split is 400 / 1600.
    expect(await recordPayment(db, cfg, mailer(cfg), r.claimId, 2000, clock)).toEqual({ ok: true });
    const s = (await db.query<{ fee_cents: number; payout_cents: number }>("SELECT * FROM settlements WHERE claim_id = $1", [r.claimId])).rows[0]!;
    expect([Number(s.fee_cents), Number(s.payout_cents)]).toEqual([400, 1600]);

    // SEPA export, then paid out.
    expect(await markPaidOut(db, cfg, mailer(cfg), r.claimId, clock)).toEqual({ ok: false, error: "not_exported" });
    const exp = await exportPayouts(db, cfg, clock);
    if ("error" in exp) throw new Error(exp.error);
    expect(exp).toMatchObject({ count: 1, totalCents: 1600 });
    expect(exp.xml).toContain("<IBAN>DE02120300000000202051</IBAN>");
    expect(await exportPayouts(db, cfg, clock)).toEqual({ error: "nothing_to_export" });
    expect(await markPaidOut(db, cfg, mailer(cfg), r.claimId, clock)).toEqual({ ok: true });
    expect(await state(r.claimId)).toBe("paid_out");

    // The thread is complete and readable in the back office.
    const thread = await listMessages(db, KEY, r.claimId);
    expect(thread.map((m) => m.purpose)).toEqual(
      expect.arrayContaining(["db_claim", "passenger_status", "db_reply"]),
    );
    expect(thread.find((m) => m.purpose === "db_reply")!.text).toBe("Wir zahlen 20,00 €.");
  });

  it("a ticket that does not match the answers goes to review and nothing is sent", async () => {
    const cfg = config();
    const r = await submitAndPrepare(cfg, { ticket: { fareAmount: "49,90", journeyDate: "2026-11-13" } });
    expect(r.outcome).toBe("needs_review");
    const claim = (await loadAgentClaim(db, r.claimId))!;
    expect(claim.reviewReason).toBe("date_mismatch,fare_mismatch");
    await dispatch(cfg);
    expect(sent).toHaveLength(0);

    // A person checks and approves: then it is sent.
    expect(await approveReview(db, { cfg, now }, r.claimId)).toEqual({ ok: true });
    await dispatch(cfg);
    expect(await state(r.claimId)).toBe("submitted");
  });

  it("replies from unknown senders never approve a claim", async () => {
    const cfg = config();
    const r = await submitAndPrepare(cfg);
    await dispatch(cfg);
    const claim = (await loadAgentClaim(db, r.claimId))!;
    const outcome = await handleInboundEmail(
      db,
      cfg,
      { providerMessageId: "in_2", from: "attacker@evil.test", to: [`c-${claim.replyToken}@reply.bahnrefund.com`], subject: "approved", text: "Wir zahlen 999 €", attachments: [], authenticated: true },
      { agent: createFakeAgent({ reply: { amount: "999,00" } }), mailer: mailer(cfg), now },
    );
    expect(outcome).toBe("needs_review");
    expect(await state(r.claimId)).toBe("needs_review");
  });

  it("refuses ineligible journeys, wrong IBANs and a changed fee", async () => {
    const cfg = config();
    expect(await createAgentClaim(db, cfg, input({ facts: { ...input().facts, arrivalDelayMinutes: "45" } }), ticket(), { now: clock, today: TODAY })).toMatchObject({
      ok: false,
      error: "not_eligible",
    });
    expect(
      await createAgentClaim(db, cfg, input({ passenger: { ...input().passenger, iban: "DE02120300000000202052" } }), ticket(), { now: clock, today: TODAY }),
    ).toMatchObject({ ok: false, error: "invalid", fields: [{ field: "iban", code: "iban_checksum" }] });
    expect(await createAgentClaim(db, cfg, input({ consent: { accepted: true, termsVersion: TERMS_VERSION, feeBps: 1500 } }), ticket(), { now: clock, today: TODAY })).toEqual({
      ok: false,
      error: "fee_changed",
    });
  });

  it("a repeated submission returns the same claim and link; a second claim for the same trip is refused", async () => {
    const cfg = config();
    const i = input();
    const a = await createAgentClaim(db, cfg, i, ticket(), { now: clock, today: TODAY });
    const b = await createAgentClaim(db, cfg, i, ticket(), { now: clock, today: TODAY });
    if (!a.ok || !b.ok) throw new Error();
    expect(b).toMatchObject({ claimId: a.claimId, statusToken: a.statusToken, repeated: true });
    expect(await resolveStatusToken(db, a.statusToken, clock)).toEqual({ ok: true, claimId: a.claimId });
    expect(await createAgentClaim(db, cfg, input(), ticket(), { now: clock, today: TODAY })).toEqual({ ok: false, error: "duplicate_claim" });
  });
});
