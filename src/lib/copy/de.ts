/**
 * All user-facing German strings. Keep copy here so it can be translated later.
 * Terminology: "Entschädigung" for completed journeys; "Erstattung" for unused
 * travel or reimbursable costs.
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
import type { ReadIssue } from "@/lib/ticket/to-form";
import { formatCents, formatMinutes, spokenCents } from "./format";

export const newTab: string = "(öffnet in einem neuen Tab)";

export const hero = {
  /** Two lines: the question, then the promise. */
  headline: ["Zug verspätet?", "Geld zurück."],
  lede: "In einer Minute weißt du, wie viel Geld dir zusteht.",
  cta: "Jetzt prüfen",
};

export const nav = {
  homeLabel: "Startseite",
  skip: "Zum Inhalt springen",
};

export const form = {
  title: "Deine Fahrt",
  intro: "Alle Felder sind Pflichtfelder, sofern nicht anders angegeben.",
  submit: "Entschädigung berechnen",
  recalc: "Neu berechnen",
  reset: "Neue Prüfung starten",
  sections: {
    case: "Fahrkarte und Reiseverlauf",
    journey: "Fahrpreis und Verspätung",
    context: "Angaben zum Anspruch",
  },
  ticketType: {
    label: "Welche Fahrkarte hattest du?",
    hint: "Bei der DB gekauft heißt: bahn.de, DB Navigator, DB Reisezentrum oder DB-Automat.",
    placeholder: "Bitte auswählen",
    options: {
      db_single: "Einfache Fahrt im Fernverkehr (ICE, IC/EC), bei der DB gekauft",
      return: "Hin- und Rückfahrt auf einer Fahrkarte im Fernverkehr, bei der DB gekauft",
      deutschlandticket: "Deutschlandticket",
      season_pass: "Zeitkarte, BahnCard 100 oder andere Pauschalfahrkarte",
      group: "Gruppenfahrkarte oder mehrere Reisende in einer Buchung",
      international: "Internationale Fahrt (Start oder Ziel im Ausland)",
      regional_only: "Nur Nahverkehr (RE, RB, S-Bahn)",
      other_carrier: "Anderes Bahnunternehmen oder bei einem anderen Anbieter gekauft",
      unsure: "Weiß ich nicht",
    } satisfies Record<TicketType, string>,
  },
  outcome: {
    label: "Wie ist deine Reise verlaufen?",
    placeholder: "Bitte auswählen",
    options: {
      arrived_none: "Ich bin angekommen, der Zug war verspätet",
      arrived_missed_connection: "Ich bin angekommen, habe aber einen Anschluss verpasst",
      arrived_cancelled_rerouted: "Ich bin nach einem Zugausfall mit einer anderen Verbindung angekommen",
      ongoing: "Ich bin noch unterwegs oder kenne meine Ankunftszeit noch nicht",
      not_started: "Ich habe die Fahrt nicht angetreten",
      abandoned: "Ich habe die Fahrt unterwegs abgebrochen",
    },
  },
  fare: {
    label: "Gezahlter Fahrpreis in Euro",
    hint: "Betrag laut Fahrkarte, z. B. 80,00. Ohne separat gebuchte Sitzplatzreservierung.",
  },
  journeyDate: {
    label: "Reisedatum",
    hint: "Das geplante Datum deiner Fahrt.",
  },
  delay: {
    label: "Verspätung am Zielbahnhof in Minuten",
    hint: "Tatsächliche minus planmäßige Ankunft am Zielbahnhof deiner Fahrkarte. Bei pünktlicher oder früherer Ankunft: 0.",
    suffix: "Min.",
  },
  triState: { yes: "Ja", no: "Nein", unsure: "Unsicher" },
  ticketValid: {
    label: "Hattest du eine gültige Fahrkarte für diese Fahrt?",
  },
  alreadyFiled: {
    label: "Hast du für diese Fahrt schon einen Antrag gestellt?",
  },
  disclosedBeforePurchase: {
    label: "Wusstest du schon beim Kauf der Fahrkarte von der Verspätung?",
    hint: "Zum Beispiel durch einen Hinweis bei der Buchung.",
  },
  fareReimbursement: {
    label: "Wurde dir der Fahrpreis bereits erstattet?",
    options: { none: "Nein", partial: "Teilweise", full: "Vollständig", unsure: "Unsicher" },
  },
  sameTicket: {
    label: "Waren alle Züge deiner Verbindung auf derselben Fahrkarte?",
    hint: "Bei getrennt gekauften Fahrkarten zählt jede Fahrkarte für sich.",
  },
  extraordinary: {
    label: "Hat die DB außergewöhnliche Umstände als Grund genannt? (optional)",
    hint: "Zum Beispiel Unwetter, Personen im Gleis oder ein Polizeieinsatz. Streiks des eigenen DB-Personals zählen nicht dazu.",
    options: { yes: "Ja", no: "Nein", unsure: "Weiß ich nicht" },
  },
  contextIntro: "Ab 60 Minuten Verspätung brauchen wir noch zwei kurze Angaben.",
  errorSummaryTitle: "Bitte prüfe deine Angaben",
};

export const fieldLabels: Record<FieldName, string> = {
  ticketType: "Fahrkarte",
  outcome: "Reiseverlauf",
  fare: "Fahrpreis",
  journeyDate: "Reisedatum",
  arrivalDelayMinutes: "Verspätung am Zielbahnhof",
  ticketValid: "Gültige Fahrkarte",
  alreadyFiled: "Bereits gestellter Antrag",
  disclosedBeforePurchase: "Verspätung beim Kauf bekannt",
  fareReimbursement: "Bereits erstatteter Fahrpreis",
  sameTicket: "Alle Züge auf derselben Fahrkarte",
};

