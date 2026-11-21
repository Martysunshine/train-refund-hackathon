import { describe, expect, it } from "vitest";
import { evaluate } from "@/lib/rules/evaluate";
import type { ClaimFacts, EvaluationResult } from "@/lib/rules/types";
import {
  type CalculatorProgressInput,
  deriveJourney,
  type JourneyView,
  type PipelineState,
  pipelineView,
  reviewView,
  type SectionVisibility,
} from "./derive";

const TODAY = "2026-11-21";

const HIDDEN: SectionVisibility = { journey: false, context: false, sameTicket: false };
const JOURNEY: SectionVisibility = { journey: true, context: false, sameTicket: false };
const CONTEXT: SectionVisibility = { journey: true, context: true, sameTicket: false };

const COMPLETE: ClaimFacts = {
  ticketType: "db_single",
  outcome: "arrived",
  disruption: "none",
  fare: "80,00",
  journeyDate: "2026-11-10",
  arrivalDelayMinutes: "87",
  ticketValid: "yes",
  alreadyFiled: "no",
  disclosedBeforePurchase: "no",
  fareReimbursement: "none",
};

function input(over: Partial<CalculatorProgressInput>): CalculatorProgressInput {
  return {
    facts: {},
    visible: HIDDEN,
    errors: [],
    result: null,
    stale: false,
    handoffOpened: false,
    ...over,
  };
}

const run = (facts: ClaimFacts): EvaluationResult => evaluate(facts, { today: TODAY });
const states = (v: JourneyView) => v.stations.map((s) => s.state);
const labels = (v: JourneyView) => v.stations.map((s) => s.label);

describe("deriveJourney while filling in", () => {
  it("starts at the first station with nothing answered", () => {
    const v = deriveJourney(input({}));
    expect(v.position).toBe(0);
    expect(states(v)).toEqual(["current", "upcoming", "upcoming", "upcoming", "upcoming"]);
    expect(v.status).toBe("active");
    expect(v.note).toBeUndefined();
  });

  it("stays on the first station until ticket and trip outcome are both chosen", () => {
    const v = deriveJourney(input({ facts: { ticketType: "db_single" } }));
    expect(v.position).toBe(0);
  });

  it("moves to fare and delay once the case is identified", () => {
    const v = deriveJourney(input({ facts: { ticketType: "db_single", outcome: "arrived" }, visible: JOURNEY }));
    expect(v.position).toBe(1);
    expect(states(v)).toEqual(["done", "current", "upcoming", "upcoming", "upcoming"]);
  });

  it("treats whitespace-only text as unanswered", () => {
    const facts: ClaimFacts = { ...COMPLETE, fare: "   " };
    expect(deriveJourney(input({ facts, visible: CONTEXT })).position).toBe(1);
  });

  it("moves to the claim questions once fare, date and delay are filled", () => {
    const facts: ClaimFacts = { ticketType: "db_single", outcome: "arrived", fare: "80", journeyDate: "2026-11-10", arrivalDelayMinutes: "30" };
    expect(deriveJourney(input({ facts, visible: JOURNEY })).position).toBe(2);
  });

  it("asks the 60-minute questions only when the form shows them", () => {
    const facts: ClaimFacts = { ...COMPLETE, disclosedBeforePurchase: undefined };
    // Delay under 60: context questions hidden, so the section counts as complete.
    const under = deriveJourney(input({ facts: { ...facts, arrivalDelayMinutes: "30" }, visible: JOURNEY }));
    expect(under.position).toBe(2);
    expect(under.stations[2]?.state).toBe("current");
    // Delay 87: questions shown and one unanswered.
    const over = deriveJourney(input({ facts, visible: CONTEXT }));
    expect(over.position).toBe(2);
  });

  it("requires the same-ticket answer only for a missed connection", () => {
    const facts: ClaimFacts = { ...COMPLETE, disruption: "missed_connection" };
    const v = deriveJourney(input({ facts, visible: { journey: true, context: true, sameTicket: true } }));
    expect(v.position).toBe(2);
  });

  it("waits at the last form station when everything is answered but not calculated", () => {
    const v = deriveJourney(input({ facts: COMPLETE, visible: CONTEXT }));
    expect(v.position).toBe(2);
    expect(states(v)).toEqual(["done", "done", "current", "upcoming", "upcoming"]);
  });

  it("never moves on focus or partial typing alone: same facts, same view", () => {
    const a = deriveJourney(input({ facts: COMPLETE, visible: CONTEXT }));
    const b = deriveJourney(input({ facts: { ...COMPLETE }, visible: { ...CONTEXT } }));
    expect(b).toEqual(a);
  });
});

