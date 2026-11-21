import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import {
  berlinDaysAgo,
  chooseRadio,
  expectNoHorizontalScroll,
  fillJourney,
  openOtherWays,
  sendClaim,
  startByHand,
  submit,
  uniqueEmail,
} from "./helpers";

/** The by-hand path: first screen, form, result, claim email. */

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await startByHand(page);
});

test("eligible journey: estimate, explanation, claim email first, DB online as an alternative", async ({ page }) => {
  await fillJourney(page, { fare: "80,00", delay: "87" });
  await submit(page);

  const result = page.locator(".result");
  await expect(result).toHaveAttribute("data-result-kind", "eligible_estimate");
  await expect(page.getByTestId("result-amount")).toHaveText("20,00 €");
  await expect(result).toContainText("80,00 € Fahrpreis × 25 % bei 87 Minuten Verspätung am Zielbahnhof.");
  await expect(page.getByRole("heading", { name: "Voraussichtliche Entschädigung" })).toBeFocused();
  await expect(page.getByRole("button", { name: "Erstattungsantrag an meine E-Mail senden" })).toBeVisible();

  await openOtherWays(page);
  await expect(result).toContainText("Du stellst den Antrag selbst bei der DB. Die DB prüft deinen Anspruch.");
  const action = page.getByRole("link", { name: /Antrag bei der DB stellen/ });
  await expect(action).toHaveAttribute("href", "https://www.bahn.de/service/informationen-buchung/fahrgastrechte");
  await expect(action).toHaveAttribute("target", "_blank");
  await expect(action).toHaveAttribute("rel", /noopener/);
});

test("German decimal comma and the 50 % band", async ({ page }) => {
  await fillJourney(page, { fare: "29,90", delay: "130" });
  await submit(page);
  await expect(page.getByTestId("result-amount")).toHaveText("14,95 €");
});

test("return ticket is calculated on half the price", async ({ page }) => {
  await fillJourney(page, { ticket: "return", fare: "120,00", delay: "95" });
  await submit(page);
  await expect(page.getByTestId("result-amount")).toHaveText("15,00 €");
  await expect(page.locator(".result")).toContainText("Hin- und Rückfahrt: die Hälfte von 120,00 € × 25 %");
});

test("guest handoff opens DB order search; account and unknown open the overview", async ({ page }) => {
  await fillJourney(page);
  await submit(page);
  await openOtherWays(page);
  const action = page.getByRole("link", { name: /Antrag bei der DB stellen/ });
  await chooseRadio(page, "Wie hast du die Fahrkarte gekauft?", "Digital als Gast, ohne DB-Konto");
  await expect(action).toHaveAttribute("href", "https://www.bahn.de/buchung/meine-reisen");
  await expect(page.locator(".handoff-instructions")).toContainText("Auftragsnummer und Nachnamen");
  await chooseRadio(page, "Wie hast du die Fahrkarte gekauft?", "Weiß ich nicht oder anders gekauft");
  await expect(action).toHaveAttribute("href", "https://www.bahn.de/service/informationen-buchung/fahrgastrechte");
});

test("under 60 minutes: no standard compensation, context questions not asked, no claim email", async ({ page }) => {
  await fillJourney(page, { delay: "59" });
  await expect(page.getByRole("group", { name: /Wusstest du schon beim Kauf/ })).toHaveCount(0);
  await submit(page);
  const result = page.locator(".result");
  await expect(result).toHaveAttribute("data-result-reason", "under_60_minutes");
  await expect(result).toContainText("Keine Standard-Entschädigung");
  await expect(result.getByRole("link", { name: /Weitere Fahrgastrechte/ })).toBeVisible();
  await expect(page.getByTestId("claim-email")).toHaveCount(0);
});

test("on-time arrival (0 minutes) is valid input", async ({ page }) => {
  await fillJourney(page, { delay: "0" });
  await submit(page);
  await expect(page.locator(".result")).toHaveAttribute("data-result-reason", "under_60_minutes");
});

test("below the €4 minimum shows the calculated amount and no payout", async ({ page }) => {
  await fillJourney(page, { fare: "15,96", delay: "60" });
  await submit(page);
  const result = page.locator(".result");
  await expect(result).toHaveAttribute("data-result-reason", "below_minimum");
  await expect(result).toContainText("3,99 €");
  await expect(page.getByTestId("claim-email")).toHaveCount(0);
});

test("Deutschlandticket gets DB's flat amount and its official route immediately", async ({ page }) => {
  await page.getByLabel("Welche Fahrkarte hattest du?").selectOption("deutschlandticket");
  const result = page.locator(".result");
  await expect(result).toHaveAttribute("data-result-kind", "outside_pilot");
  await expect(result).toContainText("pauschal 1,50 € je Verspätung ab 60 Minuten");
  await expect(page.getByLabel("Gezahlter Fahrpreis in Euro")).toHaveCount(0);
});

