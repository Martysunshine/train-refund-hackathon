import type { Metadata } from "next";
import { ContentPage, Value } from "@/components/site/ContentPage";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { hasPlaceholder, SITE } from "@/config/site";
import { OFFICIAL_LINKS } from "@/lib/routes/official-links";

export const metadata: Metadata = { title: "Kontakt" };

export default function KontaktPage() {
  const email = SITE.operator.email;
  return (
    <ContentPage>
      <h1>Kontakt</h1>
      <p>
        Fragen, Fehler im Rechner oder Feedback zu {SITE.name}? Schreib uns eine E-Mail. Wir antworten in der Regel
        innerhalb von zwei Werktagen.
      </p>
      <p>
        E-Mail:{" "}
        {hasPlaceholder(email) ? <Value>{email}</Value> : <a href={`mailto:${email}`}>{email}</a>}
      </p>

      <h2>Fragen zu deinem Antrag bei der DB</h2>
      <p>
        Wir sehen deine Anträge nicht und können ihren Stand nicht abfragen. Über deinen Antrag, die Auszahlung und
        Rückfragen entscheidet die DB. Wende dich dafür direkt an die DB.
      </p>
      <p>
        <ExternalLink href={OFFICIAL_LINKS.dbOverview} className="text-link">
          Fahrgastrechte und Kontakt bei der DB
        </ExternalLink>
      </p>

      <h2>Bitte keine sensiblen Daten senden</h2>
      <p>
        Schicke uns keine Fahrkarten, Auftragsnummern oder Bankdaten. Wir brauchen sie nicht, um dir zu helfen.
      </p>
    </ContentPage>
  );
}
