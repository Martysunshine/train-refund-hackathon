import { Value } from "@/components/site/ContentPage";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { filled, hasPlaceholder, SITE } from "@/config/site";
import { OFFICIAL_LINKS } from "@/lib/routes/official-links";

export function KontaktEn() {
  const email = SITE.operator.email;
  return (
    <>
      <p>
        <em>This is a convenience translation. The German version is legally binding.</em>
      </p>
      <h1>Contact</h1>
      {filled(email) ? (
        <>
          <p>
            Questions, errors in the calculator or feedback about {SITE.name}? Send us an email. We usually reply within
            two working days.
          </p>
          <p>
            Email: {hasPlaceholder(email) ? <Value>{email}</Value> : <a href={`mailto:${email}`}>{email}</a>}
          </p>
        </>
      ) : (
        <p>{SITE.name} is a hackathon prototype. There is currently no public contact address for this project.</p>
      )}

      <h2>Questions about your claim with DB</h2>
      <p>
        We cannot see your claims and cannot check their status. DB decides on your claim, the payout and any follow-up
        questions. Please contact DB directly about these.
      </p>
      <p>
        <ExternalLink href={OFFICIAL_LINKS.dbOverview} className="text-link">
          Passenger rights and contact at DB
        </ExternalLink>
      </p>

      <h2>Please do not send sensitive data</h2>
      <p>
        Do not send us tickets, order numbers or bank details. We do not need them to help you.
      </p>
    </>
  );
}
