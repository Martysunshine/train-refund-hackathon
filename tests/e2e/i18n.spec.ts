import { expect, test } from "@playwright/test";
import { berlinDaysAgo, startByHand } from "./helpers";

test("German by default; switching to English keeps typed values and re-renders in place", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Zug verspätet?");

  // Start filling in German, then switch.
  await startByHand(page);
  await page.locator("#field-ticket-type").selectOption("db_single");
  await page.locator("#field-outcome").selectOption("arrived_none");
  await page.locator("#field-fare").fill("80,00");

  await page.getByRole("group", { name: "Sprache" }).getByRole("link", { name: "English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Train delayed?");
  await expect(page.locator("#field-fare")).toHaveValue("80,00");
  expect(new URL(page.url()).pathname).toBe("/");

  // Finish the calculation in English.
  await page.locator("#field-journey-date").fill(berlinDaysAgo(7));
  await page.locator("#field-delay").fill("87");
  await page.locator("#field-ticket-valid-yes").check();
  await page.locator("#field-already-filed-no").check();
  await page.locator("#field-disclosed-no").check();
  await page.locator("#field-reimbursement-none").check();
  await page.getByRole("button", { name: "Calculate compensation" }).click();
  await expect(page.getByTestId("result-amount")).toHaveText("€20.00");
  await expect(page.getByRole("heading", { name: "Estimated compensation" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Email the refund claim to me" })).toBeVisible();

  // The choice persists across pages; legal pages say the German text is binding.
  await page.goto("/impressum");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByText("The German version is legally binding")).toBeVisible();

  // And back to German.
  await page.getByRole("group", { name: "Language" }).getByRole("link", { name: "Deutsch" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
});

test("no-JavaScript fallback sets the cookie and only redirects within the site", async ({ request }) => {
  const res = await request.get("/api/lang?set=en&next=/kontakt", { maxRedirects: 0 });
  expect(res.status()).toBe(303);
  expect(res.headers()["location"]).toMatch(/\/kontakt$/);
  expect(res.headers()["set-cookie"]).toContain("lang=en");

  for (const next of ["//evil.test", "https://evil.test", "/\\evil.test"]) {
    const r = await request.get(`/api/lang?set=en&next=${encodeURIComponent(next)}`, { maxRedirects: 0 });
    expect(new URL(r.headers()["location"]!).pathname).toBe("/");
    expect(new URL(r.headers()["location"]!).host).toMatch(/^localhost/);
  }
});
