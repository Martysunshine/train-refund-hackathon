import { expect, test } from "@playwright/test";

test("demo submission: review, authorize, submit, status reaches 'Eingereicht' and payout", async ({ page }) => {
  await page.goto("/demo/einreichen");
  await expect(page.getByText("Demo mit synthetischen Daten")).toBeVisible();
  // Fresh synthetic data so parallel runs do not collide on the fingerprint.
  await page.getByRole("button", { name: "Neue Demo-Daten erzeugen" }).click();
  await expect(page.getByTestId("demo-estimate")).toHaveText("20,00 € (25 %)");

  const submit = page.getByRole("button", { name: "Antrag verbindlich einreichen" });
  await submit.click();
  await expect(page.getByText("Bestätige den Auftrag")).toBeVisible();

  await page.getByRole("checkbox").check();
  await submit.click();
  await page.waitForURL(/\/status\/[A-Za-z0-9_-]{43}$/);

  await expect(page.getByTestId("claim-state")).toHaveText("Eingereicht", { timeout: 20_000 });
  await expect(page.getByText(/Referenz des Empfängers: MOCK-/)).toBeVisible();

  await page.getByRole("button", { name: "Genehmigen" }).click();
  await expect(page.getByTestId("claim-state")).toHaveText("Genehmigt");
  await page.getByRole("button", { name: "Auszahlen" }).click();
  await expect(page.getByTestId("claim-state")).toHaveText("Ausgezahlt");

  // Revoke the private link.
  await page.getByRole("button", { name: "Statuslink ungültig machen" }).click();
  await page.getByRole("button", { name: "Ja, Link ungültig machen" }).click();
  await expect(page.getByText("Der Link ist jetzt ungültig.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "Link nicht gültig" })).toBeVisible();
});

test("demo: lost response before acceptance is reconciled and resent once", async ({ page }) => {
  await page.goto("/demo/einreichen");
  await page.getByRole("button", { name: "Neue Demo-Daten erzeugen" }).click();
  await page.getByLabel("Verhalten des simulierten Empfängers").selectOption("timeout_before_accept");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Antrag verbindlich einreichen" }).click();
  await page.waitForURL(/\/status\//);
  await expect(page.getByTestId("claim-state")).toHaveText("Eingereicht", { timeout: 20_000 });
  const timeline = page.locator(".status-timeline");
  await expect(timeline).toContainText("Wird abgeglichen");
  await expect(timeline.getByText("Eingereicht")).toHaveCount(1);
});

test("demo: unknown status link shows a clear message", async ({ page }) => {
  await page.goto("/status/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa");
  await expect(page.getByText("Diesen Statuslink gibt es nicht.")).toBeVisible();
});
