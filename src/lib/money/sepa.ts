/**
 * SEPA credit transfer file (ISO 20022 pain.001.001.09) for passenger payouts.
 * Upload it in your business bank's online banking ("Sammelüberweisung / SEPA-Datei").
 */
import { formatGermanDate } from "@/lib/rules/dates";

export interface SepaDebtor {
  name: string;
  iban: string;
  bic?: string;
}

export interface SepaPayment {
  endToEndId: string;
  amountCents: number;
  creditorName: string;
  creditorIban: string;
  creditorBic?: string;
  remittance: string;
}

/** Restrict to the SEPA basic Latin character set; transliterate German umlauts. */
export function sepaText(value: string, max: number): string {
  const map: Record<string, string> = { ä: "ae", ö: "oe", ü: "ue", Ä: "Ae", Ö: "Oe", Ü: "Ue", ß: "ss", é: "e", è: "e", á: "a", à: "a" };
  return value
    .replace(/[äöüÄÖÜßéèáà]/g, (c) => map[c] ?? c)
    .replace(/[^A-Za-z0-9/?:().,'+ -]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

const xml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

const amount = (cents: number) => `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, "0")}`;

export function buildSepaXml(args: {
  messageId: string;
  createdAt: Date;
  executionDate: string; // YYYY-MM-DD
  debtor: SepaDebtor;
  payments: SepaPayment[];
}): string {
  const { messageId, createdAt, executionDate, debtor, payments } = args;
  if (payments.length === 0) throw new Error("No payments");
  for (const p of payments) {
    if (!Number.isSafeInteger(p.amountCents) || p.amountCents <= 0) throw new RangeError("Invalid payment amount");
  }
  const total = payments.reduce((sum, p) => sum + p.amountCents, 0);
  const agent = (bic?: string) =>
    bic ? `<FinInstnId><BICFI>${xml(bic)}</BICFI></FinInstnId>` : `<FinInstnId><Othr><Id>NOTPROVIDED</Id></Othr></FinInstnId>`;

  const tx = payments
    .map(
      (p) => `
      <CdtTrfTxInf>
        <PmtId><EndToEndId>${xml(sepaText(p.endToEndId, 35))}</EndToEndId></PmtId>
        <Amt><InstdAmt Ccy="EUR">${amount(p.amountCents)}</InstdAmt></Amt>${
          p.creditorBic ? `\n        <CdtrAgt>${agent(p.creditorBic)}</CdtrAgt>` : ""
        }
        <Cdtr><Nm>${xml(sepaText(p.creditorName, 70))}</Nm></Cdtr>
        <CdtrAcct><Id><IBAN>${xml(p.creditorIban)}</IBAN></Id></CdtrAcct>
        <RmtInf><Ustrd>${xml(sepaText(p.remittance, 140))}</Ustrd></RmtInf>
      </CdtTrfTxInf>`,
    )
    .join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pain.001.001.09">
  <CstmrCdtTrfInitn>
    <GrpHdr>
      <MsgId>${xml(sepaText(messageId, 35))}</MsgId>
      <CreDtTm>${createdAt.toISOString().slice(0, 19)}</CreDtTm>
      <NbOfTxs>${payments.length}</NbOfTxs>
      <CtrlSum>${amount(total)}</CtrlSum>
      <InitgPty><Nm>${xml(sepaText(debtor.name, 70))}</Nm></InitgPty>
    </GrpHdr>
    <PmtInf>
      <PmtInfId>${xml(sepaText(messageId, 35))}</PmtInfId>
      <PmtMtd>TRF</PmtMtd>
      <NbOfTxs>${payments.length}</NbOfTxs>
      <CtrlSum>${amount(total)}</CtrlSum>
      <PmtTpInf><SvcLvl><Cd>SEPA</Cd></SvcLvl></PmtTpInf>
      <ReqdExctnDt><Dt>${executionDate}</Dt></ReqdExctnDt>
      <Dbtr><Nm>${xml(sepaText(debtor.name, 70))}</Nm></Dbtr>
      <DbtrAcct><Id><IBAN>${xml(debtor.iban)}</IBAN></Id></DbtrAcct>
      <DbtrAgt>${agent(debtor.bic)}</DbtrAgt>
      <ChrgBr>SLEV</ChrgBr>${tx}
    </PmtInf>
  </CstmrCdtTrfInitn>
</Document>
`;
}

/** Remittance text shown on the passenger's bank statement. */
export function payoutRemittance(reference: string, journeyDate: string, train: string): string {
  return `BahnRefund ${reference} Entschaedigung ${formatGermanDate(journeyDate)} ${train}`;
}
