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
  stepsView,
  trainProgress,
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

  it("never moves on focus alone: same facts, same view", () => {
    const a = deriveJourney(input({ facts: COMPLETE, visible: CONTEXT }));
    const b = deriveJourney(input({ facts: { ...COMPLETE }, visible: { ...CONTEXT } }));
    expect(b).toEqual(a);
  });
});

describe("deriveJourney: the train advances with every answer", () => {
  const date = "2026-11-10";
  // The calculator flow, answer by answer, with the sections the form shows at each point.
  const flow: [string, ClaimFacts, SectionVisibility][] = [
    ["nothing", {}, HIDDEN],
    ["ticket", { ticketType: "db_single" }, HIDDEN],
    ["outcome", { ticketType: "db_single", outcome: "arrived" }, JOURNEY],
    ["fare", { ticketType: "db_single", outcome: "arrived", fare: "80,00" }, JOURNEY],
    ["date", { ticketType: "db_single", outcome: "arrived", fare: "80,00", journeyDate: date }, JOURNEY],
    ["delay", { ...COMPLETE, ticketValid: undefined, alreadyFiled: undefined, disclosedBeforePurchase: undefined, fareReimbursement: undefined }, CONTEXT],
    ["valid", { ...COMPLETE, alreadyFiled: undefined, disclosedBeforePurchase: undefined, fareReimbursement: undefined }, CONTEXT],
    ["filed", { ...COMPLETE, disclosedBeforePurchase: undefined, fareReimbursement: undefined }, CONTEXT],
    ["disclosed", { ...COMPLETE, fareReimbursement: undefined }, CONTEXT],
    ["reimbursed", COMPLETE, CONTEXT],
  ];
  const progress = flow.map(([, facts, visible]) => trainProgress(deriveJourney(input({ facts, visible }))));

  it("moves forward on each of the nine answers", () => {
    for (let i = 1; i < progress.length; i++) {
      expect(progress[i]!, `after ${flow[i]![0]}`).toBeGreaterThan(progress[i - 1]!);
    }
  });

  it("uses answered / (questions + 1) within a section", () => {
    expect(progress[1]).toBeCloseTo(1 / 3); // 1 of 2 case questions
    expect(progress[2]).toBe(1); // case complete: arrives at "Preis & Verspätung"
    expect(progress[3]).toBeCloseTo(1 + 1 / 4); // 1 of 3 fare/date/delay
    expect(progress[4]).toBeCloseTo(1 + 2 / 4);
    expect(progress[5]).toBe(2); // arrives at "Angaben"
    expect(progress[9]).toBeCloseTo(2 + 4 / 5); // all 4 claim questions: just short of "Ergebnis"
  });

  it("never reaches Ergebnis before a result is shown", () => {
    expect(Math.max(...progress)).toBeLessThan(3);
    const shown = deriveJourney(input({ facts: COMPLETE, visible: CONTEXT, result: run(COMPLETE) }));
    expect(trainProgress(shown)).toBe(3);
  });

  it("ignores the optional extraordinary-circumstances question", () => {
    const a = deriveJourney(input({ facts: COMPLETE, visible: CONTEXT }));
    const b = deriveJourney(input({ facts: { ...COMPLETE, extraordinaryCircumstances: "no" }, visible: CONTEXT }));
    expect(trainProgress(b)).toBe(trainProgress(a));
  });

  it("answers in a later section do not move the train past an unfinished one", () => {
    const facts: ClaimFacts = { ...COMPLETE, fare: "" };
    const v = deriveJourney(input({ facts, visible: CONTEXT }));
    expect(v.position).toBe(1);
    expect(trainProgress(v)).toBeCloseTo(1 + 2 / 4);
  });

  it("removing an answer moves the train back", () => {
    const before = trainProgress(deriveJourney(input({ facts: flow[4]![1], visible: JOURNEY })));
    const after = trainProgress(deriveJourney(input({ facts: { ...flow[4]![1], fare: "" }, visible: JOURNEY })));
    expect(after).toBeLessThan(before);
  });
});