const requiredMessages: Record<FieldName, string> = {
  ticketType: "Wähle aus, welche Fahrkarte du hattest.",
  outcome: "Wähle aus, wie deine Reise verlaufen ist.",
  fare: "Gib den gezahlten Fahrpreis ein, z. B. 80,00.",
  journeyDate: "Gib das Reisedatum ein.",
  arrivalDelayMinutes: "Gib die Verspätung am Zielbahnhof in Minuten ein. Bei pünktlicher Ankunft: 0.",
  ticketValid: "Gib an, ob du eine gültige Fahrkarte hattest.",
  alreadyFiled: "Gib an, ob du schon einen Antrag gestellt hast.",
  disclosedBeforePurchase: "Gib an, ob du beim Kauf von der Verspätung wusstest.",
  fareReimbursement: "Gib an, ob dir der Fahrpreis bereits erstattet wurde.",
  sameTicket: "Gib an, ob alle Züge auf derselben Fahrkarte waren.",
};

const codeMessages: Partial<Record<FieldErrorCode, string>> = {
  fare_format: "Gib den Fahrpreis als Zahl ein, z. B. 80,00 oder 80.00.",
  fare_negative: "Der Fahrpreis kann nicht negativ sein.",
  fare_too_many_decimals: "Gib den Fahrpreis mit höchstens zwei Nachkommastellen ein, z. B. 29,90.",
  fare_currency: "Gib den Fahrpreis in Euro ein, z. B. 80,00.",
  fare_too_high: "Bitte prüfe den Fahrpreis. Er liegt über 10.000 €.",
  date_format: "Gib ein gültiges Reisedatum ein.",
  date_invalid: "Gib ein gültiges Reisedatum ein.",
  date_future:
    "Das Reisedatum liegt in der Zukunft. Prüfe deine Entschädigung nach der Ankunft am Zielbahnhof.",
  delay_format: "Gib die Verspätung als ganze Zahl in Minuten ein, z. B. 87.",
  delay_negative: "Die Verspätung kann nicht negativ sein. Bei früherer Ankunft: 0.",
  delay_not_whole: "Gib die Verspätung in ganzen Minuten ein, z. B. 87.",
  delay_too_high: "Bitte prüfe die Verspätung. Sie ist länger als eine Woche.",
};

export function fieldErrorMessage(field: FieldName, code: FieldErrorCode): string {
  if (code === "required") return requiredMessages[field];
  return codeMessages[code] ?? requiredMessages[field];
}

export const result = {
  regionLabel: "Ergebnis",
  estimateLabel: "Voraussichtliche Entschädigung",
  scope:
    "Gilt für eine Person mit einer Fahrkarte im DB-Fernverkehr (ICE, IC/EC), bei der DB gekauft. Schätzung, keine Rechtsberatung.",
  rulesVersion: (v: string) => `Regelstand: ${v}`,
  explanation: (fareCents: number, rate: number, delay: number, basis: FareBasis = "full") =>
    basis === "half_return"
      ? `Hin- und Rückfahrt: die Hälfte von ${formatCents(fareCents)} × ${rate} % bei ${delay} Minuten Verspätung am Zielbahnhof.`
      : `${formatCents(fareCents)} Fahrpreis × ${rate} % bei ${delay} Minuten Verspätung am Zielbahnhof.`,
  whoFiles: "Du stellst den Antrag selbst bei der DB. Die DB prüft deinen Anspruch.",
  whoPays: "Die DB zahlt eine Entschädigung direkt an dich aus, in der Regel per Überweisung.",
  delaySource: {
    passenger: "Grundlage sind deine Angaben. Die DB prüft die tatsächliche Verspätung.",
    archive:
      "Die Verspätung stammt aus einer aufgezeichneten Ankunft im Archiv von bahnhoftafel.de. Die DB prüft sie trotzdem selbst.",
  },
  timing: "Stelle den Antrag möglichst bald. Die DB nennt eine Frist von 12 Monaten.",
  timingLink: "Fristen bei der DB",
  primaryAction: "Antrag bei der DB stellen",
  otherRightsLink: "Weitere Fahrgastrechte bei der DB",
  editHint: "Du kannst deine Angaben oben jederzeit ändern und neu berechnen.",
  stale: "Deine Angaben haben sich geändert. Berechne das Ergebnis neu.",
  channel: {
    legend: "Wie hast du die Fahrkarte gekauft?",
    options: {
      account: "Mit meinem DB-Konto (bahn.de oder DB Navigator)",
      guest: "Digital als Gast, ohne DB-Konto",
      unknown: "Weiß ich nicht oder anders gekauft",
    } satisfies Record<BookingChannel, string>,
    instructions: {
      account:
        "Melde dich bei der DB an, öffne die Reise unter „Meine Reisen“ und wähle „Entschädigung beantragen“.",
      guest:
        "Halte Auftragsnummer und Nachnamen der reisenden Person bereit. Gib beides in der Auftragssuche der DB ein und wähle „Entschädigung beantragen“.",
      unknown:
        "Die Übersicht der DB zeigt alle Wege: online, per Formular oder per Post. Halte Fahrkarte und Auftragsnummer bereit.",
    } satisfies Record<BookingChannel, string>,
  },
  selfReport: {
    question: "Hast du den Antrag bei der DB gestellt?",
    button: "Ja, ich habe den Antrag gestellt",
    thanks: "Danke! Die DB meldet sich mit ihrer Entscheidung direkt bei dir.",
    note: "Freiwillig und anonym. Ein Klick auf den DB-Link gilt nicht als Antrag.",
  },
};

