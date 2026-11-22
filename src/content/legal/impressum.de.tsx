import { Value } from "@/components/site/ContentPage";
import { filled, SITE } from "@/config/site";

export function ImpressumDe() {
  const o = SITE.operator;
  return (
    <>
      <h1>Impressum</h1>

      <h2>Angaben gemäß § 5 DDG</h2>
      <address>
        <Value>{o.name}</Value>
        {filled(o.street) ? (
          <>
            <br />
            <Value>{o.street}</Value>
          </>
        ) : null}
        {filled(o.postalCode) || filled(o.city) ? (
          <>
            <br />
            <Value>{o.postalCode}</Value> <Value>{o.city}</Value>
          </>
        ) : null}
        {filled(o.street) || filled(o.city) ? (
          <>
            <br />
            {o.country}
          </>
        ) : null}
      </address>

      {o.representedBy ? (
        <>
          <h2>Vertreten durch</h2>
          <p>
            <Value>{o.representedBy}</Value>
          </p>
        </>
      ) : null}

      {filled(o.email) || filled(o.phone) ? (
        <>
          <h2>Kontakt</h2>
          <p>
            {filled(o.email) ? <>E-Mail: <Value>{o.email}</Value></> : null}
            {filled(o.phone) ? (
              <>
                {filled(o.email) ? <br /> : null}
                Telefon: {o.phone}
              </>
            ) : null}
          </p>
        </>
      ) : null}

      {o.register ? (
        <>
          <h2>Registereintrag</h2>
          <p>{o.register}</p>
        </>
      ) : null}

      {o.vatId ? (
        <>
          <h2>Umsatzsteuer-ID</h2>
          <p>Umsatzsteuer-Identifikationsnummer gemäß § 27a UStG: {o.vatId}</p>
        </>
      ) : null}

      <h2>Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</h2>
      <p>
        <Value>{o.contentResponsible}</Value>
      </p>

      <h2>Hackathon-Projekt, kein Unternehmen</h2>
      <p>
        {SITE.name} ist ein Prototyp, der von einem Team aus {SITE.project.team} im Rahmen eines von {SITE.project.host}{" "}
        veranstalteten Hackathons entwickelt wurde. Betreiber dieser Website ist ausschließlich {o.name} als
        Privatperson. {SITE.project.host} hat den Hackathon veranstaltet, ist aber nicht Betreiber dieser Website. Es
        besteht kein Unternehmen: keine Gesellschaft, kein Handelsregister- oder sonstiger Registereintrag und keine
        Umsatzsteuer-Identifikationsnummer. Das Angebot ist kostenlos und nicht kommerziell. Es kann jederzeit geändert oder
        eingestellt werden.
      </p>

      <h2>Unabhängigkeit</h2>
      <p>
        {SITE.name} ist ein unabhängiges Angebot und steht in keiner Verbindung zur Deutschen Bahn AG oder ihren
        Tochtergesellschaften. „DB“ und „Deutsche Bahn“ werden nur zur Beschreibung der zuständigen Stelle verwendet.
        Anträge auf Entschädigung stellst du selbst bei der DB; die DB prüft und entscheidet über jeden Antrag.
      </p>

      <h2>Keine Rechtsberatung</h2>
      <p>
        Die Berechnung ist eine unverbindliche Schätzung auf Grundlage deiner Angaben und der veröffentlichten Regeln. Sie
        ist keine Rechtsberatung und keine Prüfung deines Einzelfalls.
      </p>

      <h2>Verbraucherstreitbeilegung</h2>
      <p>
        Wir sind nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer
        Verbraucherschlichtungsstelle teilzunehmen. Für Streitigkeiten über Fahrgastrechte mit der DB ist die
        Schlichtungsstelle der DB bzw. die söp zuständig.
      </p>
    </>
  );
}
