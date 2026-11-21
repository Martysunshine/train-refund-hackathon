import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { berlinDaysAgo, chooseRadio, expectNoHorizontalScroll, fillJourney, submit } from "./helpers";

const PDF = { name: "ticket.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n% test ticket\n") };
const unique = () => Math.random().toString(36).slice(2, 8).toUpperCase();

async function startIntakeDe(page: Page) {
  await page.goto("/");
  await fillJourney(page, { fare: "80,00", delay: "87" });
  await submit(page);
  await expect(page.getByTestId("offer-payout")).toHaveText("16,00 €");
  await page.getByRole("button", { name: "Antrag über uns stellen" }).click();
  await page.waitForURL(/\/einreichen$/);
}

test("passenger files through us (German), operator records payment and pays out", async ({ page, browser }) => {
  test.slow();
  const id = unique();
  await startIntakeDe(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Antrag über uns stellen");

  // Step 1: ticket
  await page.getByRole("button", { name: "Weiter" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Lade deine Fahrkarte hoch" })).toBeVisible();
  await page.locator("#intake-ticket").setInputFiles(PDF);
  await expect(page.getByText("Ausgewählt: ticket.pdf")).toBeVisible();
  await page.getByRole("button", { name: "Weiter" }).click();

  // Step 2: journey
  await page.locator("#intake-origin").fill("Köln Hbf");
  await page.locator("#intake-destination").fill("Berlin Hbf");
  await page.locator("#intake-trains").fill("ICE 597");
  await page.locator("#intake-bookingNumber").fill(`9${id}123`);
  await page.locator("#intake-scheduledArrival").fill("1245");
  await page.getByRole("button", { name: "Weiter" }).click();

  // Step 3: personal data with an invalid IBAN first
  await page.locator("#intake-firstName").fill("Erika");
  await page.locator("#intake-lastName").fill(`Muster${id}`);
  await page.locator("#intake-street").fill("Hauptstraße");
  await page.locator("#intake-houseNumber").fill("5");
  await page.locator("#intake-postalCode").fill("50667");
  await page.locator("#intake-city").fill("Köln");
  await page.locator("#intake-email").fill("erika@example.com");
  await page.locator("#intake-iban").fill("DE02 1203 0000 0000 2020 52");
  await page.locator("#intake-accountHolder").fill("Erika Muster");
  await page.getByRole("button", { name: "Weiter" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "IBAN ist ungültig" })).toBeVisible();
  await page.locator("#intake-iban").fill("DE02 1203 0000 0000 2020 51");
  await page.getByRole("button", { name: "Weiter" }).click();

  // Step 4: review shows the split; consent is required
  await expect(page.getByText("DE02 1203 0000 0000 2020 51")).toBeVisible();
  await expect(page.locator(".money-split").last()).toContainText("16,00 €");
  await page.getByRole("button", { name: "Auftrag erteilen" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Bitte bestätige den Auftrag" })).toBeVisible();
  await page.locator("#intake-consent").check();
  await page.getByRole("button", { name: "Auftrag erteilen" }).click();

  // Status page: the agent prepares and "sends" (sandbox: stored only).
  await page.waitForURL(/\/status\/[A-Za-z0-9_-]{43}$/);
  const statusUrl = page.url();
  await expect(page.getByTestId("claim-reference")).toHaveText(/^BR-[A-HJ-NP-Z2-9]{6}$/);
  const reference = (await page.getByTestId("claim-reference").textContent())!;
  await expect(page.getByTestId("claim-state")).toHaveText("An die DB gesendet", { timeout: 30_000 });
  await expect(page.getByTestId("claim-payout")).toHaveText("16,00 €");

  // Operator: wrong password, then log in.
  const admin = await browser.newPage();
  await admin.goto("/admin");
  await admin.waitForURL(/\/admin\/login/);
  await admin.locator("#admin-password").fill("wrong");
  await admin.getByRole("button", { name: /log in/i }).click();
  await admin.waitForURL(/error=1/);
  await admin.locator("#admin-password").fill("e2e-admin-password");
  await admin.getByRole("button", { name: /log in/i }).click();
  await admin.waitForURL(/\/admin$/);
  await expect(admin.getByText(/sandbox/i).first()).toBeVisible();

  // Claim detail: thread shows the (stored-only) email to DB with the reference.
  await admin.getByRole("link", { name: reference }).first().click();
  await expect(admin.getByText(`Fahrgastrechte: EU-Antragsformular – ${reference}`).first()).toBeVisible();
  await expect(admin.getByText("DE02 1203 0000 0000 2020 51").first()).toBeVisible();

  // DB paid 20,00 € into our account.
  await admin.locator("#payment-amount").fill("20,00");
  await admin.getByRole("button", { name: "Record payment" }).click();
  await admin.waitForURL(/done=/);

  // Payouts: SEPA file, then mark paid out.
  await admin.goto("/admin/payouts");
  const download = admin.waitForEvent("download");
  await admin.getByRole("button", { name: "Download SEPA file" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^BR-PAY-.*\.xml$/);
  await admin.goto("/admin/payouts");
  await admin.getByRole("button", { name: `Mark ${reference} paid out` }).click();
  await admin.waitForURL(/done=/);

  // Passenger sees the payout.
  await page.goto(statusUrl);
  await expect(page.getByTestId("claim-state")).toHaveText("Ausgezahlt");
  await expect(page.getByTestId("claim-payout")).toHaveText("16,00 €");
  await admin.close();
});

test("English intake: offer, validation, accessibility and 360 px layout", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("group", { name: "Sprache" }).getByRole("link", { name: "English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.locator("#field-ticket-type").selectOption("db_single");
  await page.locator("#field-outcome").selectOption("arrived_none");
  await page.locator("#field-fare").fill("80.00");
  await page.locator("#field-journey-date").fill(berlinDaysAgo(5));
  await page.locator("#field-delay").fill("130");
  await page.locator("#field-ticket-valid-yes").check();
  await page.locator("#field-already-filed-no").check();
  await chooseRadio(page, "Did you already know about the delay when you bought the ticket?", "No").catch(async () => {
    await page.locator("#field-disclosed-no").check();
  });
  await page.locator("#field-reimbursement-none").check();
  await page.getByRole("button", { name: "Calculate compensation" }).click();
  await expect(page.getByTestId("offer-payout")).toHaveText("€32.00");
  await page.getByRole("button", { name: "Claim through us" }).click();
  await page.waitForURL(/\/einreichen$/);

  await page.setViewportSize({ width: 360, height: 780 });
  await page.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Upload your ticket." })).toBeVisible();
  await expectNoHorizontalScroll(page);
  const violations = (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations.filter((v) =>
    ["serious", "critical"].includes(v.impact ?? ""),
  );
  expect(violations).toEqual([]);
});

test("opening the intake page directly asks for the calculator first", async ({ page }) => {
  await page.goto("/einreichen");
  await expect(page.getByText("Zuerst deine Fahrt prüfen")).toBeVisible();
  await expect(page.getByRole("link", { name: "Zum Rechner", exact: true })).toBeVisible();
});

test("back office requires a session; webhook requires a signature", async ({ request }) => {
  expect((await request.get("/api/admin/files/00000000-0000-0000-0000-000000000000")).status()).toBe(401);
  const res = await request.post("/api/admin/claims/00000000-0000-0000-0000-000000000000/payment", {
    form: { amount: "20,00" },
    headers: { origin: "http://localhost" },
  });
  expect([401, 403]).toContain(res.status());
  // No webhook secret configured in tests: the endpoint is off.
  expect((await request.post("/api/inbound/email", { data: "{}" })).status()).toBe(404);
});
