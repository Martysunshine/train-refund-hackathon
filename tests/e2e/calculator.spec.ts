import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { berlinDaysAgo, chooseRadio, expectNoHorizontalScroll, fillJourney, submit } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("eligible journey: estimate, explanation and DB handoff", async ({ page }) => {
  await fillJourney(page, { fare: "80,00", delay: "87" });
  await submit(page);

  const result = page.locator(".result");
  await expect(result).toHaveAttribute("data-result-kind", "eligible_estimate");
  await expect(page.getByTestId("result-amount")).toHaveText("20,00 €");
  await expect(result).toContainText("80,00 € Fahrpreis × 25 % bei 87 Minuten Verspätung am Zielbahnhof.");
  await expect(result).toContainText("Du reichst den Antrag bei der DB ein. Die DB prüft deinen Anspruch.");
  await expect(page.getByRole("heading", { name: "Voraussichtliche Entschädigung" })).toBeFocused();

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

test("guest handoff opens DB order search; account and unknown open the overview", async ({ page }) => {
  await fillJourney(page);
  await submit(page);
  const action = page.getByRole("link", { name: /Antrag bei der DB stellen/ });
  await chooseRadio(page, "Wie hast du die Fahrkarte gekauft?", "Digital als Gast, ohne DB-Konto");
  await expect(action).toHaveAttribute("href", "https://www.bahn.de/buchung/meine-reisen");
  await expect(page.locator(".handoff-instructions")).toContainText("Auftragsnummer und Nachnamen");
  await chooseRadio(page, "Wie hast du die Fahrkarte gekauft?", "Weiß ich nicht oder anders gekauft");
  await expect(action).toHaveAttribute("href", "https://www.bahn.de/service/informationen-buchung/fahrgastrechte");
});

test("under 60 minutes: no standard compensation, context questions not asked", async ({ page }) => {
  await fillJourney(page, { delay: "59" });
  await expect(page.getByRole("group", { name: /Wusstest du schon beim Kauf/ })).toHaveCount(0);
  await submit(page);
  const result = page.locator(".result");
  await expect(result).toHaveAttribute("data-result-reason", "under_60_minutes");
  await expect(result).toContainText("Keine Standard-Entschädigung");
  await expect(result.getByRole("link", { name: /Weitere Fahrgastrechte/ })).toBeVisible();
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
});

test("unsupported ticket gets its official route immediately", async ({ page }) => {
  await page.getByLabel("Welche Fahrkarte hattest du?").selectOption("deutschlandticket");
  const result = page.locator(".result");
  await expect(result).toHaveAttribute("data-result-kind", "outside_pilot");
  await expect(result).toContainText("Deutschlandticket");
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

test("unclear facts go to official review with no amount", async ({ page }) => {
  await fillJourney(page, { reimbursement: "Teilweise" });
  await submit(page);
  const result = page.locator(".result");
  await expect(result).toHaveAttribute("data-result-kind", "official_review");
  await expect(page.getByTestId("result-amount")).toHaveCount(0);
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

test("editing after a result marks it stale until recalculated", async ({ page }) => {
  await fillJourney(page);
  await submit(page);
  await page.getByLabel("Verspätung am Zielbahnhof in Minuten").fill("130");
  await expect(page.locator(".result-stale")).toBeVisible();
  await submit(page);
  await expect(page.locator(".result-stale")).toHaveCount(0);
  await expect(page.getByTestId("result-amount")).toHaveText("40,00 €");
});

test("passenger input stays local: no network request, nothing in the URL or storage", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (!r.url().includes("/_next/")) requests.push(`${r.method()} ${r.url()}`);
  });
  await fillJourney(page);
  await submit(page);
  await expect(page.getByTestId("result-amount")).toBeVisible();
  await chooseRadio(page, "Wie hast du die Fahrkarte gekauft?", "Mit meinem DB-Konto (bahn.de oder DB Navigator)");
  expect(requests).toEqual([]);
  expect(new URL(page.url()).search).toBe("");
  expect(new URL(page.url()).hash).toBe("");
  const storage = await page.evaluate(() => ({
    local: Object.keys(localStorage).length,
    session: Object.keys(sessionStorage).length,
    cookies: document.cookie,
  }));
  expect(storage).toEqual({ local: 0, session: 0, cookies: "" });
});

test("EU form path: checklist, mailto draft with only recipient and subject, local prefill", async ({ page }) => {
  await fillJourney(page);
  await submit(page);
  await page.getByText("Alternative: EU-Formular selbst per E-Mail senden").click();
  await expect(page.getByRole("link", { name: "E-Mail-Entwurf öffnen" })).toHaveAttribute(
    "href",
    "mailto:EUAntragFGR@deutschebahn.com?subject=Fahrgastrechte%3A%20EU-Antragsformular",
  );
  await expect(page.getByLabel("Empfänger")).toHaveValue("EUAntragFGR@deutschebahn.com");
  await expect(page.getByText("Stelle jeden Anspruch nur einmal")).toBeVisible();

  await page.getByText("Formular mit deinen Reisedaten vorausfüllen").click();
  await page.getByLabel(/Abfahrtsbahnhof/).fill("Köln Hbf");
  await page.getByLabel(/Planmäßige Ankunft/).fill("13:30");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Vorausgefülltes Formular herunterladen" }).click();
  expect((await download).suggestedFilename()).toBe("EU-Antragsformular-vorausgefuellt.pdf");
  await expect(page.getByText("Das vorausgefüllte Formular wurde heruntergeladen")).toBeVisible();
});

test("360 px wide: no horizontal scrolling on the form and the result", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/");
  await expectNoHorizontalScroll(page);
  await fillJourney(page);
  await submit(page);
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
