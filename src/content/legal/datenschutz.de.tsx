import { Value } from "@/components/site/ContentPage";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { SITE } from "@/config/site";
import type { Features } from "@/lib/config/env";

export function DatenschutzDe({ features }: { features: Features }) {
  const o = SITE.operator;
  return (
    <>
      <h1>Datenschutzerklärung</h1>
      <p>Stand: {SITE.privacyUpdated}</p>

      <h2>Verantwortlicher</h2>
      <address>
        <Value>{o.name}</Value>
        <br />
        <Value>{o.street}</Value>, <Value>{o.postalCode}</Value> <Value>{o.city}</Value>, {o.country}
        <br />
        E-Mail: <Value>{o.email}</Value>
      </address>

      <h2>Das Wichtigste in Kürze</h2>
      <ul>
        <li>Der Entschädigungsrechner läuft vollständig in deinem Browser.</li>
        <li>
          Deine Eingaben (Fahrkarte, Fahrpreis, Datum, Verspätung, Antworten) werden nicht an uns übertragen, nicht
          gespeichert, nicht in Adressen (URLs) übernommen und nicht ausgewertet. Beim Neuladen der Seite sind sie weg.
        </li>
        <li>
          Wir setzen kein Tracking, keine Tracking- oder Analyse-Cookies, keine Werbung und keine Sitzungsaufzeichnung
          ein.
        </li>
        <li>
          Das einzige Cookie ist „lang“. Es wird nur gesetzt, wenn du die Sprache umschaltest, und speichert nur „de“
          oder „en“.
        </li>
        <li>Wir reichen keinen Antrag für dich ein. Den Antrag stellst du selbst bei der DB.</li>
      </ul>

      <h2>Bereitstellung der Website (Hosting)</h2>
      <p>
        Die Website wird bei {SITE.hosting.name}, {SITE.hosting.address}, betrieben. Beim Aufruf verarbeitet der
        Hosting-Dienst technisch notwendige Daten: IP-Adresse, Zeitpunkt, aufgerufene Adresse, übertragene Datenmenge,
        Browser- und Betriebssystemangaben. Das ist erforderlich, um die Website auszuliefern und vor Angriffen zu
        schützen. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an einem sicheren und
        funktionsfähigen Angebot). Mit dem Hosting-Dienst besteht ein Vertrag zur Auftragsverarbeitung nach Art. 28
        DSGVO. Eine Übermittlung in die USA stützt sich auf den Angemessenheitsbeschluss zum EU-US Data Privacy
        Framework, unter dem der Anbieter zertifiziert ist.{" "}
        <ExternalLink href={SITE.hosting.privacyUrl} className="text-link">
          Datenschutzhinweise des Hosting-Dienstes
        </ExternalLink>
      </p>

      <h2>Cookie für die Spracheinstellung</h2>
      <p>
        Wir verwenden keine Tracking- oder Analyse-Cookies. Das einzige Cookie heißt „lang“. Es wird nur gesetzt, wenn
        du die Sprachumschaltung benutzt. Es speichert nur „de“ oder „en“, gilt 12 Monate und enthält keine Kennung.
        Das Cookie ist technisch erforderlich, damit die von dir gewünschte Funktion (Anzeige in deiner Sprache)
        bereitgestellt werden kann (§ 25 Abs. 2 Nr. 2 TDDDG).
      </p>

      {features.delayLookup ? (
        <>
          <h2>Optionale Verspätungssuche</h2>
          <p>
            Nur wenn du die Verspätungssuche nutzt, senden wir Zugnummer und Reisedatum an unseren Server und von dort an
            bahnhoftafel.de, um die aufgezeichnete Ankunft abzurufen. Diese Angaben sind nicht mit deiner Person
            verknüpft und werden von uns nicht gespeichert. bahnhoftafel.de erhält nicht deine IP-Adresse, sondern die
            unseres Servers. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO.
          </p>
        </>
      ) : null}

      {features.analytics ? (
        <>
          <h2>Anonyme Nutzungszählung</h2>
          <p>
            Wir zählen, wie oft der Rechner gestartet wird, welche Ergebnisart angezeigt wird und welcher offizielle Weg
            geöffnet wird. Dabei wird nur der Name des Ereignisses übertragen und pro Tag aufsummiert. Es werden keine
            Eingaben, keine Identifikatoren und keine Cookies verwendet und nichts auf deinem Gerät gespeichert.
            Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO (Verbesserung des Angebots).
          </p>
        </>
      ) : null}

      {features.demoPipeline ? (
        <>
          <h2>Demo der Einreichung</h2>
          <p>
            Die Demo unter „/demo/einreichen“ verwendet ausschließlich synthetische Beispieldaten. Für den Demo-Status
            speichern wir den synthetischen Antrag, seinen Verlauf und einen gehashten, ablaufenden Zugangslink. Es
            werden keine echten personenbezogenen Daten erhoben und nichts an die DB gesendet.
          </p>
        </>
      ) : null}

      <h2>Links zur DB und zur EU-Kommission</h2>
      <p>
        Wenn du einem Link zur DB oder zur EU-Kommission folgst, verlässt du unsere Website. Wir geben dabei keine
        Eingaben und keine Herkunftsadresse (Referrer) weiter. Auf diesen Seiten gelten die Datenschutzhinweise der
        jeweiligen Anbieter. Das Vorausfüllen des EU-Formulars geschieht nur in deinem Browser. Ein E-Mail-Entwurf wird
        in deinem eigenen E-Mail-Programm geöffnet und erst gesendet, wenn du selbst auf Senden klickst.
      </p>

      <h2>Kontakt per E-Mail</h2>
      <p>
        Wenn du uns schreibst, verarbeiten wir deine E-Mail-Adresse und den Inhalt deiner Nachricht, um deine Anfrage zu
        beantworten (Art. 6 Abs. 1 lit. b oder f DSGVO). Wir löschen die Nachricht, wenn die Anfrage erledigt ist und
        keine gesetzlichen Aufbewahrungspflichten entgegenstehen.
      </p>

      <h2>Deine Rechte</h2>
      <p>
        Du hast das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der
        Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20) und Widerspruch gegen Verarbeitungen auf Grundlage
        berechtigter Interessen (Art. 21). Du kannst dich außerdem bei einer Datenschutz-Aufsichtsbehörde beschweren
        (Art. 77 DSGVO), zum Beispiel in dem Bundesland, in dem du wohnst.
      </p>

      <h2>Keine automatisierte Entscheidung</h2>
      <p>
        Die Schätzung ist ein Hinweis für dich. Über deinen Anspruch entscheidet allein die DB. Es findet keine
        automatisierte Entscheidung im Sinne von Art. 22 DSGVO durch uns statt.
      </p>
    </>
  );
}
