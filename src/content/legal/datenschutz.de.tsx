// DRAFT: requires review by a German lawyer before going live.
import { Value } from "@/components/site/ContentPage";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { filled, SITE } from "@/config/site";
import type { Features } from "@/lib/config/env";
import { RETENTION_MONTHS } from "@/lib/db/contacts";

export function DatenschutzDe({ features }: { features: Features }) {
  const o = SITE.operator;
  return (
    <>
      <h1>Datenschutzerklärung</h1>
      <p>Stand: {SITE.privacyUpdated}</p>

      <h2>Verantwortlicher</h2>
      <address>
        <Value>{o.name}</Value>
        {filled(o.owner) ? (
          <>
            <br />
            <Value>{o.owner}</Value>
          </>
        ) : null}
        {filled(o.street) || filled(o.city) ? (
          <>
            <br />
            <Value>{o.street}</Value>, <Value>{o.postalCode}</Value> <Value>{o.city}</Value>, {o.country}
          </>
        ) : null}
        {filled(o.email) ? (
          <>
            <br />
            E-Mail: <Value>{o.email}</Value>
          </>
        ) : null}
        {filled(o.phone) ? (
          <>
            <br />
            Telefon: {o.phone}
          </>
        ) : null}
      </address>

      <h2>Das Wichtigste in Kürze</h2>
      <ul>
        <li>
          Wir speichern nur deine E-Mail-Adresse, und nur wenn du den Antrag per E-Mail anforderst. Sie dient dazu, dir
          den fertigen Antrag zu schicken. Werbung schicken wir dir nicht, und wir geben die Adresse nicht weiter.
        </li>
        <li>
          Ein Foto deiner Fahrkarte wird nur ausgelesen und nicht gespeichert. Reisedaten speichern wir nicht.
        </li>
        <li>Wir reichen nichts bei der DB ein. Den Antrag schickst du selbst an die DB.</li>
        {features.analytics ? (
          <li>
            Besuche zählen wir nur als Summe pro Tag, ohne Kennung, ohne Cookie und ohne etwas auf deinem Gerät zu
            speichern.
          </li>
        ) : null}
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

      <h2>Deine E-Mail-Adresse</h2>
      <p>
        Wenn du den Antrag per E-Mail anforderst und dafür deine E-Mail-Adresse eingibst, speichern wir sie zusammen mit deiner Sprache, dem Zeitpunkt der Eingabe
        und der Zahl der Anträge, die wir an diese Adresse geschickt haben. Die Zahl brauchen wir, um Missbrauch zu
        verhindern: An eine Adresse geht höchstens ein Antrag alle zwei Minuten und höchstens fünf pro Tag. Reisedaten,
        Beträge oder Fotos speichern wir dazu nicht.
      </p>
      <p>
        <strong>Zweck und Rechtsgrundlage:</strong> Wir verwenden die Adresse, um dir auf deine Anforderung hin den
        Antrag zu schicken (Art. 6 Abs. 1 lit. b DSGVO), und um unseren Dienst vor Missbrauch zu schützen sowie die Zahl
        der Nutzer zu kennen (Art. 6 Abs. 1 lit. f DSGVO). Werbung schicken wir dir nicht.
      </p>
      <p>
        <strong>Speicherdauer:</strong> Wir löschen die Adresse {RETENTION_MONTHS} Monate nach deiner letzten Anforderung,
        oder früher, wenn du es verlangst. Wende dich dazu an den Betreiber (siehe Impressum).
      </p>
      <p>
        <strong>Dienstleister:</strong> Die Adresse liegt in einer Datenbank bei Neon Inc. (Speicherort EU-Region
        Frankfurt). Die E-Mail mit deinem Antrag versenden wir über Resend Inc. Beide verarbeiten die Daten nur in
        unserem Auftrag (Art. 28 DSGVO).
      </p>

      <h2>Foto deiner Fahrkarte</h2>
      <p>
        Wenn du ein Foto, einen Screenshot oder ein PDF deiner Fahrkarte hochlädst, senden wir die Datei an Anthropic
        PBC, um Fahrpreis, Datum, Strecke, Zug und Auftragsnummer auszulesen. Dein Browser verkleinert große Fotos vorher.
        Wir speichern die Datei nicht; sie existiert bei uns nur für die Dauer der Anfrage. Anthropic verarbeitet sie in
        unserem Auftrag (Art. 28 DSGVO) und verwendet sie nicht zum Training seiner Modelle. Rechtsgrundlage ist Art. 6
        Abs. 1 lit. b DSGVO (du forderst das Auslesen an). Was ausgelesen wurde, siehst du vor dem Ergebnis und kannst
        es ändern.
      </p>

      <h2>Antrag per E-Mail</h2>
      <p>
        Wenn du den Antrag per E-Mail anforderst, senden wir die Angaben zu deiner Fahrt (Fahrkartenart, Fahrpreis,
        Reisedatum, Verspätung und, falls angegeben, Bahnhöfe, Zug, Auftragsnummer und Uhrzeiten) an unseren Server. Er
        berechnet die Entschädigung erneut, erstellt den Antragstext und das vorausgefüllte EU-Formular und schickt beides
        an deine E-Mail-Adresse. Die Reisedaten speichern wir dabei nicht. Name, Anschrift und Bankverbindung fragen wir
        nicht ab; die trägst du selbst in das Formular ein. Den Antrag sendest du selbst an die DB. Für die DB gelten
        dann ihre eigenen Datenschutzhinweise.
      </p>

      <h2>Übermittlung in die USA</h2>
      <p>
        Neon, Resend und Anthropic haben ihren Sitz in den USA. Soweit Daten in die USA übermittelt werden oder von dort
        darauf zugegriffen werden kann, stützt sich das auf den Angemessenheitsbeschluss zum EU-US Data Privacy
        Framework, soweit der Anbieter darunter zertifiziert ist, und/oder auf EU-Standardvertragsklauseln (Art. 46
        Abs. 2 lit. c DSGVO).
      </p>

      {features.analytics ? (
        <>
          <h2>Zählung der Besuche</h2>
          <p>
            Wir zählen, wie oft die Startseite aufgerufen wird und wie oft der Rechner, das Foto-Auslesen und der Versand
            des Antrags genutzt werden. Übertragen wird nur der Name des Ereignisses; er wird pro Tag aufsummiert. Es
            werden keine Eingaben, keine Kennungen und keine Cookies verwendet und nichts auf deinem Gerät gespeichert.
            Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO (Verbesserung des Angebots).
          </p>
        </>
      ) : null}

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

      <h2>Links zur DB und zur EU-Kommission</h2>
      <p>
        Wenn du einem Link zur DB oder zur EU-Kommission folgst, verlässt du unsere Website. Wir geben dabei keine
        Eingaben und keine Herkunftsadresse (Referrer) weiter. Auf diesen Seiten gelten die Datenschutzhinweise der
        jeweiligen Anbieter. Das Herunterladen des vorausgefüllten EU-Formulars auf der Website geschieht nur in deinem
        Browser.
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
        Die Berechnung ist eine Schätzung nach festen Regeln und ein Hinweis für dich. Das KI-Modell liest nur Angaben
        von deiner Fahrkarte aus; es entscheidet nichts und berechnet keine Beträge. Über deinen Anspruch entscheidet
        allein die DB. Es findet keine automatisierte Entscheidung im Sinne von Art. 22 DSGVO durch uns statt.
      </p>
    </>
  );
}
