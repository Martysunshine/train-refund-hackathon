import { Value } from "@/components/site/ContentPage";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { SITE } from "@/config/site";
import type { Features } from "@/lib/config/env";
import { countryEn } from "./country";

export function DatenschutzEn({ features }: { features: Features }) {
  const o = SITE.operator;
  return (
    <>
      <p>
        <em>This is a convenience translation. The German version is legally binding.</em>
      </p>
      <h1>Privacy policy</h1>
      <p>Last updated: {SITE.privacyUpdated}</p>

      <h2>Controller</h2>
      <address>
        <Value>{o.name}</Value>
        <br />
        <Value>{o.street}</Value>, <Value>{o.postalCode}</Value> <Value>{o.city}</Value>, {countryEn(o.country)}
        <br />
        Email: <Value>{o.email}</Value>
      </address>

      <h2>The key points</h2>
      <ul>
        <li>The compensation calculator runs entirely in your browser.</li>
        <li>
          Your inputs (ticket, fare, date, delay, answers) are not sent to us, not stored, not added to addresses (URLs)
          and not analysed. When you reload the page, they are gone.
        </li>
        <li>We use no tracking, no tracking or analytics cookies, no advertising and no session recording.</li>
        <li>
          The only cookie is “lang”. It is set only when you switch the language, and it stores only “de” or “en”.
        </li>
        <li>We do not submit a claim for you. You submit the claim to DB yourself.</li>
      </ul>

      <h2>Providing the website (hosting)</h2>
      <p>
        The website is operated by {SITE.hosting.name}, {SITE.hosting.address}. When you visit it, the hosting service
        processes technically necessary data: IP address, time, requested address, amount of data transferred, browser
        and operating system details. This is necessary to deliver the website and to protect it against attacks. The
        legal basis is Art. 6(1)(f) GDPR (legitimate interest in a secure and functioning service). A data processing
        agreement pursuant to Art. 28 GDPR is in place with the hosting service. Any transfer to the USA is based on the
        adequacy decision for the EU-US Data Privacy Framework, under which the provider is certified.{" "}
        <ExternalLink href={SITE.hosting.privacyUrl} className="text-link">
          Privacy notice of the hosting service
        </ExternalLink>
      </p>

      <h2>Cookie for the language setting</h2>
      <p>
        We do not use tracking or analytics cookies. The only cookie is called “lang”. It is set only when you use the
        language switch. It stores only “de” or “en”, lasts 12 months and contains no identifier. The cookie is
        technically necessary to provide the feature you requested (showing the site in your language) (§ 25 Abs. 2
        Nr. 2 TDDDG).
      </p>

      {features.delayLookup ? (
        <>
          <h2>Optional delay lookup</h2>
          <p>
            Only if you use the delay lookup do we send the train number and travel date to our server and from there to
            bahnhoftafel.de to retrieve the recorded arrival. This information is not linked to you and is not stored by
            us. bahnhoftafel.de does not receive your IP address, only that of our server. The legal basis is Art.
            6(1)(f) GDPR.
          </p>
        </>
      ) : null}

      {features.analytics ? (
        <>
          <h2>Anonymous usage count</h2>
          <p>
            We count how often the calculator is started, which type of result is shown and which official route is
            opened. Only the name of the event is transmitted, and it is totalled per day. No inputs, no identifiers and
            no cookies are used, and nothing is stored on your device. The legal basis is Art. 6(1)(f) GDPR (improving
            the service).
          </p>
        </>
      ) : null}

      {features.demoPipeline ? (
        <>
          <h2>Submission demo</h2>
          <p>
            The demo at “/demo/einreichen” uses only synthetic sample data. For the demo status, we store the synthetic
            claim, its history and a hashed, expiring access link. No real personal data is collected and nothing is
            sent to DB.
          </p>
        </>
      ) : null}

      <h2>Links to DB and the European Commission</h2>
      <p>
        When you follow a link to DB or the European Commission, you leave our website. We do not pass on any inputs or
        the referring address (referrer). The privacy notices of the respective providers apply on those sites.
        Pre-filling the EU form happens only in your browser. An email draft opens in your own email program and is only
        sent when you click send yourself.
      </p>

      <h2>Contact by email</h2>
      <p>
        If you write to us, we process your email address and the content of your message to answer your enquiry (Art.
        6(1)(b) or (f) GDPR). We delete the message once the enquiry is resolved, unless statutory retention obligations
        prevent this.
      </p>

      <h2>Your rights</h2>
      <p>
        You have the right of access (Art. 15 GDPR), rectification (Art. 16), erasure (Art. 17), restriction of
        processing (Art. 18), data portability (Art. 20) and to object to processing based on legitimate interests (Art.
        21). You can also lodge a complaint with a data protection supervisory authority (Art. 77 GDPR), for example in
        the federal state (Bundesland) where you live.
      </p>

      <h2>No automated decision-making</h2>
      <p>
        The estimate is guidance for you. Only DB decides on your claim. We do not make any automated decision within
        the meaning of Art. 22 GDPR.
      </p>
    </>
  );
}
