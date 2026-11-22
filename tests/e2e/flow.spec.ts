import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { berlinDaysAgo, expectNoHorizontalScroll, openForm, uniqueEmail } from "./helpers";

/**
 * The first screen and the photo path. Ticket reading is mocked in the browser (page.route), so
 * no request reaches Anthropic; email runs in sandbox without a provider, so nothing is sent.
 */

const TRAVEL_DATE = berlinDaysAgo(7);

const EXTRACTION = {
  isTrainTicket: true,
  bookingNumber: "123456789012",
  journeyDate: TRAVEL_DATE,
  origin: "Köln Hbf",
  destination: "Berlin Hbf",
  trains: ["ICE 597"],
  scheduledDeparture: "08:05",
  scheduledArrival: "12:45",
  fareAmount: "79,90",
  currency: "EUR",
  ticketKind: "single",
  travelClass: 2,
  travellers: 1,
  soldByDb: true,
  arrivalDelayMinutes: null,
  confidence: "high",
  notes: "",
};

async function mockReader(page: Page, response: { status?: number; json: unknown }) {
  await page.route("**/api/ticket/read", (route) => route.fulfill({ status: response.status ?? 200, json: response.json }));
}

const PNG = Buffer.from("89504e470d0a1a0a", "hex");

/** Choose a file in the upload box, as a click on it and picking a file would. */
async function uploadPhoto(page: Page) {
  await page.getByTestId("photo-input").setInputFiles({ name: "ticket.png", mimeType: "image/png", buffer: PNG });
}

test.beforeEach(async ({ page, context }) => {
  // Never leave the site under test.
  await context.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => route.abort());
  await page.goto("/");
});

test("the first screen offers two doors, upload or by hand, and asks for no email address", async ({ page }) => {
  await expect(page.getByTestId("dropzone")).toContainText("Fahrkarte hochladen");
  await expect(page.getByTestId("dropzone")).toContainText("JPG, PNG, WebP oder PDF");
  await expect(page.getByTestId("manual-door")).toContainText("Fahrt selbst eingeben");
  await expect(page.getByLabel("Welche Fahrkarte hattest du?")).toHaveCount(0);
  await expect(page.getByLabel("Deine E-Mail-Adresse")).toHaveCount(0);

  await page.getByTestId("manual-door").click();
  await expect(page.getByLabel("Welche Fahrkarte hattest du?")).toBeVisible();
  await expect(page.getByTestId("dropzone")).toHaveCount(0);

  // "Zurück" leads back to both doors.
  await page.getByTestId("back").click();
  await expect(page.getByTestId("dropzone")).toBeVisible();
  await expect(page.getByTestId("manual-door")).toBeVisible();
});

test("the form works without uploading, and an upload needs no email address", async ({ page }) => {
  await mockReader(page, { json: { extraction: EXTRACTION } });
  await uploadPhoto(page);
  await expect(page.getByTestId("quick-result")).toBeVisible();
  await page.getByTestId("band-60to119").click();
  await expect(page.getByLabel("Deine E-Mail-Adresse")).toHaveValue("");
});

test("pasting a screenshot (Strg+V) is read like an upload", async ({ page }) => {
  await mockReader(page, { json: { extraction: EXTRACTION } });
  // A real paste comes after the page has loaded; here, retry until the paste listener is attached.
  await expect(async () => {
    await page.evaluate(() => {
      const data = new DataTransfer();
      data.items.add(new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], "image.png", { type: "image/png" }));
      document.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
    });
    await expect(page.getByTestId("quick-result")).toContainText("Köln Hbf – Berlin Hbf", { timeout: 1500 });
  }).toPass({ timeout: 15_000 });
});

test("pasting text does nothing and does not stop the paste", async ({ page }) => {
  await openForm(page);
  const field = page.getByLabel("Gezahlter Fahrpreis in Euro");
  await page.getByLabel("Welche Fahrkarte hattest du?").selectOption("db_single");
  await page.getByLabel("Wie ist deine Reise verlaufen?").selectOption("arrived_none");
  const prevented = await page.evaluate(() => {
    const data = new DataTransfer();
    data.setData("text/plain", "80,00");
    const event = new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true });
    document.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(prevented).toBe(false);
  await expect(field).toBeVisible();
  await expect(page.getByTestId("quick-result")).toHaveCount(0);
});

test("dropping a file on the box is read like an upload", async ({ page }) => {
  await mockReader(page, { json: { extraction: EXTRACTION } });
  const data = await page.evaluateHandle(() => {
    const dt = new DataTransfer();
    dt.items.add(new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], "ticket.png", { type: "image/png" }));
    return dt;
  });
  await page.getByTestId("dropzone").dispatchEvent("drop", { dataTransfer: data });
  await expect(page.getByTestId("quick-result")).toBeVisible();
});

