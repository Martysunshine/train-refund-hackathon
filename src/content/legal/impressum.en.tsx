import { Value } from "@/components/site/ContentPage";
import { filled, SITE } from "@/config/site";
import { countryEn } from "./country";

export function ImpressumEn() {
  const o = SITE.operator;
  return (
    <>
      <p>
        <em>This is a convenience translation. The German version is legally binding.</em>
      </p>
      <h1>Legal notice (Impressum)</h1>

      <h2>Information pursuant to § 5 DDG</h2>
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
            {countryEn(o.country)}
          </>
        ) : null}
      </address>

      {o.representedBy ? (
        <>
          <h2>Represented by</h2>
          <p>
            <Value>{o.representedBy}</Value>
          </p>
        </>
      ) : null}

      {filled(o.email) || filled(o.phone) ? (
        <>
          <h2>Contact</h2>
          <p>
            {filled(o.email) ? <>Email: <Value>{o.email}</Value></> : null}
            {filled(o.phone) ? (
              <>
                {filled(o.email) ? <br /> : null}
                Phone: {o.phone}
              </>
            ) : null}
          </p>
        </>
      ) : null}

      {o.register ? (
        <>
          <h2>Register entry</h2>
          <p>{o.register}</p>
        </>
      ) : null}

      {o.vatId ? (
        <>
          <h2>VAT ID</h2>
          <p>VAT identification number pursuant to § 27a UStG: {o.vatId}</p>
        </>
      ) : null}

      <h2>Responsible for content pursuant to § 18 Abs. 2 MStV</h2>
      <p>
        <Value>{o.contentResponsible}</Value>
      </p>

      <h2>Hackathon project, not a business</h2>
      <p>
        {SITE.name} is a prototype built by a team from {SITE.project.team} at a hackathon run by {SITE.project.host}. The
        sole operator of this website is {o.name}, as a private person. {SITE.project.host} ran the hackathon but is not
        the operator of this website. There is no business: no company, no commercial register or other register entry and
        no VAT ID. The service is free and non-commercial, and may be changed or discontinued at any time.
      </p>

      <h2>Independence</h2>
      <p>
        {SITE.name} is an independent service and has no connection with Deutsche Bahn AG or its subsidiaries. “DB” and
        “Deutsche Bahn” are used only to describe the responsible body. You submit compensation claims to DB yourself;
        DB reviews and decides on every claim.
      </p>

      <h2>No legal advice</h2>
      <p>
        The calculation is a non-binding estimate based on your information and the published rules. It is not legal
        advice and not a review of your individual case.
      </p>

      <h2>Consumer dispute resolution</h2>
      <p>
        We are neither willing nor obliged to take part in dispute resolution proceedings before a consumer arbitration
        board. For disputes with DB about passenger rights, the DB arbitration board or the söp (Schlichtungsstelle für
        den öffentlichen Personenverkehr) is responsible.
      </p>
    </>
  );
}
