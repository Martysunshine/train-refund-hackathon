/**
 * English strings for the journey line: the train that shows where the passenger is
 * in the calculator. Re-exported from ./en.ts.
 */
export const journey = {
  calculatorLabel: "Progress of your check",
  stepOf: (step: number, total: number) => `Step ${step} of ${total}`,
  calculator: {
    case: "Ticket & journey",
    journey: "Fare & delay",
    context: "Details",
    result: "Result",
    file: "File claim",
    officialRoute: "Official route",
  },
  /** Read by screen readers after each station name. */
  state: {
    done: "done",
    current: "current step",
    upcoming: "still to come",
    skipped: "not needed",
  },
  notes: {
    ongoing: "Continue after you arrive at your destination station",
    stale: "Details changed: calculate again",
  },
};