test("nothing is stored or requested about the passenger until they ask for the claim", async ({ page }) => {
  await mockReader(page, { json: { extraction: EXTRACTION } });
  const requests: string[] = [];
  page.on("request", (r) => {
    if (!r.url().includes("/_next/")) requests.push(`${r.method()} ${new URL(r.url()).pathname}`);
  });
  await uploadPhoto(page);
  await page.getByTestId("band-60to119").click();
  await expect(page.getByTestId("claim-email")).toBeVisible();
  expect(requests.filter((r) => r.includes("/api/claim-email") || r.includes("/api/contact"))).toEqual([]);
});

test("photo path: instant amounts per delay band, then the result and the claim email", async ({ page }) => {
  await mockReader(page, { json: { extraction: EXTRACTION } });
  await uploadPhoto(page);

  const quick = page.getByTestId("quick-result");
  await expect(quick).toContainText("Köln Hbf – Berlin Hbf");
  await expect(quick).toContainText("ICE 597");
  await expect(page.getByTestId("quick-fare")).toHaveText("79,90 €");
  await expect(page.getByTestId("band-under60")).toContainText("0 €");
  await expect(page.getByTestId("band-60to119")).toContainText("19,98 €");
  await expect(page.getByTestId("band-120plus")).toContainText("39,95 €");
  await expect(page.getByTestId("claim-email")).toHaveCount(0);

  await page.getByTestId("band-60to119").click();
  await expect(page.getByTestId("result-amount")).toHaveText("19,98 €");
  await expect(page.locator(".result")).toContainText("79,90 € Fahrpreis × 25 % bei 60 bis 119 Minuten Verspätung");
  await expect(page.getByTestId("claim-preview")).toContainText("Verspätung am Zielbahnhof: mindestens 60 Minuten");

  // The email address is entered here, at the end, and the standard case must be confirmed.
  const email = uniqueEmail();
  await page.getByLabel("Deine E-Mail-Adresse").fill(email);
  let sent = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/api/claim-email")) sent += 1;
  });
  await page.getByTestId("send-claim").click();
  await expect(page.getByText("Bestätige bitte diese Angaben")).toBeVisible();
  expect(sent).toBe(0);

  await page.getByTestId("claim-email").getByRole("checkbox").check();
  const request = page.waitForRequest("**/api/claim-email");
  await page.getByTestId("send-claim").click();
  const body = (await request).postDataJSON();
  expect(body).toMatchObject({
    email,
    locale: "de",
    ticketType: "db_single",
    disruption: "none",
    fare: "79,90",
    journeyDate: TRAVEL_DATE,
    delay: { minutes: 60, exact: false },
    journey: { origin: "Köln Hbf", destination: "Berlin Hbf", train: "ICE 597", bookingNumber: "123456789012" },
  });
  expect(body).not.toHaveProperty("amount");
  await expect(page.getByTestId("claim-status")).toHaveText("Testbetrieb: Der Antrag wurde erstellt, aber keine E-Mail versendet.");
  expect(sent).toBe(1);
});

test("a delay shown in the picture gives one exact amount", async ({ page }) => {
  await mockReader(page, { json: { extraction: { ...EXTRACTION, arrivalDelayMinutes: 125, fareAmount: "80,00" } } });
  await uploadPhoto(page);
  await expect(page.getByTestId("band-60to119")).toHaveCount(0);
  await expect(page.getByTestId("quick-result")).toContainText("Laut deinem Bild 125 Minuten Verspätung");
  await expect(page.getByTestId("result-amount")).toHaveText("40,00 €");
});

test("a return ticket photo is calculated on half the price", async ({ page }) => {
  await mockReader(page, { json: { extraction: { ...EXTRACTION, ticketKind: "return", fareAmount: "120,00" } } });
  await uploadPhoto(page);
  await expect(page.getByTestId("band-60to119")).toContainText("15,00 €");
  await expect(page.getByTestId("band-120plus")).toContainText("30,00 €");
});

test("a Deutschlandticket photo shows DB's flat amount and no claim email", async ({ page }) => {
  await mockReader(page, { json: { extraction: { ...EXTRACTION, ticketKind: "deutschlandticket", fareAmount: "58,00" } } });
  await uploadPhoto(page);
  await expect(page.locator(".result")).toContainText("pauschal 1,50 € je Verspätung ab 60 Minuten");
  await expect(page.getByTestId("claim-email")).toHaveCount(0);
});

test("a photo with missing details opens the form pre-filled and says what to check", async ({ page }) => {
  await mockReader(page, { json: { extraction: { ...EXTRACTION, fareAmount: null } } });
  await uploadPhoto(page);
  await expect(page.getByTestId("photo-notice")).toContainText("Den Fahrpreis konnten wir nicht lesen.");
  // "Zurück" leads back to the upload door, so a clearer screenshot can be tried at once.
  await expect(page.getByTestId("back")).toBeVisible();
  await expect(page.getByLabel("Welche Fahrkarte hattest du?")).toHaveValue("db_single");
  await expect(page.getByLabel("Reisedatum")).toHaveValue(TRAVEL_DATE);
  await expect(page.getByLabel("Gezahlter Fahrpreis in Euro")).toHaveValue("");
});