test("trip not started routes to reimbursement without asking for fare", async ({ page }) => {
  await page.getByLabel("Welche Fahrkarte hattest du?").selectOption("db_single");
  await page.getByLabel("Wie ist deine Reise verlaufen?").selectOption("not_started");
  const result = page.locator(".result");
  await expect(result).toHaveAttribute("data-result-reason", "not_started");
  await expect(result.getByRole("link", { name: /Erstattung bei der DB/ })).toBeVisible();
});

test("ongoing trip shows travel help and invites a later check", async ({ page }) => {
  await page.getByLabel("Welche Fahrkarte hattest du?").selectOption("db_single");
  await page.getByLabel("Wie ist deine Reise verlaufen?").selectOption("ongoing");
  const result = page.locator(".result");
  await expect(result).toHaveAttribute("data-result-reason", "journey_ongoing");
  await expect(result.getByRole("link", { name: /Verkehrslage/ })).toHaveAttribute(
    "href",
    "https://www.bahn.de/service/fahrplaene/aktuell",
  );
});

test("already filed goes to follow-up", async ({ page }) => {
  await fillJourney(page, { alreadyFiled: "Ja" });
  await submit(page);
  await expect(page.locator(".result")).toHaveAttribute("data-result-kind", "follow_up");
});

test("unclear facts go to official review with no amount and no claim email", async ({ page }) => {
  await fillJourney(page, { reimbursement: "Teilweise" });
  await submit(page);
  const result = page.locator(".result");
  await expect(result).toHaveAttribute("data-result-kind", "official_review");
  await expect(page.getByTestId("result-amount")).toHaveCount(0);
  await expect(page.getByTestId("claim-email")).toHaveCount(0);
});

test("missed connection asks about the same ticket", async ({ page }) => {
  await fillJourney(page, { outcome: "arrived_missed_connection", fare: "90,00", delay: "130", sameTicket: "Ja" });
  await submit(page);
  await expect(page.getByTestId("result-amount")).toHaveText("45,00 €");
});

test("invalid fields: error summary gets focus, values are kept", async ({ page }) => {
  await fillJourney(page, { fare: "29,901", delay: "-5" });
  await page.getByLabel("Reisedatum").fill(berlinDaysAgo(-3));
  await submit(page);

  const summary = page.getByRole("alert").filter({ hasText: "Bitte prüfe deine Angaben" });
  await expect(summary).toBeFocused();
  await expect(summary).toContainText("höchstens zwei Nachkommastellen");
  await expect(summary).toContainText("liegt in der Zukunft");
  await expect(summary).toContainText("nicht negativ");
  await expect(page.getByLabel("Gezahlter Fahrpreis in Euro")).toHaveValue("29,901");
  await expect(page.getByLabel("Gezahlter Fahrpreis in Euro")).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator(".result")).toHaveCount(0);

  await summary.getByRole("link", { name: /Fahrpreis/ }).click();
  await expect(page.getByLabel("Gezahlter Fahrpreis in Euro")).toBeFocused();

  // Fix and recalculate.
  await page.getByLabel("Gezahlter Fahrpreis in Euro").fill("80,00");
  await page.getByLabel("Verspätung am Zielbahnhof in Minuten").fill("120");
  await page.getByLabel("Reisedatum").fill(berlinDaysAgo(2));
  await chooseRadio(page, "Wusstest du schon beim Kauf der Fahrkarte von der Verspätung?", "Nein");
  await chooseRadio(page, "Wurde dir der Fahrpreis bereits erstattet?", "Nein");
  await submit(page);
  await expect(page.getByTestId("result-amount")).toHaveText("40,00 €");
});

test("editing after a result marks it stale and hides the email button until recalculated", async ({ page }) => {
  await fillJourney(page);
  await submit(page);
  await page.getByLabel("Verspätung am Zielbahnhof in Minuten").fill("130");
  await expect(page.locator(".result-stale")).toBeVisible();
  await expect(page.getByTestId("send-claim")).toHaveCount(0);
  await submit(page);
  await expect(page.locator(".result-stale")).toHaveCount(0);
  await expect(page.getByTestId("result-amount")).toHaveText("40,00 €");
  await expect(page.getByTestId("send-claim")).toBeVisible();
});

test("nothing leaves the browser while calculating; the email button sends exactly one request", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (!r.url().includes("/_next/")) requests.push(`${r.method()} ${new URL(r.url()).pathname}`);
  });
  await fillJourney(page);
  await submit(page);
  await expect(page.getByTestId("result-amount")).toBeVisible();
  await page.getByLabel("Abfahrtsbahnhof", { exact: true }).fill("Köln Hbf");
  expect(requests).toEqual([]);

  await sendClaim(page);
  await expect(page.getByTestId("claim-status")).toContainText("Testbetrieb");
  expect(requests).toEqual(["POST /api/claim-email"]);

  expect(new URL(page.url()).search).toBe("");
  expect(new URL(page.url()).hash).toBe("");
  const storage = await page.evaluate(() => ({
    local: Object.keys(localStorage).length,
    session: Object.keys(sessionStorage).length,
    cookies: document.cookie,
  }));
  expect(storage).toEqual({ local: 0, session: 0, cookies: "" });
});

