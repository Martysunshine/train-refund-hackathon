import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { berlinDaysAgo, delayToResult, enterByHand, expectNoHorizontalScroll, openFlow, screen, uniqueEmail } from "./helpers";

/**
 * The one-button start and the step-by-step check. Ticket reading is mocked in the browser
 * (page.route), so no request reaches Anthropic; email runs in sandbox without a provider.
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

/** Choose a file, as a tap on the photo card and picking a file would. */
async function uploadPhoto(page: Page) {
  await page.getByTestId("photo-input").setInputFiles({ name: "ticket.png", mimeType: "image/png", buffer: PNG });
}

async function photoToCheck(page: Page, extraction: object = EXTRACTION) {
  await mockReader(page, { json: { extraction } });
  await openFlow(page);
  await uploadPhoto(page);
  await expect(screen(page)).toHaveAttribute("data-screen", "check");
}

test.beforeEach(async ({ page, context }) => {
  // Never leave the site under test.
  await context.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => route.abort());
  await page.goto("/");
});

test("the hero has one button; it opens a screen with the two ways to start and no email field", async ({ page }) => {
  await expect(page.locator(".hero").getByRole("button")).toHaveText(["Jetzt prüfen"]);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await openFlow(page);
  const dialog = screen(page);
  await expect(dialog.getByRole("heading", { name: "Wie möchtest du starten?" })).toBeFocused();
  await expect(page.getByTestId("sf-photo")).toContainText("Fahrkarte fotografieren");
  await expect(page.getByTestId("sf-manual")).toContainText("Daten selbst eingeben");
  await expect(dialog.getByTestId("email")).toHaveCount(0);

  // "Zurück" on the first screen closes the check; Escape does too.
  await page.getByTestId("sf-back").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await openFlow(page);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByTestId("start")).toBeVisible();
});

test("by hand: amounts per delay band, the result, and the claim email", async ({ page }) => {
  await openFlow(page);
  await enterByHand(page, { fare: "80,00" });
  await expect(screen(page).getByRole("heading", { name: "Wie spät warst du am Ziel?" })).toBeVisible();
  // The share of the fare per band; the amount waits for the result screen.
  await expect(page.getByTestId("band-under60")).toHaveText("Unter 60 Minuten");
  await expect(page.getByTestId("band-60to119")).toHaveText("60 bis 119 Minuten25 %");
  await expect(page.getByTestId("band-120plus")).toHaveText("120 Minuten oder mehr50 %");
  await expect(screen(page)).not.toContainText("€");

  await delayToResult(page, "60to119");
  await expect(page.getByTestId("amount")).toHaveText("20,00 €");
  await expect(screen(page)).toContainText("25 % von 80,00 € bei 60–119 Min. Verspätung");
  await expect(screen(page).getByRole("img", { name: /Vorschau deines Antrags/ })).toBeVisible();
  await expect(page.locator(".sf-confetti")).toHaveAttribute("aria-hidden", "true");

  // Nothing leaves the browser without a valid address.
  let sent = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/api/claim-email")) sent += 1;
  });
  await page.getByTestId("send-claim").click();
  await expect(screen(page)).toContainText("Gib eine gültige E-Mail-Adresse ein");
  await expect(page.getByTestId("email")).toBeFocused();
  expect(sent).toBe(0);

  const email = uniqueEmail();
  await page.getByTestId("email").fill(email);
  const request = page.waitForRequest("**/api/claim-email");
  await page.getByTestId("send-claim").click();
  const body = (await request).postDataJSON();
  expect(body).toMatchObject({
    email,
    locale: "de",
    ticketType: "db_single",
    disruption: "none",
    fare: "80,00",
    journeyDate: TRAVEL_DATE,
    delay: { minutes: 60, exact: false },
  });
  expect(body).not.toHaveProperty("amount");
  await expect(screen(page)).toHaveAttribute("data-screen", "sent");
  await expect(screen(page)).toContainText("Testbetrieb: Der Antrag wurde erstellt");
  expect(sent).toBe(1);

  await page.getByTestId("again").click();
  await expect(screen(page)).toHaveAttribute("data-screen", "choose");
});

test("by hand: a missing fare and a future date are shown at the fields", async ({ page }) => {
  await openFlow(page);
  await page.getByTestId("sf-manual").click();
  await page.getByTestId("ticket-next").click();
  await expect(screen(page)).toContainText("Wähle deine Fahrkarte.");
  await page.getByTestId("ticket-db_single").click();
  await page.getByTestId("ticket-next").click();
  await page.getByTestId("details-next").click();
  await expect(page.getByTestId("fare")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByTestId("fare")).toBeFocused();
  await expect(page.getByTestId("journey-date")).toHaveAttribute("aria-invalid", "true");
  await expect(screen(page)).toHaveAttribute("data-screen", "details");
});

