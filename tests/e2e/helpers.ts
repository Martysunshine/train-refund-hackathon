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

/** The step-by-step check opens over the page from the one button in the hero. */
export async function openFlow(page: Page) {
  await page.getByTestId("start").click();
  await expect(page.getByRole("dialog")).toHaveAttribute("data-screen", "choose");
}

export function screen(page: Page) {
  return page.getByRole("dialog");
}

export interface ManualJourney {
  ticket?: "db_single" | "return" | "deutschlandticket" | "unsure";
  fare?: string;
  date?: string;
  band?: "under60" | "60to119" | "120plus";
}

/** From the choose screen, by hand: ticket, fare and date, then the delay screen. */
export async function enterByHand(page: Page, j: ManualJourney = {}) {
  await page.getByTestId("sf-manual").click();
  await page.getByTestId(`ticket-${j.ticket ?? "db_single"}`).click();
  await page.getByTestId("ticket-next").click();
  await page.getByTestId("fare").fill(j.fare ?? "80,00");
  await page.getByTestId("journey-date").fill(j.date ?? berlinDaysAgo(7));
  await page.getByTestId("details-next").click();
  await expect(screen(page)).toHaveAttribute("data-screen", "delay");
}

/** On the delay screen: pick a band, go on, and pass the exclusions with nothing ticked. */
export async function delayToResult(page: Page, band: ManualJourney["band"] = "60to119") {
  await page.getByTestId(`band-${band}`).click();
  await page.getByTestId("delay-next").click();
  await page.getByTestId("exclusions-next").click();
  await expect(screen(page)).toHaveAttribute("data-screen", "result");
}

/** A fresh address per test: the per-address send limit must not couple parallel tests. */
export function uniqueEmail(): string {
  return `e2e-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

export async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}
