/**
 * English strings for the journey line: the train that shows where the passenger is
 * in the calculator or in a submission. Re-exported from ./en.ts.
 */
export const journey = {
  calculatorLabel: "Progress of your check",
  pipelineLabel: "Status of your claim",
  stepOf: (step: number, total: number) => `Step ${step} of ${total}`,
  calculator: {
    case: "Ticket & journey",
    journey: "Fare & delay",
    context: "Details",
    result: "Result",
    file: "File claim",
    officialRoute: "Official route",
  },
  pipeline: {
    authorised: "Authorised",
    transmitting: "Sending",
    submitted: "Submitted",
    decided: "Decided",
    paymentReceived: "Payment received",
    paidOut: "Paid out",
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
    submitting: "Claim is being sent",
    queued: "Waiting to be sent",
    sending: "Being sent to the recipient",
    reconciling: "We are checking whether the claim arrived",
    failed: "Sending failed",
    rejected: "Claim rejected",
    cancelled: "Claim withdrawn",
    reviewing: "We are reviewing your claim",
    payingOut: "We are transferring your share",
  },
};
