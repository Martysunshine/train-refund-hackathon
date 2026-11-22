// DRAFT: requires review by a German lawyer before going live.
import { Value } from "@/components/site/ContentPage";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { filled, SITE } from "@/config/site";
import type { Features } from "@/lib/config/env";
import { RETENTION_MONTHS } from "@/lib/db/contacts";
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
        {filled(o.owner) ? (
          <>
            <br />
            <Value>{o.owner}</Value>
          </>
        ) : null}
        {filled(o.street) || filled(o.city) ? (
          <>
            <br />
            <Value>{o.street}</Value>, <Value>{o.postalCode}</Value> <Value>{o.city}</Value>, {countryEn(o.country)}
          </>
        ) : null}
        {filled(o.email) ? (
          <>
            <br />
            Email: <Value>{o.email}</Value>
          </>
        ) : null}
        {filled(o.phone) ? (
          <>
            <br />
            Phone: {o.phone}
          </>
        ) : null}
      </address>

      <h2>The key points</h2>
      <ul>
        <li>
          We store only your email address, and only when you ask for the claim by email. We use it to send you the
          finished claim. We do not send you advertising and do not pass the address on.
        </li>
        <li>A photo of your ticket is only read, not stored. We do not store journey details.</li>
        <li>We do not submit anything to DB. You send the claim to DB yourself.</li>
        {features.analytics ? (
          <li>
            We count visits only as a daily total, without identifiers, without cookies and without storing anything on
            your device.
          </li>
        ) : null}
        <li>The only cookie is “lang”. It is set only when you switch the language, and it stores only “de” or “en”.</li>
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

      <h2>Your email address</h2>
      <p>
        When you ask for the claim by email and enter your email address for it, we store it together with your language, the time you entered it and the
        number of claims we have sent to it. We need that number to prevent abuse: one address receives at most one claim
        every two minutes and at most five a day. We do not store journey details, amounts or photos with it.
      </p>
      <p>
        <strong>Purpose and legal basis:</strong> We use the address to send you the claim when you ask for it (Art.
        6(1)(b) GDPR), and to protect our service against abuse and know how many people use it (Art. 6(1)(f) GDPR). We
        do not send you advertising.
      </p>
      <p>
        <strong>Retention:</strong> We delete the address {RETENTION_MONTHS} months after you last asked for a claim, or
        earlier if you ask us to. To do so, contact the operator (see the legal notice).
      </p>
      <p>
        <strong>Service providers:</strong> The address is kept in a database at Neon Inc. (stored in the EU region
        Frankfurt). We send the email with your claim through Resend Inc. Both process the data only on our behalf (Art.
        28 GDPR).
      </p>

      <h2>Photo of your ticket</h2>
      <p>
        When you upload a photo, screenshot or PDF of your ticket, we send the file to Anthropic PBC to read the fare,
        date, route, train and order number. Your browser scales large photos down first. We do not store the file; it
        exists on our side only for the duration of the request. Anthropic processes it on our behalf (Art. 28 GDPR) and
        does not use it to train its models. The legal basis is Art. 6(1)(b) GDPR (you ask for the reading). You see what
        was read before the result and can change it.
      </p>

      <h2>Claim by email</h2>
      <p>
        When you ask for the claim by email, we send your journey details (ticket type, fare, travel date, delay and, if
        you entered them, stations, train, order number and times) to our server. It calculates the compensation again,
        creates the claim text and the pre-filled EU form, and sends both to your email address. We do not store the
        journey details. We do not ask for your name, address or bank details; you add them to the form yourself. You
        send the claim to DB yourself, and DB’s own privacy notice then applies.
      </p>

      <h2>Transfer to the USA</h2>
      <p>
        Neon, Resend and Anthropic are based in the USA. Where data is transferred to the USA or can be accessed from
        there, this is based on the adequacy decision for the EU-US Data Privacy Framework, where the provider is
        certified under it, and/or on EU standard contractual clauses (Art. 46(2)(c) GDPR).
      </p>

      {features.analytics ? (
        <>
          <h2>Counting visits</h2>
          <p>
            We count how often the start page is opened and how often the calculator, photo reading and claim email are
            used. Only the name of the event is transmitted, and it is totalled per day. No inputs, no identifiers and no
            cookies are used, and nothing is stored on your device. The legal basis is Art. 6(1)(f) GDPR (improving the
            service).
          </p>
        </>
      ) : null}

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

      <h2>Links to DB and the European Commission</h2>
      <p>
        When you follow a link to DB or the European Commission, you leave our website. We do not pass on any inputs or
        the referring address (referrer). The privacy notices of the respective providers apply on those sites.
        Downloading the pre-filled EU form on the website happens only in your browser.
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
        The calculation is an estimate based on fixed rules and guidance for you. The AI model only reads details from
        your ticket; it decides nothing and calculates no amounts. Only DB decides on your claim. We do not make any
        automated decision within the meaning of Art. 22 GDPR.
      </p>
    </>
  );
}
