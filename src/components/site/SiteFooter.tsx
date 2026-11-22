import Link from "next/link";
import { LogoMark, LogoWord } from "@/components/brand/Logo";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { SITE } from "@/config/site";
import { getCopy } from "@/lib/i18n/server";

export async function SiteFooter({ showLookupAttribution = false }: { showLookupAttribution?: boolean }) {
  const { footer, chrome } = await getCopy();
  return (
    <footer className="site-footer">
      <div className="wrap site-footer-inner">
        <div className="site-footer-text">
          <p className="site-footer-logo" aria-hidden="true">
            <LogoMark size={28} />
            <LogoWord />
          </p>
          <p>{footer.independence(SITE.name)}</p>
          <p>{footer.disclaimer}</p>
          <p data-testid="hackathon-note">{footer.hackathon(SITE.project.host, SITE.project.team)}</p>
          {showLookupAttribution ? (
            <p>
              <ExternalLink href="https://developer.bahnhoftafel.de/" className="text-link">
                {footer.lookupAttribution}
              </ExternalLink>{" "}
              ·{" "}
              <ExternalLink href="https://developer.bahnhoftafel.de/docs/datenquellen.html" className="text-link">
                {footer.lookupSources}
              </ExternalLink>
            </p>
          ) : null}
        </div>
        <nav className="site-footer-nav" aria-label={chrome.legalNav}>
          <Link href="/impressum">{footer.impressum}</Link>
          <Link href="/datenschutz">{footer.privacy}</Link>
          <Link href="/nutzungsbedingungen">{footer.terms}</Link>
          <Link href="/kontakt">{footer.contact}</Link>
        </nav>
      </div>
    </footer>
  );
}
