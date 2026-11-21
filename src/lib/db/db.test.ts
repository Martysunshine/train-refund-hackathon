import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type Db, pgliteDb, runMigrations } from "./client";
import { MAX_PER_DAY, normaliseEmail, releaseSend, reserveSend, saveContact } from "./contacts";
import { MIGRATIONS } from "./migrations";

let pg: PGlite;
let db: Db;

const T0 = new Date("2026-11-21T10:00:00Z");
const at = (minutes: number) => new Date(T0.getTime() + minutes * 60_000);
const TODAY = "2026-11-21";

async function row(email: string) {
  return (
    await db.query<{ email: string; locale: string; claims_sent: number; sends_on_day: number; last_sent_at: unknown }>(
      "SELECT email, locale, claims_sent, sends_on_day, last_sent_at FROM contacts WHERE email = $1",
      [email],
    )
  ).rows[0];
}

beforeEach(async () => {
  pg = new PGlite();
  db = pgliteDb(pg);
  await runMigrations(db);
});

afterEach(async () => {
  await pg.close();
});

describe("migrations", () => {
  it("apply every version once and are idempotent", async () => {
    const versions = (await db.query<{ version: number }>("SELECT version FROM schema_migrations ORDER BY version")).rows;
    expect(versions.map((v) => Number(v.version))).toEqual(MIGRATIONS.map((m) => m.version));
    expect(await runMigrations(db)).toEqual([]);
  });

  it("keeps the visit counter table", async () => {
    await db.query("INSERT INTO funnel_counts (day, event, count) VALUES ('2026-11-21', 'visit', 1)");
    expect((await db.query("SELECT count FROM funnel_counts")).rows).toHaveLength(1);
  });
});

describe("contacts", () => {
  it("stores addresses lower-case and trimmed, one row per address", async () => {
    await saveContact(db, "  Erika@Example.COM ", "de");
    await saveContact(db, "erika@example.com", "en");
    const all = (await db.query("SELECT email FROM contacts")).rows;
    expect(all).toEqual([{ email: "erika@example.com" }]);
    expect((await row("erika@example.com"))?.locale).toBe("en");
    expect(normaliseEmail(" A@B.DE ")).toBe("a@b.de");
  });

  it("refuses upper-case addresses at the database level as well", async () => {
    await expect(db.query("INSERT INTO contacts (email) VALUES ('Erika@example.com')")).rejects.toThrow();
  });

  it("saving an address never touches the send counters", async () => {
    expect(await reserveSend(db, "erika@example.com", "de", T0, TODAY)).toBe(true);
    await saveContact(db, "erika@example.com", "de");
    expect(await row("erika@example.com")).toMatchObject({ claims_sent: 1, sends_on_day: 1 });
  });

  it("allows one claim email per address every two minutes", async () => {
    expect(await reserveSend(db, "erika@example.com", "de", T0, TODAY)).toBe(true);
    expect(await reserveSend(db, "erika@example.com", "de", at(1), TODAY)).toBe(false);
    expect(await reserveSend(db, "other@example.com", "de", at(1), TODAY)).toBe(true);
    expect(await reserveSend(db, "erika@example.com", "de", at(2), TODAY)).toBe(true);
    expect((await row("erika@example.com"))?.claims_sent).toBe(2);
  });

  it(`caps an address at ${MAX_PER_DAY} claim emails a day and resets the next day`, async () => {
    for (let i = 0; i < MAX_PER_DAY; i++) {
      expect(await reserveSend(db, "erika@example.com", "de", at(i * 3), TODAY)).toBe(true);
    }
    expect(await reserveSend(db, "erika@example.com", "de", at(60), TODAY)).toBe(false);
    expect(await reserveSend(db, "erika@example.com", "de", at(24 * 60), "2026-11-22")).toBe(true);
    expect(await row("erika@example.com")).toMatchObject({ sends_on_day: 1, claims_sent: MAX_PER_DAY + 1 });
  });

  it("a released reservation can be retried at once", async () => {
    expect(await reserveSend(db, "erika@example.com", "de", T0, TODAY)).toBe(true);
    await releaseSend(db, "erika@example.com");
    expect(await reserveSend(db, "erika@example.com", "de", at(0.1), TODAY)).toBe(true);
    expect(await row("erika@example.com")).toMatchObject({ claims_sent: 1, sends_on_day: 1 });
  });
});
