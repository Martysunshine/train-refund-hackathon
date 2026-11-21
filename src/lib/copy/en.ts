/**
 * All user-facing English strings. Must match ./de.ts key for key (checked in ./index.ts).
 * Terminology: "compensation" (Entschädigung) for completed journeys; "refund"
 * (Erstattung) for unused travel or reimbursable costs.
 */
import type {
  FieldErrorCode,
  FieldName,
  NeedsInformationReason,
  NoCompensationReason,
  OfficialReviewReason,
  OutsidePilotReason,
  FareBasis,
  TicketType,
} from "@/lib/rules/types";
import type { BookingChannel } from "@/lib/routes/select-route";

const euro = new Intl.NumberFormat("en-IE", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Integer cents → English money string, e.g. 2000 → "€20.00". */
function formatCentsEn(cents: number): string {
  return euro.format(cents / 100);
}

/** Screen-reader friendly spoken form, e.g. 2000 → "20 euros", 2050 → "20 euros 50 cents". */
function spokenCentsEn(cents: number): string {
  const euros = Math.floor(cents / 100);
  const rest = cents % 100;
  const euroPart = `${euros} ${euros === 1 ? "euro" : "euros"}`;
  return rest === 0 ? euroPart : `${euroPart} ${rest} ${rest === 1 ? "cent" : "cents"}`;
}

function formatMinutesEn(minutes: number): string {
  return minutes === 1 ? "1 minute" : `${minutes} minutes`;
}

/** Indefinite article for a number as it is spoken: "an 8…", "an 11", "an 18", "an 11,000"; otherwise "a". */
function articleFor(n: number): "a" | "an" {
  const s = String(Math.abs(Math.trunc(n)));
  if (s.startsWith("8")) return "an";
  if ((s.startsWith("11") || s.startsWith("18")) && (s.length - 2) % 3 === 0) return "an";
  return "a";
}

export const newTab = "(opens in a new tab)";

export const hero = {
  eyebrow: "Independent calculator for DB long-distance trains",
  headline: "Train delayed? Check the compensation you could get.",
  lede: "Enter your fare and the delay at your destination station. You will see straight away how much compensation you are likely to get, and you can go directly to the official claim with DB.",
  cta: "Check now",
  trust: ["Free", "No sign-up", "Your details stay in your browser"],
  example: {
    tag: "Example",
    label: "Possible compensation",
    amount: "€40.00",
    chip: "120 min delay · 50%",
    from: "Berlin Hbf",
    to: "Hamburg Hbf",
    foot: "€80.00 fare. Example calculation.",
    ariaLabel:
      "Example: with an 80 euro fare and a 120-minute delay, the possible compensation is 40 euros.",
    note: "Example only. DB checks every claim itself.",
  },
};

export const nav = {
  homeLabel: "Home",
  how: "How it works",
  faq: "Questions",
  check: "Check",
  skip: "Skip to the calculator",
};

export const form = {
  title: "Your journey",
  intro: "All fields are required unless marked otherwise.",
  submit: "Calculate compensation",
  recalc: "Calculate again",
  reset: "Start a new check",
  sections: {
    case: "Ticket and journey",
    journey: "Fare and delay",
    context: "About your claim",
  },
  ticketType: {
    label: "Which ticket did you have?",
    hint: "Bought from DB means: bahn.de, the DB Navigator app, a DB Reisezentrum (travel centre) or a DB ticket machine.",
    placeholder: "Please choose",
    options: {
      db_single: "Single long-distance journey (ICE, IC/EC), bought from DB",
      return: "Return journey on one long-distance ticket, bought from DB",
      deutschlandticket: "Deutschlandticket",
      season_pass: "Season ticket, BahnCard 100 or other flat-rate ticket",
      group: "Group ticket, or several travellers on one booking",
      international: "International journey (starting or ending outside Germany)",
      regional_only: "Regional trains only (RE, RB, S-Bahn)",
      other_carrier: "Another rail company, or bought from another seller",
      unsure: "I don't know",
    } satisfies Record<TicketType, string>,
  },
  outcome: {
    label: "How did your journey go?",
    placeholder: "Please choose",
    options: {
      arrived_none: "I arrived, but the train was late",
      arrived_missed_connection: "I arrived, but I missed a connection",
      arrived_cancelled_rerouted: "A train was cancelled and I arrived on a different connection",
      ongoing: "I'm still travelling or don't know my arrival time yet",
      not_started: "I didn't start the journey",
      abandoned: "I gave up the journey part-way",
    },
  },
  fare: {
    label: "Fare paid in euros",
    hint: "The amount on your ticket, e.g. 80.00. Do not include a seat reservation booked separately.",
  },
  journeyDate: {
    label: "Travel date",
    hint: "The planned date of your journey.",
  },
  delay: {
    label: "Delay at your destination station, in minutes",
    hint: "Actual arrival minus scheduled arrival at the destination station on your ticket. If you arrived on time or early: 0.",
    suffix: "min",
  },
  triState: { yes: "Yes", no: "No", unsure: "Not sure" },
  ticketValid: {
    label: "Did you have a valid ticket for this journey?",
  },
  alreadyFiled: {
    label: "Have you already made a claim for this journey?",
  },
  disclosedBeforePurchase: {
    label: "Did you already know about the delay when you bought the ticket?",
    hint: "For example, from a notice when you booked.",
  },
  fareReimbursement: {
    label: "Has your fare already been refunded?",
    options: { none: "No", partial: "Partly", full: "In full", unsure: "Not sure" },
  },
  sameTicket: {
    label: "Were all trains of your connection on the same ticket?",
    hint: "If you bought separate tickets, each ticket counts on its own.",
  },
  extraordinary: {
    label: "Did DB give extraordinary circumstances as the reason? (optional)",
    hint: "For example severe weather, people on the track or a police operation. Strikes by DB's own staff do not count.",
    options: { yes: "Yes", no: "No", unsure: "I don't know" },
  },
  contextIntro: "For delays of 60 minutes or more, we need two more quick details.",
  errorSummaryTitle: "Please check your details",
};

export const fieldLabels: Record<FieldName, string> = {
  ticketType: "Ticket",
  outcome: "How your journey went",
  fare: "Fare",
  journeyDate: "Travel date",
  arrivalDelayMinutes: "Delay at destination station",
  ticketValid: "Valid ticket",
  alreadyFiled: "Claim already made",
  disclosedBeforePurchase: "Delay known when buying",
  fareReimbursement: "Fare already refunded",
  sameTicket: "All trains on the same ticket",
};

const requiredMessages: Record<FieldName, string> = {
  ticketType: "Choose which ticket you had.",
  outcome: "Choose how your journey went.",
  fare: "Enter the fare you paid, e.g. 80.00.",
  journeyDate: "Enter the travel date.",
  arrivalDelayMinutes: "Enter the delay at your destination station in minutes. If you arrived on time: 0.",
  ticketValid: "Tell us whether you had a valid ticket.",
  alreadyFiled: "Tell us whether you have already made a claim.",
  disclosedBeforePurchase: "Tell us whether you knew about the delay when you bought the ticket.",
  fareReimbursement: "Tell us whether your fare has already been refunded.",
  sameTicket: "Tell us whether all trains were on the same ticket.",
};

const codeMessages: Partial<Record<FieldErrorCode, string>> = {
  fare_format: "Enter the fare as a number, e.g. 80.00 or 80,00.",
  fare_negative: "The fare cannot be negative.",
  fare_too_many_decimals: "Enter the fare with no more than two decimal places, e.g. 29.90.",
  fare_currency: "Enter the fare in euros, e.g. 80.00.",
  fare_too_high: "Please check the fare. It is over €10,000.",
  date_format: "Enter a valid travel date.",
  date_invalid: "Enter a valid travel date.",
  date_future:
    "The travel date is in the future. Check your compensation after you arrive at your destination station.",
  delay_format: "Enter the delay as a whole number of minutes, e.g. 87.",
  delay_negative: "The delay cannot be negative. If you arrived early: 0.",
  delay_not_whole: "Enter the delay in whole minutes, e.g. 87.",
  delay_too_high: "Please check the delay. It is longer than one week.",
};

export function fieldErrorMessage(field: FieldName, code: FieldErrorCode): string {
  if (code === "required") return requiredMessages[field];
  return codeMessages[code] ?? requiredMessages[field];
}

export const result = {
  regionLabel: "Result",
  estimateLabel: "Estimated compensation",
  scope:
    "Applies to one person with a DB long-distance ticket (ICE, IC/EC) bought from DB. An estimate, not legal advice.",
  rulesVersion: (v: string) => `Rules as of: ${v}`,
  explanation: (fareCents: number, rate: number, delay: number, basis: FareBasis = "full") =>
    basis === "half_return"
      ? `Return ticket: half of ${formatCentsEn(fareCents)} × ${rate}% for ${articleFor(delay)} ${delay}-minute delay at the destination station.`
      : `${formatCentsEn(fareCents)} fare × ${rate}% for ${articleFor(delay)} ${delay}-minute delay at the destination station.`,
  whoFiles: "You submit the claim to DB. DB checks your entitlement.",
  whoPays: "DB pays any compensation directly to you, usually by bank transfer.",
  delaySource: {
    passenger: "Based on the details you entered. DB checks the actual delay.",
    archive:
      "The delay comes from a recorded arrival in the bahnhoftafel.de archive. DB still checks it itself.",
  },
  timing: "Make your claim as soon as you can. DB states a deadline of 12 months.",
  timingLink: "Deadlines at DB",
  primaryAction: "Claim with DB",
  otherRightsLink: "Other passenger rights at DB",
  editHint: "You can change your details above at any time and calculate again.",
  stale: "Your details have changed. Calculate the result again.",
  channel: {
    legend: "How did you buy the ticket?",
    options: {
      account: "With my DB account (bahn.de or DB Navigator)",
      guest: "Online as a guest, without a DB account",
      unknown: "I don't know, or I bought it another way",
    } satisfies Record<BookingChannel, string>,
    instructions: {
      account:
        "Log in to DB, open the journey under “Meine Reisen” (My journeys) and choose “Entschädigung beantragen” (claim compensation).",
      guest:
        "Have your order number (Auftragsnummer) and the traveller's surname ready. Enter both in DB's order search and choose “Entschädigung beantragen” (claim compensation).",
      unknown:
        "DB's overview shows every way to claim: online, with a form or by post. Have your ticket and order number ready.",
    } satisfies Record<BookingChannel, string>,
  },
  selfReport: {
    question: "Did you submit the claim to DB?",
    button: "Yes, I submitted the claim",
    thanks: "Thank you! DB will contact you directly with its decision.",
    note: "Voluntary and anonymous. Clicking the DB link does not count as a claim.",
  },
};

export const noCompensation: Record<NoCompensationReason, { title: string; body: (d: NoCompDetails) => string }> = {
  under_60_minutes: {
    title: "No standard compensation",
    body: (d) =>
      `With a delay of ${d.delayMinutes !== undefined ? formatMinutesEn(d.delayMinutes) : "less than 60 minutes"} at the destination station, there is no delay compensation for a completed journey. It starts at 60 minutes. Other passenger rights may still apply, for example for an unused reservation or extra costs.`,
  },
  below_minimum: {
    title: "Amount below the minimum",
    body: (d) =>
      `The calculation gives ${formatCentsEn(d.calculatedCents ?? 0)} (${d.fareBasis === "half_return" ? "half of " : ""}${formatCentsEn(d.fareCents ?? 0)} × ${d.ratePercent ?? 25}%). DB only pays delay compensation of €4.00 or more per ticket.`,
  },
  disclosed_before_purchase: {
    title: "No standard compensation",
    body: () =>
      "If you were told about the delay before you bought the ticket, EU law gives no right to delay compensation. Other passenger rights may still apply.",
  },
  fare_fully_reimbursed: {
    title: "Fare already refunded",
    body: () =>
      "If your fare has already been refunded in full, there is no extra delay compensation on top. If you have questions, DB can help.",
  },
};

export interface NoCompDetails {
  delayMinutes?: number;
  fareCents?: number;
  ratePercent?: number;
  fareBasis?: FareBasis;
  calculatedCents?: number;
}

export const officialReview: { title: string; action: string; body: Record<OfficialReviewReason, string> } = {
  title: "Please let DB check this directly",
  action: "Go to DB passenger rights",
  body: {
    ticket_invalid:
      "Without a valid ticket we cannot estimate any compensation. DB checks these cases individually.",
    ticket_validity_unsure:
      "It is unclear whether your ticket was valid. Check your ticket or let DB check the case.",
    prior_filing_unsure:
      "First check whether you have already made a claim, for example in your DB account or your emails. Claim each entitlement only once.",
    disclosure_unsure:
      "Whether you knew about the delay when you bought the ticket decides the claim. DB checks this as part of your claim.",
    reimbursement_partial_or_unsure:
      "If the fare has already been partly refunded, or you are not sure, DB works out the remaining amount itself.",
    connection_coverage_unclear:
      "For a missed connection, what matters is whether all trains were on the same ticket. Check your ticket or let DB check the case.",
    extraordinary_circumstances:
      "In certain extraordinary circumstances DB can refuse compensation. DB has to prove that this applies in your case.",
    rounding_threshold:
      "The calculated amount is just under €4.00, DB's minimum. DB decides whether it is rounded up to €4.00 and paid out.",
    journey_older_than_12_months:
      "Your journey was more than 12 months ago. DB states a deadline of 12 months for claims. DB checks whether your claim can still be accepted.",
  },
};

export const outsidePilot: {
  title: string;
  scope: string;
  body: Record<OutsidePilotReason, string>;
  action: Record<OutsidePilotReason, string>;
} = {
  title: "There is a different official route for this",
  scope:
    "This calculator works out completed single and return journeys on DB long-distance trains that were bought from DB.",
  body: {
    deutschlandticket:
      "For the Deutschlandticket, DB pays a flat €1.50 for each delay of 60 minutes or more on regional trains. It only pays out from €4.00, and at most 25% of the ticket price in total. Collect your delays and claim them together with DB.",
    season_pass:
      "For season tickets, DB pays a fixed amount for each delay of 60 minutes or more: regional €1.50 (1st class €2.25), long-distance €5.00 (€7.50), BahnCard 100 €10.00 (€15.00). It pays out from €4.00, and at most 25% of the season ticket's value in total. For season tickets other than the BahnCard 100 you can claim several delays together.",
    group: "For group tickets or several travellers, DB calculates compensation per ticket and per person.",
    international: "For international journeys, other companies and rules may apply.",
    regional_only: "For regional trains, other companies and rules may apply.",
    other_carrier:
      "The company that ran the journey is responsible. Check your ticket to see who the carrier is. Many companies take part in the Servicecenter Fahrgastrechte (passenger rights service centre).",
    free_ticket:
      "Free tickets do not get fare compensation. Other passenger rights may still apply.",
    separate_tickets:
      "If you bought separate tickets, each ticket counts on its own. The delay at the end of your whole trip does not automatically count.",
    not_started:
      "If you did not start the journey because of a cancellation or an expected delay of at least 60 minutes, you can ask for a refund of the fare. DB explains the conditions.",
    abandoned:
      "If you gave up the journey because of a delay or cancellation, you may be entitled to a refund, possibly including the journey back. DB explains the conditions.",
  },
  action: {
    deutschlandticket: "Passenger rights at DB",
    season_pass: "Passenger rights at DB",
    group: "Passenger rights at DB",
    international: "Passenger rights at DB",
    regional_only: "Passenger rights at DB",
    other_carrier: "See participating companies",
    free_ticket: "Passenger rights at DB",
    separate_tickets: "Passenger rights at DB",
    not_started: "Refunds at DB",
    abandoned: "Refunds at DB",
  },
};

export const needsInformation: Record<
  Exclude<NeedsInformationReason, "invalid_or_missing">,
  { title: string; body: string; action: string }
> = {
  journey_ongoing: {
    title: "Have a good trip! Calculate your compensation after you arrive.",
    body: "Compensation depends on your actual arrival at the destination station. DB has the latest travel information and your rights while travelling. Come back once you have arrived.",
    action: "Current travel information at DB",
  },
  ticket_unclear: {
    title: "Check your ticket first",
    body: "Your ticket shows the train type, the route and the company running the journey. Then choose the matching ticket type. If you are not sure, DB's overview can help.",
    action: "Passenger rights at DB",
  },
};

export const followUp = {
  title: "You have already made a claim",
  body: "Do not make a second claim for the same journey. You can see the status in your DB account or in DB's reply. If you disagree with the decision, DB explains how to go to arbitration (Schlichtung).",
  action: "Questions and arbitration at DB",
};

export const euForm = {
  summary: "Alternative: send the EU form yourself by email",
  intro:
    "You can also claim with the official EU form. You fill it in yourself and email it to DB.",
  once: "Claim each entitlement only once: either online with DB or with the form.",
  steps: {
    download: {
      title: "Download and fill in the form",
      body: "Fill in the whole form, including your bank details, the date and your name.",
      action: "Download form",
      original: "Form on the European Commission website",
    },
    attach: {
      title: "Get your ticket and receipts ready",
      body: (formats: string) => `DB only accepts these file formats: ${formats}.`,
    },
    email: {
      title: "Open email draft",
      body: "The recipient and subject are filled in. Attach the completed form and your ticket yourself.",
      action: "Open email draft",
    },
    send: {
      title: "Send the email yourself",
      body: "Your claim is only made once you send the email. Downloading the form or opening a draft does not count as a claim.",
    },
  },
  noMailClient: "No email app? Copy the recipient and subject:",
  recipientLabel: "Recipient",
  subjectLabel: "Subject",
  copy: "Copy",
  copied: "Copied",
  copyFailed: "Copying is not possible. Please select the text.",
  instructionsLink: "DB's guide to the EU form",
  prefill: {
    title: "Prefill the form with your journey details (optional)",
    intro:
      "We enter your journey details into the official form directly in your browser. Nothing is sent to us. You add your personal details, bank details and confirmation yourself.",
    origin: "Departure station",
    destination: "Destination station on your ticket",
    train: "Train (e.g. ICE 597)",
    scheduledDeparture: "Scheduled departure (HH:MM)",
    scheduledArrival: "Scheduled arrival (HH:MM)",
    actualArrival: "Actual arrival (HH:MM)",
    bookingNumber: "Order number (optional)",
    optional: "optional",
    timeError: "Enter the time as HH:MM, e.g. 14:05.",
    action: "Download prefilled form",
    working: "Creating form …",
    done: "The prefilled form has been downloaded. Check every field and add your details.",
    failed:
      "Prefilling did not work. Download the original form and fill it in by hand.",
  },
};

export const how = {
  title: "How it works",
  steps: [
    {
      title: "Enter your journey",
      body: "Ticket, fare and delay at your destination station. No account and no upload.",
    },
    {
      title: "See your estimate",
      body: "From 60 minutes' delay you get 25% of the fare, from 120 minutes 50%. DB pays amounts from €4.",
    },
    {
      title: "Claim with DB",
      body: "Claim from DB yourself for free, or let us do it: we file the claim and transfer the money to you. Commission only if it succeeds.",
    },
  ],
};

export const faq: {
  title: string;
  lookupNote: string;
  items: { q: string; a: string; privacy?: boolean }[];
} = {
  title: "Frequently asked questions",
  lookupNote:
    "Exception: if you use the optional delay lookup, the train number and travel date are sent to our server and to bahnhoftafel.de, but not stored.",
  items: [
    {
      q: "Who pays the compensation?",
      a: "DB decides and pays. If you claim yourself, DB pays you directly at no cost. If you ask us to, we file the claim as your representative, DB pays us and we transfer the amount to you minus our success fee (see Terms). We are independent and not a Deutsche Bahn service.",
    },
    {
      q: "How is the compensation calculated?",
      a: "For a completed journey, what counts is the delay at the destination station on your ticket. From 60 minutes it is 25%, from 120 minutes 50% of the fare you paid. DB does not pay out amounts under €4. Exceptions are possible, for example if you already knew about the delay when you bought the ticket.",
    },
    {
      q: "Does a late departure count?",
      a: "No. Only the arrival at the destination station on your ticket counts. If a train leaves late but makes up the time, there is no claim.",
    },
    {
      q: "Which tickets are supported?",
      a: "In the pilot: single long-distance journeys (ICE, IC/EC) bought from DB, for one person. For other tickets we show you the right official route.",
    },
    {
      q: "What happens to my details?",
      a: "The calculation runs entirely in your browser. Your details are not sent to us, not stored and not analysed. They are gone when you reload the page.",
      privacy: true,
    },
    {
      q: "When do I have to make my claim?",
      a: "Make your claim as soon as you can. DB states a deadline of 12 months after the journey.",
    },
  ],
};

export const footer = {
  independence: (product: string, operator: string) =>
    `${product} is an independent service by ${operator} and is not affiliated with Deutsche Bahn AG.`,
  disclaimer:
    "All information is provided without guarantee and is not legal advice. DB checks every claim and makes its own decision.",
  impressum: "Legal notice",
  privacy: "Privacy",
  contact: "Contact",
  lookupAttribution: "Delay archive: bahnhoftafel.de",
  lookupSources: "Data sources and licences",
};

export const lookup = {
  title: "Look up the delay (optional)",
  intro:
    "Long-distance trains (ICE, IC, EC) with a recorded arrival. For this, the train number and date are sent to our server and to bahnhoftafel.de.",
  train: "Train number",
  trainHint: "e.g. ICE 597",
  button: "Look up",
  loading: "Searching the archive …",
  stop: "Your destination station on this train",
  stopPlaceholder: "Please choose",
  stopNoRecord: "no recorded arrival",
  stopCancelled: "stop cancelled",
  stopDelay: (m: number) => `${m} min late`,
  found:
    "Train found. Choose your destination station. Only recorded arrivals can be used. If you changed trains, enter the delay at the end of your journey yourself.",
  applied: (m: number) => `${formatMinutesEn(m)} applied. You can change the value.`,
  needDate: "First enter the travel date and a train number such as “ICE 597”.",
  errors: {
    invalid: "Enter a train number such as “ICE 597” and a travel date in the past.",
    not_found: "There is no record for this train on this date. Enter the delay yourself.",
    rate_limited: "Too many requests. Try again later or enter the delay yourself.",
    unavailable: "The archive cannot be reached right now. Enter the delay yourself.",
    disabled: "The archive search is not available. Enter the delay yourself.",
  },
  sourceNote: "Source: bahnhoftafel.de (own recordings), delay reports from DB InfraGO.",
};

export { journey } from "./en-journey";

/** Locale-specific formatting. Money and dates are formatted at render time. */
export const fmt = {
  money: (cents: number) => formatCentsEn(cents),
  /** Spoken form for screen-reader announcements. */
  spokenMoney: (cents: number) => spokenCentsEn(cents),
  minutes: (m: number) => formatMinutesEn(m),
  date: (isoDate: string) => {
    const [y, mo, d] = isoDate.split("-");
    return y && mo && d ? `${d}/${mo}/${y}` : isoDate;
  },
};

/** Page metadata and site chrome. */
export const meta = {
  htmlLang: "en",
  ogLocale: "en_GB",
  tagline: "Check compensation for train delays",
  description:
    "Independent calculator for delay compensation on DB long-distance trains. Free, no sign-up, your details stay in your browser.",
  titles: {
    impressum: "Legal notice",
    privacy: "Privacy",
    contact: "Contact",
  },
};

export const chrome = {
  mainNav: "Main navigation",
  legalNav: "Legal",
  language: {
    label: "Language",
    switchTo: "Auf Deutsch wechseln",
    current: "English",
    options: { de: "DE", en: "EN" },
    names: { de: "Deutsch", en: "English" },
  },
  notFound: {
    title: "Page not found",
    body: "This page does not exist (any more).",
    back: "Go to the compensation calculator",
  },
  announceResult: "Result",
  announceHint: "Note",
  missedConnectionStation: "Station of the missed connection",
  euFormLanguageNote:
    "The official form is in German. DB also accepts it in English and then replies in English; the prefilled version is the German form.",
};