describe("deriveJourney after a submit with errors", () => {
  it("goes to the station of the earliest invalid field", () => {
    const v = deriveJourney(
      input({
        facts: COMPLETE,
        visible: CONTEXT,
        errors: [
          { field: "ticketValid", code: "required" },
          { field: "fare", code: "fare_format" },
        ],
      }),
    );
    expect(v.position).toBe(1);
    expect(states(v)).toEqual(["done", "current", "upcoming", "upcoming", "upcoming"]);
  });

  it("handles errors carried in a needs_information result", () => {
    const result = run({ ticketType: "db_single", outcome: "arrived", fare: "abc" });
    expect(result.kind).toBe("needs_information");
    const v = deriveJourney(input({ result, visible: JOURNEY }));
    expect(v.position).toBe(1);
  });
});

describe("deriveJourney with a result on screen", () => {
  it("eligible estimate: train at Ergebnis, filing with DB still ahead", () => {
    const result = run(COMPLETE);
    expect(result.kind).toBe("eligible_estimate");
    const v = deriveJourney(input({ facts: COMPLETE, visible: CONTEXT, result }));
    expect(v.position).toBe(3);
    expect(states(v)).toEqual(["done", "done", "done", "current", "upcoming"]);
    expect(labels(v)[4]).toBe("Antrag bei der DB");
  });

  it("eligible estimate with the DB link opened: filing is current, never done", () => {
    const v = deriveJourney(input({ facts: COMPLETE, visible: CONTEXT, result: run(COMPLETE), handoffOpened: true }));
    expect(v.position).toBe(4);
    expect(states(v)).toEqual(["done", "done", "done", "done", "current"]);
    expect(v.stations.some((s) => s.id === "file" && s.state === "done")).toBe(false);
  });

  it("stale result: train waits at Ergebnis with a recalculate note", () => {
    const v = deriveJourney(
      input({ facts: COMPLETE, visible: CONTEXT, result: run(COMPLETE), stale: true, handoffOpened: true }),
    );
    expect(v.position).toBe(3);
    expect(v.status).toBe("waiting");
    expect(v.note).toMatch(/neu berechnen/);
  });

  it.each([
    ["deutschlandticket", { ticketType: "deutschlandticket" }],
    ["return ticket", { ticketType: "return" }],
    ["trip never started", { ticketType: "db_single", outcome: "not_started" }],
    ["trip abandoned", { ticketType: "db_single", outcome: "abandoned" }],
  ] as const)("routed early (%s): skipped sections, official route ahead", (_name, facts) => {
    const result = run(facts);
    expect(result.kind).toBe("outside_pilot");
    const v = deriveJourney(input({ facts, visible: HIDDEN, result }));
    expect(v.position).toBe(3);
    expect(states(v)).toEqual(["done", "skipped", "skipped", "current", "upcoming"]);
    expect(labels(v)[4]).toBe("Offizieller Weg");
  });

  it("outside pilot after the full form (separate tickets): sections done, official route", () => {
    const facts: ClaimFacts = { ...COMPLETE, disruption: "missed_connection", sameTicket: "no" };
    const result = run(facts);
    expect(result.kind).toBe("outside_pilot");
    const v = deriveJourney(input({ facts, visible: { journey: true, context: true, sameTicket: true }, result }));
    expect(states(v)).toEqual(["done", "done", "done", "current", "upcoming"]);
  });

  it("official review: official route ahead, reachable after opening it", () => {
    const facts: ClaimFacts = { ...COMPLETE, fareReimbursement: "partial" };
    const result = run(facts);
    expect(result.kind).toBe("official_review");
    const v = deriveJourney(input({ facts, visible: CONTEXT, result, handoffOpened: true }));
    expect(v.position).toBe(4);
    expect(labels(v)[4]).toBe("Offizieller Weg");
  });

  it("under 60 minutes: no filing station", () => {
    const facts: ClaimFacts = { ...COMPLETE, arrivalDelayMinutes: "59" };
    const result = run(facts);
    expect(result.kind).toBe("no_standard_compensation");
    const v = deriveJourney(input({ facts, visible: JOURNEY, result, handoffOpened: true }));
    expect(v.position).toBe(3);
    expect(states(v)).toEqual(["done", "done", "done", "current", "skipped"]);
  });

  it("already filed: never offers another filing", () => {
    const facts: ClaimFacts = { ...COMPLETE, alreadyFiled: "yes" };
    const result = run(facts);
    expect(result.kind).toBe("follow_up");
    const v = deriveJourney(input({ facts, visible: CONTEXT, result, handoffOpened: true }));
    expect(v.position).toBe(3);
    expect(v.stations[4]?.state).toBe("skipped");
  });

  it("trip still ongoing: holds at the first station with a note", () => {
    const facts: ClaimFacts = { ticketType: "db_single", outcome: "ongoing" };
    const result = run(facts);
    expect(result).toMatchObject({ kind: "needs_information", reason: "journey_ongoing" });
    const v = deriveJourney(input({ facts, result }));
    expect(v.position).toBe(0);
    expect(v.status).toBe("waiting");
    expect(v.note).toBe("Weiter nach der Ankunft am Zielbahnhof");
    expect(states(v)).not.toContain("done");
  });

  it("ticket unclear: stays on the first station without a note", () => {
    const facts: ClaimFacts = { ticketType: "unsure" };
    const result = run(facts);
    expect(result).toMatchObject({ kind: "needs_information", reason: "ticket_unclear" });
    const v = deriveJourney(input({ facts, result }));
    expect(v.position).toBe(0);
    expect(v.status).toBe("active");
    expect(v.note).toBeUndefined();
  });
});

