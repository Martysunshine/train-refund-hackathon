// DRAFT: requires review by a German lawyer before going live.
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
        <li>
          The free compensation calculator runs entirely in your browser. Your inputs in the calculator (ticket, fare,
          date, delay, answers) are not sent to us, not stored, not added to addresses (URLs) and not analysed. When you
          reload the page, they are gone.
        </li>
        <li>
          Only if you instruct us to file your claim with DB (claim filing service) do we process the data needed for
          it: journey details, ticket, name, address, contact details and bank details. Details are below.
        </li>
        <li>We store personal data, files and bank details encrypted.</li>
        <li>We use cookieless Cloudflare Web Analytics for aggregate homepage visits and loading performance. We use no tracking or analytics cookies, advertising or session recording.</li>
        <li>
          The only cookie is “lang”. It is set only when you switch the language, and it stores only “de” or “en”.
        </li>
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

      <h2>Visit counts with Cloudflare Web Analytics</h2>
      <p>
        We use Cloudflare Web Analytics on the public homepage to measure aggregate visits, page views and loading
        performance. The service uses no cookies or persistent visitor identifiers. Measurement starts with its setup
        on 21 November 2026. Automatic measurement of subsequent route changes is disabled; we do not include the
        script on claim, status or administration pages. Calculator inputs, tickets and form values are not sent to
        this analytics service. The provider is Cloudflare, Inc. Technical measurement data is transmitted to Cloudflare.
        See the{" "}
        <ExternalLink href="https://www.cloudflare.com/web-analytics/" className="text-link">
          Cloudflare Web Analytics information
        </ExternalLink>.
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

      <h2>Filing your claim (claim filing service)</h2>
      <p>If you instruct us to file your compensation claim with DB, we process the following data:</p>
      <ul>
        <li>journey details (for example date, train, departure and destination station, fare, delay),</li>
        <li>the uploaded ticket file,</li>
        <li>name, address, email address and, if you provide it, phone number,</li>
        <li>IBAN, BIC and account holder,</li>
        <li>
          the authorisation and payment instruction you gave (time of your consent and the version of the text you
          agreed to),
        </li>
        <li>correspondence with DB about your claim,</li>
        <li>the amounts we receive from DB and pay out to you.</li>
      </ul>
      <p>
        <strong>Purpose and legal basis:</strong> We process this data to perform our contract with you: to file the
        claim, follow it up, receive the money and pass it on to you (Art. 6(1)(b) GDPR). We keep accounting records
        such as statements and proof of payment because the law requires us to (Art. 6(1)(c) GDPR in conjunction with §
        147 AO and § 257 HGB).
      </p>
      <p>
        <strong>Providing data:</strong> The details are needed for the contract. The phone number is optional. Without
        the other details we cannot file your claim.
      </p>
      <p>
        <strong>Storage and deletion:</strong> We store personal data, files and bank details encrypted. We delete the
        data about your claim 12 months after the claim is closed. Accounting records are an exception: we keep them for
        as long as tax and commercial law requires, 6 to 10 years depending on the type of record, and delete them
        afterwards.
      </p>
      <p>
        <strong>Recipients:</strong> The recipient of your claim is DB Fernverkehr AG (Servicecenter Fahrgastrechte). We
        send them the completed EU form, your ticket and your authorisation. DB’s own privacy notice applies to DB. We
        also use the following service providers, who process data only on our behalf and according to our instructions
        (data processing under Art. 28 GDPR):
      </p>
      <ul>
        <li>{SITE.hosting.name} (hosting of the website and the application),</li>
        <li>Neon Inc. (database, stored in the EU region Frankfurt),</li>
        <li>Resend Inc. (sending and receiving emails, including to and from DB),</li>
        <li>Anthropic PBC (AI-assisted reading of tickets and emails; Anthropic does not use the data to train its models).</li>
      </ul>
      <p>
        <strong>Transfer to the USA:</strong> These service providers are based in the USA. Where data is transferred to
        the USA or can be accessed from there, this is based on the adequacy decision for the EU-US Data Privacy
        Framework, where the provider is certified under it, and/or on EU standard contractual clauses (Art. 46(2)(c)
        GDPR).
      </p>
      <p>
        <strong>Emails to you:</strong> We email you when we have received your claim and when its status changes, for
        example when DB replies or when we pay money out to you. This is part of performing the contract (Art. 6(1)(b)
        GDPR). We do not send you advertising.
      </p>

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

      <h2>Automated processing, no automated decision-making</h2>
      <p>
        The calculator’s estimate is guidance for you. In the claim filing service, software, including an AI model,
        reads your ticket and DB’s replies. The AI only extracts information (for example train number, date or DB’s
        decision); it decides nothing. A person checks unclear cases. Only DB decides on your claim. We do not make any
        automated decision within the meaning of Art. 22 GDPR.
      </p>
    </>
  );
}
