/**
 * German strings for the journey line: the train that shows where the passenger is
 * in the calculator or in a submission. Re-exported from ./de.ts.
 */
export const journey = {
  calculatorLabel: "Fortschritt deiner Prüfung",
  pipelineLabel: "Stand deines Antrags",
  stepOf: (step: number, total: number) => `Schritt ${step} von ${total}`,
  calculator: {
    case: "Fahrkarte & Reise",
    journey: "Preis & Verspätung",
    context: "Angaben",
    result: "Ergebnis",
    file: "Antrag stellen",
    officialRoute: "Offizieller Weg",
  },
  pipeline: {
    authorised: "Beauftragt",
    transmitting: "In Übermittlung",
    submitted: "Eingereicht",
    decided: "Entschieden",
    paymentReceived: "Zahlung erhalten",
    paidOut: "Ausgezahlt",
  },
  /** Read by screen readers after each station name. */
  state: {
    done: "erledigt",
    current: "aktueller Schritt",
    upcoming: "noch offen",
    skipped: "entfällt",
  },
  notes: {
    ongoing: "Weiter nach der Ankunft am Zielbahnhof",
    stale: "Angaben geändert: neu berechnen",
    submitting: "Antrag wird übermittelt",
    queued: "Wartet auf den Versand",
    sending: "Wird an den Empfänger gesendet",
    reconciling: "Wir prüfen, ob der Antrag angekommen ist",
    failed: "Übermittlung fehlgeschlagen",
    rejected: "Antrag abgelehnt",
    cancelled: "Antrag zurückgezogen",
    reviewing: "Wir prüfen deinen Antrag",
    payingOut: "Wir überweisen deinen Anteil",
  },
};
