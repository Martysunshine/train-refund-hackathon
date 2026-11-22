import { expect, test } from "@playwright/test";
import { berlinDaysAgo } from "./helpers";

test("German by default; English renders the check in place and the choice persists", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "de");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Zug verspätet?");

  await page.getByRole("group", { name: "Sprache" }).getByRole("link", { name: "English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Train delayed?");
  expect(new URL(page.url()).pathname).toBe("/");

  // The whole check in English.
  await page.getByTestId("start").click();
  await page.getByTestId("sf-manual").click();
  await page.getByTestId("ticket-db_single").click();
  await page.getByTestId("ticket-next").click();
  await page.getByTestId("fare").fill("80,00");
  await page.getByTestId("journey-date").fill(berlinDaysAgo(7));
  await page.getByTestId("details-next").click();
  await page.getByTestId("band-60to119").click();
  await page.getByTestId("delay-next").click();
  await page.getByTestId("exclusions-next").click();
  await expect(page.getByTestId("amount")).toHaveText("€20.00");
  await expect(page.getByTestId("send-claim")).toBeVisible();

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
