import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { normaliseTime, prefillEuForm, TemplateMismatchError } from "./prefill";
import { FIELDS, PASSENGER_ONLY_FIELDS, TEMPLATE_PATH } from "./template";

const templateBytes = () => readFile(`public${TEMPLATE_PATH}`);

describe("EU form prefill", () => {
  it("fills journey fields, leaves personal fields empty and keeps the form editable", async () => {
    const out = await prefillEuForm(await templateBytes(), {
      journeyDate: "2026-11-14",
      fareCents: 8000,
      ratePercent: 25,
      disruption: "missed_connection",
      origin: "Köln Hbf",
      destination: "Berlin Hbf",
      train: "ICE 597",
      scheduledDeparture: "9:05",
      scheduledArrival: "13:30",
      actualArrival: "14:57",
      missedConnectionStation: "Hannover Hbf",
    });
    const pdf = await PDFDocument.load(out);
    const form = pdf.getForm();
    expect(form.getTextField(FIELDS.scheduledDate).getText()).toBe("14/11/2026");
    expect(form.getTextField(FIELDS.origin).getText()).toBe("Köln Hbf");
    expect(form.getTextField(FIELDS.scheduledDeparture).getText()).toBe("09:05");
    expect(form.getTextField(FIELDS.fare).getText()).toBe("80,00 €");
    expect(form.getTextField(FIELDS.actualArrivalDate).getText()).toBe("14/11/2026");
    expect(form.getTextField(FIELDS.missedConnectionStation).getText()).toBe("Hannover Hbf");
    expect(form.getTextField(FIELDS.railwayUndertaking).getText()).toBe("DB Fernverkehr AG");
    expect(form.getCheckBox(FIELDS.reasonMissedConnection).isChecked()).toBe(true);
    expect(form.getCheckBox(FIELDS.claimCompensation).isChecked()).toBe(true);
    expect(form.getCheckBox(FIELDS.band60to119).isChecked()).toBe(true);
    expect(form.getCheckBox(FIELDS.band120plus).isChecked()).toBe(false);
    for (const name of PASSENGER_ONLY_FIELDS) {
      const field = form.getField(name);
      if ("getText" in field && typeof field.getText === "function") expect(field.getText() ?? "").toBe("");
    }
    // Still an editable AcroForm (not flattened).
    expect(form.getFields().length).toBe(47);
  });

  it("selects the 120+ band at 50 %", async () => {
    const out = await prefillEuForm(await templateBytes(), {
      journeyDate: "2026-11-14",
      fareCents: 9000,
      ratePercent: 50,
      disruption: "none",
    });
    const form = (await PDFDocument.load(out)).getForm();
    expect(form.getCheckBox(FIELDS.band120plus).isChecked()).toBe(true);
    expect(form.getCheckBox(FIELDS.reasonDelay).isChecked()).toBe(true);
    expect(form.getTextField(FIELDS.origin).getText() ?? "").toBe("");
  });

  it("refuses a template that does not match the pinned hash", async () => {
    const bytes = new Uint8Array(await templateBytes());
    bytes[bytes.length - 10] = (bytes[bytes.length - 10] ?? 0) ^ 0xff;
    await expect(
      prefillEuForm(bytes, { journeyDate: "2026-11-14", fareCents: 8000, ratePercent: 25, disruption: "none" }),
    ).rejects.toBeInstanceOf(TemplateMismatchError);
  });

  it("normalises times", () => {
    expect(normaliseTime("9:05")).toBe("09:05");
    expect(normaliseTime("0905")).toBe("09:05");
    expect(normaliseTime("9.05")).toBe("09:05");
    expect(normaliseTime("24:00")).toBeNull();
    expect(normaliseTime("12:5")).toBeNull();
    expect(normaliseTime("")).toBeNull();
  });
});
