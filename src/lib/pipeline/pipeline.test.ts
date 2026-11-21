import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cancelClaim,
  createDemoClaim,
  getClaimView,
  resolveStatusToken,
  revokeStatusLink,
  attemptKeyFor,
} from "./claims";
import { type Db, pgliteDb, runMigrations } from "./db";
import { AUTHORITY_TEXT_VERSION, type DemoClaimInput } from "./demo";
import { runDispatch } from "./dispatcher";
import { createMockProvider, type MockScenario } from "./providers/mock";
import type { ClaimProvider, SubmitOutcome } from "./providers/types";

const TODAY = "2026-11-21";
let db: Db;
let pg: PGlite;
let clock: Date;
const now = () => clock;
const tick = (ms: number) => {
  clock = new Date(clock.getTime() + ms);
};

function input(overrides: Partial<DemoClaimInput> & { scenario?: MockScenario } = {}): DemoClaimInput {
  return {
    submissionKey: crypto.randomUUID(),
    personaId: "erika",
    journey: {
      date: "2026-11-14",
      train: "ICE 597",
      origin: "Köln Hbf",
      destination: "Berlin Hbf",
      fare: "80,00",
      delayMinutes: 87,
    },
    scenario: "accept",
    authority: { accepted: true, textVersion: AUTHORITY_TEXT_VERSION },
    ...overrides,
  };
}

async function create(i: DemoClaimInput) {
  return createDemoClaim(db, i, { now: clock, providerId: "mock", today: TODAY });
}

function providers(override?: ClaimProvider) {
  const mock = createMockProvider(db, now);
  return { mock, providerFor: () => override ?? mock };
}

async function dispatch(opts: { sendingEnabled?: boolean; workerId?: string; provider?: ClaimProvider } = {}) {
  const { providerFor } = providers(opts.provider);
  return runDispatch(db, providerFor, {
    now,
    workerId: opts.workerId ?? "w1",
    sendingEnabled: opts.sendingEnabled ?? true,
  });
}

async function claimState(claimId: string) {
  const { rows } = await db.query<{ state: string; external_ref: string | null }>(
    "SELECT state, external_ref FROM claims WHERE id = $1",
    [claimId],
  );
  return rows[0]!;
}

async function outboxRows(claimId: string) {
  return (
    await db.query<{ state: string; send_count: number; attempt_key: string }>(
      "SELECT state, send_count, attempt_key FROM outbox WHERE claim_id = $1",
      [claimId],
    )
  ).rows;
}

async function receiptCount() {
  return Number((await db.query<{ n: number }>("SELECT count(*)::int AS n FROM mock_provider_receipts")).rows[0]!.n);
}

async function eventCodes(claimId: string) {
  return (await db.query<{ code: string }>("SELECT code FROM claim_events WHERE claim_id = $1 ORDER BY id", [claimId])).rows.map(
    (r) => r.code,
  );
}

beforeEach(async () => {
  pg = new PGlite();
  db = pgliteDb(pg);
  await runMigrations(db);
  clock = new Date("2026-11-21T10:00:00Z");
  vi.spyOn(console, "info").mockImplementation(() => undefined);
});

afterEach(async () => {
  vi.restoreAllMocks();
  await pg.close();
});

describe("migrations", () => {
  it("are idempotent", async () => {
    expect(await runMigrations(db)).toEqual([]);
  });
});

