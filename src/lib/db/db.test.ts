import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type Db, pgliteDb, runMigrations } from "./client";
import { MAX_PER_DAY, normaliseEmail, purgeOldContacts, releaseSend, reserveSend } from "./contacts";
import { type D1Like, d1Db, toPositional } from "./d1";
import { MIGRATIONS } from "./migrations";
import { countEvent } from "@/lib/analytics/count";
import { loadStats } from "@/lib/stats/load";

const T0 = new Date("2026-11-21T10:00:00Z");
const at = (minutes: number) => new Date(T0.getTime() + minutes * 60_000);
const TODAY = "2026-11-21";

/** Every D1 migration file in order, as Wrangler applies them. */
function applyD1Migrations(sqlite: DatabaseSync) {
  for (const file of readdirSync("migrations/d1").filter((f) => f.endsWith(".sql")).sort()) {
    sqlite.exec(readFileSync(`migrations/d1/${file}`, "utf8"));
  }
}

/** A D1 stand-in on a real SQLite engine, running the real D1 migration file. */
function fakeD1(sqlite: DatabaseSync): D1Like {
  return {
    prepare(sql) {
      return {
        bind(...values) {
          return {
            async all() {
              const results = sqlite.prepare(sql).all(...(values as never[])) as unknown[];
              // D1 reports changes for writes only; SQLite's changes() would be stale after a SELECT.
              const isWrite = /^\s*(insert|update|delete)/i.test(sql);
              const changes = isWrite ? (sqlite.prepare("SELECT changes() AS c").get() as { c: number }).c : 0;
              return { results, meta: { changes } };
            },
          };
        },
      };
    },
  };
}

interface Backend {
  name: string;
  open(): Promise<{ db: Db; close(): Promise<void> }>;
}

const postgres: Backend = {
  name: "Postgres (PGlite)",
  async open() {
    const pg = new PGlite();
    const db = pgliteDb(pg);
    await runMigrations(db);
    return { db, close: () => pg.close() };
  },
};

const d1: Backend = {
  name: "Cloudflare D1 (SQLite)",
  async open() {
    const sqlite = new DatabaseSync(":memory:");
    applyD1Migrations(sqlite);
    return { db: d1Db(fakeD1(sqlite)), close: async () => sqlite.close() };
  },
};

describe("Postgres migrations", () => {
  let pg: PGlite;
  let db: Db;

  beforeEach(async () => {
    pg = new PGlite();
    db = pgliteDb(pg);
    await runMigrations(db);
  });
  afterEach(async () => {
    await pg.close();
  });

  it("apply every version once and are idempotent", async () => {
    const versions = (await db.query<{ version: number }>("SELECT version FROM schema_migrations ORDER BY version")).rows;
    expect(versions.map((v) => Number(v.version))).toEqual(MIGRATIONS.map((m) => m.version));
    expect(await runMigrations(db)).toEqual([]);
  });

  it("keep the visit counter table", async () => {
    await db.query("INSERT INTO funnel_counts (day, event, count) VALUES ('2026-11-21', 'visit', 1)");
    expect((await db.query("SELECT count FROM funnel_counts")).rows).toHaveLength(1);
  });
});

describe("D1 adapter", () => {
  it("turns $n placeholders into positional ? and orders the values, repeats included", () => {
    expect(toPositional("a = $2 AND b = $1 AND c = $2", ["x", "y"])).toEqual({
      sql: "a = ? AND b = ? AND c = ?",
      values: ["y", "x", "y"],
    });
    expect(toPositional("SELECT 1")).toEqual({ sql: "SELECT 1", values: [] });
  });

  it("refuses SQL that uses a placeholder it has no value for", () => {
    expect(() => toPositional("a = $3", ["x"])).toThrow(RangeError);
  });

  it("has no interactive transactions", async () => {
    const { db, close } = await d1.open();
    await expect(db.transaction(async () => 1)).rejects.toThrow(/transactions/);
    await close();
  });

  it("the D1 migrations create exactly the tables the app uses", async () => {
    const sqlite = new DatabaseSync(":memory:");
    applyD1Migrations(sqlite);
    const tables = (sqlite.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all() as { name: string }[]).map(
      (t) => t.name,
    );
    expect(tables).toEqual(["contacts", "funnel_counts", "funnel_hourly"]);
    sqlite.close();
  });
});

