import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { openForm, sendClaim } from "./helpers";

/**
 * Journey line: the train that shows where the passenger is in the calculator.
 * Covers progress, early exits, layout at 360 px, reduced motion, the sticky bar and privacy.
 */

/** A journey ten days ago: completed, and well inside DB's 12-month window. */
const RECENT_DATE = new Date(Date.now() - 10 * 86_400_000).toISOString().slice(0, 10);

const journey = (page: Page) => page.getByTestId("journey");
const current = (page: Page) => journey(page).locator('[aria-current="step"]');
const station = (page: Page, index: number) => journey(page).locator(".journey-station").nth(index);

async function stationLabel(locator: Locator) {
  return (await locator.locator(".journey-label").textContent())?.trim();
}

async function fillEligibleJourney(page: Page) {
  await page.selectOption("#field-ticket-type", "db_single");
  await page.selectOption("#field-outcome", "arrived_none");
  await page.fill("#field-fare", "80,00");
  await page.fill("#field-journey-date", RECENT_DATE);
  await page.fill("#field-delay", "87");
  await page.check("#field-ticket-valid-yes");
  await page.check("#field-already-filed-no");
  await page.check("#field-disclosed-no");
  await page.check("#field-reimbursement-none");
}

test.beforeEach(async ({ context }) => {
  // Never leave the site under test: official links are opened in new tabs and stopped here.
  await context.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => route.abort());
});

test("the train follows the form from ticket to the claim email", async ({ page }) => {
  await page.goto("/");
  await openForm(page);
  await expect(current(page)).toContainText("Fahrkarte & Reise");

  await page.selectOption("#field-ticket-type", "db_single");
  await page.selectOption("#field-outcome", "arrived_none");
  await expect(current(page)).toContainText("Preis & Verspätung");

  await page.fill("#field-fare", "80,00");
  await page.fill("#field-journey-date", RECENT_DATE);
  await page.fill("#field-delay", "87");
  await expect(current(page)).toContainText("Angaben");

  await fillEligibleJourney(page);
  await page.getByRole("button", { name: "Entschädigung berechnen" }).click();
  await expect(page.getByTestId("result-amount")).toHaveText("20,00 €");
  await expect(current(page)).toContainText("Ergebnis");
  await expect(station(page, 4)).toHaveAttribute("data-state", "upcoming");
  expect(await stationLabel(station(page, 4))).toBe("Antrag per E-Mail");

  await sendClaim(page);
  await expect(page.getByTestId("claim-status")).toContainText("Testbetrieb");
  await expect(current(page)).toContainText("Antrag per E-Mail");
  // Receiving the email is not a filing: the last station is never marked done.
  await expect(station(page, 4)).toHaveAttribute("data-state", "current");
});

test("the train moves forward with every answer and arrives at Ergebnis only on calculating", async ({ page }) => {
  await page.goto("/");
  await openForm(page);
  const progress = async () => Number(await journey(page).getAttribute("data-progress"));
  const seen: number[] = [await progress()];
  const step = async (action: () => Promise<unknown>) => {
    const before = seen[seen.length - 1]!;
    await action();
    await expect.poll(progress).toBeGreaterThan(before);
    seen.push(await progress());
  };

  await step(() => page.selectOption("#field-ticket-type", "db_single"));
  await step(() => page.selectOption("#field-outcome", "arrived_none"));
  await step(() => page.fill("#field-fare", "80,00"));
  await step(() => page.fill("#field-journey-date", RECENT_DATE));
  await step(() => page.fill("#field-delay", "87"));
  await step(() => page.check("#field-ticket-valid-yes"));
  await step(() => page.check("#field-already-filed-no"));
  await step(() => page.check("#field-disclosed-no"));
  await step(() => page.check("#field-reimbursement-none"));
  expect(seen.at(-1)).toBeLessThan(3);

  await step(() => page.getByRole("button", { name: "Entschädigung berechnen" }).click());
  expect(seen.at(-1)).toBe(3);
  // The rendered position follows the same value: the fill spans 3 of 4 segments.
  const along = await journey(page).evaluate((el) => getComputedStyle(el).getPropertyValue("--p").trim());
  expect(Number(along)).toBeCloseTo(0.75, 3);
});

test("editing after a result keeps the train at Ergebnis with a recalculate note", async ({ page }) => {
  await page.goto("/");
  await openForm(page);
  await fillEligibleJourney(page);
  await page.getByRole("button", { name: "Entschädigung berechnen" }).click();
  await expect(current(page)).toContainText("Ergebnis");
  await page.fill("#field-delay", "130");
  await expect(journey(page)).toHaveAttribute("data-status", "waiting");
  await expect(journey(page).locator(".journey-note")).toContainText("neu berechnen");
});