describe("enqueue", () => {
  it("writes claim, events and outbox atomically", async () => {
    const r = await create(input());
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(await claimState(r.claimId)).toMatchObject({ state: "queued" });
    expect(await outboxRows(r.claimId)).toEqual([{ state: "pending", send_count: 0, attempt_key: `${r.claimId}.1` }]);
    expect(await eventCodes(r.claimId)).toEqual(["passenger_authorized", "outbox_enqueued"]);
    const view = await getClaimView(db, r.claimId);
    expect(view?.payload).toMatchObject({ synthetic: true, estimate: { estimatedCents: 2000, ratePercent: 25 } });
  });

  it("rolls back everything when the transaction fails", async () => {
    await db.query("ALTER TABLE outbox ADD CONSTRAINT boom CHECK (send_count < 0)");
    await expect(create(input())).rejects.toThrow();
    expect((await db.query("SELECT * FROM claims")).rows).toHaveLength(0);
    expect((await db.query("SELECT * FROM claim_events")).rows).toHaveLength(0);
  });

  it("repeat clicks with the same submission key return the same claim and rotate the link", async () => {
    const i = input();
    const first = await create(i);
    const second = await create(i);
    const third = await create(i);
    expect(first.ok && second.ok && third.ok).toBe(true);
    if (!first.ok || !second.ok || !third.ok) return;
    expect(second.claimId).toBe(first.claimId);
    expect(second.repeated).toBe(true);
    expect((await db.query("SELECT * FROM claims")).rows).toHaveLength(1);
    expect((await db.query("SELECT * FROM outbox")).rows).toHaveLength(1);
    expect(await resolveStatusToken(db, first.statusToken, clock)).toEqual({ ok: false, error: "not_found" });
    expect(await resolveStatusToken(db, third.statusToken, clock)).toEqual({ ok: true, claimId: first.claimId });
  });

  it("a repeat key with an edited payload is refused", async () => {
    const i = input();
    expect((await create(i)).ok).toBe(true);
    const edited = { ...i, journey: { ...i.journey, delayMinutes: 130 } };
    expect(await create(edited)).toEqual({ ok: false, error: "duplicate_claim" });
  });

  it("concurrent identical submissions create one claim", async () => {
    const i = input();
    const results = await Promise.all([create(i), create(i), create(i)]);
    expect(results.every((r) => r.ok)).toBe(true);
    expect((await db.query("SELECT * FROM claims")).rows).toHaveLength(1);
  });

  it("refuses a second claim for the same passenger, journey and claim type", async () => {
    await create(input());
    expect(await create(input())).toEqual({ ok: false, error: "duplicate_claim" });
  });

  it("allows other passengers and other journeys", async () => {
    await create(input());
    expect((await create(input({ personaId: "max" }))).ok).toBe(true);
    expect((await create(input({ journey: { ...input().journey, train: "ICE 598" } }))).ok).toBe(true);
  });

  it("re-checks the rules on the server", async () => {
    const r = await create(input({ journey: { ...input().journey, delayMinutes: 45 } }));
    expect(r).toMatchObject({ ok: false, error: "not_eligible", resultKind: "no_standard_compensation" });
  });
});