test("a return ticket is calculated on half the price", async ({ page }) => {
  await openFlow(page);
  await enterByHand(page, { ticket: "return", fare: "120,00" });
  await expect(page.getByTestId("band-60to119")).toContainText("25 %");
  await delayToResult(page, "120plus");
  await expect(page.getByTestId("amount")).toHaveText("30,00 €");
  await expect(screen(page)).toContainText("50 % von der Hälfte von 120,00 €");
});

test("under 60 minutes ends with 0 € and no claim email", async ({ page }) => {
  await openFlow(page);
  await enterByHand(page);
  await page.getByTestId("band-under60").click();
  await page.getByTestId("delay-next").click();
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-kind", "no_standard_compensation");
  await expect(screen(page)).toContainText("Unter 60 Minuten zahlt die DB leider nichts.");
  await expect(page.getByTestId("email")).toHaveCount(0);
});

test("a ticked exclusion leads to the matching outcome", async ({ page }) => {
  await openFlow(page);
  await enterByHand(page);
  await page.getByTestId("band-60to119").click();
  await page.getByTestId("delay-next").click();
  await page.getByTestId("exclusion-filed").click();
  await page.getByTestId("exclusions-next").click();
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-kind", "follow_up");
});

test("a Deutschlandticket goes straight to its official route", async ({ page }) => {
  await openFlow(page);
  await page.getByTestId("sf-manual").click();
  await page.getByTestId("ticket-deutschlandticket").click();
  await page.getByTestId("ticket-next").click();
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-kind", "outside_pilot");
  await expect(page.getByTestId("email")).toHaveCount(0);
});

test("the browser's back button steps back one screen, and closes the check on the first", async ({ page }) => {
  await openFlow(page);
  await page.getByTestId("sf-manual").click();
  await expect(screen(page)).toHaveAttribute("data-screen", "ticket");
  await page.goBack();
  await expect(screen(page)).toHaveAttribute("data-screen", "choose");
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe("/");
});

test("photo: shows what was read, then amounts for this ticket, the result and the claim email", async ({ page }) => {
  await photoToCheck(page);
  const rows = page.getByTestId("check-rows");
  await expect(rows).toContainText("Köln Hbf");
  await expect(rows).toContainText("Berlin Hbf");
  await expect(rows).toContainText("ICE 597");
  await expect(rows).toContainText("79,90 €");

  await page.getByTestId("check-confirm").click();
  await expect(screen(page).getByRole("heading", { name: "Wie spät warst du in Berlin Hbf?" })).toBeVisible();
  await expect(page.getByTestId("band-60to119")).toContainText("25 %");
  await expect(page.getByTestId("band-120plus")).toContainText("50 %");

  await delayToResult(page, "60to119");
  await expect(page.getByTestId("amount")).toHaveText("19,98 €");
  await page.getByTestId("email").fill(uniqueEmail());
  const request = page.waitForRequest("**/api/claim-email");
  await page.getByTestId("send-claim").click();
  expect((await request).postDataJSON()).toMatchObject({
    fare: "79,90",
    journey: { origin: "Köln Hbf", destination: "Berlin Hbf", train: "ICE 597", bookingNumber: "123456789012" },
  });
  await expect(screen(page)).toHaveAttribute("data-screen", "sent");
});

test("photo: a wrongly read station can be corrected from the check screen", async ({ page }) => {
  await photoToCheck(page);
  await page.getByRole("button", { name: "Strecke ändern" }).click();
  await page.getByLabel("Nach").fill("Berlin Ostbahnhof");
  await page.getByTestId("details-next").click();
  await expect(screen(page)).toHaveAttribute("data-screen", "check");
  await expect(page.getByTestId("check-rows")).toContainText("Berlin Ostbahnhof");
});

test("photo: a delay shown in the picture is chosen already", async ({ page }) => {
  await photoToCheck(page, { ...EXTRACTION, arrivalDelayMinutes: 125, fareAmount: "80,00" });
  await page.getByTestId("check-confirm").click();
  await expect(page.getByTestId("band-120plus").getByRole("radio")).toBeChecked();
  await page.getByTestId("delay-next").click();
  await page.getByTestId("exclusions-next").click();
  await expect(page.getByTestId("amount")).toHaveText("40,00 €");
  await expect(screen(page)).toContainText("125 Min. Verspätung");
});

