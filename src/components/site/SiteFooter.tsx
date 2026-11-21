import Link from "next/link";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { SITE } from "@/config/site";
import { footer } from "@/lib/copy/de";

export function SiteFooter({ showLookupAttribution = false }: { showLookupAttribution?: boolean }) {
  return (
    <footer className="site-footer">
      <div className="wrap site-footer-inner">
        <div className="site-footer-text">
          <p>
            <strong>{SITE.name}</strong> · {footer.independence(SITE.name, SITE.operator.name)}
          </p>
          <p>{footer.disclaimer}</p>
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
        <nav className="site-footer-nav" aria-label="Rechtliches">
          <Link href="/impressum">{footer.impressum}</Link>
          <Link href="/datenschutz">{footer.privacy}</Link>
          <Link href="/kontakt">{footer.contact}</Link>
        </nav>
      </div>
    </footer>
  );
}
