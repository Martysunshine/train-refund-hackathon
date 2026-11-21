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
  TicketType,
} from "@/lib/rules/types";
import type { BookingChannel } from "@/lib/routes/select-route";
import { formatCents, formatMinutes, spokenCents } from "./format";

export const newTab: string = "(öffnet in einem neuen Tab)";

export const hero = {
  eyebrow: "Unabhängiger Rechner für den DB-Fernverkehr",
  headline: "Zug verspätet? Prüfe deine mögliche Entschädigung.",
  lede: "Gib Fahrpreis und Verspätung am Zielbahnhof ein. Du siehst sofort, wie viel Entschädigung dir voraussichtlich zusteht, und kommst direkt zum offiziellen Antrag bei der DB.",
  cta: "Jetzt prüfen",
  trust: ["Kostenlos", "Ohne Anmeldung", "Deine Angaben bleiben im Browser"],
  example: {
    tag: "Beispiel",
    label: "Mögliche Entschädigung",
    amount: "40,00 €",
    chip: "120 Min. Verspätung · 50 %",
    from: "Berlin Hbf",
    to: "Hamburg Hbf",
    foot: "80,00 € Fahrpreis. Beispielrechnung.",
    ariaLabel:
      "Beispiel: Bei 80 Euro Fahrpreis und 120 Minuten Verspätung beträgt die mögliche Entschädigung 40 Euro.",
    note: "Beispiel. Die DB prüft jeden Anspruch selbst.",
  },
};

export const nav = {
  homeLabel: "Startseite",
  how: "So funktioniert’s",
  faq: "Fragen",
  check: "Prüfen",
  skip: "Zum Rechner springen",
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
      return: "Hin- und Rückfahrt",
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
    "Gilt für eine Person mit einer einfachen Fahrt im DB-Fernverkehr (ICE, IC/EC), bei der DB gekauft. Schätzung, keine Rechtsberatung.",
  rulesVersion: (v: string) => `Regelstand: ${v}`,
  explanation: (fareCents: number, rate: number, delay: number) =>
    `${formatCents(fareCents)} Fahrpreis × ${rate} % bei ${delay} Minuten Verspätung am Zielbahnhof.`,
  whoFiles: "Du reichst den Antrag bei der DB ein. Die DB prüft deinen Anspruch.",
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
  demoLink: "Demo: Einreichung über uns ausprobieren (synthetische Daten)",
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
      `Rechnerisch ergeben sich ${formatCents(d.calculatedCents ?? 0)} (${formatCents(d.fareCents ?? 0)} × ${d.ratePercent ?? 25} %). Die DB zahlt Verspätungsentschädigungen erst ab 4,00 € pro Fahrkarte aus.`,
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
    "Dieser Rechner deckt im Pilot einfache Fahrten im DB-Fernverkehr ab, die bei der DB gekauft wurden und abgeschlossen sind.",
  body: {
    return: "Für Hin- und Rückfahrkarten gelten eigene Berechnungsregeln. Die DB erklärt, wie du Entschädigung beantragst.",
    deutschlandticket:
      "Für das Deutschlandticket gelten eigene, pauschale Entschädigungsregeln. Die DB erklärt, was dir zusteht.",
    season_pass: "Für Zeitkarten und Pauschalfahrkarten gelten pauschale Beträge. Die DB erklärt die Regeln.",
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
    return: "Fahrgastrechte bei der DB",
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
    title: "Formular mit deinen Reisedaten vorausfüllen (optional)",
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
      title: "Fahrt eingeben",
      body: "Fahrkarte, Fahrpreis und Verspätung am Zielbahnhof. Ohne Konto und ohne Upload.",
    },
    {
      title: "Schätzung sehen",
      body: "Ab 60 Minuten Verspätung 25 %, ab 120 Minuten 50 % des Fahrpreises. Die DB zahlt ab 4 €.",
    },
    {
      title: "Bei der DB einreichen",
      body: "Reiche selbst kostenlos bei der DB ein, oder beauftrage uns: Wir stellen den Antrag und überweisen dir das Geld. Provision nur bei Erfolg.",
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
      a: "Die DB entscheidet und zahlt. Reichst du selbst ein, zahlt sie direkt an dich, ohne Kosten. Beauftragst du uns, stellen wir den Antrag als dein Vertreter, die DB zahlt an uns und wir überweisen dir den Betrag abzüglich unserer Erfolgsprovision (siehe AGB). Wir sind unabhängig und kein Angebot der Deutschen Bahn.",
    },
    {
      q: "Wie wird die Entschädigung berechnet?",
      a: "Bei einer abgeschlossenen Fahrt zählt die Verspätung am Zielbahnhof deiner Fahrkarte. Ab 60 Minuten sind es 25 %, ab 120 Minuten 50 % des gezahlten Fahrpreises. Beträge unter 4 € zahlt die DB nicht aus. Ausnahmen sind möglich, zum Beispiel wenn du beim Kauf schon von der Verspätung wusstest.",
    },
    {
      q: "Zählt die Verspätung bei der Abfahrt?",
      a: "Nein. Maßgeblich ist nur die Ankunft am Zielbahnhof deiner Fahrkarte. Wenn ein Zug verspätet abfährt, aber aufholt, besteht kein Anspruch.",
    },
    {
      q: "Welche Fahrkarten werden unterstützt?",
      a: "Im Pilot: einfache Fahrten im Fernverkehr (ICE, IC/EC), bei der DB gekauft, für eine Person. Für andere Fahrkarten zeigen wir dir den passenden offiziellen Weg.",
    },
    {
      q: "Was passiert mit meinen Angaben?",
      a: "Die Berechnung läuft vollständig in deinem Browser. Deine Angaben werden nicht an uns gesendet, nicht gespeichert und nicht ausgewertet. Beim Neuladen der Seite sind sie weg.",
      privacy: true,
    },
    {
      q: "Bis wann muss ich den Antrag stellen?",
      a: "Stelle den Antrag möglichst bald. Die DB nennt eine Frist von 12 Monaten nach der Fahrt.",
    },
  ],
};