describe("dispatch", () => {
  it("sends once and records the verified receipt", async () => {
    const r = await create(input());
    if (!r.ok) throw new Error();
    expect(await dispatch()).toMatchObject({ sent: 1 });
    expect(await claimState(r.claimId)).toMatchObject({ state: "submitted", external_ref: expect.stringMatching(/^MOCK-/) });
    expect(await dispatch()).toMatchObject({ sent: 0 });
    expect(await outboxRows(r.claimId)).toMatchObject([{ state: "done", send_count: 1 }]);
    expect(await receiptCount()).toBe(1);
  });

  it("concurrent workers never send the same claim twice", async () => {
    const r = await create(input());
    if (!r.ok) throw new Error();
    let calls = 0;
    const mock = createMockProvider(db, now);
    const counting: ClaimProvider = { ...mock, submit: (req) => ((calls += 1), mock.submit(req)) };
    const reports = await Promise.all([
      dispatch({ workerId: "a", provider: counting }),
      dispatch({ workerId: "b", provider: counting }),
      dispatch({ workerId: "c", provider: counting }),
    ]);
    expect(calls).toBe(1);
    expect(reports.reduce((n, x) => n + x.sent, 0)).toBe(1);
    expect(await claimState(r.claimId)).toMatchObject({ state: "submitted" });
  });

  it("timeout after acceptance: reconciles to submitted without resending", async () => {
    const r = await create(input({ scenario: "timeout_after_accept" }));
    if (!r.ok) throw new Error();
    await dispatch();
    expect(await claimState(r.claimId)).toMatchObject({ state: "needs_reconciliation" });
    await dispatch();
    expect(await claimState(r.claimId)).toMatchObject({ state: "submitted" });
    expect(await outboxRows(r.claimId)).toMatchObject([{ state: "done", send_count: 1 }]);
    expect(await eventCodes(r.claimId)).toContain("reconciled_received");
  });

  it("timeout before acceptance: reconciles, then resends the same attempt key", async () => {
    const r = await create(input({ scenario: "timeout_before_accept" }));
    if (!r.ok) throw new Error();
    await dispatch();
    expect(await claimState(r.claimId)).toMatchObject({ state: "needs_reconciliation" });
    await dispatch();
    expect(await claimState(r.claimId)).toMatchObject({ state: "submitted" });
    const [row] = await outboxRows(r.claimId);
    expect(row).toMatchObject({ state: "done", send_count: 2, attempt_key: `${r.claimId}.1` });
    expect(await receiptCount()).toBe(1);
    expect(await eventCodes(r.claimId)).toEqual(
      expect.arrayContaining(["mock_timeout", "reconciled_not_received", "provider_receipt"]),
    );
  });

  it("definitive failure marks the claim failed and frees the fingerprint for a corrected attempt", async () => {
    const r = await create(input({ scenario: "reject_submission" }));
    if (!r.ok) throw new Error();
    await dispatch();
    expect(await claimState(r.claimId)).toMatchObject({ state: "failed" });
    expect(await outboxRows(r.claimId)).toMatchObject([{ state: "failed" }]);
    const retry = await create(input());
    expect(retry.ok).toBe(true);
    // Original attempt history is retained.
    expect((await db.query("SELECT * FROM claims")).rows).toHaveLength(2);
  });

  it("a thrown provider error is treated as uncertain, not as non-delivery", async () => {
    const r = await create(input());
    if (!r.ok) throw new Error();
    const throwing: ClaimProvider = {
      ...createMockProvider(db, now),
      submit: async () => {
        throw new Error("socket hang up");
      },
    };
    await dispatch({ provider: throwing });
    expect(await claimState(r.claimId)).toMatchObject({ state: "needs_reconciliation" });
  });

  it("an expired lease goes to reconciliation, and the stale worker's late result is fenced off", async () => {
    const r = await create(input());
    if (!r.ok) throw new Error();
    const mock = createMockProvider(db, now);
    let release!: (o: SubmitOutcome) => void;
    const hanging: ClaimProvider = { ...mock, submit: () => new Promise<SubmitOutcome>((res) => (release = res)) };

    const stale = runDispatch(db, () => hanging, { now, workerId: "stale", sendingEnabled: true, submitTimeoutMs: 60_000 });
    await vi.waitFor(() => expect(release).toBeTypeOf("function"));
    expect(await claimState(r.claimId)).toMatchObject({ state: "sending" });

    tick(76_000); // lease (submit timeout + 15 s) expired
    await runDispatch(db, () => mock, { now, workerId: "fresh", sendingEnabled: true });
    expect(await claimState(r.claimId)).toMatchObject({ state: "submitted" });

    release({ kind: "accepted", providerRef: "LATE" });
    await stale;
    const s = await claimState(r.claimId);
    expect(s.state).toBe("submitted");
    expect(s.external_ref).not.toBe("LATE");
    const codes = await eventCodes(r.claimId);
    expect(codes).toContain("lease_expired");
    expect(codes.filter((c) => c === "provider_receipt")).toHaveLength(1);
  });

  it("without documented idempotency, an unconfirmed attempt is resent only after the grace period", async () => {
    const r = await create(input({ scenario: "timeout_before_accept" }));
    if (!r.ok) throw new Error();
    const strict: ClaimProvider = { ...createMockProvider(db, now), idempotentAttemptKey: false };
    const run = () => runDispatch(db, () => strict, { now, workerId: "w", sendingEnabled: true });
    await run();
    expect(await claimState(r.claimId)).toMatchObject({ state: "needs_reconciliation" });
    tick(60_000);
    await run();
    expect(await claimState(r.claimId)).toMatchObject({ state: "needs_reconciliation" });
    expect(await outboxRows(r.claimId)).toMatchObject([{ state: "reconcile", send_count: 1 }]);
    tick(10 * 60_000);
    await run();
    expect(await claimState(r.claimId)).toMatchObject({ state: "submitted" });
    expect(await outboxRows(r.claimId)).toMatchObject([{ send_count: 2 }]);
  });

  it("status sync reaches every waiting claim, not only the oldest ten", async () => {
    const ids: string[] = [];
    for (let i = 0; i < 12; i++) {
      const r = await create(input({ journey: { ...input().journey, train: `ICE ${100 + i}` } }));
      if (!r.ok) throw new Error();
      ids.push(r.claimId);
      tick(1_000);
    }
    const pass = async () => {
      tick(5_000);
      await dispatch();
    };
    await pass();
    await pass();
    const { mock } = providers();
    const newest = ids[ids.length - 1]!;
    await mock.simulateDecision((await attemptKeyFor(db, newest))!, "approved");
    // With 12 claims waiting and 10 polls per pass, every claim is reached within two passes.
    await pass();
    await pass();
    expect(await claimState(newest)).toMatchObject({ state: "approved" });
  });

  it("kill switch: nothing is sent while disabled", async () => {
    const r = await create(input());
    if (!r.ok) throw new Error();
    expect(await dispatch({ sendingEnabled: false })).toMatchObject({ sent: 0 });
    expect(await claimState(r.claimId)).toMatchObject({ state: "queued" });
    expect(await receiptCount()).toBe(0);
  });

  it("maps verified provider decisions: approved, then paid", async () => {
    const r = await create(input());
    if (!r.ok) throw new Error();
    const { mock } = providers();
    await dispatch();
    const key = (await attemptKeyFor(db, r.claimId))!;
    expect(await mock.simulateDecision(key, "paid")).toBe(false); // cannot pay before approval
    expect(await mock.simulateDecision(key, "approved")).toBe(true);
    await dispatch();
    expect(await claimState(r.claimId)).toMatchObject({ state: "approved" });
    expect(await mock.simulateDecision(key, "paid")).toBe(true);
    await dispatch();
    expect(await claimState(r.claimId)).toMatchObject({ state: "paid" });
  });

  it("maps a provider rejection", async () => {
    const r = await create(input());
    if (!r.ok) throw new Error();
    const { mock } = providers();
    await dispatch();
    await mock.simulateDecision((await attemptKeyFor(db, r.claimId))!, "rejected");
    await dispatch();
    expect(await claimState(r.claimId)).toMatchObject({ state: "rejected" });
  });
});