test("photo: a missing fare is asked for after the check screen", async ({ page }) => {
  await photoToCheck(page, { ...EXTRACTION, fareAmount: null });
  await expect(page.getByTestId("check-rows")).toContainText("Nicht erkannt");
  await page.getByTestId("check-confirm").click();
  await expect(screen(page)).toHaveAttribute("data-screen", "details");
  await expect(page.getByTestId("fare")).toHaveValue("");
  await expect(page.getByTestId("journey-date")).toHaveValue(TRAVEL_DATE);
});

test("photo: a Deutschlandticket ends at its official route", async ({ page }) => {
  await photoToCheck(page, { ...EXTRACTION, ticketKind: "deutschlandticket", fareAmount: "58,00" });
  await page.getByTestId("check-confirm").click();
  await expect(page.getByTestId("outcome")).toHaveAttribute("data-kind", "outside_pilot");
});

test("an unreadable photo offers a new photo or entering the details by hand", async ({ page }) => {
  await mockReader(page, { status: 502, json: { error: "read_failed" } });
  await openFlow(page);
  await uploadPhoto(page);
  await expect(screen(page)).toHaveAttribute("data-screen", "photoFailed");
  await expect(screen(page)).toContainText("Das Foto konnten wir nicht lesen.");
  await page.getByRole("button", { name: "Selbst eingeben" }).click();
  await expect(screen(page)).toHaveAttribute("data-screen", "ticket");
});

test("pasting a screenshot (Strg+V) on the choose screen is read like a photo", async ({ page }) => {
  await mockReader(page, { json: { extraction: EXTRACTION } });
  await openFlow(page);
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.items.add(new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], "image.png", { type: "image/png" }));
    document.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  });
  await expect(screen(page)).toHaveAttribute("data-screen", "check");
});

test("pasting text does nothing and does not stop the paste", async ({ page }) => {
  await openFlow(page);
  const prevented = await page.evaluate(() => {
    const data = new DataTransfer();
    data.setData("text/plain", "80,00");
    const event = new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true });
    document.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(prevented).toBe(false);
  await expect(screen(page)).toHaveAttribute("data-screen", "choose");
});

test("dropping a file on the photo card is read like a photo", async ({ page }) => {
  await mockReader(page, { json: { extraction: EXTRACTION } });
  await openFlow(page);
  const data = await page.evaluateHandle(() => {
    const dt = new DataTransfer();
    dt.items.add(new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], "ticket.png", { type: "image/png" }));
    return dt;
  });
  await page.getByTestId("sf-photo").dispatchEvent("drop", { dataTransfer: data });
  await expect(screen(page)).toHaveAttribute("data-screen", "check");
});

test("nothing is requested about the passenger until they send the claim", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (r) => {
    if (!r.url().includes("/_next/")) requests.push(`${r.method()} ${new URL(r.url()).pathname}`);
  });
  await openFlow(page);
  await enterByHand(page);
  await delayToResult(page);
  expect(requests.filter((r) => r.startsWith("POST"))).toEqual([]);
});

test("the send button points to the terms and the privacy policy", async ({ page }) => {
  await openFlow(page);
  await enterByHand(page);
  await delayToResult(page);
  const legal = page.getByTestId("claim-legal");
  await expect(legal).toContainText("Es gelten Nutzungsbedingungen und Datenschutz.");
  await expect(legal.getByRole("link", { name: "Nutzungsbedingungen" })).toHaveAttribute("href", "/nutzungsbedingungen");
  await expect(legal.getByRole("link", { name: "Datenschutz" })).toHaveAttribute("href", "/datenschutz");
});

test("at 360 px: no horizontal scroll and no serious axe violations, from the hero to the result", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  const axe = async () => {
    // Contrast is measured on the settled screen, not half-way through its fade-in.
    await page.evaluate(() =>
      Promise.all(
        (document.querySelector(".sf")?.getAnimations({ subtree: true }) ?? [])
          .filter((a) => a.effect?.getTiming().iterations !== Infinity)
          .map((a) => a.finished.catch(() => undefined)),
      ),
    );
    return (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze()).violations.filter((v) =>
      ["serious", "critical"].includes(v.impact ?? ""),
    );
  };
  await expectNoHorizontalScroll(page);
  await openFlow(page);
  await expectNoHorizontalScroll(page);
  expect(await axe()).toEqual([]);
  await enterByHand(page);
  expect(await axe()).toEqual([]);
  await delayToResult(page);
  await expectNoHorizontalScroll(page);
  expect(await axe()).toEqual([]);
});

test("English start", async ({ page }) => {
  await page.getByRole("group", { name: "Sprache" }).getByRole("link", { name: "English" }).click();
  await page.getByRole("button", { name: "Check now" }).click();
  await expect(screen(page).getByRole("heading", { name: "How do you want to start?" })).toBeVisible();
  await expect(page.getByTestId("sf-manual")).toContainText("Enter the details yourself");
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
