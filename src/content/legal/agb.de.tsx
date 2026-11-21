// DRAFT: requires review by a German lawyer before going live.
import Link from "next/link";
import { Value } from "@/components/site/ContentPage";
import { SITE } from "@/config/site";

export function AgbDe({ feePercent }: { feePercent: number }) {
  const o = SITE.operator;
  const fee = `${feePercent.toLocaleString("de-DE")} %`;
  const operatorContact = (
    <>
      <Value>{o.name}</Value>, <Value>{o.street}</Value>, <Value>{o.postalCode}</Value> <Value>{o.city}</Value>,{" "}
      {o.country}, E-Mail: <Value>{o.email}</Value>
    </>
  );

  return (
    <>
      <h1>Allgemeine Geschäftsbedingungen</h1>
      <p>für den Einreichungsservice von {SITE.name}</p>

      <h2>1. Wer wir sind und wofür diese Bedingungen gelten</h2>
      <p>
        Anbieter ist {operatorContact} (im Folgenden „wir“). Diese Bedingungen gelten für den Vertrag, mit dem du uns
        beauftragst, deinen Anspruch auf Entschädigung wegen Verspätung nach Artikel 19 der Verordnung (EU) 2021/782
        (Fahrgastrechte im Eisenbahnverkehr) bei der Deutschen Bahn (DB) für dich einzureichen. Der kostenlose Rechner
        auf unserer Website ist kein Teil dieses Vertrags.
      </p>
      <p>
        {SITE.name} ist unabhängig und steht in keiner Verbindung zur Deutschen Bahn AG oder ihren
        Tochtergesellschaften.
      </p>

      <h2>2. Was wir für dich tun</h2>
      <p>Wir reichen deinen Antrag ein, wenn alle folgenden Punkte zutreffen (Pilotphase):</p>
      <ul>
        <li>eine reisende Person,</li>
        <li>eine bezahlte einfache Fahrt (keine Hin- und Rückfahrt) im DB-Fernverkehr (ICE, IC oder EC),</li>
        <li>die Fahrkarte wurde bei der DB gekauft,</li>
        <li>die Reise wurde angetreten und beendet,</li>
        <li>du bist mit mindestens 60 Minuten Verspätung am Zielbahnhof angekommen.</li>
      </ul>
      <p>Unsere Leistung umfasst:</p>
      <ul>
        <li>
          Wir reichen den Antrag in deinem Namen als dein Vertreter bei der DB ein. Dafür verwenden wir das offizielle
          EU-Formular für Erstattungs- und Entschädigungsanträge und senden es mit deiner Fahrkarte und deiner Vollmacht
          per E-Mail an die von der DB veröffentlichte Adresse.
        </li>
        <li>Wir bitten die DB, die Entschädigung auf unser Geschäftskonto zu zahlen.</li>
        <li>Wir verfolgen den Antrag, werten die Antworten der DB aus und halten dich per E-Mail auf dem Laufenden.</li>
        <li>Wir leiten dir das Geld, das wir von der DB erhalten, abzüglich unserer Vergütung weiter.</li>
      </ul>
      <p>
        Über deinen Anspruch entscheidet allein die DB. Wir können keinen Erfolg und keine bestimmte Höhe der
        Entschädigung zusagen. Wir führen keine Klagen und keine Schlichtungsverfahren für dich.
      </p>
      <p>
        Wir können eine Einreichung ablehnen, zum Beispiel wenn die Voraussetzungen oben nicht erfüllt sind oder die
        Fahrkarte nicht lesbar ist. Dann sagen wir dir das per E-Mail, und es entstehen dir keine Kosten.
      </p>

      <h2>3. Wie der Vertrag zustande kommt</h2>
      <p>
        Du gibst die Daten deiner Reise ein, lädst deine Fahrkarte hoch und gibst deinen Namen, deine Anschrift, deine
        E-Mail-Adresse, optional deine Telefonnummer sowie IBAN, BIC und Kontoinhaber an. Vor dem Absenden siehst du eine
        Übersicht und kannst alle Angaben prüfen und korrigieren. Mit dem Häkchen bestätigst du diese Bedingungen, die
        Vollmacht und Zahlungsanweisung (Abschnitt 4) und die Datenschutzhinweise. Mit dem Absenden gibst du ein
        verbindliches Angebot ab. Der Vertrag kommt zustande, wenn wir dir den Eingang per E-Mail bestätigen.
      </p>
      <p>
        Vertragssprache ist Deutsch. Wir speichern, welcher Fassung dieser Bedingungen und der Vollmacht du zugestimmt
        hast, und den Zeitpunkt deiner Zustimmung. Diese Bedingungen kannst du jederzeit auf dieser Seite aufrufen,
        speichern und ausdrucken.
      </p>

      <h2>4. Vollmacht und Zahlungsanweisung</h2>
      <p>
        Du bevollmächtigst uns, in deinem Namen den Antrag auf Entschädigung für die angegebene Reise bei der DB
        einzureichen, dazu mit der DB zu korrespondieren und ihre Entscheidung entgegenzunehmen. Du weist die DB an, die
        Entschädigung auf unser Geschäftskonto zu zahlen, und ermächtigst uns, die Zahlung für dich entgegenzunehmen.
      </p>
      <p>
        Du trittst deinen Anspruch <strong>nicht</strong> an uns ab. Der Anspruch bleibt deiner. Wir handeln als dein
        Vertreter.
      </p>

      <h2>5. Automatisierte Bearbeitung</h2>
      <p>
        Die Bearbeitung läuft weitgehend automatisch. Eine Software, darunter ein KI-Modell, liest deine Fahrkarte und
        die Antworten der DB aus. Unklare Fälle prüft ein Mensch. Die Software entscheidet nicht über deinen Anspruch;
        das tut allein die DB.
      </p>

      <h2>6. Vergütung</h2>
      <p>
        Wir arbeiten nur gegen eine Erfolgsprovision. Sie beträgt <strong>{fee}</strong> des Betrags, den wir von der DB
        für deinen Antrag tatsächlich erhalten, inkl. gesetzlicher Umsatzsteuer, soweit anfallend. Wir ziehen die
        Vergütung ab, bevor wir dir das Geld weiterleiten.
      </p>
      <p>
        Zahlt die DB nichts, zahlst du nichts. Es fallen dann weder eine Vergütung noch sonstige Kosten an. Weitere
        Kosten berechnen wir nicht.
      </p>

      <h2>7. Auszahlung</h2>
      <p>
        Den Rest überweisen wir innerhalb von 14 Tagen, nachdem das Geld der DB bei uns eingegangen ist, auf die IBAN,
        die du angegeben hast. Wir schicken dir dazu eine Abrechnung per E-Mail.
      </p>
      <p>
        Es kann sein, dass die DB die Entschädigung auf unseren Antrag hin nicht an uns, sondern direkt an dich zahlt.
        Dann gib uns bitte innerhalb von 14 Tagen nach Eingang Bescheid. Auch in diesem Fall schuldest du die Vergütung
        nach Abschnitt 6, berechnet auf den Betrag, den die DB dir gezahlt hat. Wir schicken dir dafür eine Rechnung, die
        innerhalb von 14 Tagen nach Erhalt zu zahlen ist. Zahlt die DB nicht auf unseren Antrag hin, sondern auf einen
        Antrag, den du vor unserer Einreichung selbst gestellt hattest, schuldest du keine Vergütung.
      </p>

      <h2>8. Deine Pflichten</h2>
      <ul>
        <li>Deine Angaben und die hochgeladene Fahrkarte müssen wahr und vollständig sein.</li>
        <li>
          Reiche jeden Anspruch nur einmal ein: Stelle für dieselbe Reise keinen weiteren Antrag bei der DB oder über
          einen anderen Dienst, solange wir für dich tätig sind.
        </li>
        <li>Leite uns jede Nachricht der DB zu diesem Antrag weiter, die du direkt erhältst.</li>
        <li>Sag uns Bescheid, wenn die DB direkt an dich zahlt (siehe Abschnitt 7).</li>
      </ul>

      <h2>9. Beenden des Auftrags</h2>
      <p>
        Du kannst den Auftrag und die Vollmacht jederzeit widerrufen, zum Beispiel per E-Mail an <Value>{o.email}</Value>
        . Geschieht das, bevor wir den Antrag an die DB gesendet haben, reichen wir nichts ein, und es entstehen dir keine
        Kosten.
      </p>
      <p>
        Nachdem wir den Antrag gesendet haben, macht ein Widerruf die Einreichung nicht rückgängig. Wir werden danach
        nicht mehr für dich tätig. Die Vergütung fällt auch dann nur auf Geld an, das die DB auf diesen Antrag hin
        tatsächlich zahlt. Geht es bei uns ein, leiten wir es nach Abschnitt 7 weiter.
      </p>
      <p>Dein gesetzliches Widerrufsrecht (Abschnitt 10) bleibt davon unberührt.</p>

      <h2>10. Widerrufsrecht für Verbraucher</h2>
      <p>
        Wenn du Verbraucher bist, hast du ein gesetzliches Widerrufsrecht. Die folgende Belehrung verwendet den
        gesetzlichen Mustertext, daher die Anrede „Sie“.
      </p>

      <h3>Widerrufsbelehrung</h3>
      <p>
        <strong>Widerrufsrecht</strong>
      </p>
      <p>
        Sie haben das Recht, binnen vierzehn Tagen ohne Angabe von Gründen diesen Vertrag zu widerrufen. Die
        Widerrufsfrist beträgt vierzehn Tage ab dem Tag des Vertragsabschlusses.
      </p>
      <p>
        Um Ihr Widerrufsrecht auszuüben, müssen Sie uns ({operatorContact}) mittels einer eindeutigen Erklärung (z. B.
        ein mit der Post versandter Brief oder E-Mail) über Ihren Entschluss, diesen Vertrag zu widerrufen, informieren.
        Sie können dafür das beigefügte Muster-Widerrufsformular verwenden, das jedoch nicht vorgeschrieben ist.
      </p>
      <p>
        Zur Wahrung der Widerrufsfrist reicht es aus, dass Sie die Mitteilung über die Ausübung des Widerrufsrechts vor
        Ablauf der Widerrufsfrist absenden.
      </p>
      <p>
        <strong>Folgen des Widerrufs</strong>
      </p>
      <p>
        Wenn Sie diesen Vertrag widerrufen, haben wir Ihnen alle Zahlungen, die wir von Ihnen erhalten haben,
        einschließlich der Lieferkosten (mit Ausnahme der zusätzlichen Kosten, die sich daraus ergeben, dass Sie eine
        andere Art der Lieferung als die von uns angebotene, günstigste Standardlieferung gewählt haben), unverzüglich
        und spätestens binnen vierzehn Tagen ab dem Tag zurückzuzahlen, an dem die Mitteilung über Ihren Widerruf dieses
        Vertrags bei uns eingegangen ist. Für diese Rückzahlung verwenden wir dasselbe Zahlungsmittel, das Sie bei der
        ursprünglichen Transaktion eingesetzt haben, es sei denn, mit Ihnen wurde ausdrücklich etwas anderes vereinbart;
        in keinem Fall werden Ihnen wegen dieser Rückzahlung Entgelte berechnet.
      </p>
      <p>
        Haben Sie verlangt, dass die Dienstleistungen während der Widerrufsfrist beginnen sollen, so haben Sie uns einen
        angemessenen Betrag zu zahlen, der dem Anteil der bis zu dem Zeitpunkt, zu dem Sie uns von der Ausübung des
        Widerrufsrechts hinsichtlich dieses Vertrags unterrichten, bereits erbrachten Dienstleistungen im Vergleich zum
        Gesamtumfang der im Vertrag vorgesehenen Dienstleistungen entspricht.
      </p>
      <p>
        <strong>Vorzeitiges Erlöschen des Widerrufsrechts</strong>
      </p>
      <p>
        Mit dem Häkchen vor dem Absenden verlangst du ausdrücklich, dass wir mit der Leistung sofort beginnen, also noch
        vor Ablauf der Widerrufsfrist. Du bestätigst damit auch, dass du weißt: Dein Widerrufsrecht erlischt, sobald wir
        die Leistung vollständig erbracht haben.
      </p>
      <p>Ende der Widerrufsbelehrung</p>

      <h3>Muster-Widerrufsformular</h3>
      <p>(Wenn Sie den Vertrag widerrufen wollen, dann füllen Sie bitte dieses Formular aus und senden Sie es zurück.)</p>
      <ul>
        <li>An {operatorContact}:</li>
        <li>
          Hiermit widerrufe(n) ich/wir (*) den von mir/uns (*) abgeschlossenen Vertrag über die Erbringung der folgenden
          Dienstleistung: Einreichung eines Antrags auf Entschädigung bei der DB für die Reise am ________ von ________
          nach ________
        </li>
        <li>Bestellt am: ________</li>
        <li>Name des/der Verbraucher(s): ________</li>
        <li>Anschrift des/der Verbraucher(s): ________</li>
        <li>Unterschrift des/der Verbraucher(s) (nur bei Mitteilung auf Papier): ________</li>
        <li>Datum: ________</li>
      </ul>
      <p>(*) Unzutreffendes streichen.</p>

      <h2>11. Haftung</h2>
      <p>
        Wir haften unbeschränkt bei Vorsatz und grober Fahrlässigkeit, bei Verletzung des Lebens, des Körpers oder der
        Gesundheit sowie nach dem Produkthaftungsgesetz.
      </p>
      <p>
        Bei leichter Fahrlässigkeit haften wir nur, wenn wir eine wesentliche Vertragspflicht verletzen. Das ist eine
        Pflicht, ohne die der Vertrag nicht ordnungsgemäß erfüllt werden kann und auf deren Einhaltung du regelmäßig
        vertrauen darfst, zum Beispiel die rechtzeitige Weiterleitung des Geldes. In diesem Fall ist unsere Haftung auf
        den vertragstypischen, vorhersehbaren Schaden begrenzt. Im Übrigen haften wir für leichte Fahrlässigkeit nicht.
      </p>
      <p>
        Wir übernehmen keine Garantie dafür, dass die DB deinen Antrag annimmt oder eine bestimmte Summe zahlt.
      </p>

      <h2>12. Datenschutz</h2>
      <p>
        Wie wir deine Daten verarbeiten, erklären wir in den{" "}
        <Link href="/datenschutz" className="text-link">
          Datenschutzhinweisen
        </Link>
        .
      </p>

      <h2>13. Anwendbares Recht und Streitbeilegung</h2>
      <p>
        Es gilt deutsches Recht. Bist du Verbraucher, bleiben die zwingenden Verbraucherschutzvorschriften des Staates,
        in dem du deinen gewöhnlichen Aufenthalt hast, unberührt.
      </p>
      <p>
        Die Plattform der EU-Kommission zur Online-Streitbeilegung (OS-Plattform) wurde am 20. Juli 2025 eingestellt.
        Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer
        Verbraucherschlichtungsstelle teilzunehmen.
      </p>
    </>
  );
}