export const footer = {
  independence: (product: string, operator: string) =>
    `${product} ist ein unabhängiges Angebot von ${operator} und steht in keiner Verbindung zur Deutschen Bahn AG.`,
  disclaimer:
    "Alle Angaben ohne Gewähr und keine Rechtsberatung. Die DB prüft jeden Antrag und entscheidet selbst.",
  impressum: "Impressum",
  terms: "AGB",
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

export const pipeline = {
  demoBanner: "Demo mit synthetischen Daten. Es wird nichts an die DB gesendet und niemand wird bezahlt.",
  demoTitle: (product: string) => `Antrag über ${product} einreichen (Demo)`,
  demoIntro:
    "So würde eine autorisierte Einreichung aussehen, sobald die DB oder ein berechtigter Partner einen offiziellen Übermittlungsweg freigibt. Bis dahin stellst du deinen echten Antrag selbst bei der DB.",
  disabledTitle: "Demo nicht aktiviert",
  disabledBody:
    "Die Einreichungs-Demo ist in dieser Umgebung ausgeschaltet. Den echten Antrag stellst du direkt bei der DB.",
  backToCalculator: "Zurück zum Rechner",
  regenerate: "Neue Demo-Daten erzeugen",
  scenarioLabel: "Verhalten des simulierten Empfängers",
  scenarios: {
    accept: "Nimmt den Antrag an",
    reject_submission: "Lehnt die Übermittlung ab (Fehler vor Annahme)",
    timeout_after_accept: "Antwort geht verloren, Antrag war angekommen",
    timeout_before_accept: "Antwort geht verloren, Antrag war nicht angekommen",
  },
  fareLabel: "Fahrpreis (synthetisch)",
  delayLabel: "Verspätung am Zielbahnhof (synthetisch)",
  reviewTitle: "Prüfe den Antrag",
  reviewIntro: "Genau diese Angaben werden übermittelt. Ändert sich etwas, musst du erneut bestätigen.",
  review: {
    recipient: "Empfänger",
    passenger: "Antragsteller",
    email: "E-Mail",
    journey: "Reise",
    delay: "Verspätung am Zielbahnhof",
    fare: "Fahrpreis",
    estimate: "Voraussichtliche Entschädigung",
    payout: "Auszahlung",
    payoutValue: "Direkt vom Empfänger an dich (Demo: keine Zahlung)",
    rules: "Regelstand",
  },
  authorityLegend: "Auftrag",
  authorityDemoNote: "Demo: Es entsteht keine echte Vollmacht.",
  authorityRequired: "Bestätige den Auftrag, um den Antrag einzureichen.",
  submit: "Antrag verbindlich einreichen",
  submitting: "Wird eingereicht …",
  notEligible: "Mit diesen Angaben ergibt sich keine auszahlbare Entschädigung. Ändere Fahrpreis oder Verspätung.",
  errors: {
    duplicate_claim:
      "Für diese Person und Reise gibt es bereits einen offenen Antrag. Jeder Anspruch wird nur einmal gestellt. Erzeuge neue Demo-Daten.",
    not_eligible: "Der Server hat die Regeln erneut geprüft: keine auszahlbare Entschädigung.",
    link_revoked: "Der Statuslink dieses Antrags wurde widerrufen.",
    submissions_paused: "Einreichungen sind gerade pausiert. Bitte versuche es später erneut.",
    rate_limited: "Zu viele Versuche. Bitte warte kurz.",
    generic: "Die Einreichung hat nicht funktioniert. Bitte versuche es erneut. Es wurde nichts doppelt eingereicht.",
  },
  status: {
    title: "Status deines Antrags",
    privateNote:
      "Dieser Link ist privat und gilt 30 Tage. Wer ihn kennt, sieht den Status. Teile ihn nicht.",
    refresh: "Aktualisieren",
    refreshing: "Wird aktualisiert …",
    cancel: "Antrag zurückziehen",
    cancelHint: "Möglich, solange der Antrag noch nicht gesendet wurde.",
    cancelFailed: "Der Antrag wird bereits gesendet und kann nicht mehr zurückgezogen werden.",
    revoke: "Statuslink ungültig machen",
    revokeConfirm: "Wirklich ungültig machen? Danach kannst du den Status nicht mehr aufrufen.",
    revokeYes: "Ja, Link ungültig machen",
    revoked: "Der Link ist jetzt ungültig.",
    simulateTitle: "Demo: Entscheidung des Empfängers simulieren",
    simulateNote: "Der Status ändert sich erst, wenn wir die Entscheidung beim Empfänger abrufen.",
    simulate: { approved: "Genehmigen", rejected: "Ablehnen", paid: "Auszahlen" },
    reference: "Referenz des Empfängers",
    timeline: "Verlauf",
    summary: "Eingereichte Angaben",
    support:
      "Probleme mit deinem Antrag? Schreib uns über die Kontaktseite. Bei einer Ablehnung kannst du dich an die DB oder die Schlichtungsstelle wenden.",
    unavailable: "Der Status ist gerade nicht abrufbar. Bitte versuche es in ein paar Minuten erneut.",
    invalidTitle: "Link nicht gültig",
    invalidBody: {
      not_found: "Diesen Statuslink gibt es nicht.",
      expired: "Dieser Statuslink ist abgelaufen.",
      revoked: "Dieser Statuslink wurde ungültig gemacht.",
    },
  },
  states: {
    reviewed: { label: "Geprüft und beauftragt", body: "Du hast die Angaben geprüft und den Auftrag erteilt." },
    queued: { label: "In der Warteschlange", body: "Der Antrag wird gleich übermittelt. Du kannst ihn noch zurückziehen." },
    sending: { label: "Wird übermittelt", body: "Der Antrag wird gerade an den Empfänger gesendet." },
    needs_reconciliation: {
      label: "Wird abgeglichen",
      body: "Die Verbindung ist abgebrochen. Bevor wir erneut senden, fragen wir beim Empfänger nach, ob der Antrag angekommen ist. So wird nichts doppelt eingereicht.",
    },
    submitted: {
      label: "Eingereicht",
      body: "Der Empfänger hat den Eingang bestätigt. Er prüft jetzt deinen Anspruch.",
    },
    approved: { label: "Genehmigt", body: "Der Empfänger hat den Antrag genehmigt. Die Auszahlung folgt." },
    paid: { label: "Ausgezahlt", body: "Der Empfänger meldet die Auszahlung an dich." },
    failed: {
      label: "Nicht eingereicht",
      body: "Der Empfänger hat die Übermittlung abgelehnt, bevor er den Antrag angenommen hat. Du kannst einen korrigierten Antrag stellen oder direkt bei der DB einreichen.",
    },
    rejected: {
      label: "Abgelehnt",
      body: "Der Empfänger hat den Anspruch abgelehnt. Die Begründung kommt vom Empfänger. Du kannst dich an die DB oder die Schlichtungsstelle wenden.",
    },
    cancelled: { label: "Zurückgezogen", body: "Der Antrag wurde vor der Übermittlung zurückgezogen. Es wurde nichts gesendet." },
  },
};

export { journey } from "./de-journey";
export { claims } from "./de-claims";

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
  dateTime: (iso: string) =>
    new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeStyle: "medium", timeZone: "Europe/Berlin" }).format(
      new Date(iso),
    ),
};

