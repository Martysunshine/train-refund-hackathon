// DRAFT: requires review by a German lawyer before going live.
import Link from "next/link";
import { Value } from "@/components/site/ContentPage";
import { SITE } from "@/config/site";
import { RATE_LIMIT_TEXT } from "./limits";

export function NutzungsbedingungenDe() {
  const o = SITE.operator;
  return (
    <>
      <h1>Nutzungsbedingungen</h1>
      <p>Stand: {SITE.termsUpdated}</p>

      <h2>1. Anbieter und Geltung</h2>
      <p>
        {SITE.name} wird betrieben von <Value>{o.name}</Value> („wir“). Diese Bedingungen gelten für die Nutzung der
        Website {SITE.name}. Die Angaben zum Anbieter stehen im <Link href="/impressum" prefetch={false}>Impressum</Link>.
      </p>
      <p>
        {SITE.name} ist ein Hackathon-Prototyp, kein Unternehmen: {o.name} betreibt die Website als Privatperson, ohne
        Gewinnabsicht. {SITE.project.host} hat den Hackathon veranstaltet und ist nicht Betreiber.
      </p>

      <h2>2. Was {SITE.name} macht, und was nicht</h2>
      <ul>
        <li>
          <strong>Berechnung:</strong> Wir schätzen anhand der von der Deutschen Bahn (DB) veröffentlichten Regeln, welche
          Entschädigung dir bei einer Zugverspätung zustehen kann.
        </li>
        <li>
          <strong>Fahrkarte auslesen (optional):</strong> Ein hochgeladenes Foto, ein Screenshot oder ein PDF deiner
          Fahrkarte wird mit Hilfe künstlicher Intelligenz ausgelesen, um Felder vorauszufüllen.
        </li>
        <li>
          <strong>Antrag vorbereiten und zusenden:</strong> Wenn du es anforderst, schicken wir dir per E-Mail einen
          vorbereiteten Antragstext und das offizielle EU-Formular mit deinen Reisedaten.
        </li>
      </ul>
      <p>
        Wir reichen keinen Antrag für dich ein, vertreten dich nicht gegenüber der DB, nehmen kein Geld für dich entgegen
        und erhalten keine Provision und keine sonstige Vergütung aus deiner Entschädigung. Den Antrag ergänzt,
        unterschreibt und sendest du selbst an die DB. Die DB prüft den Antrag und entscheidet darüber.
      </p>

      <h2>3. Kostenlos</h2>
      <p>Die Nutzung von {SITE.name} ist kostenlos. Du musst nichts bezahlen und kein Konto anlegen.</p>

      <h2>4. Schätzung, keine Rechtsberatung, keine Gewähr</h2>
      <p>
        Das Ergebnis ist eine unverbindliche Schätzung auf Grundlage deiner Angaben und der veröffentlichten Regeln. Es ist
        keine Rechtsberatung und keine Prüfung deines Einzelfalls. Ob und in welcher Höhe die DB eine Entschädigung
        zahlt, entscheidet allein die DB. Das Auslesen von Fahrkarten kann Fehler machen. Prüfe alle ausgelesenen Angaben,
        das Ergebnis und das Formular, bevor du den Antrag absendest. Wir übernehmen keine Gewähr für die Richtigkeit,
        Vollständigkeit und Aktualität der Berechnung.
      </p>

      <h2>5. Deine Pflichten</h2>
      <ul>
        <li>Mach richtige Angaben.</li>
        <li>Nutze {SITE.name} nur für deine eigenen Fahrten und Ansprüche und stelle jeden Anspruch nur einmal.</li>
        <li>Gib nur deine eigene E-Mail-Adresse an oder eine, bei der du dazu berechtigt bist.</li>
        <li>
          Missbrauche den Dienst nicht: keine automatisierten Massenanfragen, keine Umgehung der technischen
          Begrenzungen und keine Angriffe auf die Website.
        </li>
      </ul>
      <p>Bei einem Verstoß können wir den Zugang sperren.</p>

      <h2>6. E-Mail-Versand</h2>
      <p>
        Wir senden den vorbereiteten Antrag an die E-Mail-Adresse, die du dafür eingibst. {RATE_LIMIT_TEXT.de} Wir können
        nicht garantieren, dass die E-Mail zugestellt wird; sieh bei Bedarf im Spam-Ordner nach. Wie wir deine Adresse
        verarbeiten, steht in der <Link href="/datenschutz" prefetch={false}>Datenschutzerklärung</Link>.
      </p>

      <h2>7. Verfügbarkeit und Änderungen des Dienstes</h2>
      <p>
        Wir bemühen uns um einen störungsfreien Betrieb, schulden aber keine bestimmte Verfügbarkeit. Wir können den Dienst
        ändern, unterbrechen oder einstellen.
      </p>

      <h2>8. Haftung</h2>
      <p>
        Wir haften unbeschränkt bei Vorsatz und grober Fahrlässigkeit, bei Verletzung von Leben, Körper oder Gesundheit
        und nach dem Produkthaftungsgesetz. Bei leichter Fahrlässigkeit haften wir nur bei der Verletzung wesentlicher
        Pflichten, also solcher, deren Erfüllung die ordnungsgemäße Nutzung des Dienstes erst ermöglicht und auf die du
        regelmäßig vertrauen darfst, und dann nur für den vorhersehbaren, typischerweise eintretenden Schaden. Im
        Übrigen ist unsere Haftung ausgeschlossen.
      </p>
      <p>
        Wir haften insbesondere nicht dafür, dass die DB einen Antrag annimmt, in welcher Höhe sie zahlt oder ob du eine
        Frist einhältst. Du stellst den Antrag selbst und achtest auf die Frist; die DB nennt dafür 12 Monate.
      </p>

      <h2>9. Marken und Quellen</h2>
      <p>
        „Deutsche Bahn“, „DB“ und die zugehörigen Zeichen gehören der Deutschen Bahn AG. {SITE.name} ist unabhängig und
        nicht mit ihr verbunden. Das EU-Formular stammt von der Europäischen Kommission.
      </p>

      <h2>10. Änderungen dieser Bedingungen, anwendbares Recht</h2>
      <p>
        Wir können diese Bedingungen ändern. Es gilt die Fassung, die zum Zeitpunkt deiner Nutzung veröffentlicht ist. Es
        gilt deutsches Recht. Zwingende Verbraucherschutzvorschriften des Staates, in dem du deinen gewöhnlichen
        Aufenthalt hast, bleiben unberührt.
      </p>

      <h2>11. Kontakt</h2>
      <p>
        Fragen zu diesen Bedingungen? Schreib uns über die <Link href="/kontakt" prefetch={false}>Kontaktseite</Link>.
      </p>
    </>
  );
}