describe("deriveJourney invariants", () => {
  const cases: CalculatorProgressInput[] = [
    input({}),
    input({ facts: COMPLETE, visible: CONTEXT }),
    input({ facts: COMPLETE, visible: CONTEXT, result: run(COMPLETE), handoffOpened: true }),
    input({ facts: { ticketType: "deutschlandticket" }, result: run({ ticketType: "deutschlandticket" }) }),
  ];

  it.each(cases.map((c, i) => [i, c] as const))("case %i: exactly one current station at the train", (_i, c) => {
    const v = deriveJourney(c);
    expect(v.stations).toHaveLength(5);
    expect(v.stations.filter((s) => s.state === "current")).toHaveLength(1);
    expect(v.stations[v.position]?.state).toBe("current");
  });
});

describe("pipelineView", () => {
  const all: PipelineState[] = [
    "reviewed",
    "queued",
    "sending",
    "submitted",
    "approved",
    "paid",
    "needs_reconciliation",
    "failed",
    "rejected",
    "cancelled",
  ];

  it.each(all)("%s has five stations and a train position in range", (state) => {
    const v = pipelineView(state);
    expect(v.stations).toHaveLength(5);
    expect(v.position).toBeGreaterThanOrEqual(0);
    expect(v.position).toBeLessThan(5);
  });

  it("maps the happy path in order", () => {
    expect(["reviewed", "submitted", "approved", "paid"].map((s) => pipelineView(s as PipelineState).position)).toEqual([
      0, 2, 3, 4,
    ]);
  });

  it("shows submitted only after the provider acknowledged receipt", () => {
    for (const s of ["queued", "sending", "needs_reconciliation", "failed"] as const) {
      expect(pipelineView(s).stations[2]?.state).toBe("upcoming");
    }
  });

  it("moves while sending and waits while reconciling", () => {
    expect(pipelineView("sending").status).toBe("transit");
    expect(pipelineView("needs_reconciliation").status).toBe("waiting");
  });

  it("stops on failure, rejection and cancellation with a note", () => {
    for (const s of ["failed", "rejected", "cancelled"] as const) {
      const v = pipelineView(s);
      expect(v.status).toBe("stopped");
      expect(v.note).toBeTruthy();
    }
    expect(states(pipelineView("cancelled")).slice(2)).toEqual(["skipped", "skipped", "skipped"]);
  });

  it("review screen: at the first station, moving only while submitting", () => {
    const idle = reviewView(false);
    expect(idle.position).toBe(0);
    expect(idle.status).toBe("active");
    expect(idle.note).toBeUndefined();
    const sending = reviewView(true);
    expect(sending.status).toBe("transit");
    expect(sending.note).toBe("Antrag wird übermittelt");
    expect(states(sending)).toEqual(["current", "upcoming", "upcoming", "upcoming", "upcoming"]);
  });

  it("paid: every station done", () => {
    const v = pipelineView("paid");
    expect(v.status).toBe("complete");
    expect(states(v)).toEqual(["done", "done", "done", "done", "done"]);
  });
});