/** Page metadata and site chrome. */
export const meta = {
  htmlLang: "de",
  ogLocale: "de_DE",
  tagline: "Entschädigung bei Zugverspätung prüfen",
  description:
    "Unabhängiger Rechner für die Verspätungsentschädigung im DB-Fernverkehr. Kostenlos, ohne Anmeldung, deine Angaben bleiben im Browser.",
  titles: {
    impressum: "Impressum",
    privacy: "Datenschutz",
    contact: "Kontakt",
    demo: "Demo: Einreichung",
    status: "Antragsstatus",
  },
};

export const chrome = {
  mainNav: "Hauptnavigation",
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
  cancel: "Abbrechen",
  /** Must stay identical in meaning to authorityText in src/lib/pipeline/demo.ts (version demo-authority-v1). */
  authorityText: (product: string) =>
    `Ich beauftrage ${product}, genau diesen Antrag in meinem Namen an den angezeigten Empfänger zu übermitteln. Ich kann den Auftrag widerrufen, solange der Antrag noch nicht gesendet wurde. Die Entschädigung zahlt der Empfänger direkt an mich aus.`,
  mockRecipient: "Mock-Anbieter (simuliert das Servicecenter Fahrgastrechte, keine echte Übermittlung)",
  announceResult: "Ergebnis",
  announceHint: "Hinweis",
  minutesUnit: (m: number) => `${m} Minuten`,
  missedConnectionStation: "Bahnhof des verpassten Anschlusses",
  euFormLanguageNote: "",
};
