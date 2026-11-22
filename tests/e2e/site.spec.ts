import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

for (const path of ["/impressum", "/nutzungsbedingungen", "/datenschutz", "/kontakt"]) {
  test(`legal page ${path} renders and is accessible`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator("footer")).toContainText("keiner Verbindung zur Deutschen Bahn AG");
    const violations = (await new AxeBuilder({ page }).analyze()).violations.filter((v) =>
      ["serious", "critical"].includes(v.impact ?? ""),
    );
    expect(violations).toEqual([]);
  });
}

test("every page says openly that this is a hackathon prototype run by a private person", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("hackathon-note")).toContainText("Prototyp eines Hackathon-Projekts");
  await expect(page.getByTestId("hackathon-note")).toContainText("Kein registriertes Unternehmen");
  await page.goto("/impressum");
  await expect(page.getByRole("heading", { name: "Hackathon-Projekt, kein Unternehmen" })).toBeVisible();
  await expect(page.locator("article")).toContainText("Sean Janke");
  await expect(page.locator("article")).toContainText("nicht Betreiber dieser Website");
  await expect(page.locator("article")).toContainText("keine Umsatzsteuer-Identifikationsnummer");
  // Blank operator fields are left out: no placeholders, no dangling "E-Mail:" label.
  await expect(page.locator("article")).not.toContainText("BITTE AUSFÜLLEN");
  await expect(page.locator("article")).not.toContainText("E-Mail:");
  await page.goto("/kontakt");
  await expect(page.locator("article")).toContainText("keine öffentliche Kontaktadresse");
});

test("security headers and noindex outside production", async ({ request }) => {
  const res = await request.get("/");
  const headers = res.headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["content-security-policy"]).toContain("connect-src 'self'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("no-referrer");
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /");
  expect(await res.text()).toContain('name="robots" content="noindex, nofollow"');
});

test("health endpoint reports features and no secrets", async ({ request }) => {
  const body = await (await request.get("/api/health")).json();
  expect(body).toMatchObject({ ok: true, rulesVersion: "db-domestic-v2" });
  expect(JSON.stringify(body)).not.toMatch(/pglite|postgres|bt_/);
});

test("pinned EU form template is served", async ({ request }) => {
  const res = await request.get("/forms/eu-antragsformular-de-2024-949.pdf");
  expect(res.status()).toBe(200);
  expect((await res.body()).subarray(0, 5).toString()).toBe("%PDF-");
});