test("a submit with errors stops at the first section that needs attention", async ({ page }) => {
  await page.goto("/");
  await openForm(page);
  await page.selectOption("#field-ticket-type", "db_single");
  await page.selectOption("#field-outcome", "arrived_none");
  await page.getByRole("button", { name: "Entschädigung berechnen" }).click();
  await expect(page.locator(".error-summary")).toBeVisible();
  await expect(current(page)).toContainText("Preis & Verspätung");
});

for (const ticket of ["deutschlandticket", "season_pass", "international"] as const) {
  test(`unsupported ticket (${ticket}) goes straight to Ergebnis with skipped sections`, async ({ page }) => {
    await page.goto("/");
    await openForm(page);
    await page.selectOption("#field-ticket-type", ticket);
    await expect(current(page)).toContainText("Ergebnis");
    await expect(station(page, 1)).toHaveAttribute("data-state", "skipped");
    await expect(station(page, 2)).toHaveAttribute("data-state", "skipped");
    await expect(station(page, 1)).toContainText("entfällt");
    expect(await stationLabel(station(page, 4))).toBe("Offizieller Weg");
  });
}

test("a trip still under way holds at the first station", async ({ page }) => {
  await page.goto("/");
  await openForm(page);
  await page.selectOption("#field-ticket-type", "db_single");
  await page.selectOption("#field-outcome", "ongoing");
  await expect(current(page)).toContainText("Fahrkarte & Reise");
  await expect(journey(page).locator(".journey-note")).toHaveText("Weiter nach der Ankunft am Zielbahnhof");
});

test("already filed or under 60 minutes: no filing station is offered", async ({ page }) => {
  await page.goto("/");
  await openForm(page);
  await fillEligibleJourney(page);
  await page.check("#field-already-filed-yes");
  await page.getByRole("button", { name: "Entschädigung berechnen" }).click();
  await expect(current(page)).toContainText("Ergebnis");
  await expect(station(page, 4)).toHaveAttribute("data-state", "skipped");

  await page.check("#field-already-filed-no");
  await page.fill("#field-delay", "59");
  await page.getByRole("button", { name: "Neu berechnen" }).click();
  await expect(page.locator('[data-result-reason="under_60_minutes"]')).toBeVisible();
  await expect(station(page, 4)).toHaveAttribute("data-state", "skipped");
});

test.describe("at 360 px", () => {
  test.use({ viewport: { width: 360, height: 760 } });

  test("no horizontal scroll with the train at the last station", async ({ page }) => {
    await page.goto("/");
    await openForm(page);
    await fillEligibleJourney(page);
    await page.getByRole("button", { name: "Entschädigung berechnen" }).click();
    await sendClaim(page);
    await expect(page.getByTestId("claim-status")).toContainText("Testbetrieb");
    await expect(station(page, 4)).toHaveAttribute("data-state", "current");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });

  test("the sticky bar never covers the focused field", async ({ page }) => {
    await page.goto("/");
    await openForm(page);
    await page.selectOption("#field-ticket-type", "db_single");
    await page.selectOption("#field-outcome", "arrived_none");
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.focus("#field-fare");
    // Focusing scrolls smoothly; judge where the field comes to rest, not a frame mid-scroll.
    await expect
      .poll(async () => {
        const bar = await journey(page).boundingBox();
        const field = await page.locator("#field-fare").boundingBox();
        return bar && field ? field.y - (bar.y + bar.height) : -1;
      })
      .toBeGreaterThanOrEqual(0);
  });
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("the train jumps without travelling", async ({ page }) => {
    await page.goto("/");
    await openForm(page);
    const duration = await journey(page)
      .locator(".journey-carrier")
      .evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration));
    expect(duration).toBeLessThan(0.01);
  });
});

test("the journey line passes an axe scan and sends no request while calculating", async ({ page }) => {
  const requests: string[] = [];
  await page.goto("/");
  await openForm(page);
  await page.waitForLoadState("networkidle");
  page.on("request", (r) => requests.push(r.url()));

  await fillEligibleJourney(page);
  await page.getByRole("button", { name: "Entschädigung berechnen" }).click();
  await expect(current(page)).toContainText("Ergebnis");

  const results = await new AxeBuilder({ page }).include('[data-testid="journey"]').analyze();
  expect(results.violations).toEqual([]);
  expect(requests).toEqual([]);
});