test("an unreadable photo falls back to the form with a clear message", async ({ page }) => {
  await mockReader(page, { status: 502, json: { error: "read_failed" } });
  await uploadPhoto(page);
  await expect(page.getByTestId("photo-notice")).toHaveText("Wir konnten die Fahrkarte nicht lesen. Trag die Angaben bitte selbst ein.");
  await expect(page.getByLabel("Welche Fahrkarte hattest du?")).toBeVisible();
});

test("'Check step by step' moves the photo data into the form", async ({ page }) => {
  await mockReader(page, { json: { extraction: EXTRACTION } });
  await uploadPhoto(page);
  await page.getByRole("button", { name: "Schritt für Schritt prüfen" }).click();
  await expect(page.getByLabel("Gezahlter Fahrpreis in Euro")).toHaveValue("79,90");
  await expect(page.getByLabel("Wie ist deine Reise verlaufen?")).toHaveValue("arrived_none");
});

test("photo path at 360 px: no horizontal scroll, and no serious axe violations", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await mockReader(page, { json: { extraction: EXTRACTION } });
  await expectNoHorizontalScroll(page);
  await uploadPhoto(page);
  await page.getByTestId("band-120plus").click();
  await expect(page.getByTestId("claim-email")).toBeVisible();
  await expectNoHorizontalScroll(page);
  const violations = (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze()).violations.filter((v) =>
    ["serious", "critical"].includes(v.impact ?? ""),
  );
  expect(violations).toEqual([]);
});

test("English first screen", async ({ page }) => {
  await page.getByRole("group", { name: "Sprache" }).getByRole("link", { name: "English" }).click();
  await expect(page.getByTestId("dropzone")).toContainText("Upload your ticket");
  await expect(page.getByTestId("manual-door")).toContainText("Enter the journey yourself");
  await page.getByTestId("manual-door").click();
  await expect(page.getByLabel("Which ticket did you have?")).toBeVisible();
});

test.describe("API", () => {
  const body = {
    email: "api@example.com",
    locale: "de",
    ticketType: "db_single",
    disruption: "none",
    fare: "80,00",
    journeyDate: TRAVEL_DATE,
    delay: { minutes: 87, exact: true },
    journey: {},
  };

  test("the claim email endpoint recomputes and refuses facts that pay nothing", async ({ request }) => {
    const res = await request.post("/api/claim-email", { data: { ...body, email: uniqueEmail(), delay: { minutes: 30, exact: true } } });
    expect(res.status()).toBe(422);
    expect(await res.json()).toEqual({ ok: false, error: "not_eligible" });
  });

  test("the claim email endpoint rejects unknown fields such as an amount", async ({ request }) => {
    const res = await request.post("/api/claim-email", { data: { ...body, amount: 99999 } });
    expect(res.status()).toBe(400);
  });

  test("the claim email endpoint refuses cross-site requests", async ({ request }) => {
    const res = await request.post("/api/claim-email", { data: body, headers: { Origin: "https://evil.test" } });
    expect(res.status()).toBe(403);
  });

  test("the same address gets one claim email at a time", async ({ request }) => {
    const email = uniqueEmail();
    const first = await request.post("/api/claim-email", { data: { ...body, email } });
    expect(await first.json()).toMatchObject({ ok: true, delivered: false, sandboxed: true });
    const second = await request.post("/api/claim-email", { data: { ...body, email } });
    expect(second.status()).toBe(429);
    expect(await second.json()).toEqual({ ok: false, error: "address_limit" });
  });

  test("the ticket reader refuses non-images by their bytes", async ({ request }) => {
    const res = await request.post("/api/ticket/read", {
      multipart: { ticket: { name: "ticket.jpg", mimeType: "image/jpeg", buffer: Buffer.from("<html>not an image</html>") } },
    });
    expect(res.status()).toBe(415);
  });
});

for (const path of ["/admin", "/agb", "/einreichen", "/demo/einreichen", "/status/abc"]) {
  test(`removed page ${path} is gone`, async ({ request }) => {
    expect((await request.get(path)).status()).toBe(404);
  });
}

test("footer links to the terms of use, and the old commission terms (AGB) are gone", async ({ page, request }) => {
  await expect(page.locator("footer").getByRole("link", { name: "AGB" })).toHaveCount(0);
  await expect(page.locator("footer").getByRole("link", { name: "Nutzungsbedingungen" })).toHaveAttribute("href", "/nutzungsbedingungen");
  const terms = await (await request.get("/nutzungsbedingungen")).text();
  expect(terms).toContain("Wir reichen keinen Antrag für dich ein");
  expect(terms).toContain("keine Provision");
  expect(terms).toContain("höchstens eine E-Mail alle 2 Minuten und höchstens 5 pro Tag");
});

test("the send button points to the terms and the privacy policy", async ({ page }) => {
  await mockReader(page, { json: { extraction: EXTRACTION } });
  await uploadPhoto(page);
  await page.getByTestId("band-60to119").click();
  const legal = page.getByTestId("claim-legal");
  await expect(legal).toContainText("Es gelten die Nutzungsbedingungen und die Datenschutzerklärung.");
  await expect(legal.getByRole("link", { name: "Nutzungsbedingungen" })).toHaveAttribute("href", "/nutzungsbedingungen");
});