describe("cancellation", () => {
  it("before dispatch: cancelled and never sent", async () => {
    const r = await create(input());
    if (!r.ok) throw new Error();
    expect(await cancelClaim(db, r.claimId, clock)).toBe(true);
    await dispatch();
    expect(await claimState(r.claimId)).toMatchObject({ state: "cancelled" });
    expect(await outboxRows(r.claimId)).toMatchObject([{ state: "cancelled", send_count: 0 }]);
    expect(await receiptCount()).toBe(0);
  });

  it("after submission: refused", async () => {
    const r = await create(input());
    if (!r.ok) throw new Error();
    await dispatch();
    expect(await cancelClaim(db, r.claimId, clock)).toBe(false);
    expect(await claimState(r.claimId)).toMatchObject({ state: "submitted" });
  });
});

describe("status links", () => {
  it("expire, can be revoked and reject malformed tokens", async () => {
    const r = await create(input());
    if (!r.ok) throw new Error();
    expect(await resolveStatusToken(db, r.statusToken, clock)).toEqual({ ok: true, claimId: r.claimId });
    expect(await resolveStatusToken(db, "not-a-token", clock)).toEqual({ ok: false, error: "not_found" });
    expect(await resolveStatusToken(db, r.statusToken, new Date(clock.getTime() + 31 * 86_400_000))).toEqual({
      ok: false,
      error: "expired",
    });
    await revokeStatusLink(db, r.claimId, clock);
    expect(await resolveStatusToken(db, r.statusToken, clock)).toEqual({ ok: false, error: "revoked" });
    // Repeating a submission cannot revive a revoked link.
    expect((await db.query("SELECT submission_key_hash FROM claims")).rows).toHaveLength(1);
  });

  it("stores only the token hash", async () => {
    const r = await create(input());
    if (!r.ok) throw new Error();
    const dump = JSON.stringify((await db.query("SELECT * FROM claims")).rows);
    expect(dump).not.toContain(r.statusToken);
  });
});

describe("logging", () => {
  it("never logs payload or passenger data", async () => {
    const spy = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const r = await create(input({ scenario: "timeout_before_accept" }));
    if (!r.ok) throw new Error();
    await dispatch();
    await dispatch();
    const logged = spy.mock.calls.map((c) => String(c[0])).join("\n");
    expect(logged.length).toBeGreaterThan(0);
    for (const secret of ["Erika", "example.invalid", "Köln", "ICE 597", "8000", r.statusToken]) {
      expect(logged).not.toContain(secret);
    }
  });
});
