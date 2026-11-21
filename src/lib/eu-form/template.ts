/**
 * Pinned official EU reimbursement and compensation request form (German,
 * accessible version), Implementing Regulation (EU) 2024/949.
 *
 * Source: European Commission, downloaded 21 November 2026 from
 * https://transport.ec.europa.eu/reimbursement-and-compensation-requests-form_de
 *
 * If the Commission publishes a new template, download it, verify the field names
 * below against it (they are the AcroForm names, inherited from the Italian master),
 * update the hash and bump TEMPLATE_VERSION. On any mismatch at runtime the
 * prefill is refused and the passenger gets the original form and the checklist.
 */
export const TEMPLATE_VERSION = "eu-2024-949-de-accessible-2026-11-21";
export const TEMPLATE_PATH = "/forms/eu-antragsformular-de-2024-949.pdf";
export const TEMPLATE_SHA256 = "150e802438c62625b8200c702258fc76c9ae58711a89b3c24ce6505023917c76";

/** AcroForm field names, mapped to the form's section numbers. */
export const FIELDS = {
  // 1. Grund des Antrags (checkboxes)
  reasonDelay: "Motivi della richiesta 1", // Verspätung
  reasonCancellation: "Motivi della richiesta 2", // Ausfall
  reasonMissedConnection: "Motivi della richiesta 3", // Verpasster Anschluss
  // 3.1 Name des Eisenbahnunternehmens
  railwayUndertaking: "Nome dell'impresa ferroviaria 1",
  // 3.2 Fahrt laut Fahrplan
  scheduledDate: "Viaggio previsto 1", // 3.2.1 Abreisedatum TT/MM/JJJJ
  origin: "Viaggio previsto 2", // 3.2.2 Abreisebahnhof
  destination: "Viaggio previsto 3", // 3.2.3 Zielbahnhof
  scheduledDeparture: "Viaggio previsto 4", // 3.2.4 Abfahrtszeit laut Fahrplan
  scheduledArrival: "Scheduled journey 5", // 3.2.5 Ankunftszeit laut Fahrplan
  train: "Viaggio previsto 6", // 3.2.6 Zugnummer/Zugkategorie
  bookingNumber: "Viaggio previsto 7", // 3.2.7 Fahrkartennummer/Buchungsnummer
  fare: "Viaggio previsto 8", // 3.2.8 Fahrkartenpreis
  // 3.3 Tatsächliche Fahrt
  actualArrivalDate: "Viaggio effettivo 1", // 3.3.1 Tatsächliches Ankunftsdatum
  actualArrival: "Viaggio effettivo 3", // 3.3.3 Tatsächliche Ankunftszeit am Zielort
  missedConnectionStation: "Viaggio effettivo 5", // 3.3.5 Verpasster Anschluss in
  // 4. Art des Antrags (checkboxes)
  claimCompensation: "Specificare la richiesta/le richieste 2", // Entschädigung
  band60to119: "Selezionare una delle 3 opzioni 1",
  band120plus: "Selezionare una delle 3 opzioni 2",
} as const;

/** Fields the passenger always completes personally (never prefilled). */
export const PASSENGER_ONLY_FIELDS = [
  "Nome 1",
  "Nome 2",
  "Indirizzo 2",
  "Indirizzo 3",
  "Indirizzo 4",
  "Indirizzo 5",
  "Indirizzo 6",
  "Dati di contatto 1",
  "Dati di contatto 2",
  "Forma di pagamento preferita 1",
  "Forma di pagamento preferita 2",
  "Estremi del pagamento 1",
  "Estremi del pagamento 2",
  "Estremi del pagamento 3",
  "Estremi del pagamento 4",
  "Regolamento generale sulla protezione dei dati 1",
  "Regolamento generale sulla protezione dei dati 2",
  "Informazioni 1",
  "Informazioni 2",
  "Informazioni 3",
] as const;
