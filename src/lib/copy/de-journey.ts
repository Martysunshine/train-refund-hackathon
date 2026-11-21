/**
 * German strings for the journey line: the train that shows where the passenger is
 * in the calculator. Re-exported from ./de.ts.
 */
export const journey = {
  calculatorLabel: "Fortschritt deiner Prüfung",
  photoLabel: "Fortschritt mit deinem Ticket-Foto",
  photo: { photo: "Foto", result: "Ergebnis", email: "Antrag per E-Mail" },
  stepOf: (step: number, total: number) => `Schritt ${step} von ${total}`,
  calculator: {
    case: "Fahrkarte & Reise",
    journey: "Preis & Verspätung",
    context: "Angaben",
    result: "Ergebnis",
    file: "Antrag per E-Mail",
    officialRoute: "Offizieller Weg",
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
    reading: "Fahrkarte wird gelesen",
  },
};
