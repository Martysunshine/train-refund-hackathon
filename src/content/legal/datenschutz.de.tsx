// DRAFT: requires review by a German lawyer before going live.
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
        <li>
          Der kostenlose Entschädigungsrechner läuft vollständig in deinem Browser. Deine Eingaben im Rechner
          (Fahrkarte, Fahrpreis, Datum, Verspätung, Antworten) werden nicht an uns übertragen, nicht gespeichert, nicht
          in Adressen (URLs) übernommen und nicht ausgewertet. Beim Neuladen der Seite sind sie weg.
        </li>
        <li>
          Nur wenn du uns beauftragst, deinen Antrag bei der DB einzureichen (Einreichungsservice), verarbeiten wir die
          dafür nötigen Daten: Reisedaten, Fahrkarte, Name, Anschrift, Kontaktdaten und Bankverbindung. Details stehen
          unten.
        </li>
        <li>Personenbezogene Daten, Dateien und Bankdaten speichern wir verschlüsselt.</li>
        <li>
          Wir verwenden Cloudflare Web Analytics ohne Cookies, um Besuche der Startseite und deren Ladeleistung
          zusammengefasst zu messen. Wir verwenden keine Tracking- oder Analyse-Cookies, keine Werbung und keine
          Sitzungsaufzeichnung.
        </li>
        <li>
          Das einzige Cookie ist „lang“. Es wird nur gesetzt, wenn du die Sprache umschaltest, und speichert nur „de“
          oder „en“.
        </li>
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

      <h2>Besuchszählung mit Cloudflare Web Analytics</h2>
      <p>
        Auf der öffentlichen Startseite verwenden wir Cloudflare Web Analytics, um Besuche, Seitenaufrufe und
        Ladezeiten zusammengefasst auszuwerten. Der Dienst verwendet keine Cookies und erstellt keine dauerhaften
        Besucherkennungen. Die Messung beginnt mit der Einrichtung am 21. November 2026. Automatische Messungen
        weiterer Seitenwechsel sind deaktiviert; auf Antrags-, Status- und Verwaltungsseiten binden wir das Skript
        nicht ein. Eingaben im Rechner, Fahrkarten und Formulardaten werden nicht an diesen Analysedienst gesendet.
        Anbieter ist Cloudflare, Inc. Die technischen Messdaten werden an Cloudflare übermittelt. Mehr dazu in den{" "}
        <ExternalLink href="https://www.cloudflare.com/web-analytics/" className="text-link">
          Informationen zu Cloudflare Web Analytics
        </ExternalLink>.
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

      <h2>Einreichung deines Antrags (Einreichungsservice)</h2>
      <p>
        Wenn du uns beauftragst, deinen Antrag auf Entschädigung bei der DB einzureichen, verarbeiten wir folgende
        Daten:
      </p>
      <ul>
        <li>Reisedaten (zum Beispiel Datum, Zug, Start- und Zielbahnhof, Fahrpreis, Verspätung),</li>
        <li>die hochgeladene Fahrkarte als Datei,</li>
        <li>Name, Anschrift, E-Mail-Adresse und, wenn du sie angibst, Telefonnummer,</li>
        <li>IBAN, BIC und Kontoinhaber,</li>
        <li>
          die erteilte Vollmacht und Zahlungsanweisung (Zeitpunkt deiner Zustimmung und Fassung des Textes, dem du
          zugestimmt hast),
        </li>
        <li>den Schriftverkehr mit der DB zu deinem Antrag,</li>
        <li>die Beträge, die wir von der DB erhalten und an dich auszahlen.</li>
      </ul>
      <p>
        <strong>Zweck und Rechtsgrundlage:</strong> Wir verarbeiten diese Daten, um den Vertrag mit dir zu erfüllen:
        den Antrag einzureichen, ihn zu verfolgen, das Geld entgegenzunehmen und an dich weiterzuleiten (Art. 6 Abs. 1
        lit. b DSGVO). Buchungsbelege wie Abrechnungen und Zahlungsnachweise bewahren wir auf, weil wir gesetzlich dazu
        verpflichtet sind (Art. 6 Abs. 1 lit. c DSGVO in Verbindung mit § 147 AO und § 257 HGB).
      </p>
      <p>
        <strong>Bereitstellung:</strong> Die Angaben sind für den Vertrag nötig. Die Telefonnummer ist freiwillig. Ohne
        die übrigen Angaben können wir deinen Antrag nicht einreichen.
      </p>
      <p>
        <strong>Speicherung und Löschung:</strong> Personenbezogene Daten, Dateien und Bankdaten speichern wir
        verschlüsselt. Die Daten zu deinem Antrag löschen wir 12 Monate nach Abschluss des Antrags. Ausgenommen sind
        Buchungsbelege: Sie bewahren wir so lange auf, wie es das Steuer- und Handelsrecht vorschreibt, je nach Art der
        Unterlage 6 bis 10 Jahre, und löschen sie danach.
      </p>
      <p>
        <strong>Empfänger:</strong> Empfänger deines Antrags ist die DB Fernverkehr AG (Servicecenter Fahrgastrechte).
        Ihr senden wir das ausgefüllte EU-Formular, deine Fahrkarte und deine Vollmacht. Für die DB gelten ihre eigenen
        Datenschutzhinweise. Außerdem setzen wir folgende Dienstleister ein, die Daten nur in unserem Auftrag und nach
        unseren Weisungen verarbeiten (Auftragsverarbeitung nach Art. 28 DSGVO):
      </p>
      <ul>
        <li>{SITE.hosting.name} (Hosting der Website und der Anwendung),</li>
        <li>Neon Inc. (Datenbank, Speicherort in der EU-Region Frankfurt),</li>
        <li>Resend Inc. (Versand und Empfang von E-Mails, auch an und von der DB),</li>
        <li>
          Anthropic PBC (KI-gestütztes Auslesen von Fahrkarten und E-Mails; Anthropic verwendet die Daten nicht zum
          Training seiner Modelle).
        </li>
      </ul>
      <p>
        <strong>Übermittlung in die USA:</strong> Diese Dienstleister haben ihren Sitz in den USA. Soweit Daten in die USA
        übermittelt werden oder von dort darauf zugegriffen werden kann, stützt sich das auf den Angemessenheitsbeschluss
        zum EU-US Data Privacy Framework, soweit der Anbieter darunter zertifiziert ist, und/oder auf
        EU-Standardvertragsklauseln (Art. 46 Abs. 2 lit. c DSGVO).
      </p>
      <p>
        <strong>E-Mails an dich:</strong> Wir schreiben dir per E-Mail, wenn dein Antrag eingegangen ist und wenn sich
        sein Stand ändert, zum Beispiel wenn die DB antwortet oder wir Geld an dich auszahlen. Das gehört zur Erfüllung
        des Vertrags (Art. 6 Abs. 1 lit. b DSGVO). Werbung schicken wir dir nicht.
      </p>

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

      <h2>Automatisierte Verarbeitung, keine automatisierte Entscheidung</h2>
      <p>
        Die Schätzung im Rechner ist ein Hinweis für dich. Im Einreichungsservice liest eine Software, darunter ein
        KI-Modell, deine Fahrkarte und die Antworten der DB aus. Die KI entnimmt dabei nur Angaben (zum Beispiel
        Zugnummer, Datum oder die Entscheidung der DB); sie entscheidet nichts. Unklare Fälle prüft ein Mensch. Über
        deinen Anspruch entscheidet allein die DB. Es findet keine automatisierte Entscheidung im Sinne von Art. 22
        DSGVO durch uns statt.
      </p>
    </>
  );
}