describe.each([postgres, d1])("contacts on $name", (backend) => {
  let db: Db;
  let close: () => Promise<void>;

  async function row(email: string) {
    return (
      await db.query<{ email: string; locale: string; claims_sent: number; sends_on_day: number; last_sent_at: unknown }>(
        "SELECT email, locale, claims_sent, sends_on_day, last_sent_at FROM contacts WHERE email = $1",
        [email],
      )
    ).rows[0];
  }

  beforeEach(async () => {
    ({ db, close } = await backend.open());
  });
  afterEach(async () => {
    await close();
  });

  it("stores addresses lower-case and trimmed, one row per address", async () => {
    expect(await reserveSend(db, "  Erika@Example.COM ", "de", T0, TODAY)).toBe(true);
    expect(await reserveSend(db, "erika@example.com", "en", at(3), TODAY)).toBe(true);
    const all = (await db.query("SELECT email FROM contacts")).rows;
    expect(all).toEqual([{ email: "erika@example.com" }]);
    expect((await row("erika@example.com"))?.locale).toBe("en");
    expect(normaliseEmail(" A@B.DE ")).toBe("a@b.de");
  });

  it("an address is stored only when a claim email is reserved", async () => {
    expect((await db.query("SELECT 1 FROM contacts")).rows).toHaveLength(0);
    await reserveSend(db, "erika@example.com", "de", T0, TODAY);
    expect((await db.query("SELECT 1 FROM contacts")).rows).toHaveLength(1);
  });

  it("refuses upper-case addresses at the database level as well", async () => {
    await expect(db.query("INSERT INTO contacts (email) VALUES ('Erika@example.com')")).rejects.toThrow();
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

  it("deletes addresses not used for 24 months, and only those", async () => {
    expect(await reserveSend(db, "old@example.com", "de", new Date("2024-11-20T10:00:00Z"), "2024-11-20")).toBe(true);
    expect(await reserveSend(db, "recent@example.com", "de", new Date("2025-01-10T10:00:00Z"), "2025-01-10")).toBe(true);
    expect(await reserveSend(db, "returning@example.com", "de", new Date("2024-01-01T10:00:00Z"), "2024-01-01")).toBe(true);
    expect(await reserveSend(db, "returning@example.com", "de", new Date("2026-11-01T10:00:00Z"), "2026-11-01")).toBe(true);
    expect(await purgeOldContacts(db, T0)).toBe(1);
    const left = (await db.query<{ email: string }>("SELECT email FROM contacts ORDER BY email")).rows.map((r) => r.email);
    expect(left).toEqual(["recent@example.com", "returning@example.com"]);
  });

  it("a released reservation can be retried at once", async () => {
    expect(await reserveSend(db, "erika@example.com", "de", T0, TODAY)).toBe(true);
    await releaseSend(db, "erika@example.com");
    expect(await reserveSend(db, "erika@example.com", "de", at(0.1), TODAY)).toBe(true);
    expect(await row("erika@example.com")).toMatchObject({ claims_sent: 1, sends_on_day: 1 });
  });

  it("counts events per day with the upsert the routes use", async () => {
    const bump = () =>
      db.query(
        `INSERT INTO funnel_counts (day, event, count) VALUES ($1, $2, 1)
         ON CONFLICT (day, event) DO UPDATE SET count = funnel_counts.count + 1`,
        [TODAY, "visit"],
      );
    await bump();
    await bump();
    await bump();
    const rows = (await db.query<{ count: number }>("SELECT count FROM funnel_counts WHERE event = 'visit'")).rows;
    expect(rows.map((r) => Number(r.count))).toEqual([3]);
  });

  it("countEvent adds to the day and the Berlin hour", async () => {
    await countEvent(db, "visit", T0); // 10:00 UTC is 11:00 in Berlin
    await countEvent(db, "visit", at(20));
    await countEvent(db, "visit", at(70)); // next hour
    const daily = (await db.query<{ count: number }>("SELECT count FROM funnel_counts WHERE event = 'visit'")).rows;
    expect(daily.map((r) => Number(r.count))).toEqual([3]);
    const hourly = (
      await db.query<{ hour: string; count: number }>("SELECT hour, count FROM funnel_hourly ORDER BY hour")
    ).rows;
    expect(hourly.map((r) => [r.hour, Number(r.count)])).toEqual([
      ["2026-11-21 11", 2],
      ["2026-11-21 12", 1],
    ]);
  });

  it("loadStats sums totals and buckets users and visits by hour, without emails", async () => {
    await countEvent(db, "visit", T0);
    await countEvent(db, "visit", T0);
    await countEvent(db, "claim_email_sent", T0);
    const addContact = (email: string, when: Date) =>
      db.query("INSERT INTO contacts (email, created_at, claims_sent) VALUES ($1, $2, 1)", [email, when.toISOString()]);
    await addContact("erika@example.com", T0);
    await addContact("max@example.com", at(65));

    const stats = await loadStats(db, at(90));
    expect(stats.totals).toEqual({ visits: 2, users: 2, claims: 2, visitsToday: 2, usersToday: 2 });
    expect(stats.hours).toHaveLength(24);
    expect(stats.hours.at(-1)?.hour).toBe("2026-11-21 12");
    expect(stats.hours.at(-2)).toEqual({ hour: "2026-11-21 11", visits: 2, newUsers: 1, claims: 1 });
    expect(stats.hours.at(-1)).toMatchObject({ newUsers: 1, visits: 0 });
    expect(stats.days[0]).toEqual({ day: TODAY, visits: 2, newUsers: 2, claims: 1 });
    expect(stats.hourlySince).toBe("2026-11-21 11");
    expect(JSON.stringify(stats)).not.toContain("@");
  });
});
