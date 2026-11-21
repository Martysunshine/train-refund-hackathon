import { expect, type Page } from "@playwright/test";

export function berlinDaysAgo(days: number): string {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

export interface Journey {
  ticket?: string;
  outcome?: string;
  fare?: string;
  date?: string;
  delay?: string;
  ticketValid?: "Ja" | "Nein" | "Unsicher";
  alreadyFiled?: "Ja" | "Nein" | "Unsicher";
  disclosed?: "Ja" | "Nein" | "Unsicher";
  reimbursement?: "Nein" | "Teilweise" | "Vollständig" | "Unsicher";
  sameTicket?: "Ja" | "Nein" | "Unsicher";
}

export async function chooseRadio(page: Page, group: string, option: string) {
  await page.getByRole("group", { name: group }).getByLabel(option, { exact: true }).check();
}

export async function fillJourney(page: Page, j: Journey = {}) {
  await page.getByLabel("Welche Fahrkarte hattest du?").selectOption(j.ticket ?? "db_single");
  await page.getByLabel("Wie ist deine Reise verlaufen?").selectOption(j.outcome ?? "arrived_none");
  await page.getByLabel("Gezahlter Fahrpreis in Euro").fill(j.fare ?? "80,00");
  await page.getByLabel("Reisedatum").fill(j.date ?? berlinDaysAgo(7));
  await page.getByLabel("Verspätung am Zielbahnhof in Minuten").fill(j.delay ?? "87");
  await chooseRadio(page, "Hattest du eine gültige Fahrkarte für diese Fahrt?", j.ticketValid ?? "Ja");
  await chooseRadio(page, "Hast du für diese Fahrt schon einen Antrag gestellt?", j.alreadyFiled ?? "Nein");
  const delay = Number(j.delay ?? "87");
  if (Number.isInteger(delay) && delay >= 60) {
    await chooseRadio(page, "Wusstest du schon beim Kauf der Fahrkarte von der Verspätung?", j.disclosed ?? "Nein");
    await chooseRadio(page, "Wurde dir der Fahrpreis bereits erstattet?", j.reimbursement ?? "Nein");
    if (j.sameTicket) await chooseRadio(page, "Waren alle Züge deiner Verbindung auf derselben Fahrkarte?", j.sameTicket);
  }
}

export async function submit(page: Page) {
  await page.getByRole("button", { name: /Entschädigung berechnen|Neu berechnen/ }).click();
}

/** A fresh address per test: the per-address send limit must not couple parallel tests. */
export function uniqueEmail(): string {
  return `e2e-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

/** First screen: choose the by-hand form. No email address is asked for yet. */
export async function startByHand(page: Page) {
  await page.getByTestId("manual-button").click();
  await expect(page.getByLabel("Welche Fahrkarte hattest du?")).toBeVisible();
}

/** Under an eligible result: enter the email address and press the send button. */
export async function sendClaim(page: Page, email = uniqueEmail()) {
  await page.getByLabel("Deine E-Mail-Adresse").fill(email);
  await page.getByTestId("send-claim").click();
  return email;
}

/** Open the collapsed "other ways" section under an eligible result (DB online, EU form download). */
export async function openOtherWays(page: Page) {
  await page.getByText("Andere Wege: online bei der DB oder Formular selbst ausfüllen").click();
}

export async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}