export const noCompensation: Record<NoCompensationReason, { title: string; body: (d: NoCompDetails) => string }> = {
  under_60_minutes: {
    title: "Keine Standard-Entschädigung",
    body: (d) =>
      `Bei ${d.delayMinutes !== undefined ? formatMinutes(d.delayMinutes) : "weniger als 60 Minuten"} Verspätung am Zielbahnhof gibt es für eine abgeschlossene Fahrt keine Verspätungsentschädigung. Sie beginnt ab 60 Minuten. Andere Fahrgastrechte können trotzdem gelten, zum Beispiel für eine nicht genutzte Reservierung oder Zusatzkosten.`,
  },
  below_minimum: {
    title: "Betrag unter der Mindestgrenze",
    body: (d) =>
      `Rechnerisch ergeben sich ${formatCents(d.calculatedCents ?? 0)} (${d.fareBasis === "half_return" ? "die Hälfte von " : ""}${formatCents(d.fareCents ?? 0)} × ${d.ratePercent ?? 25} %). Die DB zahlt Verspätungsentschädigungen erst ab 4,00 € pro Fahrkarte aus.`,
  },
  disclosed_before_purchase: {
    title: "Keine Standard-Entschädigung",
    body: () =>
      "Wenn du schon vor dem Kauf über die Verspätung informiert wurdest, besteht nach EU-Recht kein Anspruch auf Verspätungsentschädigung. Andere Fahrgastrechte können trotzdem gelten.",
  },
  fare_fully_reimbursed: {
    title: "Fahrpreis bereits erstattet",
    body: () =>
      "Wurde der Fahrpreis bereits vollständig erstattet, gibt es darauf keine zusätzliche Verspätungsentschädigung. Bei offenen Fragen hilft die DB weiter.",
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
  title: "Bitte direkt von der DB prüfen lassen",
  action: "Zu den Fahrgastrechten der DB",
  body: {
    ticket_invalid:
      "Ohne gültige Fahrkarte können wir keine Entschädigung schätzen. Die DB prüft solche Fälle einzeln.",
    ticket_validity_unsure:
      "Ob deine Fahrkarte gültig war, ist unklar. Prüfe die Fahrkarte oder lass die DB den Fall prüfen.",
    prior_filing_unsure:
      "Prüfe zuerst, ob du schon einen Antrag gestellt hast, zum Beispiel in deinem DB-Konto oder in deinen E-Mails. Stelle jeden Anspruch nur einmal.",
    disclosure_unsure:
      "Ob du beim Kauf von der Verspätung wusstest, entscheidet über den Anspruch. Die DB prüft das im Antrag.",
    reimbursement_partial_or_unsure:
      "Wenn der Fahrpreis schon teilweise erstattet wurde oder das unklar ist, berechnet die DB den verbleibenden Anspruch selbst.",
    connection_coverage_unclear:
      "Bei einem verpassten Anschluss zählt, ob alle Züge auf derselben Fahrkarte waren. Prüfe deine Fahrkarte oder lass die DB den Fall prüfen.",
    extraordinary_circumstances:
      "Bei bestimmten außergewöhnlichen Umständen kann die DB eine Entschädigung ablehnen. Ob das zutrifft, muss die DB im Einzelfall nachweisen.",
    rounding_threshold:
      "Der rechnerische Betrag liegt knapp unter 4,00 €, der Mindestgrenze der DB. Ob er auf 4,00 € gerundet und ausgezahlt wird, entscheidet die DB.",
    journey_older_than_12_months:
      "Deine Fahrt liegt mehr als 12 Monate zurück. Die DB nennt für Anträge eine Frist von 12 Monaten. Ob dein Antrag noch angenommen wird, prüft die DB.",
  },
};

export const outsidePilot: {
  title: string;
  scope: string;
  body: Record<OutsidePilotReason, string>;
  action: Record<OutsidePilotReason, string>;
} = {
  title: "Dafür gibt es einen anderen offiziellen Weg",
  scope:
    "Dieser Rechner berechnet einfache Fahrten sowie Hin- und Rückfahrten im DB-Fernverkehr, die bei der DB gekauft wurden und abgeschlossen sind.",
  body: {
    deutschlandticket:
      "Für das Deutschlandticket zahlt die DB pauschal 1,50 € je Verspätung ab 60 Minuten im Nahverkehr. Ausgezahlt wird erst ab 4,00 €, insgesamt höchstens 25 % des Ticketpreises. Sammle deine Verspätungen und beantrage sie gemeinsam bei der DB.",
    season_pass:
      "Für Zeitkarten zahlt die DB je Verspätung ab 60 Minuten einen festen Betrag: Nahverkehr 1,50 € (1. Klasse 2,25 €), Fernverkehr 5,00 € (7,50 €), BahnCard 100 10,00 € (15,00 €). Ausgezahlt wird ab 4,00 €, insgesamt höchstens 25 % des Zeitkartenwerts. Bei Zeitkarten außer der BahnCard 100 kannst du mehrere Verspätungen gemeinsam beantragen.",
    group: "Bei Gruppenfahrkarten oder mehreren Reisenden berechnet die DB die Entschädigung je Fahrkarte und Person.",
    international: "Bei internationalen Fahrten können andere Unternehmen und Regeln zuständig sein.",
    regional_only: "Im Nahverkehr können andere Unternehmen und Regeln zuständig sein.",
    other_carrier:
      "Zuständig ist das Unternehmen, das die Fahrt durchgeführt hat. Prüfe auf der Fahrkarte, wer der Beförderer ist. Viele Unternehmen nehmen am Servicecenter Fahrgastrechte teil.",
    free_ticket:
      "Für kostenlose Fahrkarten gibt es keine Fahrpreisentschädigung. Andere Fahrgastrechte können trotzdem gelten.",
    separate_tickets:
      "Bei getrennt gekauften Fahrkarten zählt jede Fahrkarte für sich. Die Verspätung am Ende der Gesamtreise ist dann nicht automatisch maßgeblich.",
    not_started:
      "Wenn du die Fahrt wegen eines Ausfalls oder einer erwarteten Verspätung von mindestens 60 Minuten nicht angetreten hast, kannst du eine Erstattung des Fahrpreises verlangen. Die DB erklärt die Voraussetzungen.",
    abandoned:
      "Wenn du die Fahrt wegen einer Verspätung oder eines Ausfalls abgebrochen hast, kann dir eine Erstattung zustehen, unter Umständen auch für die Rückfahrt. Die DB erklärt die Voraussetzungen.",
  },
  action: {
    deutschlandticket: "Fahrgastrechte bei der DB",
    season_pass: "Fahrgastrechte bei der DB",
    group: "Fahrgastrechte bei der DB",
    international: "Fahrgastrechte bei der DB",
    regional_only: "Fahrgastrechte bei der DB",
    other_carrier: "Teilnehmende Unternehmen ansehen",
    free_ticket: "Fahrgastrechte bei der DB",
    separate_tickets: "Fahrgastrechte bei der DB",
    not_started: "Erstattung bei der DB",
    abandoned: "Erstattung bei der DB",
  },
};

export const needsInformation: Record<
  Exclude<NeedsInformationReason, "invalid_or_missing">,
  { title: string; body: string; action: string }
> = {
  journey_ongoing: {
    title: "Gute Reise! Berechne die Entschädigung nach der Ankunft.",
    body: "Die Entschädigung richtet sich nach der tatsächlichen Ankunft am Zielbahnhof. Aktuelle Informationen und deine Rechte unterwegs findest du bei der DB. Komm nach der Ankunft zurück.",
    action: "Aktuelle Verkehrslage bei der DB",
  },
  ticket_unclear: {
    title: "Prüfe zuerst deine Fahrkarte",
    body: "Auf der Fahrkarte stehen Zugart, Strecke und das Unternehmen, das die Fahrt durchführt. Wähle danach den passenden Fahrkartentyp. Bist du unsicher, hilft die Übersicht der DB.",
    action: "Fahrgastrechte bei der DB",
  },
};

export const followUp = {
  title: "Du hast bereits einen Antrag gestellt",
  body: "Stelle für dieselbe Fahrt keinen zweiten Antrag. Den Stand siehst du in deinem DB-Konto oder in der Antwort der DB. Bist du mit der Entscheidung nicht einverstanden, erklärt die DB den Weg zur Schlichtung.",
  action: "Rückfragen und Schlichtung bei der DB",
};

export const euForm = {
  summary: "Alternative: EU-Formular selbst per E-Mail senden",
  intro:
    "Du kannst den Antrag auch mit dem offiziellen EU-Formular stellen. Du füllst es selbst aus und schickst es per E-Mail an die DB.",
  once: "Stelle jeden Anspruch nur einmal: entweder online bei der DB oder per Formular.",
  steps: {
    download: {
      title: "Formular herunterladen und ausfüllen",
      body: "Fülle das Formular vollständig aus, mit Bankverbindung, Datum und Name.",
      action: "Formular herunterladen",
      original: "Formular auf der Seite der EU-Kommission",
    },
    attach: {
      title: "Fahrkarte und Belege bereitlegen",
      body: (formats: string) => `Die DB verarbeitet nur diese Dateiformate: ${formats}.`,
    },
    email: {
      title: "E-Mail-Entwurf öffnen",
      body: "Empfänger und Betreff sind eingetragen. Hänge das ausgefüllte Formular und die Fahrkarte selbst an.",
      action: "E-Mail-Entwurf öffnen",
    },
    send: {
      title: "E-Mail selbst absenden",
      body: "Der Antrag ist erst gestellt, wenn du die E-Mail absendest. Ein Download oder ein geöffneter Entwurf zählt nicht als Antrag.",
    },
  },
  noMailClient: "Kein E-Mail-Programm? Kopiere Empfänger und Betreff:",
  recipientLabel: "Empfänger",
  subjectLabel: "Betreff",
  copy: "Kopieren",
  copied: "Kopiert",
  copyFailed: "Kopieren nicht möglich. Bitte markiere den Text.",
  instructionsLink: "Anleitung der DB zum EU-Formular",
  prefill: {
    title: "Formular mit deinen Reisedaten herunterladen (optional)",
    intro:
      "Wir tragen deine Reisedaten direkt in deinem Browser in das offizielle Formular ein. Nichts wird an uns gesendet. Persönliche Daten, Bankverbindung und Bestätigung trägst du selbst ein.",
    origin: "Abfahrtsbahnhof",
    destination: "Zielbahnhof laut Fahrkarte",
    train: "Zug (z. B. ICE 597)",
    scheduledDeparture: "Planmäßige Abfahrt (HH:MM)",
    scheduledArrival: "Planmäßige Ankunft (HH:MM)",
    actualArrival: "Tatsächliche Ankunft (HH:MM)",
    bookingNumber: "Auftragsnummer (optional)",
    optional: "optional",
    timeError: "Gib die Uhrzeit als HH:MM ein, z. B. 14:05.",
    action: "Vorausgefülltes Formular herunterladen",
    working: "Formular wird erstellt …",
    done: "Das vorausgefüllte Formular wurde heruntergeladen. Prüfe alle Felder und ergänze deine Angaben.",
    failed:
      "Das Vorausfüllen hat nicht funktioniert. Lade das Originalformular herunter und fülle es von Hand aus.",
  },
};

export const how = {
  title: "So funktioniert’s",
  steps: [
    {
      title: "Fahrkarte zeigen",
      body: "Lade ein Foto oder einen Screenshot der Fahrkarte hoch. Oder gib Fahrkarte, Preis und Verspätung selbst ein.",
    },
    {
      title: "Ergebnis sehen",
      body: "Ab 60 Minuten Verspätung 25 %, ab 120 Minuten 50 % des Fahrpreises. Bei Hin- und Rückfahrt zählt der halbe Preis. Die DB zahlt ab 4 €.",
    },
    {
      title: "Antrag weiterleiten",
      body: "Gib am Ende deine E-Mail-Adresse ein. Du bekommst den fertigen Antrag und das ausgefüllte EU-Formular. Name und Bankverbindung ergänzen, an die DB weiterleiten. Die DB zahlt direkt an dich.",
    },
  ],
};

export const faq: {
  title: string;
  lookupNote: string;
  items: { q: string; a: string; privacy?: boolean }[];
} = {
  title: "Häufige Fragen",
  lookupNote:
    "Ausnahme: Wenn du die optionale Verspätungssuche nutzt, werden Zugnummer und Reisedatum an unseren Server und an bahnhoftafel.de gesendet, aber nicht gespeichert.",
  items: [
    {
      q: "Wer zahlt die Entschädigung?",
      a: "Die DB entscheidet und zahlt direkt an dich. Du stellst den Antrag selbst, wir bereiten ihn nur vor. Wir nehmen keine Provision und sind kein Angebot der Deutschen Bahn.",
    },
    {
      q: "Wie wird die Entschädigung berechnet?",
      a: "Bei einer abgeschlossenen Fahrt zählt die Verspätung am Zielbahnhof deiner Fahrkarte. Ab 60 Minuten sind es 25 %, ab 120 Minuten 50 % des gezahlten Fahrpreises, bei einer Hin- und Rückfahrkarte des halben Preises. Beträge unter 4 € zahlt die DB nicht aus. Ausnahmen sind möglich, zum Beispiel wenn du beim Kauf schon von der Verspätung wusstest.",
    },
    {
      q: "Zählt die Verspätung bei der Abfahrt?",
      a: "Nein. Maßgeblich ist nur die Ankunft am Zielbahnhof deiner Fahrkarte. Wenn ein Zug verspätet abfährt, aber aufholt, besteht kein Anspruch.",
    },
    {
      q: "Welche Fahrkarten werden unterstützt?",
      a: "Einfache Fahrten sowie Hin- und Rückfahrten im Fernverkehr (ICE, IC/EC), bei der DB gekauft, für eine Person. Für Deutschlandticket, Zeitkarten und andere Fahrkarten zeigen wir dir die festen Beträge und den offiziellen Weg.",
    },
    {
      q: "Was passiert mit meinen Angaben?",
      a: "Wir speichern nur deine E-Mail-Adresse, und nur wenn du den Antrag per E-Mail anforderst, um ihn dir zu schicken. Besuche zählen wir ohne Namen oder Kennung. Ein Foto deiner Fahrkarte wird nur gelesen (mit Claude von Anthropic) und nicht gespeichert. Deine Reisedaten gehen nur dann an unseren Server, wenn du den Antrag per E-Mail anforderst, und werden auch dann nicht gespeichert. Keine Werbung, keine Weitergabe.",
      privacy: true,
    },
    {
      q: "Muss ich den Antrag per E-Mail stellen?",
      a: "Nein. Du kannst auch online im DB-Konto oder über die Auftragssuche auf bahn.de beantragen. Stelle jeden Anspruch nur einmal.",
    },
    {
      q: "Bis wann muss ich den Antrag stellen?",
      a: "Stelle den Antrag möglichst bald. Die DB nennt eine Frist von 12 Monaten nach der Fahrt.",
    },
  ],
};

export const footer = {
  independence: (product: string) =>
    `${product} ist ein unabhängiges Angebot und steht in keiner Verbindung zur Deutschen Bahn AG.`,
  disclaimer:
    "Alle Angaben ohne Gewähr und keine Rechtsberatung. Die DB prüft jeden Antrag und entscheidet selbst.",
  impressum: "Impressum",
  terms: "Nutzungsbedingungen",
  privacy: "Datenschutz",
  contact: "Kontakt",
  lookupAttribution: "Verspätungsarchiv: bahnhoftafel.de",
  lookupSources: "Datenquellen und Lizenzen",
};

export const lookup = {
  title: "Verspätung nachschlagen (optional)",
  intro:
    "Fernzüge (ICE, IC, EC) mit aufgezeichneter Ankunft. Zugnummer und Datum werden dafür an unseren Server und an bahnhoftafel.de gesendet.",
  train: "Zugnummer",
  trainHint: "z. B. ICE 597",
  button: "Nachschlagen",
  loading: "Suche im Archiv …",
  stop: "Dein Zielbahnhof in diesem Zug",
  stopPlaceholder: "Bitte auswählen",
  stopNoRecord: "keine aufgezeichnete Ankunft",
  stopCancelled: "Halt ausgefallen",
  stopDelay: (m: number) => `${m} Min. verspätet`,
  found:
    "Zug gefunden. Wähle deinen Zielbahnhof. Nur aufgezeichnete Ankünfte können übernommen werden. Bei Umstiegen gib die Verspätung am Ende der Reise selbst ein.",
  applied: (m: number) => `${m} Minuten übernommen. Du kannst den Wert ändern.`,
  needDate: "Gib zuerst das Reisedatum und eine Zugnummer wie „ICE 597“ ein.",
  errors: {
    invalid: "Gib eine Zugnummer wie „ICE 597“ und ein vergangenes Reisedatum ein.",
    not_found: "Für diesen Zug und dieses Datum gibt es keine Aufzeichnung. Gib die Verspätung selbst ein.",
    rate_limited: "Zu viele Anfragen. Versuche es später oder gib die Verspätung selbst ein.",
    unavailable: "Das Archiv ist gerade nicht erreichbar. Gib die Verspätung selbst ein.",
    disabled: "Die Archivsuche ist nicht verfügbar. Gib die Verspätung selbst ein.",
  },
  sourceNote: "Quelle: bahnhoftafel.de (eigene Aufzeichnung), Verspätungsmeldungen DB InfraGO.",
};

export const start = {
  title: "Was steht dir zu?",
  intro: "Wähle, wie du anfangen möchtest. Deine E-Mail brauchen wir erst am Ende.",
  dropTitle: "Fahrkarte hochladen",
  dropText: "Foto oder Screenshot hierher ziehen oder klicken. Du siehst sofort, was dir zusteht.",
  dropOver: "Zum Hochladen loslassen",
  dropSub: "JPG, PNG, WebP oder PDF · bis 5 MB",
  manualTitle: "Fahrt selbst eingeben",
  manualText: "Keine Fahrkarte zur Hand? Gib Fahrkarte, Preis und Verspätung in wenigen Schritten ein.",
  manualCta: "Los geht’s",
  back: "Zurück",
  privacyNote: "Gespeichert wird nur deine E-Mail-Adresse, und nur wenn du den Antrag per E-Mail anforderst.",
  privacyLink: "Datenschutz",
  startOver: "Neu starten",
};

export const photo = {
  reading: "Wir lesen deine Fahrkarte …",
  readingNote: "Das dauert meist nur ein paar Sekunden.",
  failed: {
    read_failed: "Wir konnten die Fahrkarte nicht lesen. Trag die Angaben bitte selbst ein.",
    type: "Dieses Dateiformat können wir nicht lesen. Nimm ein Foto (JPG, PNG), einen Screenshot oder ein PDF.",
    size: "Die Datei ist zu groß. Höchstens 5 MB.",
    rate_limited: "Zu viele Fotos in kurzer Zeit. Trag die Angaben selbst ein oder versuch es gleich noch einmal.",
    unavailable: "Das Lesen von Fotos ist gerade nicht verfügbar. Trag die Angaben bitte selbst ein.",
  },
  checkTitle: "Bitte prüfe die Angaben",
  checkIntro: "Was wir lesen konnten, ist schon eingetragen.",
  issues: {
    not_a_ticket: "Das sieht nicht nach einer Bahnfahrkarte aus.",
    low_confidence: "Das Foto war schwer zu lesen. Prüfe die Angaben.",
    unknown_ticket_type: "Welche Fahrkarte es ist, konnten wir nicht erkennen.",
    missing_fare: "Den Fahrpreis konnten wir nicht lesen.",
    foreign_currency: "Der Preis ist nicht in Euro angegeben.",
    missing_date: "Das Reisedatum konnten wir nicht lesen.",
    future_date: "Das Reisedatum liegt in der Zukunft.",
  } satisfies Record<ReadIssue, string>,
  retry: "Anderes Foto wählen",
  demoNotice:
    "Testmodus: Das sind Beispieldaten. Dein Bild wurde nicht gelesen, weil auf diesem Rechner kein Anthropic-Schlüssel eingerichtet ist.",
};

export const quick = {
  readTitle: "Von deiner Fahrkarte gelesen",
  labels: { route: "Strecke", date: "Reisedatum", train: "Zug", fare: "Fahrpreis", ticket: "Fahrkarte" },
  edit: "Angaben ändern",
  bandQuestion: "Wie viel später bist du am Zielbahnhof angekommen?",
  bandHint: "Die Verspätung steht nicht auf der Fahrkarte. Wähle deine, der Betrag steht schon daneben.",
  bands: { under60: "Weniger als 60 Minuten", "60to119": "60 bis 119 Minuten", "120plus": "120 Minuten oder mehr" },
  noMoney: "0 €",
  reviewAmount: "prüft die DB",
  ticketNames: {
    db_single: "Einfache Fahrt",
    return: "Hin- und Rückfahrt",
    deutschlandticket: "Deutschlandticket",
    season_pass: "Zeitkarte oder BahnCard 100",
    group: "Mehrere Reisende",
    international: "Internationale Fahrt",
    regional_only: "Nur Nahverkehr",
    other_carrier: "Anderes Bahnunternehmen",
    unsure: "Unklar",
  } satisfies Record<TicketType, string>,
  bandPhrase: { "60to119": "60 bis 119 Minuten", "120plus": "mindestens 120 Minuten" },
  explanation: (fareCents: number, rate: number, phrase: string, basis: FareBasis) =>
    basis === "half_return"
      ? `Hin- und Rückfahrt: die Hälfte von ${formatCents(fareCents)} × ${rate} % bei ${phrase} Verspätung am Zielbahnhof.`
      : `${formatCents(fareCents)} Fahrpreis × ${rate} % bei ${phrase} Verspätung am Zielbahnhof.`,
  delayFromPicture: (m: number) => `Laut deinem Bild ${formatMinutes(m)} Verspätung am Zielbahnhof.`,
  confirm:
    "Das stimmt: Ich bin mit dieser gültigen Fahrkarte am Ziel angekommen, habe für diese Fahrt noch keinen Antrag gestellt, wusste beim Kauf nichts von der Verspätung und habe den Fahrpreis nicht erstattet bekommen.",
  confirmError: "Bestätige bitte diese Angaben, bevor wir den Antrag schicken.",
  notTrue: "Trifft etwas davon nicht zu, oder hast du einen Anschluss verpasst?",
  notTrueAction: "Schritt für Schritt prüfen",
};

export const claimEmail = {
  title: "Dein Antrag per E-Mail",
  intro:
    "Wir schicken dir den fertigen Antrag an die DB und das offizielle EU-Formular, schon mit deinen Reisedaten ausgefüllt. Du ergänzt Name und Bankverbindung und leitest die E-Mail selbst an die DB weiter.",
  free: "Kostenlos. Wir reichen nichts für dich ein und bekommen nichts von deiner Entschädigung.",
  detailsLegend: "Reisedaten für den Antrag (empfohlen)",
  detailsHint: "Was du hier einträgst, steht schon im Antrag und im Formular. Alles freiwillig.",
  fields: {
    origin: "Abfahrtsbahnhof",
    destination: "Zielbahnhof laut Fahrkarte",
    train: "Zug, z. B. ICE 597",
    bookingNumber: "Auftragsnummer",
    scheduledArrival: "Planmäßige Ankunft (HH:MM)",
    actualArrival: "Tatsächliche Ankunft (HH:MM)",
  },
  timeError: "Gib die Uhrzeit als HH:MM ein, z. B. 14:05.",
  previewTitle: "So sieht dein Antrag an die DB aus",
  previewNote: "Name, Anschrift und Bankverbindung trägst du selbst im Formular ein. Wir sehen sie nie.",
  emailLabel: "Deine E-Mail-Adresse",
  emailPlaceholder: "name@beispiel.de",
  emailHint: "Dorthin schicken wir den Antrag. Gespeichert wird nur diese Adresse.",
  emailError: "Gib eine gültige E-Mail-Adresse ein, z. B. name@beispiel.de.",
  button: "Erstattungsantrag an meine E-Mail senden",
  sending: "Wird gesendet …",
  sent: (email: string) => `Gesendet an ${email}.`,
  sentNext:
    "Öffne die E-Mail und folge den drei Schritten darin. Kommt sie nicht in ein paar Minuten, sieh im Spam-Ordner nach.",
  sandboxSent: (email: string) => `Testbetrieb: Die E-Mail ging an die Testadresse statt an ${email}.`,
  sandboxNotSent: "Testbetrieb: Der Antrag wurde erstellt, aber keine E-Mail versendet.",
  errors: {
    address_limit: "An diese Adresse ging gerade schon ein Antrag. Warte zwei Minuten; höchstens fünf Anträge pro Tag.",
    not_eligible: "Mit diesen Angaben ergibt sich keine auszahlbare Entschädigung.",
    rate_limited: "Zu viele Versuche. Bitte warte kurz.",
    send_uncertain:
      "Wir wissen nicht sicher, ob die E-Mail rausging. Sieh in ein paar Minuten in dein Postfach, bevor du es noch einmal versuchst.",
    generic: "Das Senden hat nicht geklappt. Versuche es noch einmal, oder kopiere den Antrag unten.",
  },
  unavailable: "Der E-Mail-Versand ist hier nicht eingerichtet. Kopiere den Antrag und lade das Formular unten herunter.",
  legalBefore: "Es gelten die",
  termsLink: "Nutzungsbedingungen",
  legalAnd: "und die",
  privacyLink: "Datenschutzerklärung",
  copyText: "Antragstext kopieren",
  copied: "Kopiert",
  otherWays: "Andere Wege: online bei der DB oder Formular selbst ausfüllen",
};

export { journey } from "./de-journey";

/** Locale-specific formatting. Money and dates are formatted at render time. */
export const fmt = {
  money: (cents: number) => formatCents(cents),
  /** Spoken form for screen-reader announcements. */
  spokenMoney: (cents: number) => spokenCents(cents),
  minutes: (m: number) => formatMinutes(m),
  date: (isoDate: string) => {
    const [y, mo, d] = isoDate.split("-");
    return y && mo && d ? `${d}.${mo}.${y}` : isoDate;
  },
};

/** Page metadata and site chrome. */
export const meta = {
  htmlLang: "de",
  ogLocale: "de_DE",
  tagline: "Entschädigung bei Zugverspätung prüfen",
  description:
    "Zug verspätet? Foto der Fahrkarte hochladen, Entschädigung sofort sehen und den fertigen Antrag per E-Mail bekommen. Kostenlos, ohne Provision.",
  titles: {
    impressum: "Impressum",
    privacy: "Datenschutz",
    contact: "Kontakt",
  },
};

export const chrome = {
  legalNav: "Rechtliches",
  language: {
    label: "Sprache",
    switchTo: "Switch to English",
    current: "Deutsch",
    options: { de: "DE", en: "EN" },
    names: { de: "Deutsch", en: "English" },
  },
  notFound: {
    title: "Seite nicht gefunden",
    body: "Diese Seite gibt es nicht (mehr).",
    back: "Zum Entschädigungsrechner",
  },
  announceResult: "Ergebnis",
  announceHint: "Hinweis",
  missedConnectionStation: "Bahnhof des verpassten Anschlusses",
  euFormLanguageNote: "",
};

/** The step-by-step check that opens from "Jetzt prüfen". */
export const simple = {
  dialogLabel: "Entschädigung prüfen",
  back: "Zurück",
  close: "Schließen",
  next: "Weiter",
  progress: (step: number) => `${step}/3`,
  progressLabel: (step: number) => `Schritt ${step} von 3`,
  footnote: "Kostenlos, ohne Anmeldung, ohne Provision.",
  choose: {
    title: "Wie möchtest du starten?",
    intro: "Beides dauert nur eine Minute.",
    photoTitle: "Fahrkarte fotografieren",
    photoText: "Wir lesen Strecke, Datum und Preis automatisch aus.",
    photoBadge: "Am schnellsten",
    photoDrop: "Zum Hochladen loslassen",
    manualTitle: "Daten selbst eingeben",
    manualText: "Ohne Foto. Ein paar kurze Fragen zu deiner Fahrt.",
  },
  reading: {
    title: "Wir lesen deine Fahrkarte …",
    note: "Dauert meist nur ein paar Sekunden.",
  },
  photoFailed: {
    title: "Das Foto konnten wir nicht lesen.",
    body: "Am besten klappt es mit der ganzen Fahrkarte, gerade und gut beleuchtet. Oder du gibst die Daten selbst ein, dauert eine Minute.",
    retry: "Neues Foto aufnehmen",
    manual: "Selbst eingeben",
  },
  check: {
    title: "Stimmt das?",
    intro: "Das haben wir auf deiner Fahrkarte gelesen.",
    route: "Strecke",
    dateTrain: "Datum und Zug",
    date: "Reisedatum",
    ticket: "Fahrkarte",
    fare: "Fahrpreis",
    missing: "Nicht erkannt",
    travelClass: (c: 1 | 2) => `${c}. Klasse`,
    change: "Ändern",
    changeLabel: (what: string) => `${what} ändern`,
    confirm: "Ja, stimmt",
    lowConfidence: "Das Foto war schwer zu lesen. Prüf die Angaben bitte genau.",
  },
  ticket: {
    title: "Welche Fahrkarte hattest du?",
    intro: "Gekauft bei der DB: bahn.de, DB Navigator, Reisezentrum oder Automat.",
    options: {
      db_single: "Einfache Fahrt",
      return: "Hin- und Rückfahrt",
      deutschlandticket: "Deutschlandticket",
      unsure: "Etwas anderes",
    },
    required: "Wähle deine Fahrkarte.",
  },
  details: {
    title: "Was hat sie gekostet?",
    intro: "Steht auf deiner Fahrkarte. Ohne Sitzplatzreservierung.",
    editTitle: "Deine Fahrt",
    editIntro: "Korrigiere, was wir falsch gelesen haben.",
    fare: "Fahrpreis",
    date: "Reisedatum",
    origin: "Von",
    destination: "Nach",
  },
  delay: {
    title: (destination: string) => (destination ? `Wie spät warst du in ${destination}?` : "Wie spät warst du am Ziel?"),
    intro: "Zählt nur die Ankunft am Ziel deiner Fahrkarte.",
    bands: { under60: "Unter 60 Minuten", "60to119": "60 bis 119 Minuten", "120plus": "120 Minuten oder mehr" },
    lookup: "Weiß ich nicht genau, nachschlagen",
    required: "Wähle, wie spät du angekommen bist.",
    rate: (percent: number) => `${percent} %`,
    exact: (minutes: number) => `${formatMinutes(minutes)} laut Archiv`,
  },
  exclusions: {
    title: "Trifft etwas davon zu?",
    intro: "Dann zahlt die DB meist nichts. Tipp an, was zutrifft.",
    items: {
      disclosed: "Ich wusste beim Kauf schon von der Verspätung.",
      refunded: "Der Fahrpreis wurde mir schon erstattet.",
      filed: "Ich habe für diese Fahrt schon einen Antrag gestellt.",
      invalid: "Ich hatte keine gültige Fahrkarte.",
    },
    none: "Nichts davon, weiter",
  },
  result: {
    owed: "Dir stehen zu",
    basis: (rate: number, fareCents: number, half: boolean, delay: string) =>
      `${rate} % von ${half ? "der Hälfte von " : ""}${formatCents(fareCents)} bei ${delay} Verspätung`,
    delayBand: { under60: "unter 60 Min.", "60to119": "60–119 Min.", "120plus": "120+ Min." },
    delayExact: (minutes: number) => `${minutes} Min.`,
    docLabel: "Vorschau deines Antrags an die DB. Den vollständigen Text bekommst du per E-Mail.",
    docKicker: "Fahrgastrechte · EU 2021/782",
    docTitle: "Antrag auf Entschädigung",
    docGreeting: "Sehr geehrte Damen und Herren,",
    docBody:
      "hiermit beantrage ich eine Fahrpreisentschädigung nach Art. 19 der Verordnung (EU) 2021/782 wegen Verspätung am Zielbahnhof.",
    docDate: "Reisedatum",
    docRoute: "Strecke",
    docFare: "Fahrpreis",
    docClaimed: "Beantragt",
    stampTop: "Bereit",
    stampBottom: "zum Senden",
    lockNote: "Den vollständigen Antrag bekommst du per E-Mail",
    sendTitle: "Dein Antrag ist fertig. Wohin sollen wir ihn schicken?",
    emailLabel: "Deine E-Mail-Adresse",
    emailError: "Gib eine gültige E-Mail-Adresse ein, z. B. name@beispiel.de.",
    send: "Antrag senden",
    sending: "Wird gesendet …",
    legalBefore: "Es gelten",
    termsLink: "Nutzungsbedingungen",
    legalAnd: "und",
    privacyLink: "Datenschutz",
    legalAfter: ".",
    unavailable: "Der E-Mail-Versand ist hier gerade nicht eingerichtet. Versuch es später noch einmal.",
  },
  sent: {
    title: "Schau in dein Postfach.",
    body: (amount: string, email: string) =>
      `Der Antrag über ${amount} ist an ${email} unterwegs. Name und Bankverbindung ergänzen, an die DB weiterleiten, fertig.`,
    sandbox: "Testbetrieb: Der Antrag wurde erstellt, die E-Mail ging aber nicht an deine Adresse.",
    again: "Weitere Fahrt prüfen",
    spam: "Keine E-Mail da? Schau im Spam-Ordner nach.",
  },
  outcome: {
    under60Title: "Unter 60 Minuten zahlt die DB leider nichts.",
    under60Body: "Ab 60 Minuten Verspätung am Ziel bekommst du 25 %, ab 120 Minuten 50 % des Fahrpreises.",
    again: "Andere Fahrt prüfen",
  },
};