describe("stepsView (multi-step intake)", () => {
  const steps = (answers: boolean[][]) =>
    ["ticket", "journey", "personal", "review"].map((id, i) => ({ id, label: id, answers: answers[i] ?? [] }));
  const goal = { id: "authorised", label: "Beauftragt" };

  it("marks earlier steps done and advances within the current step", () => {
    const v = stepsView({ label: "Antrag", steps: steps([[true], [true, false, false], [], []]), current: 1, goal });
    expect(states(v)).toEqual(["done", "current", "upcoming", "upcoming", "upcoming"]);
    expect(trainProgress(v)).toBeCloseTo(1 + 1 / 4);
    expect(labels(v)[4]).toBe("Beauftragt");
  });

  it("reaches the next station only on moving to the next step", () => {
    const filled = stepsView({ label: "Antrag", steps: steps([[true, true]]), current: 0, goal });
    expect(trainProgress(filled)).toBeLessThan(1);
    const next = stepsView({ label: "Antrag", steps: steps([[true, true]]), current: 1, goal });
    expect(trainProgress(next)).toBe(1);
  });

  it("creeps toward the goal while the final submit runs", () => {
    const v = stepsView({ label: "Antrag", steps: steps([[], [], [], [true]]), current: 3, goal, submitting: true, note: "Wird übermittelt" });
    expect(v.status).toBe("transit");
    expect(v.note).toBe("Wird übermittelt");
    expect(trainProgress(v)).toBeCloseTo(3 + 1 / 2);
  });

  it("without a goal the train stays on the last step, also while submitting", () => {
    const v = stepsView({ label: "Antrag", steps: steps([[], [], [], [true]]), current: 3, submitting: true });
    expect(v.stations).toHaveLength(4);
    expect(trainProgress(v)).toBe(3);
    expect(v.status).toBe("active");
  });

  it("clamps an out-of-range step index", () => {
    expect(stepsView({ label: "Antrag", steps: steps([]), current: 9, goal }).position).toBe(3);
    expect(stepsView({ label: "Antrag", steps: steps([]), current: -2, goal }).position).toBe(0);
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
    expect(labels(v)[4]).toBe("Antrag stellen");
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
    "received",
    "reviewed",
    "queued",
    "sending",
    "submitted",
    "approved",
    "paid",
    "paid_out",
    "needs_review",
    "needs_reconciliation",
    "failed",
    "rejected",
    "cancelled",
  ];

  it.each(all)("%s has six stations and a train position in range", (state) => {
    const v = pipelineView(state);
    expect(v.stations).toHaveLength(6);
    expect(v.position).toBeGreaterThanOrEqual(0);
    expect(v.position).toBeLessThan(6);
    expect(v.stations[v.position]?.state).toBe(state === "paid_out" ? "done" : "current");
  });

  it("maps the agent flow in order and never moves backwards", () => {
    const flow: PipelineState[] = ["received", "queued", "sending", "submitted", "approved", "paid", "paid_out"];
    const positions = flow.map((s) => pipelineView(s).position);
    expect(positions).toEqual([0, 1, 1, 2, 3, 4, 5]);
  });

  it("the first station matches the intake goal so both lines read as one journey", () => {
    expect(pipelineView("received").stations[0]).toMatchObject({ id: "authorised", label: "Beauftragt" });
  });

  it("needs_review waits where the claim was, with a note", () => {
    expect(pipelineView("needs_review").position).toBe(0);
    const v = pipelineView("needs_review", undefined, { reviewFrom: "approved" });
    expect(v.position).toBe(3);
    expect(v.status).toBe("waiting");
    expect(v.note).toBe("Wir prüfen deinen Antrag");
  });

  it("paid by DB: waiting for the payout; paid out: complete", () => {
    const paid = pipelineView("paid");
    expect(paid.status).toBe("waiting");
    expect(paid.note).toBe("Wir überweisen deinen Anteil");
    expect(paid.stations[5]?.state).toBe("upcoming");
    const out = pipelineView("paid_out");
    expect(out.status).toBe("complete");
    expect(states(out)).toEqual(["done", "done", "done", "done", "done", "done"]);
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
    expect(states(pipelineView("cancelled")).slice(2)).toEqual(["skipped", "skipped", "skipped", "skipped"]);
  });

  it("review screen: at the first station, moving only while submitting", () => {
    const idle = reviewView(false);
    expect(idle.position).toBe(0);
    expect(idle.status).toBe("active");
    expect(idle.note).toBeUndefined();
    const sending = reviewView(true);
    expect(sending.status).toBe("transit");
    expect(sending.note).toBe("Antrag wird übermittelt");
    expect(states(sending)).toEqual(["current", "upcoming", "upcoming", "upcoming", "upcoming", "upcoming"]);
  });
});