test("the email address is asked for at the end: nothing is sent without a valid one", async ({ page }) => {
  await fillJourney(page);
  await submit(page);
  await expect(page.getByLabel("Deine E-Mail-Adresse")).toHaveValue("");
  let sent = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/api/claim-email")) sent += 1;
  });
  await page.getByTestId("send-claim").click();
  await expect(page.getByText("Gib eine gültige E-Mail-Adresse ein")).toBeVisible();
  await expect(page.getByLabel("Deine E-Mail-Adresse")).toBeFocused();
  await page.getByLabel("Deine E-Mail-Adresse").fill("not-an-address");
  await page.getByTestId("send-claim").click();
  await expect(page.getByText("Gib eine gültige E-Mail-Adresse ein")).toBeVisible();
  expect(sent).toBe(0);

  await page.getByLabel("Deine E-Mail-Adresse").fill(uniqueEmail());
  await expect(page.getByText("Gib eine gültige E-Mail-Adresse ein")).toHaveCount(0);
  await page.getByTestId("send-claim").click();
  await expect(page.getByTestId("claim-status")).toContainText("Testbetrieb");
  expect(sent).toBe(1);
});

test("claim preview shows the German claim with the journey details typed in", async ({ page }) => {
  await fillJourney(page, { fare: "80,00", delay: "87" });
  await submit(page);
  await page.getByLabel("Abfahrtsbahnhof", { exact: true }).fill("Köln Hbf");
  await page.getByLabel("Zielbahnhof laut Fahrkarte", { exact: true }).fill("Berlin Hbf");
  await page.getByLabel("Zug, z. B. ICE 597").fill("ICE 597");
  const preview = page.getByTestId("claim-preview");
  await expect(preview).toContainText("hiermit beantrage ich eine Fahrpreisentschädigung");
  await expect(preview).toContainText("Strecke: Köln Hbf – Berlin Hbf");
  await expect(preview).toContainText("Zug: ICE 597");
  await expect(preview).toContainText("Verspätung am Zielbahnhof: 87 Minuten");
  await expect(preview).toContainText("Beantragte Entschädigung: 20,00 €");
  await expect(preview).toContainText("[Vor- und Nachname]");
  await expect(preview).not.toContainText("IBAN");
});

test("EU form path: checklist, mailto draft with only recipient and subject, local prefill", async ({ page }) => {
  await fillJourney(page);
  await submit(page);
  await openOtherWays(page);
  await page.getByText("Alternative: EU-Formular selbst per E-Mail senden").click();
  await expect(page.getByRole("link", { name: "E-Mail-Entwurf öffnen" })).toHaveAttribute(
    "href",
    "mailto:EUAntragFGR@deutschebahn.com?subject=Fahrgastrechte%3A%20EU-Antragsformular",
  );
  await expect(page.getByLabel("Empfänger")).toHaveValue("EUAntragFGR@deutschebahn.com");
  await expect(page.locator(".eu-form").getByText("Stelle jeden Anspruch nur einmal")).toBeVisible();

  await page.getByText("Formular mit deinen Reisedaten herunterladen").click();
  await page.locator(".eu-prefill").getByLabel(/Abfahrtsbahnhof/).fill("Köln Hbf");
  await page.locator(".eu-prefill").getByLabel(/Planmäßige Ankunft/).fill("13:30");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Vorausgefülltes Formular herunterladen" }).click();
  expect((await download).suggestedFilename()).toBe("EU-Antragsformular-vorausgefuellt.pdf");
  await expect(page.getByText("Das vorausgefüllte Formular wurde heruntergeladen")).toBeVisible();
});

test("360 px wide: no horizontal scrolling on the form and the result", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await expectNoHorizontalScroll(page);
  await fillJourney(page);
  await submit(page);
  await openOtherWays(page);
  await page.getByText("Alternative: EU-Formular selbst per E-Mail senden").click();
  await expectNoHorizontalScroll(page);
});

test("accessibility: no serious or critical axe violations on form and result", async ({ page }) => {
  const scan = async () =>
    (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze()).violations.filter((v) =>
      ["serious", "critical"].includes(v.impact ?? ""),
    );
  expect(await scan()).toEqual([]);
  await fillJourney(page);
  await submit(page);
  await openOtherWays(page);
  await page.getByText("Alternative: EU-Formular selbst per E-Mail senden").click();
  expect(await scan()).toEqual([]);
});

test("screen-reader announcement contains the amount in words", async ({ page }) => {
  await fillJourney(page);
  await submit(page);
  await expect(page.locator('[role="status"][aria-live="polite"]').first()).toHaveText(
    "Voraussichtliche Entschädigung: 20 Euro.",
  );
});
